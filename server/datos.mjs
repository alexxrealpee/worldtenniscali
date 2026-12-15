// Datos de la tienda en MySQL (Hostinger): productos, catálogo, pedidos, reservas, clientes y ajustes.
// Reemplaza a Firestore. El inicio de sesión sigue siendo con Firebase Auth (Google / correo / invitado):
// cada petición trae el token de la sesión y aquí se comprueba con Google quién es.
//
// Variables de entorno: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
import crypto from 'node:crypto';
import express from 'express';
import mysql from 'mysql2/promise';

// Correos con acceso de administrador (iguales a src/lib/firebase.ts)
export const ADMIN_EMAILS = ['alexxrealpee@gmail.com', 'worldtenniscolombia@gmail.com', 'toroluis0423@gmail.com'];

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const ORDER_STATUS_MAX = 80;
const RESERVATION_STATUS = ['Pendiente', 'Confirmada', 'Asistió', 'Cancelada'];
const DELIVERY = ['cali-same-day', 'national-express', 'granada-pickup'];
const PAYMENT = ['transferencia', 'efecty', 'contraentrega', 'addi', 'nequi-pse', 'card'];
const PROOF_RE = /^https:\/\/firebasestorage\.googleapis\.com\/.{1,980}$/;
const VISIT_TYPES = ['Sorteo de Drop', 'Prueba Privada en Tienda'];

// ---------------------------------------------------------------- conexión
let pool = null;
export function dbConfigurada() {
  return Boolean(process.env.DB_NAME && process.env.DB_USER);
}
function db() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || '127.0.0.1', // en Hostinger, Node se conecta por 127.0.0.1 (no localhost)
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 5,
      charset: 'utf8mb4',
      supportBigNumbers: true,
    });
  }
  return pool;
}

