// Datos, cuentas y fotos de la tienda: todo en Hostinger (MySQL + img.linnk.pro), sin Firebase.
import { getProductImages } from '../utils/productImages';
import { api, sondear } from './apiDatos';
import {
  CustomerProfile,
  DropReservation,
  Order,
  OrderStatus,
  ReservationStatus,
  Sneaker,
  StoreSettings,
} from '../types/store';

export const ADMIN_BOOTSTRAP_EMAIL = 'alexxrealpee@gmail.com';
/** Correos con acceso de administrador (mantener igual en firestore.rules, storage.rules y server.ts). */
export const ADMIN_EMAILS: readonly string[] = [
  'alexxrealpee@gmail.com',
  'worldtenniscolombia@gmail.com',
  'toroluis0423@gmail.com',
];
export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
/** Servidor de fotos de la tienda (img.linnk.pro, en Hostinger). */
export const IMG_HOST = 'img.linnk.pro';
// Nombres que muestra el panel donde antes decía "Firebase"
export const firebaseProjectId = 'MySQL · Hostinger';
export const firebaseStorageBucketUrl = IMG_HOST;

// ===================== Cuentas (correo y contraseña, invitados) =====================

/** Usuario de la sesión (misma forma que usaba la tienda con Firebase). */
export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  admin?: boolean;
}

type Oyente = (u: User | null) => void;
const oyentes = new Set<Oyente>();
let usuarioActual: User | null = null;
let sesionLista = false;

/** Objeto "auth" con la sesión actual (compatibilidad con el código existente). */
export const auth = {
  get currentUser(): User | null {
    return usuarioActual;
  },
};

function fijarUsuario(u: User | null) {
  usuarioActual = u;
  sesionLista = true;
  oyentes.forEach((f) => f(u));
}

async function cargarSesion() {
  try {
    const r = await api<{ user: User | null }>('/cuenta/sesion');
    fijarUsuario(r.data?.user ?? null);
  } catch {
    fijarUsuario(null);
  }
}
if (typeof window !== 'undefined') void cargarSesion();

/** Avisa cada vez que cambia la sesión (también una vez al empezar). */
export function onAuthStateChanged(_auth: unknown, cb: Oyente): () => void {
  oyentes.add(cb);
  if (sesionLista) cb(usuarioActual);
  return () => {
    oyentes.delete(cb);
  };
}

async function cuenta(ruta: string, body: unknown): Promise<User> {
  const r = await api<{ user: User }>(`/cuenta/${ruta}`, { method: 'POST', body });
  const u = r.data?.user ?? null;
  fijarUsuario(u);
  if (!u) throw new Error('No se pudo iniciar sesión');
  return u;
}

export function formatFirebaseAuthError(err: unknown): {
  message: string;
  needsConsoleSetup: boolean;
  currentHost: string;
  needsPassword?: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const limpio = raw.replace(/^permission-denied:\s*/, '');
  return {
    message: limpio || 'No se pudo completar el acceso.',
    needsConsoleSetup: false,
    currentHost,
    needsPassword: /Crear o recuperar contraseña/.test(limpio),
  };
}

export async function testFirestoreConnection(): Promise<{
  connected: boolean;
  errorMessage?: string;
}> {
  try {
    const r = await api<{ ok: boolean }>('/estado', { sinSesion: true });
    return { connected: Boolean(r.data?.ok) };
  } catch (error) {
    return { connected: false, errorMessage: error instanceof Error ? error.message : String(error) };
  }
}

export async function verifyFirestoreProductsAccess(): Promise<{
  ok: boolean;
  permissionDenied: boolean;
  count: number;
  message?: string;
}> {
  try {
    const r = await api<{ productos: number }>('/estado', { sinSesion: true });
    return { ok: true, permissionDenied: false, count: Number(r.data?.productos) || 0 };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, permissionDenied: message.includes('permission'), count: 0, message };
  }
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  return Boolean(user && !user.isAnonymous && user.admin);
}

/** Ya no hace falta (el servidor revisa el correo en cada petición). */
export async function ensureAdminRecordInFirestore(_user: User): Promise<void> {}

export async function signInAdminWithEmail(email: string, password: string) {
  return { user: await cuenta('entrar', { email: email.trim(), password }) };
}

/** Los administradores crean su contraseña con el enlace por correo (no se registran directo). */
export async function registerAdminWithEmail(email: string, _password: string, _displayName?: string) {
  await sendPasswordLink(email);
  throw new Error('Te enviamos un enlace a tu correo para crear la contraseña del panel.');
}

