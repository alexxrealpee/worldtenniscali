import { Analytics, getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  linkWithPopup,
  sendEmailVerification,
  signInAnonymously,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  limit,
  onSnapshot,
  query,
  orderBy,
  startAfter,
  getDocs,
  getCountFromServer,
  getAggregateFromServer,
  sum,
  count,
  QueryDocumentSnapshot,
  DocumentData,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getMetadata,
  getStorage,
  listAll,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import firebaseConfigJson from '../config/firebase.json';
import { getProductImages } from '../utils/productImages';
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
export const MEDIA_STORAGE_BUCKET = 'gs://worldtenniscali-551d9.firebasestorage.app';

const rawBucket =
  import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigJson.storageBucket;
const normalizedBucketUrl = rawBucket.startsWith('gs://') ? rawBucket : `gs://${rawBucket}`;

// En worldtenniscali.com el inicio de sesión con Google usa el propio dominio
// (archivos en public/__/auth). Así Safari/iPhone no lo bloquea por ser de otro sitio.
const SELF_HOSTED_AUTH_HOSTS = ['worldtenniscali.com', 'www.worldtenniscali.com'];
const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfigJson.apiKey,
  authDomain: SELF_HOSTED_AUTH_HOSTS.includes(currentHostname)
    ? currentHostname
    : import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigJson.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfigJson.projectId,
  storageBucket: rawBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigJson.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfigJson.appId,
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || firebaseConfigJson.measurementId,
};

export const firebaseApp = initializeApp(firebaseConfig);
// Caché persistente (IndexedDB): lo que ya se leyó no se vuelve a cobrar si no cambió
function createFirestore() {
  try {
    return initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    // Navegadores sin IndexedDB (p. ej. modo privado antiguo): caché en memoria
    return getFirestore(firebaseApp);
  }
}
export const db = createFirestore();
export const auth = getAuth(firebaseApp);
export const storage = getStorage(firebaseApp, normalizedBucketUrl);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const firebaseProjectId = firebaseConfig.projectId;
export const firebaseStorageBucketUrl = normalizedBucketUrl;

export function formatFirebaseAuthError(err: unknown): {
  message: string;
  needsConsoleSetup: boolean;
  currentHost: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const currentHost =
    typeof window !== 'undefined' ? window.location.hostname : '';

  if (raw.includes('auth/operation-not-allowed')) {
    return {
      message: `Habilita el proveedor de Google y Correo/Contraseña en Firebase Console (${firebaseProjectId} → Authentication → Sign-in method).`,
      needsConsoleSetup: true,
      currentHost,
    };
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return {
      message: `El dominio "${currentHost}" aún no está autorizado en Firebase Console (${firebaseProjectId} → Authentication → Settings → Authorized domains).`,
      needsConsoleSetup: true,
      currentHost,
    };
  }
  if (raw.includes('auth/popup-blocked')) {
    return {
      message: 'Tu navegador bloqueó la ventana emergente de Google. Permite pop-ups e inténtalo de nuevo.',
      needsConsoleSetup: false,
      currentHost,
    };
  }
  if (raw.includes('auth/popup-closed-by-user') || raw.includes('auth/cancelled-popup-request')) {
    return {
      message: 'Cerraste la ventana de Google antes de completar el ingreso.',
      needsConsoleSetup: false,
      currentHost,
    };
  }
  if (raw.includes('auth/email-already-in-use')) {
    return {
      message: 'Este correo ya tiene una cuenta registrada. Cambia a "Iniciar Sesión" para entrar.',
      needsConsoleSetup: false,
      currentHost,
    };
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return {
      message: 'Correo o contraseña incorrectos.',
      needsConsoleSetup: false,
      currentHost,
    };
  }
  if (raw.includes('auth/user-not-found')) {
    return {
      message: 'No encontramos una cuenta con este correo. Usa "Crear Cuenta" o Google.',
      needsConsoleSetup: false,
      currentHost,
    };
  }
  if (raw.includes('auth/weak-password')) {
    return {
      message: 'La contraseña debe tener al menos 6 caracteres.',
      needsConsoleSetup: false,
      currentHost,
    };
  }
  if (raw.includes('auth/invalid-email')) {
    return {
      message: 'Ingresa un correo electrónico válido.',
      needsConsoleSetup: false,
      currentHost,
    };
  }
  return {
    message: `No se pudo completar el acceso: ${raw}`,
    needsConsoleSetup: false,
    currentHost,
  };
}

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  void isAnalyticsSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(firebaseApp);
      }
    })
    .catch(() => {
      // Analytics opcional cuando el entorno restringe cookies o almacenamiento
    });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  rethrow = true
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Error: ', JSON.stringify(errInfo));
  if (rethrow) {
    throw new Error(JSON.stringify(errInfo));
  }
  return errInfo;
}

