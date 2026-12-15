// Cuentas propias en MySQL (reemplaza a Firebase Auth): correo + contraseña, compradores invitados
// y "crear / recuperar contraseña" con un enlace por correo.
//
// - La sesión va en una cookie httpOnly (wtc_sesion); en la base solo se guarda su huella (sha256).
// - Contraseñas con scrypt (sal propia por usuario).
// - Los clientes que venían de Firebase conservan su mismo id (uid), así siguen viendo sus pedidos:
//   entran con "Crear / recuperar contraseña" usando el correo que ya tenían.
// - Los correos de administrador y los de clientes que ya existían NO se pueden registrar directo:
//   tienen que confirmar el correo con el enlace (así nadie se apropia de una cuenta ajena).
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const COOKIE = 'wtc_sesion';
const DIAS_SESION = 60;
const MIN_CLAVE = 8;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,120}\.[^\s@]{2,40}$/;

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const nuevoId = () => crypto.randomBytes(14).toString('base64url'); // 19 caracteres [A-Za-z0-9_-]
const limpiaEmail = (e) => String(e ?? '').trim().toLowerCase().slice(0, 160);
const recorta = (v, n) => String(v ?? '').trim().slice(0, n);

export async function hashClave(clave) {
  const sal = crypto.randomBytes(16);
  const h = await scrypt(clave, sal, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${sal.toString('base64')}$${Buffer.from(h).toString('base64')}`;
}
async function claveCorrecta(clave, guardada) {
  const [tipo, salB64, hB64] = String(guardada || '').split('$');
  if (tipo !== 'scrypt' || !salB64 || !hB64) return false;
  const esperado = Buffer.from(hB64, 'base64');
  const h = Buffer.from(await scrypt(clave, Buffer.from(salB64, 'base64'), esperado.length, { N: 16384, r: 8, p: 1 }));
  return h.length === esperado.length && crypto.timingSafeEqual(h, esperado);
}

export async function crearTablasCuentas(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS usuarios (
    id VARCHAR(128) NOT NULL PRIMARY KEY,
    email VARCHAR(160) NULL,
    nombre VARCHAR(160) NOT NULL DEFAULT '',
    clave_hash VARCHAR(255) NULL,
    anonimo TINYINT(1) NOT NULL DEFAULT 0,
    creado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await db.query(`CREATE TABLE IF NOT EXISTS sesiones (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    usuario_id VARCHAR(128) NOT NULL,
    expira DATETIME NOT NULL,
    KEY idx_usuario (usuario_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await db.query(`CREATE TABLE IF NOT EXISTS recuperaciones (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    email VARCHAR(160) NOT NULL,
    expira DATETIME NOT NULL,
    usado TINYINT(1) NOT NULL DEFAULT 0,
    KEY idx_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  try {
    await db.query('ALTER TABLE recuperaciones ADD COLUMN aviso TINYINT(1) NOT NULL DEFAULT 0');
  } catch {
    // ya existe
  }
}

// ---------------------------------------------------------------- cookies
function leerCookie(req, nombre) {
  const c = req.headers.cookie || '';
  for (const parte of c.split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nombre) return decodeURIComponent(parte.slice(i + 1).trim());
  }
  return '';
}
function ponerCookie(req, res, valor, maxAgeSeg) {
  const segura = req.secure || req.headers['x-forwarded-proto'] === 'https' || /worldtenniscali\.com$/i.test(req.hostname || '');
  res.append(
    'Set-Cookie',
    `${COOKIE}=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeg}${segura ? '; Secure' : ''}`
  );
}

// ---------------------------------------------------------------- correo (lo envía PHP con mail())
// PHP no confía en quien lo llama: antes de enviar, pregunta a esta tienda (/api/cuenta/correo-valido)
// si el enlace existe, es de ese correo y aún no se avisó. Así nadie más puede mandar correos.
async function enviarCorreoClave(email, enlace, esNueva) {
  const url = process.env.CORREO_CLAVE_URL || 'https://worldtenniscali.com/api/notify/clave.php';
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, enlace, nueva: esNueva }),
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) console.error('[cuentas] El correo de contraseña no salió. Respuesta PHP:', r.status, (await r.text()).slice(0, 200));
    return r.ok;
  } catch (e) {
    console.error('[cuentas] No se pudo enviar el correo:', e?.message);
    return false;
  }
}

// ---------------------------------------------------------------- límites simples (por IP y por correo)
const intentos = new Map();
function limitar(clave, max, ventanaMs) {
  const ahora = Date.now();
  const lista = (intentos.get(clave) || []).filter((t) => t > ahora - ventanaMs);
  if (lista.length >= max) return false;
  lista.push(ahora);
  intentos.set(clave, lista);
  if (intentos.size > 5000) intentos.clear();
  return true;
}

// ---------------------------------------------------------------- módulo
export function crearCuentas({ db, adminEmails, tienda = 'https://worldtenniscali.com' }) {
  const esAdminEmail = (e) => adminEmails.includes(limpiaEmail(e));

  async function usuarioPublico(u) {
    if (!u) return null;
    return {
      uid: u.id,
      email: u.email || null,
      displayName: u.nombre || null,
      isAnonymous: Boolean(u.anonimo),
      emailVerified: !u.anonimo, // el correo se confirma con el enlace o al registrarse
      admin: Boolean(u.email && esAdminEmail(u.email) && u.clave_hash),
    };
  }

  async function iniciarSesion(req, res, usuarioId) {
    const token = crypto.randomBytes(32).toString('base64url');
    await db().query('INSERT INTO sesiones (token_hash, usuario_id, expira) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))', [
      sha(token),
      usuarioId,
      DIAS_SESION,
    ]);
    ponerCookie(req, res, token, DIAS_SESION * 86400);
  }

  async function usuarioDeSesion(req) {
    const token = leerCookie(req, COOKIE);
    if (!token || token.length > 100) return null;
    const [rows] = await db().query(
      'SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ? AND s.expira > NOW()',
      [sha(token)]
    );
    return rows[0] ?? null;
  }

  /** Para la API de datos: { uid, email, anonimo, admin } o null */
  async function verificar(req) {
    const u = await usuarioDeSesion(req);
    if (!u) return null;
    return {
      uid: u.id,
      email: (u.email || '').toLowerCase(),
      anonimo: Boolean(u.anonimo),
      admin: Boolean(u.email && esAdminEmail(u.email) && u.clave_hash),
    };
  }

  // Petición que cambia algo: debe venir de la propia tienda (protección CSRF además de SameSite)
  const mismoOrigen = (req) => {
    const o = req.headers.origin;
    if (!o) return true;
    try {
      return new URL(o).host === req.headers.host;
    } catch {
      return false;
    }
  };

  function rutas(express) {
    const r = express.Router();
    const ip = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const conErrores = (fn) => async (req, res) => {
      if (req.method !== 'GET' && !mismoOrigen(req)) return res.status(403).json({ error: 'Origen no permitido' });
      try {
        await fn(req, res);
      } catch (e) {
        console.error(`[cuentas ${req.method} ${req.path}]`, e?.message);
        if (!res.headersSent) res.status(500).json({ error: 'Error del servidor' });
      }
    };
    r.use((_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    });

    r.get('/sesion', conErrores(async (req, res) => {
      res.json({ user: await usuarioPublico(await usuarioDeSesion(req)) });
    }));

    // Comprar sin cuenta: sesión de invitado (para subir el comprobante y ver "Mis pedidos" en este equipo)
    r.post('/invitado', conErrores(async (req, res) => {
      const actual = await usuarioDeSesion(req);
      if (actual) return res.json({ user: await usuarioPublico(actual) });
      if (!limitar(`inv:${ip(req)}`, 30, 3600_000)) return res.status(429).json({ error: 'Demasiados intentos, espera un momento' });
      const id = nuevoId();
      await db().query('INSERT INTO usuarios (id, anonimo) VALUES (?, 1)', [id]);
      await iniciarSesion(req, res, id);
      const [[u]] = await db().query('SELECT * FROM usuarios WHERE id = ?', [id]);
      res.json({ user: await usuarioPublico(u) });
    }));

    r.post('/registro', conErrores(async (req, res) => {
      const b = req.body || {};
      const email = limpiaEmail(b.email);
      const clave = String(b.password || '');
      const nombre = recorta(b.fullName, 160);
      if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Escribe un correo válido', code: 'auth/invalid-email' });
      if (clave.length < MIN_CLAVE) return res.status(400).json({ error: `La contraseña debe tener al menos ${MIN_CLAVE} caracteres`, code: 'auth/weak-password' });
      if (!limitar(`reg:${ip(req)}`, 10, 3600_000)) return res.status(429).json({ error: 'Demasiados intentos, espera un momento', code: 'auth/too-many-requests' });
      // Correos ya conocidos (cuentas que venían de Firebase o de admin): se confirman con enlace por correo
      const [ya] = await db().query('SELECT id FROM usuarios WHERE email = ?', [email]);
      const [cli] = await db().query("SELECT uid FROM clientes WHERE LOWER(JSON_UNQUOTE(JSON_EXTRACT(datos, '$.email'))) = ? LIMIT 1", [email]);
      if (ya[0] || cli[0] || esAdminEmail(email)) {
        return res.status(409).json({
          error: 'Ya hay una cuenta con este correo. Usa "Crear o recuperar contraseña" y te enviamos un enlace.',
          code: 'auth/email-already-in-use',
        });
      }
      // Si venía comprando como invitado, la cuenta conserva su id (y sus pedidos)
      const actual = await usuarioDeSesion(req);
      const hash = await hashClave(clave);
      let id;
      if (actual?.anonimo) {
        id = actual.id;
        await db().query('UPDATE usuarios SET email = ?, nombre = ?, clave_hash = ?, anonimo = 0 WHERE id = ?', [email, nombre, hash, id]);
      } else {
        id = nuevoId();
        await db().query('INSERT INTO usuarios (id, email, nombre, clave_hash) VALUES (?, ?, ?, ?)', [id, email, nombre, hash]);
        await iniciarSesion(req, res, id);
      }
      const [[u]] = await db().query('SELECT * FROM usuarios WHERE id = ?', [id]);
      res.status(201).json({ user: await usuarioPublico(u) });
    }));

    r.post('/entrar', conErrores(async (req, res) => {
      const email = limpiaEmail(req.body?.email);
      const clave = String(req.body?.password || '');
      if (!limitar(`login:${ip(req)}`, 20, 15 * 60_000) || !limitar(`login:${email}`, 10, 15 * 60_000)) {
        return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.', code: 'auth/too-many-requests' });
      }
      const [rows] = await db().query('SELECT * FROM usuarios WHERE email = ?', [email]);
      const u = rows[0];
      if (!u || !u.clave_hash || !(await claveCorrecta(clave, u.clave_hash))) {
        const [cli] = u ? [[]] : await db().query("SELECT uid FROM clientes WHERE LOWER(JSON_UNQUOTE(JSON_EXTRACT(datos, '$.email'))) = ? LIMIT 1", [email]);
        const sinClave = (u && !u.clave_hash) || cli[0] || (!u && esAdminEmail(email));
        return res.status(401).json({
          error: sinClave
            ? 'Esta cuenta aún no tiene contraseña en la nueva tienda. Toca "Crear o recuperar contraseña" y te enviamos un enlace.'
            : 'Correo o contraseña incorrectos',
          code: sinClave ? 'auth/needs-password' : 'auth/invalid-credential',
        });
      }
      await iniciarSesion(req, res, u.id);
      res.json({ user: await usuarioPublico(u) });
    }));

    r.post('/salir', conErrores(async (req, res) => {
      const token = leerCookie(req, COOKIE);
      if (token) await db().query('DELETE FROM sesiones WHERE token_hash = ?', [sha(token)]);
      ponerCookie(req, res, '', 0);
      res.json({ ok: true });
    }));

    // Enlace para crear o recuperar la contraseña (también para quienes entraban con Google)
    r.post('/olvido', conErrores(async (req, res) => {
      const email = limpiaEmail(req.body?.email);
      if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Escribe un correo válido' });
      if (!limitar(`olv:${ip(req)}`, 8, 3600_000) || !limitar(`olv:${email}`, 4, 3600_000)) {
        return res.status(429).json({ error: 'Ya enviamos varios enlaces. Revisa tu correo (y la carpeta de spam) o espera una hora.' });
      }
      const token = crypto.randomBytes(32).toString('base64url');
      await db().query('INSERT INTO recuperaciones (token_hash, email, expira) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 2 HOUR))', [sha(token), email]);
      const [ya] = await db().query('SELECT clave_hash FROM usuarios WHERE email = ?', [email]);
      const enlace = `${tienda}/#nueva-clave/${token}`;
      await enviarCorreoClave(email, enlace, !ya[0]?.clave_hash);
      // Misma respuesta exista o no la cuenta (no revela qué correos están registrados)
      res.json({ ok: true });
    }));

    // Lo llama clave.php antes de enviar: confirma el enlace una sola vez
    r.post('/correo-valido', conErrores(async (req, res) => {
      const token = String(req.body?.token || '');
      const email = limpiaEmail(req.body?.email);
      if (!token || !email) return res.status(400).json({ ok: false });
      const [r2] = await db().query(
        'UPDATE recuperaciones SET aviso = 1 WHERE token_hash = ? AND email = ? AND aviso = 0 AND usado = 0 AND expira > NOW()',
        [sha(token), email]
      );
      res.status(r2.affectedRows === 1 ? 200 : 403).json({ ok: r2.affectedRows === 1 });
    }));

    r.post('/nueva-clave', conErrores(async (req, res) => {
      const token = String(req.body?.token || '');
      const clave = String(req.body?.password || '');
      if (clave.length < MIN_CLAVE) return res.status(400).json({ error: `La contraseña debe tener al menos ${MIN_CLAVE} caracteres` });
      const [rows] = await db().query('SELECT * FROM recuperaciones WHERE token_hash = ? AND usado = 0 AND expira > NOW()', [sha(token)]);
      const rec = rows[0];
      if (!rec) return res.status(400).json({ error: 'El enlace ya se usó o venció. Pide uno nuevo.' });
      await db().query('UPDATE recuperaciones SET usado = 1 WHERE token_hash = ?', [rec.token_hash]);
      const email = rec.email;
      const hash = await hashClave(clave);
      const [ya] = await db().query('SELECT * FROM usuarios WHERE email = ?', [email]);
      let id = ya[0]?.id;
      if (id) {
        await db().query('UPDATE usuarios SET clave_hash = ?, anonimo = 0 WHERE id = ?', [hash, id]);
        await db().query('DELETE FROM sesiones WHERE usuario_id = ?', [id]); // cierra sesiones abiertas en otros equipos
      } else {
        // Cliente que venía de Firebase: conserva su id para seguir viendo sus pedidos
        const [cli] = await db().query(
          "SELECT uid, datos FROM clientes WHERE LOWER(JSON_UNQUOTE(JSON_EXTRACT(datos, '$.email'))) = ? LIMIT 1",
          [email]
        );
        id = cli[0]?.uid || nuevoId();
        let nombre = '';
        try {
          nombre = recorta(JSON.parse(cli[0]?.datos || '{}').fullName, 160);
        } catch {
          nombre = '';
        }
        await db().query('INSERT INTO usuarios (id, email, nombre, clave_hash) VALUES (?, ?, ?, ?)', [id, email, nombre, hash]);
      }
      await iniciarSesion(req, res, id);
      const [[u]] = await db().query('SELECT * FROM usuarios WHERE id = ?', [id]);
      res.json({ user: await usuarioPublico(u) });
    }));

    return r;
  }

  return { rutas, verificar };
}