export async function signInCustomerWithEmail(email: string, password: string) {
  return { user: await cuenta('entrar', { email: email.trim(), password }) };
}

export async function registerCustomerWithEmail(input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  city?: string;
  address?: string;
  preferredColSize?: string;
}): Promise<{ user: User; profile: CustomerProfile }> {
  const cleanEmail = input.email.trim().slice(0, 160);
  const cleanName = input.fullName.trim().slice(0, 160);
  const user = await cuenta('registro', { fullName: cleanName, email: cleanEmail, password: input.password });
  const profile: CustomerProfile = {
    uid: user.uid,
    fullName: cleanName,
    email: cleanEmail,
    phone: (input.phone ?? '').trim().slice(0, 40),
    city: (input.city ?? 'Cali').trim().slice(0, 80),
    address: (input.address ?? '').trim().slice(0, 240),
    preferredColSize: (input.preferredColSize ?? '41').trim().slice(0, 16),
    role: 'customer',
    createdAt: new Date().toISOString(),
  };
  try {
    await saveCustomerProfileToFirestore(profile);
  } catch {
    // El perfil se puede completar después
  }
  return { user, profile };
}

/** Envía el enlace para crear o recuperar la contraseña. */
export async function sendPasswordLink(email: string): Promise<void> {
  await api('/cuenta/olvido', { method: 'POST', body: { email: email.trim() } });
}

/** Guarda la contraseña nueva con el código del enlace y deja la sesión iniciada. */
export async function setNewPassword(token: string, password: string): Promise<User> {
  return cuenta('nueva-clave', { token, password });
}

/**
 * Comprar sin registrarse: si no hay sesión se crea una de invitado.
 * Con ella el cliente puede subir su comprobante y ver "Mis pedidos" en este dispositivo.
 */
export async function ensureCheckoutUser(): Promise<string> {
  if (usuarioActual) return usuarioActual.uid;
  return (await cuenta('invitado', {})).uid;
}

/** Ya no hay ingreso con Google. */
export async function signInWithGooglePopup(): Promise<never> {
  throw new Error('El ingreso con Google ya no está disponible: entra con tu correo y contraseña.');
}

/** El correo se confirma con el enlace; no hace falta un correo de verificación aparte. */
export async function sendAdminVerificationEmail(_user: User): Promise<void> {}

export async function signOutFirebase() {
  try {
    await api('/cuenta/salir', { method: 'POST', body: {} });
  } finally {
    fijarUsuario(null);
  }
}

export async function getCustomerProfileFromFirestore(
  uid: string
): Promise<{ profile: CustomerProfile | null; permissionDenied: boolean }> {
  try {
    if (!auth.currentUser || auth.currentUser.uid !== uid) return { profile: null, permissionDenied: false };
    const r = await api<{ profile: CustomerProfile | null }>('/cliente/perfil');
    return { profile: r.data?.profile ?? null, permissionDenied: false };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { profile: null, permissionDenied: msg.includes('permission') };
  }
}

export async function saveCustomerProfileToFirestore(
  profile: CustomerProfile
): Promise<void> {
  await api('/cliente/perfil', { method: 'PUT', body: profile });
}

export function subscribeCustomerOrders(
  _uid: string,
  onData: (orders: Order[]) => void,
  onError: (err: unknown) => void
) {
  return sondear(
    async () => (await api<{ orders: Order[] }>('/cliente/pedidos')).data?.orders ?? [],
    20000,
    onData,
    onError
  );
}

export function subscribeCustomerReservations(
  _uid: string,
  onData: (reservations: DropReservation[]) => void,
  onError: (err: unknown) => void
) {
  return sondear(
    async () => (await api<{ reservations: DropReservation[] }>('/cliente/reservas')).data?.reservations ?? [],
    30000,
    onData,
    onError
  );
}

/** Respaldo: todos los productos (solo si aún no hay catálogo publicado). */
export function subscribePublicProducts(
  onData: (products: Sneaker[]) => void,
  onError: (err: unknown) => void
) {
  return sondear(
    async () => (await api<{ products: Sneaker[] }>('/productos', { sinSesion: true })).data?.products ?? [],
    120000,
    onData,
    onError
  );
}

export function subscribeStoreSettings(
  onData: (settings: StoreSettings | null) => void,
  onError: (err: unknown) => void
) {
  let ultimo = '';
  return sondear(
    async () => {
      const s = (await api<{ settings: StoreSettings | null }>('/ajustes/tienda', { sinSesion: true })).data?.settings ?? null;
      const firma = JSON.stringify(s);
      if (firma === ultimo) return undefined; // sin cambios: no se avisa
      ultimo = firma;
      return s;
    },
    120000,
    onData,
    onError
  );
}

