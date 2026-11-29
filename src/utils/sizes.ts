import type { SizeAvailability, Sneaker } from '../types/store';

/** Tallas de la tienda (EUR). */
export const EUR_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44'] as const;

export const sizeKey = (eur: string) => `EUR ${eur}`;

function isNormalized(sizes: SizeAvailability[] | undefined): boolean {
  return (
    Array.isArray(sizes) &&
    sizes.length === EUR_SIZES.length &&
    sizes.every((s, i) => s.colSize === EUR_SIZES[i] && s.size === sizeKey(EUR_SIZES[i]))
  );
}

/** Curva completa EUR 36–44 (todas disponibles) para productos nuevos. */
export function defaultSizeCurve(inStock = true): SizeAvailability[] {
  return EUR_SIZES.map((eur) => ({ size: sizeKey(eur), colSize: eur, inStock }));
}

/**
 * Convierte las tallas de un producto a la curva EUR 36–44.
 * Conserva la disponibilidad de cada número (p. ej. la antigua "38 COL" pasa a EUR 38);
 * las tallas que no existían quedan agotadas hasta que se activen en el panel.
 */
export function normalizeProductSizes(product: Sneaker): Sneaker {
  if (isNormalized(product.sizes)) return product;
  const stock = new Map<string, boolean>();
  for (const s of product.sizes ?? []) {
    const n = String(s.colSize ?? '').replace(',', '.').trim();
    if (n) stock.set(n, (stock.get(n) ?? false) || !!s.inStock);
  }
  return {
    ...product,
    sizes: EUR_SIZES.map((eur) => ({ size: sizeKey(eur), colSize: eur, inStock: stock.get(eur) ?? false })),
  };
}

export function normalizeAllSizes(products: Sneaker[]): Sneaker[] {
  let changed = false;
  const out = products.map((p) => {
    const n = normalizeProductSizes(p);
    if (n !== p) changed = true;
    return n;
  });
  return changed ? out : products;
}
