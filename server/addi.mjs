// Pago en cuotas con Addi, hecho por el servidor Node (que sí recibe las variables de Hostinger).
// PHP ya no ve las credenciales en la estructura Express; solo envía el correo de aviso.
//
// Variables de entorno: ADDI_CLIENT_ID, ADDI_CLIENT_SECRET (o DDI_CLIENT_SECRET),
//   ADDI_ENVIRONMENT (production | staging), ADDI_NOTIFY_USER y ADDI_NOTIFY_PASS (opcionales,
//   las credenciales de notificación del portal de Addi). ADDI_AUTH_URL / ADDI_API_URL solo para pruebas.
import crypto from 'node:crypto';
import express from 'express';
import { db, dbConfigurada, leerPedido, productosParaPagos } from './datos.mjs';

const TIENDA = 'https://worldtenniscali.com';
const LOGO = `${TIENDA}/og-image.jpg`;
const env = (...nombres) => {
  for (const n of nombres) {
    const v = String(process.env[n] || '').trim();
    if (v) return v;
  }
  return '';
};
const cfg = () => ({
  clientId: env('ADDI_CLIENT_ID'),
  clientSecret: env('ADDI_CLIENT_SECRET', 'DDI_CLIENT_SECRET'),
  produccion: env('ADDI_ENVIRONMENT') !== 'staging',
  notifyUser: env('ADDI_NOTIFY_USER'),
  notifyPass: env('ADDI_NOTIFY_PASS'),
});
export const addiConfigurado = () => Boolean(cfg().clientId && cfg().clientSecret);

const PEDIDO_RE = /^CS-\d{5}$/;
const dinero = (n) => (Math.round(Number(n) || 0)).toFixed(1);
const recorta = (v, n) => String(v ?? '').trim().slice(0, n);
const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '');

export async function crearTablasAddi(d) {
  await d.query(`CREATE TABLE IF NOT EXISTS addi_solicitudes (
    order_id VARCHAR(32) NOT NULL PRIMARY KEY,
    addi_order_id VARCHAR(64) NOT NULL,
    estado VARCHAR(32) NOT NULL DEFAULT 'CREATED',
    monto_aprobado BIGINT NOT NULL DEFAULT 0,
    total BIGINT NOT NULL DEFAULT 0,
    resumen MEDIUMTEXT NOT NULL,
    aviso TINYINT NOT NULL DEFAULT 0,
    creado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

async function tokenAddi() {
  const c = cfg();
  const r = await fetch(env('ADDI_AUTH_URL') || (c.produccion ? 'https://auth.addi.com/oauth/token' : 'https://auth.addi-staging.com/oauth/token'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audience: c.produccion ? 'https://api.addi.com' : 'https://api.staging.addi.com',
      grant_type: 'client_credentials',
      client_id: c.clientId,
      client_secret: c.clientSecret,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw Object.assign(new Error(`Addi rechazó las credenciales (HTTP ${r.status}).`), { status: 502 });
  return j.access_token;
}

/** Pide a PHP que envíe el correo "Addi aprobado" (PHP confirma con /api/addi/aviso antes de enviar). */
async function avisarAprobado(orderId) {
  try {
    const r = await fetch(process.env.CORREO_ADDI_URL || `${TIENDA}/api/notify/addi.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!r.ok) console.error('[addi] El correo de aprobación no salió:', r.status, (await r.text()).slice(0, 200));
  } catch (e) {
    console.error('[addi] No se pudo pedir el correo de aprobación:', e?.message);
  }
}