/** Configuración de Meta (Pixel de Facebook) guardada en integrations/meta. */
export interface MetaIntegrationSettings {
  pixelId: string;
  enabled: boolean;
  domainVerification?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export async function fetchMetaIntegration(): Promise<MetaIntegrationSettings | null> {
  try {
    return (await api<{ meta: MetaIntegrationSettings | null }>('/integraciones/meta', { sinSesion: true })).data?.meta ?? null;
  } catch {
    return null;
  }
}

export async function saveMetaIntegration(settings: MetaIntegrationSettings): Promise<void> {
  await api('/admin/integraciones/meta', {
    method: 'PUT',
    body: {
      pixelId: settings.pixelId.replace(/\D/g, ''),
      enabled: !!settings.enabled,
      domainVerification: (settings.domainVerification ?? '').trim(),
    },
  });
}

export const ORDERS_PAGE_SIZE = 5;
/** Marca del último pedido de la página (para pedir los más antiguos). */
export type OrderCursor = { createdTs: number; id: string };
const cursorDe = (o: Order | undefined): OrderCursor | null =>
  o ? { createdTs: Number(o.createdTs) || 0, id: o.id } : null;

/**
 * Pedidos más recientes (los últimos ORDERS_PAGE_SIZE), actualizados cada 15 segundos.
 * `removedIds`: pedidos borrados de verdad (no los que solo salieron de la ventana por llegar uno nuevo).
 */
export function subscribeOrders(
  onData: (orders: Order[], info: { cursor: OrderCursor | null; full: boolean; removedIds: string[] }) => void,
  onError: (err: unknown) => void
) {
  let previos: Order[] = [];
  return sondear(
    async () => (await api<{ orders: Order[] }>(`/admin/pedidos?limit=${ORDERS_PAGE_SIZE}`)).data?.orders ?? [],
    15000,
    (list) => {
      const full = list.length >= ORDERS_PAGE_SIZE;
      const lastTs = Number(list[list.length - 1]?.createdTs) || 0;
      const ids = new Set(list.map((o) => o.id));
      const removedIds = previos
        .filter((o) => !ids.has(o.id))
        .filter((o) => !full || (Number(o.createdTs) || 0) > lastTs)
        .map((o) => o.id);
      previos = list;
      onData(list, { cursor: cursorDe(list[list.length - 1]), full, removedIds });
    },
    onError
  );
}

/** Siguiente página de pedidos más antiguos. */
export async function fetchOlderOrders(
  cursor: OrderCursor | null
): Promise<{ orders: Order[]; cursor: OrderCursor | null; hasMore: boolean }> {
  const q = cursor
    ? `?limit=${ORDERS_PAGE_SIZE}&antesTs=${encodeURIComponent(cursor.createdTs)}&antesId=${encodeURIComponent(cursor.id)}`
    : `?limit=${ORDERS_PAGE_SIZE}`;
  const orders = (await api<{ orders: Order[] }>(`/admin/pedidos${q}`)).data?.orders ?? [];
  return {
    orders,
    cursor: cursorDe(orders[orders.length - 1]) ?? cursor,
    hasMore: orders.length >= ORDERS_PAGE_SIZE,
  };
}

export interface OrderStats {
  total: number;
  validCount: number;
  revenue: number;
  pending: number;
}

/** Totales de todos los pedidos (los calcula MySQL). */
export async function fetchOrderStats(): Promise<OrderStats> {
  const d = (await api<OrderStats>('/admin/pedidos/resumen')).data;
  return { total: d?.total ?? 0, validCount: d?.validCount ?? 0, revenue: d?.revenue ?? 0, pending: d?.pending ?? 0 };
}

/** En MySQL todos los pedidos ya tienen marca de tiempo: no hay nada que completar. */
export async function backfillOrderTimestamps(_parseDate: (createdAt: string) => number): Promise<number> {
  return 0;
}

export function subscribeReservations(
  onData: (reservations: DropReservation[]) => void,
  onError: (err: unknown) => void
) {
  return sondear(
    async () => (await api<{ reservations: DropReservation[] }>('/admin/reservas')).data?.reservations ?? [],
    30000,
    onData,
    onError
  );
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      clean[k] = v;
    }
  });
  return clean as T;
}

