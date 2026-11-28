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

export const SIZE_CONVERSION: Record<UsSize, { eu: string; cm: string }> = {
  'US 7': { eu: '38', cm: '25.0' },
  'US 8': { eu: '39', cm: '26.0' },
  'US 8.5': { eu: '40', cm: '26.5' },
  'US 9': { eu: '41', cm: '27.0' },
  'US 9.5': { eu: '41.5', cm: '27.5' },
  'US 10': { eu: '42', cm: '28.0' },
  'US 11': { eu: '43', cm: '29.0' },
  'US 12': { eu: '44', cm: '30.0' },
};

/** Monto mínimo para envío gratis. 0 = envío gratis en todos los pedidos. */
export const FREE_SHIPPING_THRESHOLD_COP = 0;