export async function testFirestoreConnection(): Promise<{
  connected: boolean;
  errorMessage?: string;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { connected: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.error(`Por favor verifica tu configuración de Firebase (${firebaseProjectId}).`);
      return { connected: false, errorMessage: message };
    }
    // Si responde con permission-denied significa que sí hay conexión al servidor de Firestore
    return { connected: true };
  }
}

export async function verifyFirestoreProductsAccess(): Promise<{
  ok: boolean;
  permissionDenied: boolean;
  count: number;
  message?: string;
}> {
  try {
    const snap = await getDocsFromServer(query(collection(db, 'products'), limit(1)));
    return { ok: true, permissionDenied: false, count: snap.size };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const permissionDenied =
      message.includes('permission') || message.includes('Missing or insufficient');
    return { ok: false, permissionDenied, count: 0, message };
  }
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.email) return false;
  if (isAdminEmail(user.email)) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function ensureAdminRecordInFirestore(user: User): Promise<void> {
  if (!user.email) return;
  if (!isAdminEmail(user.email)) return;
  if (!user.emailVerified) return;

  try {
    await setDoc(
      doc(db, 'admins', user.uid),
      {
        email: user.email.trim().toLowerCase(),
        role: 'admin',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // No bloquear sesión si firestore.rules aún no se ha publicado en consola
  }
}

export async function signInAdminWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerAdminWithEmail(
  email: string,
  password: string,
  displayName = 'Administrador WORLDTENNISCALI'
) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName });
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // No bloquear el registro si el envío automático de correo falla
  }
  return cred;
}

export async function signInCustomerWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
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
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
  await updateProfile(cred.user, { displayName: cleanName });
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // No bloquear el registro si falla el envío automático
  }

  const profile: CustomerProfile = {
    uid: cred.user.uid,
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
    // El perfil queda respaldado localmente si Firestore aún no tiene reglas publicadas
  }

  return { user: cred.user, profile };
}

/**
 * Comprar sin registrarse: si no hay sesión se crea una sesión de invitado (anónima).
 * Con ella el cliente puede subir su comprobante y ver "Mis pedidos" en este dispositivo.
 */
export async function ensureCheckoutUser(): Promise<string> {
  if (auth.currentUser) return auth.currentUser.uid;
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}

export async function signInWithGooglePopup() {
  // Invitado que entra con Google: se conserva la misma cuenta para no perder sus pedidos
  const current = auth.currentUser;
  if (current?.isAnonymous) {
    try {
      return await linkWithPopup(current, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
        const credential = GoogleAuthProvider.credentialFromError(error as never);
        if (credential) return await signInWithCredential(auth, credential);
      }
      if (code !== 'auth/popup-blocked' && code !== 'auth/operation-not-supported-in-this-environment') throw error;
    }
  }
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (error) {
    // Si el navegador bloquea la ventana emergente, se abre Google en la misma pestaña
    const code = (error as { code?: string })?.code ?? '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, googleProvider);
    }
    throw error;
  }
}

export async function sendAdminVerificationEmail(user: User) {
  return sendEmailVerification(user);
}

export async function signOutFirebase() {
  return signOut(auth);
}

