import { Analytics, getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  listAll,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import firebaseConfigJson from '../config/firebase.json';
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
export const MEDIA_STORAGE_BUCKET = 'gs://worldtenniscali-551d9.firebasestorage.app';

const rawBucket =
  import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigJson.storageBucket;
const normalizedBucketUrl = rawBucket.startsWith('gs://') ? rawBucket : `gs://${rawBucket}`;

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfigJson.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigJson.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfigJson.projectId,
  storageBucket: rawBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigJson.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfigJson.appId,
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || firebaseConfigJson.measurementId,
};

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp);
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
  if (user.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL) {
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
  if (user.email.trim().toLowerCase() !== ADMIN_BOOTSTRAP_EMAIL) return;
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

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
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

export function subscribeOrders(
  onData: (orders: Order[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'orders';
  return onSnapshot(
    collection(db, path),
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
      : [{ size: 'US 9', colSize: '41', inStock: true }];
  const safeSpecs = Array.isArray(product.specs)
    ? product.specs.slice(0, 20).map((sp) => ({ ...sp }))
    : [];
  const safeImage =
    (product.image || '').trim().slice(0, 1024) ||
    '/src/assets/images/hero_sneaker_drop_1795326726653.jpg';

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

export async function seedProductsToFirestore(products: Sneaker[]): Promise<void> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    products.forEach((p) => {
      const payload = sanitizeSneakerForFirestore(p);
      batch.set(doc(db, 'products', String(payload.id)), payload);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveOrderToFirestore(order: Order): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const payload = auth.currentUser?.uid
      ? { ...order, userId: auth.currentUser.uid }
      : { ...order };
    await setDoc(doc(db, 'orders', order.id), stripUndefined(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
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
const MAX_IMAGE_DIMENSION = 1400;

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

function loadHtmlImage(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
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

async function encodeImageOnCanvas(
  source: {
    width: number;
    height: number;
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  },
  maxDim: number,
  quality: number
): Promise<Blob | null> {
  const longestSide = Math.max(source.width, source.height);
  const scale = longestSide > maxDim ? maxDim / longestSide : 1;
  const targetWidth = Math.max(1, Math.round(source.width * scale));
  const targetHeight = Math.max(1, Math.round(source.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  source.draw(ctx, targetWidth, targetHeight);

  const webpBlob = await canvasToBlobAsync(canvas, 'image/webp', quality);
  if (webpBlob && webpBlob.type === 'image/webp') {
    return webpBlob;
  }

  return canvasToBlobAsync(canvas, 'image/jpeg', Math.min(0.86, quality + 0.04));
}

export async function compressProductImage(file: File): Promise<{
  blob: Blob;
  mimeType: string;
  stats: ImageCompressionStats;
}> {
  const originalBytes = file.size;
  if (typeof document === 'undefined') {
    return {
      blob: file,
      mimeType: file.type,
      stats: { originalBytes, compressedBytes: originalBytes, savedPercent: 0, mimeType: file.type },
    };
  }

  let bitmap: ImageBitmap | null = null;
  let htmlSource: Awaited<ReturnType<typeof loadHtmlImage>> | null = null;

  try {
    let source: {
      width: number;
      height: number;
      draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
    };

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file);
        source = {
          width: bitmap.width,
          height: bitmap.height,
          draw: (ctx, w, h) => ctx.drawImage(bitmap!, 0, 0, w, h),
        };
      } catch {
        htmlSource = await loadHtmlImage(file);
        source = htmlSource;
      }
    } else {
      htmlSource = await loadHtmlImage(file);
      source = htmlSource;
    }

    let compressed = await encodeImageOnCanvas(source, MAX_IMAGE_DIMENSION, 0.82);

    // Segunda pasada si sigue siendo pesada (> 900 KB)
    if (compressed && compressed.size > 900 * 1024) {
      const tighter = await encodeImageOnCanvas(source, 1200, 0.72);
      if (tighter && tighter.size < compressed.size) {
        compressed = tighter;
      }
    }

    if (!compressed || (compressed.size >= originalBytes && originalBytes <= MAX_IMAGE_BYTES)) {
      return {
        blob: file,
        mimeType: file.type,
        stats: {
          originalBytes,
          compressedBytes: originalBytes,
          savedPercent: 0,
          mimeType: file.type,
        },
      };
    }

    const savedPercent = Math.max(
      0,
      Math.round(((originalBytes - compressed.size) / originalBytes) * 100)
    );

    return {
      blob: compressed,
      mimeType: compressed.type || 'image/webp',
      stats: {
        originalBytes,
        compressedBytes: compressed.size,
        savedPercent,
        mimeType: compressed.type || 'image/webp',
      },
    };
  } finally {
    bitmap?.close();
    htmlSource?.cleanup();
  }
}

export async function uploadProductImageToStorage(
  file: File,
  productHint = 'sneaker',
  onProgress?: (percent: number) => void,
  onCompressed?: (stats: ImageCompressionStats) => void
): Promise<string> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error('Formato no permitido. Usa JPG, PNG, WebP o AVIF.');
  }
  if (file.size <= 0 || file.size > MAX_INPUT_IMAGE_BYTES) {
    throw new Error('La imagen debe pesar máximo 25 MB antes de comprimir.');
  }

  const { blob, mimeType, stats } = await compressProductImage(file);
  if (blob.size <= 0 || blob.size > MAX_IMAGE_BYTES) {
    throw new Error('Incluso comprimida, la imagen supera los 5 MB permitidos.');
  }

  onCompressed?.(stats);

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
  };
  const ext = extMap[mimeType] || 'webp';
  const safeSlug =
    productHint
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48) || 'sneaker';

  const filePath = `sneakers/${safeSlug}-${Date.now()}.${ext}`;
  const storageRef = ref(storage, filePath);

  return new Promise<string>((resolve, reject) => {
    const uploadTask = uploadBytesResumable(storageRef, blob, {
      contentType: mimeType,
      cacheControl: 'public, max-age=31536000',
    });

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress?.(pct);
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(downloadUrl);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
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
