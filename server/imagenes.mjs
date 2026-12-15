// Fotos de productos y comprobantes en img.linnk.pro (reemplaza a Firebase Storage).
// - Las fotos llegan ya comprimidas desde el navegador (WebP) y aquí se envían a upload.php de img.linnk.pro.
// - La tabla "imagenes" lleva la lista (para el gestor de imágenes del panel).
// - "Mudar fotos": copia las fotos que siguen en Firebase Storage a img.linnk.pro y cambia los enlaces
//   en productos, catálogo y pedidos. Se hace por tandas para no pasar el tiempo límite del servidor.
//
// Variables de entorno: IMG_API_KEY (clave de la tienda en upload.php), IMG_UPLOAD_URL (opcional)
import crypto from 'node:crypto';
import express from 'express';
import { olvidarCatalogo } from './datos.mjs';

const IMG_HOST = 'img.linnk.pro';
const IMG_UPLOAD_URL = () => process.env.IMG_UPLOAD_URL || `https://${IMG_HOST}/upload.php`;
const IMG_API_KEY = () => process.env.IMG_API_KEY || '';
const TIPOS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif' };
const MAX_BYTES = 6 * 1024 * 1024;
const FIREBASE_RE = /https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/[^"'\s)]+/g;

export const esUrlImgHost = (u) => {
  try {
    return new URL(u).host === IMG_HOST;
  } catch {
    return false;
  }
};
const rutaDeUrl = (u) => new URL(u).pathname.replace(/^\/+/, '');

export async function crearTablasImagenes(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS imagenes (
    ruta VARCHAR(255) NOT NULL PRIMARY KEY,
    url VARCHAR(600) NOT NULL,
    bytes INT NOT NULL DEFAULT 0,
    tipo VARCHAR(40) NOT NULL DEFAULT '',
    nombre VARCHAR(160) NOT NULL DEFAULT '',
    actualizado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  // Equivalencias Firebase → img.linnk.pro (para no subir dos veces la misma foto)
  await db.query(`CREATE TABLE IF NOT EXISTS fotos_mudadas (
    origen_hash CHAR(64) NOT NULL PRIMARY KEY,
    origen TEXT NOT NULL,
    destino VARCHAR(600) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

/** Sube una o varias imágenes a img.linnk.pro. archivos: [{ buffer, tipo, nombre }] → [url] */
export async function subirAImgHost(archivos) {
  if (!IMG_API_KEY()) {
    const e = new Error('Falta IMG_API_KEY en el servidor');
    e.status = 503;
    throw e;
  }
  const form = new FormData();
  for (const a of archivos) {
    const ext = TIPOS[a.tipo] || 'jpg';
    const base = String(a.nombre || 'foto').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'foto';
    form.append('imagen[]', new Blob([a.buffer], { type: a.tipo }), `${base}.${ext}`);
  }
  const r = await fetch(IMG_UPLOAD_URL(), {
    method: 'POST',
    headers: { 'X-API-Key': IMG_API_KEY() },
    body: form,
    signal: AbortSignal.timeout(90_000),
  });
  let data = null;
  try {
    data = await r.json();
  } catch {
    data = null;
  }
  if (!r.ok || !data?.ok) {
    const e = new Error(data?.error || `El servidor de imágenes respondió ${r.status}`);
    e.status = 502;
    throw e;
  }
  return Array.isArray(data.urls) ? data.urls : data.url ? [data.url] : [];
}

const crudo = express.raw({ type: (req) => String(req.headers['content-type'] || '').startsWith('image/'), limit: MAX_BYTES });

function archivoDe(req) {
  const tipo = String(req.headers['content-type'] || '').split(';')[0].trim();
  if (!TIPOS[tipo]) return { error: 'Formato no permitido (usa JPG, PNG o WebP)' };
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) return { error: 'No llegó la imagen' };
  if (req.body.length > MAX_BYTES) return { error: 'La imagen supera 6 MB' };
  return { buffer: req.body, tipo, nombre: String(req.query.nombre || 'foto').slice(0, 80) };
}

export function rutasImagenes({ db, verificar }) {
  const r = express.Router();
  const conErrores = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (e) {
      console.error(`[imagenes ${req.method} ${req.path}]`, e?.message);
      if (!res.headersSent) res.status(e?.status || 500).json({ error: e?.status ? e.message : 'Error del servidor' });
    }
  };
  const soloAdmin = (fn) =>
    conErrores(async (req, res) => {
      const u = await verificar(req);
      if (!u) return res.status(401).json({ error: 'Inicia sesión' });
      if (!u.admin) return res.status(403).json({ error: 'Solo administradores' });
      req.usuario = u;
      return fn(req, res);
    });
  const registrar = async (url, bytes, tipo, nombre) => {
    await db().query(
      'INSERT INTO imagenes (ruta, url, bytes, tipo, nombre) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE url = VALUES(url), bytes = VALUES(bytes), tipo = VALUES(tipo)',
      [rutaDeUrl(url), url, bytes, tipo, String(nombre).slice(0, 160)]
    );
  };

  // Reemplaza una URL por otra en todos los datos que la usan (productos, catálogo publicado y pedidos)
  async function cambiarEnlaces(mapa) {
    if (!mapa.size) return 0;
    const cambiar = (texto) => {
      let t = texto;
      for (const [viejo, nuevo] of mapa) t = t.split(JSON.stringify(viejo).slice(1, -1)).join(JSON.stringify(nuevo).slice(1, -1));
      return t;
    };
    let n = 0;
    for (const [tabla, clave, col] of [
      ['productos', 'id', 'datos'],
      ['pedidos', 'id', 'datos'],
      ['ajustes', 'clave', 'valor'],
    ]) {
      for (const viejo of mapa.keys()) {
        const [rows] = await db().query(`SELECT ${clave} AS k, ${col} AS v FROM ${tabla} WHERE ${col} LIKE ?`, [
          `%${JSON.stringify(viejo).slice(1, -1).replace(/[%_\\]/g, (c) => '\\' + c)}%`,
        ]);
        for (const row of rows) {
          const nuevo = cambiar(row.v);
          if (nuevo !== row.v) {
            await db().query(`UPDATE ${tabla} SET ${col} = ? WHERE ${clave} = ?`, [nuevo, row.k]);
            if (tabla === 'ajustes' && row.k === 'catalogo') olvidarCatalogo();
            n++;
          }
        }
      }
    }
    return n;
  }

  // ---------- panel: subir, listar, ver datos, borrar de la lista, reemplazar
  r.post('/admin/imagenes', crudo, soloAdmin(async (req, res) => {
    const a = archivoDe(req);
    if (a.error) return res.status(400).json({ error: a.error });
    const [url] = await subirAImgHost([a]);
    await registrar(url, a.buffer.length, a.tipo, a.nombre);
    res.json({ url, path: rutaDeUrl(url) });
  }));
  r.get('/admin/imagenes', soloAdmin(async (_req, res) => {
    const [rows] = await db().query('SELECT ruta, url, bytes, tipo, nombre, actualizado FROM imagenes ORDER BY actualizado DESC LIMIT 5000');
    res.set('Cache-Control', 'no-store').json({ imagenes: rows });
  }));
  r.get('/admin/imagenes/info', soloAdmin(async (req, res) => {
    const [rows] = await db().query('SELECT ruta, url, bytes, tipo, actualizado FROM imagenes WHERE ruta = ?', [String(req.query.ruta || '')]);
    if (rows[0]) return res.json(rows[0]);
    // Foto no registrada (por ejemplo, subida antes): se pregunta su peso al servidor de imágenes
    const ruta = String(req.query.ruta || '');
    if (!/^[A-Za-z0-9_\-/.]{3,250}$/.test(ruta) || ruta.includes('..')) return res.status(400).json({ error: 'Ruta no válida' });
    const h = await fetch(`https://${IMG_HOST}/${ruta}`, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
    if (!h.ok) return res.status(404).json({ error: 'No existe' });
    res.json({ ruta, url: `https://${IMG_HOST}/${ruta}`, bytes: Number(h.headers.get('content-length')) || 0, tipo: h.headers.get('content-type') || '', actualizado: h.headers.get('last-modified') || '' });
  }));
  r.delete('/admin/imagenes', soloAdmin(async (req, res) => {
    await db().query('DELETE FROM imagenes WHERE ruta = ?', [String(req.query.ruta || '')]);
    res.json({ ok: true });
  }));
  // Reemplazar (p. ej. por una versión más liviana): sube la nueva y cambia el enlace donde se use
  r.post('/admin/imagenes/reemplazar', crudo, soloAdmin(async (req, res) => {
    const vieja = String(req.query.url || '');
    if (!/^https:\/\//.test(vieja)) return res.status(400).json({ error: 'Falta la foto a reemplazar' });
    const a = archivoDe(req);
    if (a.error) return res.status(400).json({ error: a.error });
    const [url] = await subirAImgHost([a]);
    await registrar(url, a.buffer.length, a.tipo, a.nombre);
    if (esUrlImgHost(vieja)) await db().query('DELETE FROM imagenes WHERE ruta = ?', [rutaDeUrl(vieja)]);
    const cambiados = await cambiarEnlaces(new Map([[vieja, url]]));
    res.json({ url, path: rutaDeUrl(url), cambiados });
  }));

  // Descargar una foto para comprimirla en el navegador (img.linnk.pro no envía CORS)
  r.get('/admin/imagen', soloAdmin(async (req, res) => {
    const url = String(req.query.url || '');
    let u;
    try {
      u = new URL(url);
    } catch {
      return res.status(400).end();
    }
    if (u.protocol !== 'https:' || (u.host !== IMG_HOST && u.host !== 'firebasestorage.googleapis.com')) return res.status(400).end();
    const r2 = await fetch(u, { signal: AbortSignal.timeout(30000) });
    const tipo = r2.headers.get('content-type') || '';
    if (!r2.ok || !/^image\//.test(tipo)) return res.status(502).end();
    const buf = Buffer.from(await r2.arrayBuffer());
    if (buf.length > 20 * 1024 * 1024) return res.status(413).end();
    res.set({ 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).send(buf);
  }));

  // ---------- comprobante de pago: el dueño del pedido (o un admin) sube la foto
  r.post('/pedidos/:id/comprobante-foto', crudo, conErrores(async (req, res) => {
    const u = await verificar(req);
    if (!u) return res.status(401).json({ error: 'Inicia sesión para subir el comprobante' });
    const id = String(req.params.id);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return res.status(400).json({ error: 'Pedido no válido' });
    const [rows] = await db().query('SELECT datos FROM pedidos WHERE id = ?', [id]);
    const p = rows[0] ? JSON.parse(rows[0].datos) : null;
    if (!p || (!u.admin && p.userId !== u.uid)) return res.status(404).json({ error: 'Pedido no encontrado' });
    const a = archivoDe(req);
    if (a.error) return res.status(400).json({ error: a.error });
    if (a.buffer.length > 3 * 1024 * 1024) return res.status(413).json({ error: 'La imagen es demasiado pesada (máximo 3 MB).' });
    const [url] = await subirAImgHost([{ ...a, nombre: `comprobante-${id}` }]);
    const paymentProofAt = new Date().toISOString();
    const nuevo = { ...p, paymentProofUrl: url, paymentProofAt };
    await db().query('UPDATE pedidos SET datos = ? WHERE id = ?', [JSON.stringify(nuevo), id]);
    res.set('Cache-Control', 'no-store').json({ url, uploadedAt: paymentProofAt, order: nuevo });
  }));

  // ---------- mudanza de fotos desde Firebase Storage (por tandas)
  async function urlsFirebase() {
    const set = new Set();
    for (const [tabla, col] of [['productos', 'datos'], ['pedidos', 'datos'], ['ajustes', 'valor']]) {
      const [rows] = await db().query(`SELECT ${col} AS v FROM ${tabla} WHERE ${col} LIKE '%firebasestorage.googleapis.com%'`);
      for (const row of rows) {
        for (const m of String(row.v).matchAll(FIREBASE_RE)) {
          // En JSON las "/" pueden venir escapadas y el final puede traer \" o \\
          set.add(m[0].replace(/\\\//g, '/').replace(/\\+$/, ''));
        }
      }
    }
    return [...set];
  }
  r.get('/admin/fotos/mudanza', soloAdmin(async (_req, res) => {
    const pendientes = await urlsFirebase();
    const [[h]] = await db().query('SELECT COUNT(*) AS n FROM fotos_mudadas');
    res.set('Cache-Control', 'no-store').json({ pendientes: pendientes.length, mudadas: Number(h.n) || 0 });
  }));
  r.post('/admin/fotos/mudanza', soloAdmin(async (req, res) => {
    const limite = Math.min(Math.max(Number(req.body?.limite) || 10, 1), 10);
    const todas = await urlsFirebase();
    const mapa = new Map();
    const fallidas = [];
    // 1) las que ya se subieron antes solo necesitan el cambio de enlace
    for (const origen of todas) {
      const [rows] = await db().query('SELECT destino FROM fotos_mudadas WHERE origen_hash = ?', [crypto.createHash('sha256').update(origen).digest('hex')]);
      if (rows[0]) mapa.set(origen, rows[0].destino);
    }
    // 2) descargar de Firebase y subir a img.linnk.pro
    const nuevas = todas.filter((u) => !mapa.has(u)).slice(0, limite);
    const archivos = [];
    for (const origen of nuevas) {
      try {
        const r2 = await fetch(origen, { signal: AbortSignal.timeout(30000) });
        const tipo = (r2.headers.get('content-type') || '').split(';')[0];
        if (!r2.ok || !TIPOS[tipo]) throw new Error(`HTTP ${r2.status} ${tipo}`);
        const buffer = Buffer.from(await r2.arrayBuffer());
        if (buffer.length > 8 * 1024 * 1024) throw new Error('muy pesada');
        let nombre = 'foto';
        try {
          nombre = decodeURIComponent(new URL(origen).pathname.split('/o/')[1] || '').split('/').pop().replace(/\.[a-z0-9]+$/i, '');
        } catch {
          /* nombre por defecto */
        }
        archivos.push({ origen, buffer, tipo, nombre });
      } catch (e) {
        fallidas.push({ url: origen, error: String(e?.message || e).slice(0, 120) });
      }
    }
    if (archivos.length) {
      const urls = await subirAImgHost(archivos);
      for (let i = 0; i < archivos.length && i < urls.length; i++) {
        const a = archivos[i];
        mapa.set(a.origen, urls[i]);
        await db().query('INSERT IGNORE INTO fotos_mudadas (origen_hash, origen, destino) VALUES (?, ?, ?)', [
          crypto.createHash('sha256').update(a.origen).digest('hex'),
          a.origen,
          urls[i],
        ]);
        await registrar(urls[i], a.buffer.length, a.tipo, a.nombre);
      }
    }
    const cambiados = await cambiarEnlaces(mapa);
    // Las que fallan se marcan como "sin foto" para no reintentar para siempre: se dejan igual y se informan
    const restantes = (await urlsFirebase()).length;
    res.set('Cache-Control', 'no-store').json({ subidas: archivos.length, cambiados, fallidas, restantes });
  }));

  return r;
}
