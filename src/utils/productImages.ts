import { Sneaker } from '../types/store';

export const MAX_PRODUCT_IMAGES = 3;

/** Fotos del producto en orden (la primera es la principal), sin vacíos ni duplicados, máximo 3. */
export function getProductImages(product: Pick<Sneaker, 'image' | 'images'>): string[] {
  const all = [product.image, ...(product.images ?? [])]
    .map((src) => (src ?? '').trim())
    .filter(Boolean);
  return Array.from(new Set(all)).slice(0, MAX_PRODUCT_IMAGES);
}

/** Imagen para tarjetas y listas: la miniatura si existe, si no la foto principal. */
export function getProductThumb(product: Pick<Sneaker, 'image' | 'thumbnail'>): string {
  return product.thumbnail?.trim() || product.image;
}

/** Devuelve el producto con la foto de la posición `slot` reemplazada (o quitada si `url` está vacío). */
export function setProductImageSlot<T extends Pick<Sneaker, 'image' | 'images' | 'thumbnail'>>(
  product: T,
  slot: number,
  url: string
): T {
  const slots = [...getProductImages(product)];
  while (slots.length < MAX_PRODUCT_IMAGES) slots.push('');
  slots[slot] = url.trim();
  const images = slots.filter(Boolean).slice(0, MAX_PRODUCT_IMAGES);
  const image = images[0] ?? product.image;
  const next: T = { ...product, image, images };
  // Si cambia la foto principal, la miniatura vieja ya no corresponde
  if (image !== product.image) delete next.thumbnail;
  return next;
}