function sanitizeSneakerForFirestore(product: Sneaker): Record<string, unknown> {
  const safeId =
    product.id
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 128) || `custom-sneaker-${Date.now()}`;
  const safeSizes =
    Array.isArray(product.sizes) && product.sizes.length > 0
      ? product.sizes.slice(0, 20).map((s) => ({ ...s }))
      : [{ size: 'EUR 41', colSize: '41', inStock: true }];
  const safeSpecs = Array.isArray(product.specs)
    ? product.specs.slice(0, 20).map((sp) => ({ ...sp }))
    : [];
  const safeImages = getProductImages(product).map((src) => src.slice(0, 1024));
  const safeImage =
    safeImages[0] || '/src/assets/images/hero_sneaker_drop_1795326726653.jpg';

  const normalized: Record<string, unknown> = {
    id: safeId,
    sku: (product.sku || `WTC-${Date.now().toString().slice(-4)}`).trim().slice(0, 64),
    brand: (product.brand || 'WORLDTENNISCALI').trim().slice(0, 120),
    edition: (product.edition || 'DROP 2026').trim().slice(0, 120),
    name: (product.name || 'Sneaker').trim().slice(0, 160),
    category: product.category,
    gender: product.gender,
    isNew: Boolean(product.isNew),
    isBestSeller: Boolean(product.isBestSeller),
    isOffer: Boolean(product.isOffer),
    priceCop: Math.max(0, Number(product.priceCop) || 0),
    image: safeImage,
    images: safeImages.length > 0 ? safeImages : [safeImage],
    ...(product.thumbnail && product.thumbnail.trim()
      ? { thumbnail: product.thumbnail.trim().slice(0, 1024) }
      : {}),
    colorway: (product.colorway || '').trim().slice(0, 160),
    releaseDate: (product.releaseDate || 'NOV 2026').trim().slice(0, 64),
    description: (product.description || '').trim().slice(0, 2000),
    sizes: safeSizes,
    specs: safeSpecs,
  };

  if (product.badge && product.badge.trim()) {
    normalized.badge = product.badge.trim().slice(0, 40);
  }
  if (product.isOffer) {
    normalized.discountPercent = Math.min(95, Math.max(0, Number(product.discountPercent) || 20));
    normalized.originalPriceCop = Math.max(
      0,
      Number(product.originalPriceCop) || Math.round(Number(normalized.priceCop) * 1.25)
    );
  }

  return stripUndefined(normalized);
}

/* ------------------------------------------------------------------ */
/* Catálogo empaquetado: la tienda lee ~3 documentos en vez de 1 por   */
/* producto. El admin lo regenera al cambiar productos.                */
/* ------------------------------------------------------------------ */

export interface CatalogMeta {
  parts: number;
  hashes: string[];
  count: number;
  updatedAt: string;
}

