import type { Sneaker } from '../types/store';

/**
 * Promoción general de la tienda: precio normal de referencia (se muestra tachado).
 * Todo producto con precio menor aparece en oferta: precio normal tachado + precio de promoción.
 * Para cambiar la promoción en toda la tienda, ajusta este valor.
 */
export const STORE_REGULAR_PRICE_COP = 250000;

/** Devuelve el producto con su precio normal tachado y % de descuento de la promoción. */
export function withStorePromo(product: Sneaker): Sneaker {
  const price = product.priceCop;
  if (!(price > 0)) return product;
  const regular = Math.max(product.originalPriceCop ?? 0, STORE_REGULAR_PRICE_COP);
  if (price >= regular) return product;
  const discountPercent = Math.round((1 - price / regular) * 100);
  if (
    product.isOffer &&
    product.originalPriceCop === regular &&
    product.discountPercent === discountPercent
  ) {
    return product;
  }
  return { ...product, isOffer: true, originalPriceCop: regular, discountPercent };
}

/** Precio de promoción de la gran oferta (lo que se muestra en la portada). */
export const STORE_PROMO_PRICE_COP = 150000;
export const STORE_PROMO_DISCOUNT_PERCENT = Math.round(
  (1 - STORE_PROMO_PRICE_COP / STORE_REGULAR_PRICE_COP) * 100
);
