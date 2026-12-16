/** Integración con Addi (pago en cuotas). Las credenciales viven solo en el servidor Node (server/addi.mjs). */
export const ADDI_ALLY_SLUG = 'worldtennis13-ecommerce';
const ADDI_API_BASE = '/api/addi';

export interface AddiConfig {
  minAmount: number;
  maxAmount: number;
  isActiveAlly?: boolean;
}

/** Monto mínimo y máximo que financia Addi (público). */
export async function fetchAddiConfig(amount: number): Promise<AddiConfig | null> {
  try {
    const r = await fetch(
      `https://channels-public-api.addi.com/allies/${ADDI_ALLY_SLUG}/config?requestedamount=${Math.round(amount)}`
    );
    if (!r.ok) return null;
    const j = await r.json();
    return { minAmount: Number(j.minAmount) || 0, maxAmount: Number(j.maxAmount) || 0, isActiveAlly: j.isActiveAlly };
  } catch {
    return null;
  }
}

export interface AddiApplicationInput {
  orderId: string;
  items: { id: string; quantity: number; size: string }[];
  client: {
    idNumber: string;
    firstName: string;
    lastName: string;
    email: string;
    cellphone: string;
    address: string;
    city: string;
  };
}

/** Crea la solicitud en Addi (vía servidor) y devuelve la URL a la que se envía al cliente. */
export async function createAddiApplication(input: AddiApplicationInput): Promise<string> {
  let r: Response;
  try {
    r = await fetch(`${ADDI_API_BASE}/crear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error('No hay conexión con el servidor de pagos.');
  }
  let data: { redirectUrl?: string; error?: string } = {};
  try {
    data = await r.json();
  } catch {
    throw new Error('El pago con Addi aún no está disponible en este servidor.');
  }
  if (!r.ok || !data.redirectUrl) throw new Error(data.error || 'Addi no pudo iniciar la solicitud.');
  return data.redirectUrl;
}

export type AddiStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'DECLINED' | 'ABANDONED' | 'INTERNAL_ERROR' | 'CREATED' | 'UNKNOWN';

export async function fetchAddiStatus(orderId: string): Promise<AddiStatus> {
  try {
    const r = await fetch(`${ADDI_API_BASE}/estado?orderId=${encodeURIComponent(orderId)}`, { cache: 'no-store' });
    if (!r.ok) return 'UNKNOWN';
    const j = await r.json();
    return (String(j.status || 'UNKNOWN').toUpperCase() as AddiStatus);
  } catch {
    return 'UNKNOWN';
  }
}

export const ADDI_FINAL_FAIL: AddiStatus[] = ['REJECTED', 'DECLINED', 'ABANDONED', 'INTERNAL_ERROR'];

/** Separa nombre completo en nombres y apellidos (Addi los pide por separado). */
export function splitFullName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] ?? '', lastName: parts[0] ?? '' };
  if (parts.length === 2) return { firstName: parts[0], lastName: parts[1] };
  if (parts.length === 3) return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
  return { firstName: parts.slice(0, 2).join(' '), lastName: parts.slice(2).join(' ') };
}

let widgetScriptPromise: Promise<void> | null = null;
/** Carga el script oficial del widget de Addi (una sola vez). */
export function loadAddiWidgetScript(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  if (!widgetScriptPromise) {
    widgetScriptPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://s3.amazonaws.com/widgets.addi.com/bundle.min.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.body.appendChild(s);
    });
  }
  return widgetScriptPromise;
}