function hashString(value: string): string {
  // FNV-1a 32 bits: suficiente para saber si una parte cambió
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** JSON con claves ordenadas: igual para el mismo contenido sin importar el orden de las claves. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .sort()
      .filter((k) => obj[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

/** Firma del catálogo completo, para no republicar si nada cambió. */
export function catalogSignature(products: Sneaker[]): string {
  return hashString(stableStringify(products.map((p) => sanitizeSneakerForFirestore(p))));
}

/**
 * Publica el catálogo que ve la tienda (lista completa en el orden del admin).
 * Si la firma no cambió, no envía nada.
 */
export async function publishCatalogSnapshot(products: Sneaker[]): Promise<CatalogMeta> {
  const items = products.map((p) => sanitizeSneakerForFirestore(p));
  const hash = hashString(stableStringify(items));
  const actual = (await api<{ hash: string | null; count: number; updatedAt: string | null }>('/admin/catalogo/firma')).data;
  if (actual?.hash === hash) {
    return { parts: 1, hashes: [hash], count: actual.count, updatedAt: actual.updatedAt ?? '' };
  }
  const r = await api<CatalogMeta>('/admin/catalogo', { method: 'PUT', body: { products: items, hash } });
  return r.data ?? { parts: 1, hashes: [hash], count: items.length, updatedAt: new Date().toISOString() };
}

/**
 * Tienda: lee el catálogo publicado y vuelve a mirar cada minuto (solo descarga si cambió).
 * onData(null) significa que aún no hay catálogo publicado.
 */
export function subscribeCatalogSnapshot(
  onData: (products: Sneaker[] | null) => void,
  onError: (err: unknown) => void
) {
  let etag = '';
  let primera = true;
  return sondear<Sneaker[] | null>(
    async () => {
      const r = await api<{ products: Sneaker[] | null }>('/catalogo', {
        sinSesion: true,
        headers: etag ? { 'If-None-Match': etag } : {},
      });
      if (r.status === 304) return undefined; // sin cambios
      if (r.status === 404) {
        if (!primera && etag === '') return undefined;
        primera = false;
        etag = '';
        return null;
      }
      primera = false;
      etag = r.headers.get('ETag') ?? '';
      return r.data?.products ?? [];
    },
    60000,
    onData,
    onError
  );
}

/** Todos los productos guardados (bajo demanda desde el admin). */
export async function fetchAllProductsFromServer(): Promise<Sneaker[]> {
  return (await api<{ products: Sneaker[] }>('/admin/productos')).data?.products ?? [];
}

export async function saveProductToFirestore(product: Sneaker): Promise<void> {
  const payload = sanitizeSneakerForFirestore(product);
  await api(`/admin/productos/${encodeURIComponent(String(payload.id))}`, { method: 'PUT', body: payload });
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  await api(`/admin/productos/${encodeURIComponent(productId)}`, { method: 'DELETE' });
}

// Se envían por lotes para poder guardar catálogos de 500, 1.000 o más productos.
export const PRODUCT_BATCH_SIZE = 250;

export async function seedProductsToFirestore(
  products: Sneaker[],
  onProgress?: (saved: number, total: number) => void
): Promise<void> {
  const total = products.length;
  let saved = 0;
  for (let start = 0; start < total; start += PRODUCT_BATCH_SIZE) {
    const chunk = products.slice(start, start + PRODUCT_BATCH_SIZE).map((p) => sanitizeSneakerForFirestore(p));
    await api('/admin/productos/lote', { method: 'POST', body: { products: chunk } });
    saved += chunk.length;
    onProgress?.(saved, total);
  }
}

/** Normaliza un producto igual que al guardarlo en Firestore (id seguro, fotos, límites). */
export function normalizeProductForStore(product: Sneaker): Sneaker {
  return sanitizeSneakerForFirestore(product) as unknown as Sneaker;
}

/**
 * Pide al servidor de la tienda que envíe el correo de aviso del pedido.
 * Solo se avisa cuando el cliente sube el comprobante (los pedidos con Addi se avisan
 * desde el servidor cuando Addi aprueba). Se manda el número del pedido y el token de sesión;
 * el servidor lee el pedido de Firestore. Nunca bloquea ni hace fallar la compra.
 */
export async function notifyNewOrder(orderId: string, reason: 'comprobante' = 'comprobante'): Promise<void> {
  try {
    if (typeof window === 'undefined' || !/worldtenniscali\.com$/i.test(window.location.hostname)) return;
    if (!auth.currentUser) return;
    await fetch('/api/notify/order.php', {
      method: 'POST',
      keepalive: true,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, reason }),
    });
  } catch {
    // El aviso por correo es opcional: el pedido ya quedó guardado
  }
}

export async function saveOrderToFirestore(order: Order): Promise<void> {
  const base = { ...order, createdTs: order.createdTs || Date.now() };
  const payload = auth.currentUser?.uid ? { ...base, userId: auth.currentUser.uid } : base;
  await api('/pedidos', { method: 'POST', body: stripUndefined(payload) });
}

/**
 * Comprime la foto del comprobante, la sube a Storage
 * (payment-proofs/<uid>/...) y la enlaza al pedido.
 */
export async function uploadPaymentProof(
  orderId: string,
  file: File,
  onStage?: (stage: 'compressing' | 'uploading' | 'saving', percent?: number) => void
): Promise<{ url: string; uploadedAt: string; originalBytes: number; compressedBytes: number }> {
  if (!auth.currentUser) throw new Error('Inicia sesión para subir el comprobante.');
  // Algunos celulares entregan el archivo sin tipo, o en HEIC (iPhone, Samsung): se valida por nombre también
  const nombre = (file as File).name || '';
  const esHeic = /hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(nombre);
  // Sin tipo o "application/octet-stream": se intenta abrir como imagen igual
  const tipoDesconocido = file.type === '' || file.type === 'application/octet-stream';
  const pareceImagen =
    file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp)$/i.test(nombre) || tipoDesconocido;
  if (!pareceImagen) throw new Error('El comprobante debe ser una imagen (foto o captura de pantalla).');

  onStage?.('compressing');
  const tipoListo = /^image\/(jpeg|png|webp)$/.test(file.type);
  let comprimida: Awaited<ReturnType<typeof compressImageBlob>>;
  try {
    // Si el formato no es JPG/PNG/WebP se convierte sí o sí (HEIC, sin tipo, GIF, AVIF…)
    comprimida = await compressImageBlob(file, IMAGE_PROFILES.receipt, !tipoListo);
  } catch {
    throw new Error(
      esHeic
        ? 'Tu celular guardó la foto en formato HEIC y este navegador no la puede abrir. Toma una captura de pantalla del comprobante y súbela.'
        : 'No pudimos abrir esa imagen. Toma una captura de pantalla del comprobante (JPG o PNG) y súbela.'
    );
  }
  const { blob, mimeType, stats } = comprimida;
  if (!/^image\/(jpeg|png|webp)$/.test(mimeType)) {
    throw new Error('Formato de imagen no compatible. Toma una captura de pantalla del comprobante y súbela.');
  }
  if (blob.size > 3 * 1024 * 1024) throw new Error('La imagen es demasiado pesada (máximo 3 MB).');

  onStage?.('uploading', 0);
  const r = await enviarImagen(`/pedidos/${encodeURIComponent(orderId)}/comprobante-foto`, blob, `comprobante-${orderId}`, (p) =>
    onStage?.('uploading', p)
  );
  onStage?.('saving');
  // Correo a la tienda: el pedido ya tiene comprobante
  void notifyNewOrder(orderId, 'comprobante');
  return {
    url: r.url,
    uploadedAt: r.uploadedAt ?? new Date().toISOString(),
    originalBytes: stats.originalBytes,
    compressedBytes: stats.compressedBytes,
  };
}