export async function getCustomerProfileFromFirestore(
  uid: string
): Promise<{ profile: CustomerProfile | null; permissionDenied: boolean }> {
  const path = `customers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'customers', uid));
    return {
      profile: snap.exists() ? (snap.data() as CustomerProfile) : null,
      permissionDenied: false,
    };
  } catch (error) {
    const info = handleFirestoreError(error, OperationType.GET, path, false);
    const permissionDenied =
      info.error.includes('permission') || info.error.includes('Missing or insufficient');
    return { profile: null, permissionDenied };
  }
}

export async function saveCustomerProfileToFirestore(
  profile: CustomerProfile
): Promise<void> {
  const path = `customers/${profile.uid}`;
  const sanitized: CustomerProfile = {
    uid: profile.uid.slice(0, 128),
    fullName: profile.fullName.trim().slice(0, 160) || 'Cliente WORLDTENNISCALI',
    email: profile.email.trim().slice(0, 160),
    phone: (profile.phone || '').trim().slice(0, 40),
    city: (profile.city || 'Cali').trim().slice(0, 80),
    address: (profile.address || '').trim().slice(0, 240),
    preferredColSize: (profile.preferredColSize || '41').trim().slice(0, 16),
    role: 'customer',
    createdAt: profile.createdAt.slice(0, 64),
    ...(profile.updatedAt ? { updatedAt: profile.updatedAt.slice(0, 64) } : {}),
  };

  try {
    await setDoc(doc(db, 'customers', profile.uid), stripUndefined({ ...sanitized }), {
      merge: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeCustomerOrders(
  uid: string,
  onData: (orders: Order[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'orders';
  const q = query(collection(db, path), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as Order);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      onError(error);
    }
  );
}

export function subscribeCustomerReservations(
  uid: string,
  onData: (reservations: DropReservation[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'reservations';
  const q = query(collection(db, path), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as DropReservation);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      onError(error);
    }
  );
}

export function subscribePublicProducts(
  onData: (products: Sneaker[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'products';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as Sneaker);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      onError(error);
    }
  );
}

export function subscribeStoreSettings(
  onData: (settings: StoreSettings | null) => void,
  onError: (err: unknown) => void
) {
  const path = 'settings/store';
  return onSnapshot(
    doc(db, 'settings', 'store'),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as StoreSettings) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path, false);
      onError(error);
    }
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
    const snap = await getDoc(doc(db, 'integrations', 'meta'));
    return snap.exists() ? (snap.data() as MetaIntegrationSettings) : null;
  } catch {
    return null;
  }
}

export async function saveMetaIntegration(settings: MetaIntegrationSettings): Promise<void> {
  const data: MetaIntegrationSettings = {
    pixelId: settings.pixelId.replace(/\D/g, ''),
    enabled: !!settings.enabled,
    domainVerification: (settings.domainVerification ?? '').trim(),
    updatedAt: new Date().toISOString(),
    updatedBy: auth.currentUser?.email ?? '',
  };
  try {
    await setDoc(doc(db, 'integrations', 'meta'), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'integrations/meta');
  }
}

export const ORDERS_PAGE_SIZE = 5;
export type OrderCursor = QueryDocumentSnapshot<DocumentData>;

/**
 * Pedidos más recientes en tiempo real (solo los últimos ORDERS_PAGE_SIZE, no toda la colección).
 * `removedIds`: pedidos borrados de verdad (no los que solo salieron de la ventana por llegar uno nuevo).
 */
export function subscribeOrders(
  onData: (orders: Order[], info: { cursor: OrderCursor | null; full: boolean; removedIds: string[] }) => void,
  onError: (err: unknown) => void
) {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdTs', 'desc'), limit(ORDERS_PAGE_SIZE));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as Order);
      const last = snapshot.docs[snapshot.docs.length - 1];
      const full = snapshot.size >= ORDERS_PAGE_SIZE;
      const lastTs = last ? Number(last.get('createdTs')) || 0 : 0;
      const removedIds = snapshot
        .docChanges()
        .filter((c) => c.type === 'removed')
        .filter((c) => !full || (Number(c.doc.get('createdTs')) || 0) > lastTs)
        .map((c) => c.doc.id);
      onData(list, { cursor: last ?? null, full, removedIds });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      onError(error);
    }
  );
}

/** Siguiente página de pedidos más antiguos (lectura única, se cobra solo esta página). */
export async function fetchOlderOrders(
  cursor: OrderCursor | null
): Promise<{ orders: Order[]; cursor: OrderCursor | null; hasMore: boolean }> {
  const path = 'orders';
  try {
    const snap = await getDocs(
      cursor
        ? query(collection(db, path), orderBy('createdTs', 'desc'), startAfter(cursor), limit(ORDERS_PAGE_SIZE))
        : query(collection(db, path), orderBy('createdTs', 'desc'), limit(ORDERS_PAGE_SIZE))
    );
    return {
      orders: snap.docs.map((d) => d.data() as Order),
      cursor: snap.docs[snap.docs.length - 1] ?? cursor,
      hasMore: snap.size >= ORDERS_PAGE_SIZE,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path, false);
    throw error;
  }
}

export interface OrderStats {
  total: number;
  validCount: number;
  revenue: number;
  pending: number;
}

/** Totales de todos los pedidos con consultas de agregación (1 lectura por cada 1000 pedidos). */
export async function fetchOrderStats(): Promise<OrderStats> {
  const col = collection(db, 'orders');
  const [all, valid, pending] = await Promise.all([
    getCountFromServer(col),
    getAggregateFromServer(query(col, where('status', '!=', 'Cancelado')), { n: count(), revenue: sum('totalCop') }),
    getCountFromServer(query(col, where('status', 'not-in', ['Entregado', 'Cancelado']))),
  ]);
  return {
    total: all.data().count,
    validCount: valid.data().n,
    revenue: Number(valid.data().revenue) || 0,
    pending: pending.data().count,
  };
}

/**
 * Pedidos antiguos sin marca de tiempo (createdTs) no aparecen en la consulta ordenada.
 * Se comparan dos conteos (muy baratos) y solo si faltan se completan una única vez.
 */
export async function backfillOrderTimestamps(parseDate: (createdAt: string) => number): Promise<number> {
  const col = collection(db, 'orders');
  const [all, stamped] = await Promise.all([
    getCountFromServer(col),
    getCountFromServer(query(col, orderBy('createdTs'))),
  ]);
  if (all.data().count === stamped.data().count) return 0;
  const snap = await getDocsFromServer(col);
  const missing = snap.docs.filter((d) => typeof d.get('createdTs') !== 'number');
  // Orden estable dentro del mismo día: se suma un desfase pequeño según el número del pedido
  let fixed = 0;
  for (let start = 0; start < missing.length; start += 400) {
    const batch = writeBatch(db);
    missing.slice(start, start + 400).forEach((d, i) => {
      const ts = parseDate(String(d.get('createdAt') || '')) || Date.UTC(2025, 0, 1);
      batch.update(d.ref, { createdTs: ts + ((start + i) % 1000) });
    });
    await batch.commit();
    fixed += Math.min(400, missing.length - start);
  }
  return fixed;
}

export function subscribeReservations(
  onData: (reservations: DropReservation[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'reservations';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as DropReservation);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      onError(error);
    }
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

const CATALOG_COLLECTION = 'catalog';
const CATALOG_META_ID = 'meta';
// Firestore admite 1 MiB por documento; se deja margen
const CATALOG_PART_MAX_BYTES = 650 * 1024;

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

const textEncoder = new TextEncoder();

function buildCatalogParts(products: Sneaker[]): Record<string, unknown>[][] {
  const parts: Record<string, unknown>[][] = [];
  let current: Record<string, unknown>[] = [];
  let currentBytes = 0;
  products.forEach((p) => {
    const item = sanitizeSneakerForFirestore(p);
    const bytes = textEncoder.encode(JSON.stringify(item)).length + 64;
    if (current.length > 0 && currentBytes + bytes > CATALOG_PART_MAX_BYTES) {
      parts.push(current);
      current = [];
      currentBytes = 0;
    }
    current.push(item);
    currentBytes += bytes;
  });
  if (current.length > 0) parts.push(current);
  return parts;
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
 * Publica el catálogo empaquetado. Solo escribe las partes que cambiaron
 * (editar 1 producto = 1 o 2 escrituras).
 */
export async function publishCatalogSnapshot(products: Sneaker[]): Promise<CatalogMeta> {
  const metaRef = doc(db, CATALOG_COLLECTION, CATALOG_META_ID);
  const previousSnap = await getDoc(metaRef);
  const previous = previousSnap.exists() ? (previousSnap.data() as CatalogMeta) : null;

  const parts = buildCatalogParts(products);
  const hashes = parts.map((items) => hashString(stableStringify(items)));
  // Nada cambió: no se escribe nada (ni siquiera meta), así la tienda no relee
  if (
    previous &&
    previous.parts === parts.length &&
    hashes.every((h, i) => previous.hashes?.[i] === h)
  ) {
    return previous;
  }
  const batch = writeBatch(db);
  parts.forEach((items, i) => {
    if (previous?.hashes?.[i] !== hashes[i]) {
      batch.set(doc(db, CATALOG_COLLECTION, `part-${i}`), { index: i, hash: hashes[i], products: items });
    }
  });
  for (let i = parts.length; i < (previous?.parts ?? 0); i++) {
    batch.delete(doc(db, CATALOG_COLLECTION, `part-${i}`));
  }
  const meta: CatalogMeta = {
    parts: parts.length,
    hashes,
    count: products.length,
    updatedAt: new Date().toISOString(),
  };
  batch.set(metaRef, meta);
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, CATALOG_COLLECTION);
  }
  return meta;
}

/**
 * Tienda: escucha solo el documento meta; cuando cambia, lee las partes que cambiaron.
 * onData(null) significa que aún no hay catálogo empaquetado.
 */
export function subscribeCatalogSnapshot(
  onData: (products: Sneaker[] | null) => void,
  onError: (err: unknown) => void
) {
  const cache = new Map<number, { hash: string; products: Sneaker[] }>();
  let version = 0;
  return onSnapshot(
    doc(db, CATALOG_COLLECTION, CATALOG_META_ID),
    async (snap) => {
      const current = ++version;
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const meta = snap.data() as CatalogMeta;
      try {
        const lists = await Promise.all(
          Array.from({ length: meta.parts }, async (_, i) => {
            const cached = cache.get(i);
            if (cached && cached.hash === meta.hashes[i]) return cached.products;
            const partRef = doc(db, CATALOG_COLLECTION, `part-${i}`);
            // Si la parte guardada en este navegador sigue vigente, se usa sin leer del servidor
            let partSnap = null;
            try {
              const local = await getDocFromCache(partRef);
              if (local.exists() && local.data().hash === meta.hashes[i]) partSnap = local;
            } catch {
              // No está en caché
            }
            if (!partSnap) partSnap = await getDoc(partRef);
            const items = partSnap.exists()
              ? ((partSnap.data().products ?? []) as Sneaker[])
              : [];
            cache.set(i, { hash: meta.hashes[i], products: items });
            return items;
          })
        );
        if (current === version) onData(lists.flat());
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, CATALOG_COLLECTION, false);
        onError(error);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `${CATALOG_COLLECTION}/${CATALOG_META_ID}`, false);
      onError(error);
    }
  );
}

/** Lectura completa de la colección (1 lectura por producto). Solo bajo demanda desde el admin. */
export async function fetchAllProductsFromServer(): Promise<Sneaker[]> {
  const snap = await getDocsFromServer(collection(db, 'products'));
  return snap.docs.map((d) => d.data() as Sneaker);
}

export async function saveProductToFirestore(product: Sneaker): Promise<void> {
  const payload = sanitizeSneakerForFirestore(product);
  const safeId = String(payload.id);
  const path = `products/${safeId}`;
  try {
    await setDoc(doc(db, 'products', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Firestore admite máximo 500 escrituras por lote; usamos lotes más pequeños
// para poder guardar catálogos de 500, 1.000 o más productos.
export const PRODUCT_BATCH_SIZE = 250;

export async function seedProductsToFirestore(
  products: Sneaker[],
  onProgress?: (saved: number, total: number) => void
): Promise<void> {
  const path = 'products';
  const total = products.length;
  let saved = 0;
  try {
    for (let start = 0; start < total; start += PRODUCT_BATCH_SIZE) {
      const chunk = products.slice(start, start + PRODUCT_BATCH_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((p) => {
        const payload = sanitizeSneakerForFirestore(p);
        batch.set(doc(db, 'products', String(payload.id)), payload);
      });
      await batch.commit();
      saved += chunk.length;
      onProgress?.(saved, total);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
    const token = await auth.currentUser?.getIdToken();
    if (!token) return;
    await fetch('/api/notify/order.php', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ orderId, reason }),
    });
  } catch {
    // El aviso por correo es opcional: el pedido ya quedó guardado
  }
}

export async function saveOrderToFirestore(order: Order): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const base = { ...order, createdTs: order.createdTs || Date.now() };
    const payload = auth.currentUser?.uid ? { ...base, userId: auth.currentUser.uid } : base;
    await setDoc(doc(db, 'orders', order.id), stripUndefined(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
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
  const user = auth.currentUser;
  if (!user) throw new Error('Inicia sesión para subir el comprobante.');
  if (!file.type.startsWith('image/')) throw new Error('El comprobante debe ser una imagen (foto o captura).');

  onStage?.('compressing');
  const { blob, mimeType, stats } = await compressImageBlob(file, IMAGE_PROFILES.receipt);
  if (!/^image\/(jpeg|png|webp)$/.test(mimeType)) {
    throw new Error('Formato de imagen no compatible. Usa una foto JPG o PNG.');
  }
  if (blob.size > 3 * 1024 * 1024) throw new Error('La imagen es demasiado pesada (máximo 3 MB).');

  const ext = mimeType === 'image/webp' ? 'webp' : mimeType === 'image/png' ? 'png' : 'jpg';
  const safeId = orderId.replace(/[^A-Za-z0-9_-]/g, '');
  const fileRef = ref(storage, `payment-proofs/${user.uid}/${safeId}-${Date.now()}.${ext}`);

  onStage?.('uploading', 0);
  await new Promise<void>((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, blob, { contentType: mimeType });
    task.on(
      'state_changed',
      (snap) => onStage?.('uploading', Math.round((snap.bytesTransferred / Math.max(1, snap.totalBytes)) * 100)),
      reject,
      () => resolve()
    );
  });
  const url = await getDownloadURL(fileRef);

  onStage?.('saving');
  const uploadedAt = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'orders', orderId), { paymentProofUrl: url, paymentProofAt: uploadedAt });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
  // Correo a la tienda: el pedido ya tiene comprobante
  void notifyNewOrder(orderId, 'comprobante');
  return { url, uploadedAt, originalBytes: stats.originalBytes, compressedBytes: stats.compressedBytes };
}

/** Elimina el pedido (solo admin) y, si tiene, la foto del comprobante. */
export async function deleteOrderFromFirestore(order: Pick<Order, 'id' | 'paymentProofUrl'>): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    await deleteDoc(doc(db, 'orders', order.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  if (order.paymentProofUrl && isStorageUrl(order.paymentProofUrl)) {
    try {
      await deleteObject(ref(storage, order.paymentProofUrl));
    } catch {
      // El pedido ya se borró; un archivo huérfano no bloquea
    }
  }
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveReservationToFirestore(
  reservation: DropReservation
): Promise<void> {
  const path = `reservations/${reservation.id}`;
  try {
    const payload = auth.currentUser?.uid
      ? { ...reservation, userId: auth.currentUser.uid }
      : { ...reservation };
    await setDoc(doc(db, 'reservations', reservation.id), stripUndefined(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReservationStatusInFirestore(
  reservationId: string,
  status: ReservationStatus
): Promise<void> {
  const path = `reservations/${reservationId}`;
  try {
    await updateDoc(doc(db, 'reservations', reservationId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReservationFromFirestore(
  reservationId: string
): Promise<void> {
  const path = `reservations/${reservationId}`;
  try {
    await deleteDoc(doc(db, 'reservations', reservationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSettingsToFirestore(settings: StoreSettings): Promise<void> {
  const path = 'settings/store';
  try {
    await setDoc(doc(db, 'settings', 'store'), stripUndefined({ ...settings }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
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
  profile: ImageProfile = IMAGE_PROFILES.photo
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
    if (!compressed || compressed.size >= originalBytes) return unchanged();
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

/** Sube un blob ya comprimido a sneakers/ y devuelve su URL de descarga. */
export function uploadImageBlobToStorage(
  blob: Blob,
  hint: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (blob.size <= 0 || blob.size > MAX_IMAGE_BYTES) {
    return Promise.reject(new Error('La imagen comprimida supera los 5 MB permitidos.'));
  }
  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
  };
  const ext = extMap[blob.type] || 'webp';
  const unique = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  const storageRef = ref(storage, `sneakers/${storageSlug(hint)}-${unique}.${ext}`);

  return new Promise<string>((resolve, reject) => {
    const uploadTask = uploadBytesResumable(storageRef, blob, {
      contentType: blob.type || 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable',
    });
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress?.(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      reject,
      async () => {
        try {
          resolve(await getDownloadURL(uploadTask.snapshot.ref));
        } catch (err) {
          reject(err);
        }
      }
    );
  });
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

/** Descarga una imagen (requiere CORS habilitado en el bucket para URLs de Storage). */
export async function downloadImageBlob(url: string): Promise<Blob> {
  const path = storagePathFromUrl(url);
  // En la tienda publicada las fotos de Storage se leen a través del servidor propio (sin CORS)
  if (path && path.startsWith('sneakers/') && typeof window !== 'undefined' && /worldtenniscali\.com$/i.test(window.location.hostname)) {
    const res = await fetch(`/api/img/get.php?path=${encodeURIComponent(path)}`, { cache: 'no-store' });
    if (res.ok) return res.blob();
  }
  const res = await fetch(url, { mode: 'cors', credentials: 'omit', cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}

/** Ruta interna (sneakers/archivo.webp) a partir de una URL de descarga de Storage. */
export function storagePathFromUrl(url: string): string | null {
  const match = url.match(/\/o\/([^?]+)/);
  if (!match || !url.includes('firebasestorage')) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

export function isStorageUrl(url: string): boolean {
  return storagePathFromUrl(url) !== null;
}

export async function listStoredProductImages(): Promise<StoredMediaItem[]> {
  const folderRef = ref(storage, 'sneakers');
  const res = await listAll(folderRef);
  const items = await Promise.all(
    res.items.map(async (itemRef) => ({
      name: itemRef.name,
      fullPath: itemRef.fullPath,
      url: await getDownloadURL(itemRef),
    }))
  );
  return items;
}

export async function deleteStoredProductImage(fullPath: string): Promise<void> {
  if (!fullPath.startsWith('sneakers/')) {
    throw new Error('Ruta de archivo no permitida.');
  }
  await deleteObject(ref(storage, fullPath));
}


// ===================== Gestor de imágenes (peso y reemplazo en la misma dirección) =====================

/** URL pública de un archivo de sneakers/ (lectura pública), sin pedir token. */
export function publicStorageUrl(path: string): string {
  const bucket = storage.app.options.storageBucket || firebaseStorageBucketUrl.replace(/^gs:\/\//, '');
  return `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media`;
}

export interface StorageFileInfo {
  size: number;
  contentType: string;
  updated: string;
}

/** Peso y tipo de un archivo (no descarga la imagen). */
export async function getStorageFileInfo(path: string): Promise<StorageFileInfo> {
  const meta = await getMetadata(ref(storage, path));
  return { size: meta.size, contentType: meta.contentType || '', updated: meta.updated };
}

/** Todas las rutas de archivos en la carpeta de productos. */
export async function listProductStoragePaths(): Promise<string[]> {
  const res = await listAll(ref(storage, 'sneakers'));
  return res.items.map((i) => i.fullPath);
}

/**
 * Reemplaza el archivo en la MISMA ruta (el producto sigue apuntando al mismo archivo).
 * Devuelve la URL de descarga resultante (normalmente la misma).
 */
export function overwriteStorageImage(path: string, blob: Blob): Promise<string> {
  if (!path.startsWith('sneakers/')) return Promise.reject(new Error('Ruta de archivo no permitida.'));
  if (blob.size <= 0 || blob.size > MAX_IMAGE_BYTES) {
    return Promise.reject(new Error('La imagen comprimida supera los 5 MB permitidos.'));
  }
  const fileRef = ref(storage, path);
  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, blob, {
      contentType: blob.type || 'image/webp',
      // Caché corta: los navegadores toman la versión liviana pronto
      cacheControl: 'public, max-age=86400',
    });
    task.on('state_changed', undefined, reject, async () => {
      try {
        resolve(await getDownloadURL(fileRef));
      } catch (err) {
        reject(err);
      }
    });
  });
}
