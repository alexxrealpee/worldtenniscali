import { UsSize } from '../types/store';

export function formatCOP(amount: number): string {
  const formatted = new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `$${formatted} COP`;
}

export function formatCOPNumber(amount: number): string {
  const formatted = new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `$${formatted}`;
}

/** Tallas de la tienda: EUR 36 a EUR 44 (clave → número EUR y largo del pie en cm). */
export const SIZE_CONVERSION: Record<string, { eu: string; cm: string }> = {
  'EUR 36': { eu: '36', cm: '22.5' },
  'EUR 37': { eu: '37', cm: '23.5' },
  'EUR 38': { eu: '38', cm: '24' },
  'EUR 39': { eu: '39', cm: '25' },
  'EUR 40': { eu: '40', cm: '25' },
  'EUR 41': { eu: '41', cm: '26' },
  'EUR 42': { eu: '42', cm: '26.5' },
  'EUR 43': { eu: '43', cm: '27' },
  'EUR 44': { eu: '44', cm: '28' },
};

/** Talla por defecto cuando un producto no tiene ninguna disponible. */
export const DEFAULT_SIZE_KEY = 'EUR 41';

/** Monto mínimo para envío gratis. 0 = envío gratis en todos los pedidos. */
export const FREE_SHIPPING_THRESHOLD_COP = 0;
