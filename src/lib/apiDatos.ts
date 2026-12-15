// Cliente de la API de datos (MySQL en Hostinger). Reemplaza las lecturas/escrituras de Firestore.
// El inicio de sesión sigue en Firebase Auth: cada petición lleva el token de la sesión actual.
import type { Auth } from 'firebase/auth';

let authRef: Auth | null = null;
export function usarAuth(a: Auth) {
  authRef = a;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    // "permission" en el texto: la app ya muestra avisos de permisos con esa palabra
    super(status === 401 || status === 403 ? `permission-denied: ${message}` : message);
    this.status = status;
  }
}

async function token(): Promise<string | null> {
  const u = authRef?.currentUser;
  return u ? u.getIdToken() : null;
}

export async function api<T>(
  ruta: string,
  opciones: { method?: string; body?: unknown; headers?: Record<string, string>; sinSesion?: boolean } = {}
): Promise<{ status: number; data: T | null; headers: Headers }> {
  const headers: Record<string, string> = { ...(opciones.headers ?? {}) };
  if (opciones.body !== undefined) headers['Content-Type'] = 'application/json';
  if (!opciones.sinSesion) {
    const t = await token();
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  const r = await fetch(`/api${ruta}`, {
    method: opciones.method ?? 'GET',
    headers,
    body: opciones.body !== undefined ? JSON.stringify(opciones.body) : undefined,
    cache: 'no-store',
  });
  if (r.status === 304) return { status: 304, data: null, headers: r.headers };
  let data: unknown = null;
  try {
    data = await r.json();
  } catch {
    data = null;
  }
  if (!r.ok && r.status !== 404) {
    const msg = (data as { error?: string } | null)?.error ?? `Error ${r.status}`;
    throw new ApiError(r.status, msg);
  }
  return { status: r.status, data: data as T, headers: r.headers };
}

/**
 * Lee cada cierto tiempo (reemplaza a onSnapshot). Si la pestaña está oculta no consulta,
 * y al volver a ella actualiza de inmediato. Devuelve la función para dejar de escuchar.
 */
export function sondear<T>(
  cargar: () => Promise<T | undefined>,
  cadaMs: number,
  onData: (d: T) => void,
  onError: (e: unknown) => void
): () => void {
  let activo = true;
  let enCurso = false;
  let timer: number | undefined;
  const programar = () => {
    if (activo) timer = window.setTimeout(vuelta, cadaMs);
  };
  const vuelta = async () => {
    if (!activo || enCurso) return;
    if (typeof document !== 'undefined' && document.hidden) return programar();
    enCurso = true;
    try {
      const d = await cargar();
      if (activo && d !== undefined) onData(d);
    } catch (e) {
      if (activo) onError(e);
    } finally {
      enCurso = false;
      programar();
    }
  };
  const alVolver = () => {
    if (!document.hidden && !enCurso) {
      window.clearTimeout(timer);
      void vuelta();
    }
  };
  document.addEventListener('visibilitychange', alVolver);
  void vuelta();
  return () => {
    activo = false;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', alVolver);
  };
}
