import type { Order } from '../types/store';

const MONTHS: Record<string, number> = {
  ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, sept: 8, set: 8, oct: 9, nov: 10, dic: 11,
  jan: 0, apr: 3, aug: 7, dec: 11,
};

/** Convierte el texto de fecha guardado ("29 nov 2026", "29 de nov. de 2026" o ISO) en milisegundos. */
export function parseOrderDate(createdAt?: string): number {
  if (!createdAt) return 0;
  const iso = Date.parse(createdAt);
  if (/^\d{4}-\d{2}-\d{2}/.test(createdAt) && !Number.isNaN(iso)) return iso;
  const m = createdAt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .match(/(\d{1,2})\D+?([a-z]{3,4})\D*?(\d{4})/);
  if (m) {
    const month = MONTHS[m[2]] ?? MONTHS[m[2].slice(0, 3)];
    if (month !== undefined) return new Date(Number(m[3]), month, Number(m[1]), 12).getTime();
  }
  return Number.isNaN(iso) ? 0 : iso;
}

/** Momento del pedido: marca exacta (createdTs) o, en pedidos antiguos, la fecha guardada. */
export function orderTime(order: Pick<Order, 'createdAt'> & { createdTs?: number }): number {
  return typeof order.createdTs === 'number' && order.createdTs > 0 ? order.createdTs : parseOrderDate(order.createdAt);
}

/** Más reciente primero. */
export function sortOrdersNewestFirst<T extends Pick<Order, 'createdAt'> & { createdTs?: number }>(orders: T[]): T[] {
  return [...orders].sort((a, b) => orderTime(b) - orderTime(a));
}