export async function crearTablas() {
  const q = (sql) => db().query(sql);
  await q(`CREATE TABLE IF NOT EXISTS productos (
    id VARCHAR(128) NOT NULL PRIMARY KEY,
    datos MEDIUMTEXT NOT NULL,
    actualizado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await q(`CREATE TABLE IF NOT EXISTS pedidos (
    id VARCHAR(128) NOT NULL PRIMARY KEY,
    user_id VARCHAR(128) NULL,
    created_ts BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(80) NOT NULL DEFAULT '',
    total_cop BIGINT NOT NULL DEFAULT 0,
    datos MEDIUMTEXT NOT NULL,
    actualizado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_user (user_id),
    KEY idx_ts (created_ts)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await q(`CREATE TABLE IF NOT EXISTS reservas (
    id VARCHAR(128) NOT NULL PRIMARY KEY,
    user_id VARCHAR(128) NULL,
    datos TEXT NOT NULL,
    actualizado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await q(`CREATE TABLE IF NOT EXISTS clientes (
    uid VARCHAR(128) NOT NULL PRIMARY KEY,
    datos TEXT NOT NULL,
    actualizado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  // ajustes: 'tienda' (StoreSettings), 'meta' (Pixel), 'catalogo' (catálogo publicado para la tienda)
  await q(`CREATE TABLE IF NOT EXISTS ajustes (
    clave VARCHAR(60) NOT NULL PRIMARY KEY,
    valor LONGTEXT NOT NULL,
    actualizado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

const parse = (s, fallback = null) => {
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
};
const recorta = (v, n) => String(v ?? '').trim().slice(0, n);
const esTexto = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max;
const esNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const sinUndefined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

async function leerAjuste(clave) {
  const [rows] = await db().query('SELECT valor FROM ajustes WHERE clave = ?', [clave]);
  return rows[0] ? parse(rows[0].valor) : null;
}
async function guardarAjuste(clave, valor) {
  await db().query(
    'INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)',
    [clave, JSON.stringify(valor)]
  );
}

// ---------------------------------------------------------------- sesión (Firebase Auth)
// Se pregunta a Google por el token (accounts:lookup). La respuesta se guarda 5 minutos
// para no repetir la consulta en cada petición.
const sesiones = new Map();
export function crearVerificador(apiKey) {
  return async function verificar(req) {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) return null;
    const token = h.slice(7).trim();
    if (!token || !apiKey) return null;
    const clave = crypto.createHash('sha256').update(token).digest('hex');
    const enCache = sesiones.get(clave);
    if (enCache && enCache.hasta > Date.now()) return enCache.usuario;
    try {
      const r = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: token }) }
      );
      if (!r.ok) return null;
      const u = (await r.json()).users?.[0];
      if (!u?.localId || u.disabled) return null;
      const email = (u.email || '').trim().toLowerCase();
      const google = (u.providerUserInfo || []).some((p) => p.providerId === 'google.com');
      const usuario = {
        uid: u.localId,
        email,
        anonimo: !email && !(u.providerUserInfo || []).length,
        // Igual que firestore.rules: correo de la lista + (verificado o entró con Google)
        admin: Boolean(email && ADMIN_EMAILS.includes(email) && (u.emailVerified || google)),
      };
      if (sesiones.size > 2000) sesiones.clear();
      sesiones.set(clave, { usuario, hasta: Date.now() + 5 * 60 * 1000 });
      return usuario;
    } catch {
      return null;
    }
  };
}

// ---------------------------------------------------------------- validaciones (iguales a firestore.rules)
function productoValido(d) {
  return (
    d && typeof d === 'object' &&
    ID_RE.test(d.id) &&
    esTexto(d.sku, 1, 64) && esTexto(d.brand, 1, 120) && esTexto(d.name, 1, 160) &&
    typeof d.category === 'string' && typeof d.gender === 'string' &&
    esNum(d.priceCop) && esTexto(d.image, 1, 1024) &&
    typeof d.description === 'string' && d.description.length <= 2000 &&
    Array.isArray(d.sizes) && d.sizes.length >= 1 && d.sizes.length <= 20 &&
    (d.images === undefined || (Array.isArray(d.images) && d.images.length <= 3))
  );
}

function pedidoValido(d) {
  return (
    d && typeof d === 'object' &&
    ID_RE.test(d.id) &&
    esTexto(d.createdAt, 1, 64) && esTexto(d.customerName, 1, 160) &&
    esTexto(d.city, 1, 80) && esTexto(d.address, 1, 240) &&
    DELIVERY.includes(d.deliveryMethod) && PAYMENT.includes(d.paymentMethod) &&
    Array.isArray(d.items) && d.items.length >= 1 && d.items.length <= 50 &&
    esNum(d.totalCop) && esTexto(d.status, 1, ORDER_STATUS_MAX) &&
    (d.email === undefined || esTexto(d.email, 0, 160)) &&
    (d.phone === undefined || esTexto(d.phone, 0, 40)) &&
    (d.paymentProofUrl === undefined || PROOF_RE.test(d.paymentProofUrl))
  );
}
const CAMPOS_PEDIDO = [
  'id', 'userId', 'createdAt', 'customerName', 'email', 'phone', 'city', 'address', 'deliveryMethod',
  'paymentMethod', 'items', 'subtotalCop', 'discountCop', 'shippingCop', 'totalCop', 'status',
  'paymentProofUrl', 'paymentProofAt', 'createdTs',
];
const soloCampos = (o, campos) => sinUndefined(Object.fromEntries(campos.map((k) => [k, o?.[k]])));

function reservaValida(d) {
  return (
    d && typeof d === 'object' &&
    ID_RE.test(d.id) && esTexto(d.createdAt, 1, 64) && esTexto(d.fullName, 1, 160) &&
    esTexto(d.email, 3, 160) && esTexto(d.phone, 5, 40) && esTexto(d.preferredSize, 1, 16) &&
    VISIT_TYPES.includes(d.visitType) && esTexto(d.dateSlot, 1, 64) &&
    (d.status === undefined || RESERVATION_STATUS.includes(d.status))
  );
}
const CAMPOS_RESERVA = ['id', 'userId', 'createdAt', 'fullName', 'email', 'phone', 'preferredSize', 'visitType', 'dateSlot', 'status'];

function perfilLimpio(p, uid, previo) {
  return sinUndefined({
    uid,
    fullName: recorta(p.fullName, 160) || 'Cliente WORLDTENNISCALI',
    email: previo?.email ?? recorta(p.email, 160),
    phone: recorta(p.phone, 40),
    city: recorta(p.city || 'Cali', 80),
    address: recorta(p.address, 240),
    preferredColSize: recorta(p.preferredColSize || '41', 16),
    role: 'customer',
    createdAt: previo?.createdAt ?? (recorta(p.createdAt, 64) || new Date().toISOString()),
    updatedAt: p.updatedAt ? recorta(p.updatedAt, 64) : undefined,
  });
}

function settingsValidos(d) {
  return (
    d && esNum(d.freeShippingThresholdCop) && esTexto(d.promoCode, 1, 32) &&
    esNum(d.promoDiscountPercent) && d.promoDiscountPercent <= 90 && esTexto(d.topAnnouncement, 1, 160)
  );
}

// ---------------------------------------------------------------- filas
const filaPedido = (r) => parse(r.datos, {});
async function guardarPedido(p) {
  await db().query(
    `INSERT INTO pedidos (id, user_id, created_ts, status, total_cop, datos) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), created_ts = VALUES(created_ts), status = VALUES(status),
       total_cop = VALUES(total_cop), datos = VALUES(datos)`,
    [p.id, p.userId || null, Number(p.createdTs) || 0, String(p.status || ''), Math.round(Number(p.totalCop) || 0), JSON.stringify(p)]
  );
}
async function leerPedido(id) {
  const [rows] = await db().query('SELECT datos FROM pedidos WHERE id = ?', [id]);
  return rows[0] ? filaPedido(rows[0]) : null;
}
async function guardarReserva(r) {
  await db().query(
    'INSERT INTO reservas (id, user_id, datos) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), datos = VALUES(datos)',
    [r.id, r.userId || null, JSON.stringify(r)]
  );
}
async function guardarProducto(p) {
  await db().query('INSERT INTO productos (id, datos) VALUES (?, ?) ON DUPLICATE KEY UPDATE datos = VALUES(datos)', [
    p.id,
    JSON.stringify(p),
  ]);
}

// ---------------------------------------------------------------- catálogo publicado (lo que ve la tienda)
// Se guarda ya armado en ajustes.catalogo; la respuesta lleva ETag para que el navegador no
// lo vuelva a descargar si no cambió.
let catalogoCache = null; // { etag, cuerpo, hash }
async function catalogoActual() {
  if (catalogoCache) return catalogoCache;
  const c = await leerAjuste('catalogo');
  if (!c) return null;
  const cuerpo = JSON.stringify({ products: c.products ?? [], hash: c.hash ?? '', updatedAt: c.updatedAt ?? '' });
  catalogoCache = { etag: `"${crypto.createHash('sha1').update(cuerpo).digest('hex')}"`, cuerpo, hash: c.hash ?? '' };
  return catalogoCache;
}

// ---------------------------------------------------------------- rutas
export function rutasDatos({ apiKey }) {
  const r = express.Router();
  const verificar = crearVerificador(apiKey);
  const conDb = (fn) => async (req, res) => {
    if (!dbConfigurada()) return res.status(503).json({ error: 'La base de datos MySQL no está configurada en el servidor' });
    try {
      await fn(req, res);
    } catch (e) {
      console.error(`[${req.method} ${req.originalUrl}]`, e?.message);
      if (!res.headersSent) res.status(500).json({ error: 'Error del servidor' });
    }
  };
  const sesion = (fn) =>
    conDb(async (req, res) => {
      const u = await verificar(req);
      if (!u) return res.status(401).json({ error: 'Inicia sesión' });
      req.usuario = u;
      return fn(req, res);
    });
  const soloAdmin = (fn) =>
    sesion(async (req, res) => {
      if (!req.usuario.admin) return res.status(403).json({ error: 'Solo administradores' });
      return fn(req, res);
    });
  const sinCache = (res) => res.set('Cache-Control', 'no-store');

  // ---------- público
  r.get('/catalogo', conDb(async (req, res) => {
    const c = await catalogoActual();
    if (!c) return res.status(404).set('Cache-Control', 'no-cache').json({ products: null });
    res.set({ ETag: c.etag, 'Cache-Control': 'no-cache' });
    if (req.headers['if-none-match'] === c.etag) return res.status(304).end();
    res.type('application/json').send(c.cuerpo);
  }));
  // Todos los productos (público, como la colección "products" de antes). La tienda usa /catalogo;
  // esto es solo el respaldo si aún no hay catálogo publicado.
  r.get('/productos', conDb(async (_req, res) => {
    const [rows] = await db().query('SELECT datos FROM productos');
    res.set('Cache-Control', 'no-cache').json({ products: rows.map((x) => parse(x.datos, null)).filter(Boolean) });
  }));
  r.get('/ajustes/tienda', conDb(async (_req, res) => {
    res.set('Cache-Control', 'no-cache').json({ settings: await leerAjuste('tienda') });
  }));
  r.get('/integraciones/meta', conDb(async (_req, res) => {
    res.set('Cache-Control', 'no-cache').json({ meta: await leerAjuste('meta') });
  }));
  r.get('/estado', conDb(async (_req, res) => {
    const [[p]] = await db().query('SELECT COUNT(*) AS n FROM productos');
    sinCache(res).json({ ok: true, productos: Number(p.n) });
  }));

  // ---------- cliente (incluye invitados con sesión anónima)
  r.get('/cliente/perfil', sesion(async (req, res) => {
    const [rows] = await db().query('SELECT datos FROM clientes WHERE uid = ?', [req.usuario.uid]);
    sinCache(res).json({ profile: rows[0] ? parse(rows[0].datos) : null });
  }));
  r.put('/cliente/perfil', sesion(async (req, res) => {
    if (req.usuario.anonimo) return res.status(403).json({ error: 'Los invitados no tienen perfil' });
    const [rows] = await db().query('SELECT datos FROM clientes WHERE uid = ?', [req.usuario.uid]);
    const previo = rows[0] ? parse(rows[0].datos) : null;
    const perfil = perfilLimpio(req.body || {}, req.usuario.uid, previo);
    await db().query('INSERT INTO clientes (uid, datos) VALUES (?, ?) ON DUPLICATE KEY UPDATE datos = VALUES(datos)', [
      req.usuario.uid,
      JSON.stringify(perfil),
    ]);
    sinCache(res).json({ profile: perfil });
  }));
  r.get('/cliente/pedidos', sesion(async (req, res) => {
    const [rows] = await db().query('SELECT datos FROM pedidos WHERE user_id = ? ORDER BY created_ts DESC LIMIT 200', [req.usuario.uid]);
    sinCache(res).json({ orders: rows.map(filaPedido) });
  }));
  r.get('/cliente/reservas', sesion(async (req, res) => {
    const [rows] = await db().query('SELECT datos FROM reservas WHERE user_id = ? LIMIT 200', [req.usuario.uid]);
    sinCache(res).json({ reservations: rows.map((x) => parse(x.datos, {})) });
  }));

  // Crear pedido: queda a nombre de la sesión (el admin puede registrar ventas manuales)
  r.post('/pedidos', sesion(async (req, res) => {
    const u = req.usuario;
    const body = soloCampos(req.body, CAMPOS_PEDIDO);
    const pedido = { ...body, createdTs: Number(body.createdTs) > 0 ? Number(body.createdTs) : Date.now() };
    if (!u.admin || !pedido.userId) pedido.userId = u.uid;
    if (!pedidoValido(pedido)) return res.status(400).json({ error: 'Pedido no válido' });
    if (await leerPedido(pedido.id)) return res.status(409).json({ error: 'Ese pedido ya existe' });
    await guardarPedido(pedido);
    sinCache(res).status(201).json({ order: pedido });
  }));
  // Un pedido: su dueño o un admin (lo usa también el aviso por correo en PHP)
  r.get('/pedidos/:id', sesion(async (req, res) => {
    const p = ID_RE.test(req.params.id) ? await leerPedido(req.params.id) : null;
    if (!p || (!req.usuario.admin && p.userId !== req.usuario.uid)) return res.status(404).json({ error: 'Pedido no encontrado' });
    sinCache(res).json({ order: p });
  }));
  // Comprobante: el dueño (o un admin) adjunta la foto ya subida a Firebase Storage
  r.patch('/pedidos/:id/comprobante', sesion(async (req, res) => {
    const p = ID_RE.test(req.params.id) ? await leerPedido(req.params.id) : null;
    if (!p || (!req.usuario.admin && p.userId !== req.usuario.uid)) return res.status(404).json({ error: 'Pedido no encontrado' });
    const url = String(req.body?.paymentProofUrl || '');
    if (!PROOF_RE.test(url)) return res.status(400).json({ error: 'Comprobante no válido' });
    const nuevo = { ...p, paymentProofUrl: url, paymentProofAt: recorta(req.body?.paymentProofAt || new Date().toISOString(), 64) };
    await guardarPedido(nuevo);
    sinCache(res).json({ order: nuevo });
  }));

  r.post('/reservas', conDb(async (req, res) => {
    // Reservar no exige sesión; si hay sesión queda a nombre de ella
    const u = await verificar(req);
    const reserva = soloCampos(req.body, CAMPOS_RESERVA);
    if (u && !u.admin) reserva.userId = u.uid;
    if (!u) delete reserva.userId;
    if (!reservaValida(reserva)) return res.status(400).json({ error: 'Reserva no válida' });
    const [rows] = await db().query('SELECT id FROM reservas WHERE id = ?', [reserva.id]);
    if (rows[0]) return res.status(409).json({ error: 'Esa reserva ya existe' });
    await guardarReserva(reserva);
    sinCache(res).status(201).json({ reservation: reserva });
  }));

  // ---------- administración
  r.get('/admin/sesion', sesion(async (req, res) => sinCache(res).json({ admin: req.usuario.admin })));

  r.get('/admin/productos', soloAdmin(async (_req, res) => {
    const [rows] = await db().query('SELECT datos FROM productos');
    sinCache(res).json({ products: rows.map((x) => parse(x.datos, null)).filter(Boolean) });
  }));
  r.put('/admin/productos/:id', soloAdmin(async (req, res) => {
    const p = req.body;
    if (!productoValido(p) || p.id !== req.params.id) return res.status(400).json({ error: 'Producto no válido' });
    await guardarProducto(p);
    sinCache(res).json({ ok: true });
  }));
  r.post('/admin/productos/lote', soloAdmin(async (req, res) => {
    const lista = Array.isArray(req.body?.products) ? req.body.products : null;
    if (!lista || lista.length > 500) return res.status(400).json({ error: 'Envía hasta 500 productos por lote' });
    const malo = lista.find((p) => !productoValido(p));
    if (malo) return res.status(400).json({ error: `Producto no válido: ${String(malo?.id ?? '').slice(0, 60)}` });
    const conn = await db().getConnection();
    try {
      await conn.beginTransaction();
      for (const p of lista) {
        await conn.query('INSERT INTO productos (id, datos) VALUES (?, ?) ON DUPLICATE KEY UPDATE datos = VALUES(datos)', [p.id, JSON.stringify(p)]);
      }
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
    sinCache(res).json({ ok: true, saved: lista.length });
  }));
  r.delete('/admin/productos/:id', soloAdmin(async (req, res) => {
    if (!ID_RE.test(req.params.id)) return res.status(400).json({ error: 'Id no válido' });
    await db().query('DELETE FROM productos WHERE id = ?', [req.params.id]);
    sinCache(res).json({ ok: true });
  }));

  // Publicar el catálogo que ve la tienda (lista completa, en el orden del admin)
  r.get('/admin/catalogo/firma', soloAdmin(async (_req, res) => {
    const c = await leerAjuste('catalogo');
    sinCache(res).json({ hash: c?.hash ?? null, count: c?.products?.length ?? 0, updatedAt: c?.updatedAt ?? null });
  }));
  r.put('/admin/catalogo', soloAdmin(async (req, res) => {
    const products = Array.isArray(req.body?.products) ? req.body.products : null;
    const hash = recorta(req.body?.hash, 64);
    if (!products || products.length > 5000 || !products.every(productoValido)) {
      return res.status(400).json({ error: 'Catálogo no válido' });
    }
    const updatedAt = new Date().toISOString();
    await guardarAjuste('catalogo', { products, hash, updatedAt });
    catalogoCache = null;
    sinCache(res).json({ parts: 1, hashes: [hash], count: products.length, updatedAt });
  }));

  r.put('/admin/ajustes/tienda', soloAdmin(async (req, res) => {
    const s = req.body;
    if (!settingsValidos(s)) return res.status(400).json({ error: 'Ajustes no válidos' });
    const limpio = {
      freeShippingThresholdCop: s.freeShippingThresholdCop,
      promoCode: s.promoCode,
      promoDiscountPercent: s.promoDiscountPercent,
      topAnnouncement: s.topAnnouncement,
    };
    await guardarAjuste('tienda', limpio);
    sinCache(res).json({ settings: limpio });
  }));
  r.put('/admin/integraciones/meta', soloAdmin(async (req, res) => {
    const pixelId = String(req.body?.pixelId ?? '').replace(/\D/g, '').slice(0, 20);
    const domainVerification = String(req.body?.domainVerification ?? '').trim();
    if (!/^[A-Za-z0-9_-]{0,64}$/.test(domainVerification)) return res.status(400).json({ error: 'Código de verificación no válido' });
    const meta = {
      pixelId,
      enabled: Boolean(req.body?.enabled),
      domainVerification,
      updatedAt: new Date().toISOString(),
      updatedBy: req.usuario.email.slice(0, 120),
    };
    await guardarAjuste('meta', meta);
    sinCache(res).json({ meta });
  }));

  // Pedidos (admin): páginas del más nuevo al más antiguo
  r.get('/admin/pedidos', soloAdmin(async (req, res) => {
    const lim = Math.min(Math.max(Number(req.query.limit) || 5, 1), 200);
    const antesTs = Number(req.query.antesTs);
    const antesId = String(req.query.antesId || '');
    const [rows] =
      Number.isFinite(antesTs) && req.query.antesTs !== undefined
        ? await db().query(
            'SELECT datos FROM pedidos WHERE (created_ts < ? OR (created_ts = ? AND id < ?)) ORDER BY created_ts DESC, id DESC LIMIT ?',
            [antesTs, antesTs, antesId, lim]
          )
        : await db().query('SELECT datos FROM pedidos ORDER BY created_ts DESC, id DESC LIMIT ?', [lim]);
    sinCache(res).json({ orders: rows.map(filaPedido) });
  }));
  r.get('/admin/pedidos/resumen', soloAdmin(async (_req, res) => {
    const [[t]] = await db().query(
      `SELECT COUNT(*) AS total,
        SUM(status <> 'Cancelado') AS validos,
        COALESCE(SUM(CASE WHEN status <> 'Cancelado' THEN total_cop ELSE 0 END), 0) AS ventas,
        SUM(status NOT IN ('Entregado', 'Cancelado')) AS pendientes
       FROM pedidos`
    );
    sinCache(res).json({
      total: Number(t.total) || 0,
      validCount: Number(t.validos) || 0,
      revenue: Number(t.ventas) || 0,
      pending: Number(t.pendientes) || 0,
    });
  }));
  r.patch('/admin/pedidos/:id', soloAdmin(async (req, res) => {
    const p = ID_RE.test(req.params.id) ? await leerPedido(req.params.id) : null;
    if (!p) return res.status(404).json({ error: 'Pedido no encontrado' });
    const cambios = soloCampos(req.body, ['status', 'address', 'city', 'paymentProofUrl', 'paymentProofAt', 'createdTs']);
    const nuevo = { ...p, ...cambios };
    if (!pedidoValido(nuevo)) return res.status(400).json({ error: 'Cambio no válido' });
    await guardarPedido(nuevo);
    sinCache(res).json({ order: nuevo });
  }));
  r.delete('/admin/pedidos/:id', soloAdmin(async (req, res) => {
    if (!ID_RE.test(req.params.id)) return res.status(400).json({ error: 'Id no válido' });
    await db().query('DELETE FROM pedidos WHERE id = ?', [req.params.id]);
    sinCache(res).json({ ok: true });
  }));

  r.get('/admin/reservas', soloAdmin(async (_req, res) => {
    const [rows] = await db().query('SELECT datos FROM reservas LIMIT 2000');
    sinCache(res).json({ reservations: rows.map((x) => parse(x.datos, {})) });
  }));
  r.patch('/admin/reservas/:id', soloAdmin(async (req, res) => {
    const [rows] = ID_RE.test(req.params.id) ? await db().query('SELECT datos FROM reservas WHERE id = ?', [req.params.id]) : [[]];
    if (!rows[0]) return res.status(404).json({ error: 'Reserva no encontrada' });
    const status = req.body?.status;
    if (!RESERVATION_STATUS.includes(status)) return res.status(400).json({ error: 'Estado no válido' });
    const nueva = { ...parse(rows[0].datos, {}), status };
    await guardarReserva(nueva);
    sinCache(res).json({ reservation: nueva });
  }));
  r.delete('/admin/reservas/:id', soloAdmin(async (req, res) => {
    if (!ID_RE.test(req.params.id)) return res.status(400).json({ error: 'Id no válido' });
    await db().query('DELETE FROM reservas WHERE id = ?', [req.params.id]);
    sinCache(res).json({ ok: true });
  }));

  // ---------- copia desde Firebase (una sola vez): el admin lee Firestore en su navegador y lo envía aquí
  r.get('/admin/migracion/estado', soloAdmin(async (_req, res) => {
    const cuenta = async (t) => Number((await db().query(`SELECT COUNT(*) AS n FROM ${t}`))[0][0].n);
    sinCache(res).json({
      productos: await cuenta('productos'),
      pedidos: await cuenta('pedidos'),
      reservas: await cuenta('reservas'),
      clientes: await cuenta('clientes'),
      catalogo: Boolean(await leerAjuste('catalogo')),
    });
  }));
  r.post('/admin/migracion', soloAdmin(async (req, res) => {
    const { tipo, items } = req.body || {};
    if (!Array.isArray(items) || items.length > 500) return res.status(400).json({ error: 'Envía hasta 500 registros por vez' });
    let guardados = 0;
    let omitidos = 0;
    for (const it of items) {
      if (!it || typeof it !== 'object') { omitidos++; continue; }
      if (tipo === 'productos') {
        if (!ID_RE.test(it.id)) { omitidos++; continue; }
        await guardarProducto(it);
      } else if (tipo === 'pedidos') {
        if (!ID_RE.test(it.id)) { omitidos++; continue; }
        await guardarPedido({ ...it, createdTs: Number(it.createdTs) || Date.parse(it.createdAt) || 0 });
      } else if (tipo === 'reservas') {
        if (!ID_RE.test(it.id)) { omitidos++; continue; }
        await guardarReserva(it);
      } else if (tipo === 'clientes') {
        if (!ID_RE.test(it.uid)) { omitidos++; continue; }
        await db().query('INSERT INTO clientes (uid, datos) VALUES (?, ?) ON DUPLICATE KEY UPDATE datos = VALUES(datos)', [it.uid, JSON.stringify(it)]);
      } else if (tipo === 'ajustes') {
        if (!['tienda', 'meta', 'catalogo'].includes(it.clave)) { omitidos++; continue; }
        await guardarAjuste(it.clave, it.valor);
        if (it.clave === 'catalogo') catalogoCache = null;
      } else {
        return res.status(400).json({ error: 'Tipo no válido' });
      }
      guardados++;
    }
    sinCache(res).json({ guardados, omitidos });
  }));

  return r;
}
