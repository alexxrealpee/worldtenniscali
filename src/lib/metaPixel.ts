import { META_PIXEL_ID } from '../config/meta';
import type { CartItem, Order, Sneaker } from '../types/store';

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  loaded?: boolean;
  version?: string;
  push?: unknown;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

let initialized = false;
let activePixelId = '';
let scriptStatus: 'idle' | 'loading' | 'loaded' | 'blocked' = 'idle';

export function getMetaPixelStatus() {
  return { initialized, pixelId: activePixelId, scriptStatus };
}

/** Etiqueta de verificación de dominio de Meta (además se recomienda verificar por DNS). */
export function applyMetaDomainVerification(code?: string) {
  if (typeof document === 'undefined' || !code) return;
  let tag = document.querySelector('meta[name="facebook-domain-verification"]') as HTMLMetaElement | null;
  if (!tag) {
    tag = document.createElement('meta');
    tag.name = 'facebook-domain-verification';
    document.head.appendChild(tag);
  }
  tag.content = code;
}

/**
 * Carga el Pixel de Meta (código oficial) una sola vez.
 * Usa el ID configurado en el panel (o el de VITE_META_PIXEL_ID). Sin ID no hace nada.
 */
export function initMetaPixel(pixelIdFromSettings?: string): void {
  const pixelId = (pixelIdFromSettings || META_PIXEL_ID || '').replace(/\D/g, '');
  if (initialized || !pixelId || typeof window === 'undefined') return;
  initialized = true;
  activePixelId = pixelId;
  if (!window.fbq) {
    const fbq: Fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue!.push(args);
    } as Fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    window.fbq = fbq;
    window._fbq = fbq;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    scriptStatus = 'loading';
    script.onload = () => {
      scriptStatus = 'loaded';
    };
    script.onerror = () => {
      scriptStatus = 'blocked';
    };
    document.head.appendChild(script);
  }
  window.fbq!('init', pixelId);
  window.fbq!('track', 'PageView');
}

function track(event: string, params?: Record<string, unknown>, eventId?: string) {
  if (!initialized || !window.fbq) return;
  if (eventId) window.fbq('track', event, params ?? {}, { eventID: eventId });
  else window.fbq('track', event, params ?? {});
}

const contentId = (s: Pick<Sneaker, 'sku' | 'id'>) => s.sku || s.id;

export const metaEvents = {
  pageView: () => track('PageView'),
  viewContent: (s: Sneaker) =>
    track('ViewContent', {
      content_ids: [contentId(s)],
      content_name: s.name,
      content_category: s.brand,
      content_type: 'product',
      value: s.priceCop,
      currency: 'COP',
    }),
  addToCart: (s: Sneaker, quantity = 1) =>
    track('AddToCart', {
      content_ids: [contentId(s)],
      content_name: s.name,
      content_type: 'product',
      contents: [{ id: contentId(s), quantity }],
      value: s.priceCop * quantity,
      currency: 'COP',
    }),
  addToWishlist: (s: Sneaker) =>
    track('AddToWishlist', {
      content_ids: [contentId(s)],
      content_name: s.name,
      value: s.priceCop,
      currency: 'COP',
    }),
  initiateCheckout: (items: CartItem[], total: number) =>
    track('InitiateCheckout', {
      content_ids: items.map((i) => contentId(i.sneaker)),
      contents: items.map((i) => ({ id: contentId(i.sneaker), quantity: i.quantity })),
      content_type: 'product',
      num_items: items.reduce((n, i) => n + i.quantity, 0),
      value: total,
      currency: 'COP',
    }),
  purchase: (order: Order, skuById: (id: string) => string) =>
    track(
      'Purchase',
      {
        content_ids: order.items.map((i) => skuById(i.id)),
        contents: order.items.map((i) => ({ id: skuById(i.id), quantity: i.quantity, item_price: i.unitPriceCop })),
        content_type: 'product',
        num_items: order.items.reduce((n, i) => n + i.quantity, 0),
        value: order.totalCop,
        currency: 'COP',
      },
      // eventID = id del pedido: evita contar dos veces si luego se usa la API de conversiones
      order.id
    ),
  search: (query: string) => track('Search', { search_string: query }),
  contact: () => track('Contact'),
  /** Evento de prueba desde el panel (aparece en "Probar eventos" del Administrador de eventos). */
  test: () => track('PageView'),
};