export async function deleteOrderFromFirestore(order: Pick<Order, 'id' | 'paymentProofUrl'>): Promise<void> {
  await api(`/admin/pedidos/${encodeURIComponent(order.id)}`, { method: 'DELETE' });
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  await api(`/admin/pedidos/${encodeURIComponent(orderId)}`, { method: 'PATCH', body: { status } });
}

export async function saveReservationToFirestore(
  reservation: DropReservation
): Promise<void> {
  const payload = auth.currentUser?.uid ? { ...reservation, userId: auth.currentUser.uid } : { ...reservation };
  await api('/reservas', { method: 'POST', body: stripUndefined(payload) });
}

export async function updateReservationStatusInFirestore(
  reservationId: string,
  status: ReservationStatus
): Promise<void> {
  await api(`/admin/reservas/${encodeURIComponent(reservationId)}`, { method: 'PATCH', body: { status } });
}

export async function deleteReservationFromFirestore(
  reservationId: string
): Promise<void> {
  await api(`/admin/reservas/${encodeURIComponent(reservationId)}`, { method: 'DELETE' });
}

export async function saveSettingsToFirestore(settings: StoreSettings): Promise<void> {
  await api('/admin/ajustes/tienda', { method: 'PUT', body: stripUndefined({ ...settings }) });
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const MAX_INPUT_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB máximo antes de comprimir
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB máximo en Storage

/**
 * Perfiles de compresión WebP. Buscan el peso objetivo bajando la calidad poco a poco,
 * para ahorrar espacio en Storage y datos al cargar la tienda.
 */
export const IMAGE_PROFILES = {
  // Foto de producto (ficha y galería)
  // Máximo 80 KB: baja la calidad y, si hace falta, el tamaño
  photo: { maxDim: 1200, targetBytes: 80 * 1024, startQuality: 0.8, minQuality: 0.45 },
  // Miniatura para tarjetas del catálogo
  thumbnail: { maxDim: 480, targetBytes: 28 * 1024, startQuality: 0.72, minQuality: 0.5 },
  // Comprobante de pago: legible (texto pequeño) pero liviano
  receipt: { maxDim: 1600, targetBytes: 220 * 1024, startQuality: 0.82, minQuality: 0.55 },
} as const;

export interface ImageProfile {
  maxDim: number;
  targetBytes: number;
  startQuality: number;
  minQuality: number;
}

export interface StoredMediaItem {
  name: string;
  url: string;
  fullPath: string;
}

export interface ImageCompressionStats {
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
  mimeType: string;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface DecodedImage {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  close: () => void;
}

async function decodeImage(blob: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        close: () => bitmap.close(),
      };
    } catch {
      // Se intenta con <img> abajo
    }
  }
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () =>
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        close: () => URL.revokeObjectURL(objectUrl),
      });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/** Redimensiona y codifica en WebP bajando la calidad hasta llegar al peso objetivo. */
