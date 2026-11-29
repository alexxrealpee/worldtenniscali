import type { Sneaker } from '../types/store';

/**
 * Promoción de la tienda: los productos con el precio de promoción (150.000) se muestran
 * con el precio normal (250.000) tachado. Los productos con otro precio se ven normales.
 * Para cambiar la promoción, ajusta estos dos valores.
 */
export const STORE_REGULAR_PRICE_COP = 250000;
export const STORE_PROMO_PRICE_COP = 150000;
export const STORE_PROMO_DISCOUNT_PERCENT = Math.round(
  (1 - STORE_PROMO_PRICE_COP / STORE_REGULAR_PRICE_COP) * 100
);

/** Devuelve el producto con su precio normal tachado y % de descuento si está en la promoción. */
export function withStorePromo(product: Sneaker): Sneaker {
  if (product.priceCop !== STORE_PROMO_PRICE_COP) return product;
  if (
    product.isOffer &&
    product.originalPriceCop === STORE_REGULAR_PRICE_COP &&
    product.discountPercent === STORE_PROMO_DISCOUNT_PERCENT
  ) {
    return product;
  }
  return {
    ...product,
    isOffer: true,
    originalPriceCop: STORE_REGULAR_PRICE_COP,
    discountPercent: STORE_PROMO_DISCOUNT_PERCENT,
  };
}