export function rutasAddi() {
  const r = express.Router();
  const conErrores = (fn) => async (req, res) => {
    if (!dbConfigurada()) return res.status(503).json({ error: 'La base de datos no está configurada' });
    try {
      await fn(req, res);
    } catch (e) {
      console.error(`[addi ${req.method} ${req.originalUrl}]`, e?.message);
      if (!res.headersSent) res.status(e?.status || 502).json({ error: e?.message || 'Error con Addi' });
    }
  };

  // ---------- crear la solicitud de crédito y devolver la URL de Addi
  r.post('/crear', conErrores(async (req, res) => {
    if (!addiConfigurado()) {
      return res.status(503).json({ error: 'Addi no está configurado en el servidor: faltan ADDI_CLIENT_ID y ADDI_CLIENT_SECRET.' });
    }
    const b = req.body || {};
    const orderId = String(b.orderId || '');
    if (!PEDIDO_RE.test(orderId)) return res.status(400).json({ error: 'Pedido inválido' });
    const c = b.client && typeof b.client === 'object' ? b.client : {};
    const idNumber = soloDigitos(c.idNumber);
    let cellphone = soloDigitos(c.cellphone);
    const email = recorta(c.email, 160);
    const firstName = recorta(c.firstName, 60);
    const lastName = recorta(c.lastName, 60) || firstName;
    const address = recorta(c.address, 120);
    const city = recorta(c.city, 60);
    if (idNumber.length < 5 || idNumber.length > 15) return res.status(400).json({ error: 'Cédula inválida' });
    if (cellphone.length > 10 && cellphone.startsWith('57')) cellphone = cellphone.slice(-10);
    if (cellphone.length < 10) return res.status(400).json({ error: 'Celular inválido' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Correo inválido' });
    if (!firstName || !address || !city) return res.status(400).json({ error: 'Faltan datos del cliente' });

    // El pedido debe existir en la tienda (se guarda antes de ir a Addi)
    const pedido = await leerPedido(orderId);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });

    // Precios reales del catálogo, no los que manda el navegador
    const catalogo = new Map((await productosParaPagos()).map((p) => [p.id, p]));
    const items = [];
    const resumenItems = [];
    let total = 0;
    for (const it of Array.isArray(b.items) ? b.items : []) {
      const p = catalogo.get(String(it?.id || ''));
      const qty = Math.max(1, Math.min(10, Number(it?.quantity) || 1));
      if (!p) return res.status(409).json({ error: 'Un producto del pedido ya no está disponible.' });
      const precio = Math.round(Number(p.priceCop) || 0);
      if (precio <= 0) return res.status(409).json({ error: 'Producto sin precio' });
      const talla = recorta(it?.size, 20);
      const foto = String(p.thumbnail || p.image || '');
      total += precio * qty;
      items.push({
        sku: recorta(p.sku || p.id, 60),
        name: recorta(`${p.name}${talla ? ` · ${talla}` : ''}`, 120),
        quantity: String(qty),
        unitPrice: dinero(precio),
        tax: '0.0',
        pictureUrl: foto,
        category: 'sneakers',
        brand: String(p.brand || ''),
      });
      resumenItems.push({ name: p.name, brand: p.brand || '', size: talla, quantity: qty, unitPriceCop: precio, image: foto });
    }
    if (!items.length) return res.status(400).json({ error: 'El pedido está vacío' });

    // Addi exige un orderId distinto en cada intento
    const addiOrderId = `${orderId}-${Date.now().toString(36)}`;
    const dir = { lineOne: address, city, country: 'CO' };
    const payload = {
      orderId: addiOrderId,
      totalAmount: dinero(total),
      shippingAmount: '0.0',
      totalTaxesAmount: '0.0',
      currency: 'COP',
      items,
      client: {
        idType: 'CC', idNumber, firstName, lastName, email, cellphone, cellphoneCountryCode: '+57', address: dir,
      },
      shippingAddress: dir,
      billingAddress: dir,
      allyUrlRedirection: {
        logoUrl: LOGO,
        callbackUrl: `${TIENDA}/api/addi/notificacion`,
        redirectionUrl: `${TIENDA}/?addi=${encodeURIComponent(orderId)}`,
      },
    };

    const token = await tokenAddi();
    const api = env('ADDI_API_URL') || (cfg().produccion ? 'https://api.addi.com/v1/online-applications' : 'https://api.addi-staging.com/v1/online-applications');
    const ra = await fetch(api, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    });
    const location = ra.headers.get('location') || '';
    if (![301, 302, 303, 307].includes(ra.status) || !location) {
      const detalle = await ra.json().catch(() => null);
      console.error('[addi] No se creó la solicitud', ra.status, detalle?.message);
      return res.status(502).json({ error: 'Addi no pudo crear la solicitud.', addiStatus: ra.status, addiMessage: detalle?.message ?? null });
    }

    const resumen = {
      customerName: `${firstName} ${lastName !== firstName ? lastName : ''}`.trim(),
      phone: cellphone, email, address, city,
      deliveryMethod: pedido.deliveryMethod, paymentMethod: 'addi',
      items: resumenItems, subtotalCop: total, shippingCop: 0, totalCop: total,
      createdTs: Number(pedido.createdTs) || Date.now(),
    };
    await db().query(
      `INSERT INTO addi_solicitudes (order_id, addi_order_id, estado, total, resumen, aviso) VALUES (?, ?, 'CREATED', ?, ?, 0)
       ON DUPLICATE KEY UPDATE addi_order_id = VALUES(addi_order_id), estado = 'CREATED', monto_aprobado = 0,
         total = VALUES(total), resumen = VALUES(resumen), aviso = 0`,
      [orderId, addiOrderId, total, JSON.stringify(resumen)]
    );
    res.set('Cache-Control', 'no-store').json({ redirectUrl: location, totalAmount: total });
  }));

  // ---------- estado (para la tienda y el panel)
  r.get('/estado', conErrores(async (req, res) => {
    const orderId = String(req.query.orderId || '');
    if (!PEDIDO_RE.test(orderId)) return res.status(400).json({ error: 'Pedido inválido' });
    const [rows] = await db().query('SELECT estado, monto_aprobado, actualizado FROM addi_solicitudes WHERE order_id = ?', [orderId]);
    const f = rows[0];
    res.set('Cache-Control', 'no-store').json({
      orderId,
      status: f?.estado || 'UNKNOWN',
      approvedAmount: f ? Number(f.monto_aprobado) : null,
      updatedAt: f?.actualizado ?? null,
    });
  }));

  // ---------- Addi avisa aquí el resultado (APPROVED, REJECTED, DECLINED, ABANDONED…)
  r.post('/notificacion', conErrores(async (req, res) => {
    const c = cfg();
    if (c.notifyUser) {
      const h = String(req.headers.authorization || '');
      const [u, p] = h.toLowerCase().startsWith('basic ')
        ? Buffer.from(h.slice(6), 'base64').toString().split(':')
        : ['', ''];
      const igual = (a, b2) => {
        const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b2 ?? ''));
        return x.length === y.length && crypto.timingSafeEqual(x, y);
      };
      if (!igual(u, c.notifyUser) || !igual(p, c.notifyPass)) {
        res.set('WWW-Authenticate', 'Basic realm="addi"');
        return res.status(401).json({ error: 'No autorizado' });
      }
    }
    const raw = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body ?? {});
    const d = req.body || {};
    const eco = () => res.status(200).type('application/json').send(raw); // Addi exige el mismo cuerpo
    const m = /^(CS-\d{5})/.exec(String(d.orderId || ''));
    if (!m) return res.status(400).json({ error: 'Pedido desconocido' });
    const orderId = m[1];
    const [rows] = await db().query('SELECT addi_order_id, aviso FROM addi_solicitudes WHERE order_id = ?', [orderId]);
    // Solo se acepta el aviso de la última solicitud que creó la tienda
    if (!rows[0] || rows[0].addi_order_id !== String(d.orderId)) return eco();
    const estado = String(d.status || 'UNKNOWN').toUpperCase().slice(0, 32);
    await db().query('UPDATE addi_solicitudes SET estado = ?, monto_aprobado = ? WHERE order_id = ?', [
      estado,
      Math.round(Number(d.approvedAmount) || 0),
      orderId,
    ]);
    eco();
    if (estado === 'APPROVED' && !rows[0].aviso) void avisarAprobado(orderId);
  }));

  // ---------- lo llama notify/addi.php antes de enviar el correo: entrega el resumen una sola vez
  r.post('/aviso', conErrores(async (req, res) => {
    const orderId = String(req.body?.orderId || '');
    if (!PEDIDO_RE.test(orderId)) return res.status(400).json({ ok: false });
    const [u] = await db().query(
      "UPDATE addi_solicitudes SET aviso = 1 WHERE order_id = ? AND estado = 'APPROVED' AND aviso = 0",
      [orderId]
    );
    if (u.affectedRows !== 1) return res.status(403).json({ ok: false });
    const [rows] = await db().query('SELECT resumen, monto_aprobado FROM addi_solicitudes WHERE order_id = ?', [orderId]);
    res.set('Cache-Control', 'no-store').json({
      ok: true,
      order: JSON.parse(rows[0].resumen),
      approvedAmount: Number(rows[0].monto_aprobado) || 0,
    });
  }));

  return r;
}