async function encodeAtSize(
  source: DecodedImage,
  maxDim: number,
  profile: ImageProfile
): Promise<Blob | null> {
  const longest = Math.max(source.width, source.height);
  const scale = longest > maxDim ? maxDim / longest : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  source.draw(ctx, canvas.width, canvas.height);

  let best: Blob | null = null;
  for (let q = profile.startQuality; q >= profile.minQuality - 0.001; q -= 0.05) {
    let blob = await canvasToBlobAsync(canvas, 'image/webp', q);
    if (blob && blob.type !== 'image/webp') {
      // Navegador sin WebP: JPEG como respaldo
      blob = await canvasToBlobAsync(canvas, 'image/jpeg', q);
    }
    if (!blob) break;
    if (!best || blob.size < best.size) best = blob;
    if (blob.size <= profile.targetBytes) break;
  }
  return best;
}

/** Comprime hasta quedar en el peso objetivo: primero calidad y luego, si no alcanza, menos píxeles. */
async function encodeToProfile(source: DecodedImage, profile: ImageProfile): Promise<Blob | null> {
  // Empieza en el tamaño máximo permitido (o el de la foto, si es más chica) y baja de a 15 %
  const start = Math.min(profile.maxDim, Math.max(source.width, source.height));
  const minDim = Math.max(320, Math.round(start * 0.5));
  let best: Blob | null = null;
  for (let dim = start; dim >= minDim; dim = Math.round(dim * 0.85)) {
    const blob = await encodeAtSize(source, dim, profile);
    if (!blob) break;
    if (!best || blob.size < best.size) best = blob;
    if (blob.size <= profile.targetBytes) break;
  }
  return best;
}

/** Comprime una imagen con el perfil dado. Si no logra bajar el peso, devuelve la original. */
export async function compressImageBlob(
  input: Blob,
  profile: ImageProfile = IMAGE_PROFILES.photo,
  /** Devuelve siempre la versión re-codificada (WebP/JPEG), aunque pese más que la original. */
  forceEncode = false
): Promise<{ blob: Blob; mimeType: string; stats: ImageCompressionStats }> {
  const originalBytes = input.size;
  const unchanged = () => ({
    blob: input,
    mimeType: input.type,
    stats: { originalBytes, compressedBytes: originalBytes, savedPercent: 0, mimeType: input.type },
  });
  if (typeof document === 'undefined') return unchanged();

  const source = await decodeImage(input);
  try {
    const compressed = await encodeToProfile(source, profile);
    if (!compressed || (!forceEncode && compressed.size >= originalBytes)) return unchanged();
    return {
      blob: compressed,
      mimeType: compressed.type,
      stats: {
        originalBytes,
        compressedBytes: compressed.size,
        savedPercent: Math.max(0, Math.round(((originalBytes - compressed.size) / originalBytes) * 100)),
        mimeType: compressed.type,
      },
    };
  } finally {
    source.close();
  }
}

/** Compatibilidad: compresión de foto de producto. */
export function compressProductImage(file: Blob) {
  return compressImageBlob(file, IMAGE_PROFILES.photo);
}

function storageSlug(hint: string): string {
  return (
    hint
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48) || 'sneaker'
  );
}

/**
 * Envía una imagen al servidor (que la sube a img.linnk.pro). Usa XMLHttpRequest para mostrar el avance.
 */
function enviarImagen(
  ruta: string,
  blob: Blob,
  nombre: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string; path?: string; uploadedAt?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api${ruta}${ruta.includes('?') ? '&' : '?'}nombre=${encodeURIComponent(nombre)}`);
    xhr.setRequestHeader('Content-Type', blob.type || 'image/webp');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let data: { url?: string; path?: string; uploadedAt?: string; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.url) resolve(data as { url: string });
      else reject(new Error(data.error || `No se pudo subir la imagen (HTTP ${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error('Sin conexión: no se pudo subir la imagen'));
    xhr.send(blob);
  });
}

/** Sube un blob ya comprimido (foto de producto) y devuelve su URL en img.linnk.pro. */
export async function uploadImageBlobToStorage(
  blob: Blob,
  hint: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (blob.size <= 0 || blob.size > MAX_IMAGE_BYTES) {
    throw new Error('La imagen comprimida supera los 5 MB permitidos.');
  }
  return (await enviarImagen('/admin/imagenes', blob, storageSlug(hint), onProgress)).url;
}

function validateInputImage(file: Blob) {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error('Formato no permitido. Usa JPG, PNG, WebP o AVIF.');
  }
  if (file.size <= 0 || file.size > MAX_INPUT_IMAGE_BYTES) {
    throw new Error('La imagen debe pesar máximo 25 MB antes de comprimir.');
  }
}

export async function uploadProductImageToStorage(
  file: Blob,
  productHint = 'sneaker',
  onProgress?: (percent: number) => void,
  onCompressed?: (stats: ImageCompressionStats) => void
): Promise<string> {
  validateInputImage(file);
  const { blob, stats } = await compressImageBlob(file, IMAGE_PROFILES.photo);
  onCompressed?.(stats);
  return uploadImageBlobToStorage(blob, productHint, onProgress);
}

/** Crea y sube la miniatura (480 px) que usan las tarjetas del catálogo. */
export async function uploadProductThumbnail(source: Blob, productHint = 'sneaker'): Promise<string> {
  const { blob } = await compressImageBlob(source, IMAGE_PROFILES.thumbnail);
  return uploadImageBlobToStorage(blob, `thumb-${productHint}`);
}

/** Descarga una imagen para comprimirla en el navegador (a través del servidor de la tienda). */
export async function downloadImageBlob(url: string): Promise<Blob> {
  if (isStorageUrl(url)) {
    const res = await fetch(`/api/admin/imagen?url=${encodeURIComponent(url)}`, { cache: 'no-store' });
    if (res.ok) return res.blob();
  }
  const res = await fetch(url, { mode: 'cors', credentials: 'omit', cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}

/**
 * Ruta del archivo a partir de su URL: en img.linnk.pro es la ruta de la URL
 * (p. ej. productos_worldtenniscali/2026/12/foto.webp). Las fotos que aún estén en Firebase
 * también se reconocen (hasta que se muden).
 */
export function storagePathFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.host === IMG_HOST) return decodeURIComponent(u.pathname.replace(/^\/+/, '')) || null;
    if (u.host === 'firebasestorage.googleapis.com') {
      const m = u.pathname.match(/\/o\/(.+)$/);
      return m ? `firebase:${decodeURIComponent(m[1])}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function isStorageUrl(url: string): boolean {
  return storagePathFromUrl(url) !== null;
}

/** URL pública de un archivo a partir de su ruta. */
export function publicStorageUrl(path: string): string {
  if (path.startsWith('firebase:')) {
    return `https://firebasestorage.googleapis.com/v0/b/worldtenniscali-551d9.firebasestorage.app/o/${encodeURIComponent(path.slice(9))}?alt=media`;
  }
  return `https://${IMG_HOST}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export async function listStoredProductImages(): Promise<StoredMediaItem[]> {
  const r = await api<{ imagenes: { ruta: string; url: string; nombre: string }[] }>('/admin/imagenes');
  return (r.data?.imagenes ?? []).map((i) => ({ name: i.ruta.split('/').pop() || i.ruta, fullPath: i.ruta, url: i.url }));
}

/** Quita la foto de la lista del panel (el archivo queda en img.linnk.pro). */
export async function deleteStoredProductImage(fullPath: string): Promise<void> {
  await api(`/admin/imagenes?ruta=${encodeURIComponent(fullPath)}`, { method: 'DELETE' });
}

export interface StorageFileInfo {
  size: number;
  contentType: string;
  updated: string;
}

/** Peso y tipo de un archivo (no descarga la imagen). */
export async function getStorageFileInfo(path: string): Promise<StorageFileInfo> {
  if (path.startsWith('firebase:')) {
    const h = await fetch(publicStorageUrl(path), { method: 'HEAD' });
    return { size: Number(h.headers.get('content-length')) || 0, contentType: h.headers.get('content-type') || '', updated: '' };
  }
  const d = (await api<{ bytes: number; tipo: string; actualizado: string }>(`/admin/imagenes/info?ruta=${encodeURIComponent(path)}`)).data;
  return { size: Number(d?.bytes) || 0, contentType: d?.tipo || '', updated: String(d?.actualizado || '') };
}

/** Todas las rutas de fotos registradas en la tienda. */
export async function listProductStoragePaths(): Promise<string[]> {
  return (await listStoredProductImages()).map((i) => i.fullPath);
}

/**
 * Reemplaza una foto por otra (por ejemplo, la versión más liviana): se sube la nueva
 * y el servidor cambia el enlace en todos los productos y pedidos que la usaban.
 * Devuelve la URL nueva.
 */
export async function overwriteStorageImage(path: string, blob: Blob): Promise<string> {
  if (blob.size <= 0 || blob.size > MAX_IMAGE_BYTES) {
    throw new Error('La imagen comprimida supera los 5 MB permitidos.');
  }
  const vieja = publicStorageUrl(path);
  const nombre = path.split('/').pop()?.replace(/\.[a-z0-9]+$/i, '') || 'foto';
  return (await enviarImagen(`/admin/imagenes/reemplazar?url=${encodeURIComponent(vieja)}`, blob, nombre)).url;
}
