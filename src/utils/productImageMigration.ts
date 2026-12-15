import { uploadProductImageToStorage, uploadProductThumbnail } from '../lib/tienda';
import { Sneaker } from '../types/store';
import { getProductImages, MAX_PRODUCT_IMAGES } from './productImages';

/** Una foto es "externa" si vive fuera de img.linnk.pro y fuera de esta tienda. */
export function isExternalImage(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  // Las de img.linnk.pro ya están en la tienda; las de Firebase se pasan con "Fotos en Hostinger"
  if (url.includes('img.linnk.pro/') || url.includes('firebasestorage.googleapis.com') || url.includes('.firebasestorage.app')) {
    return false;
  }
  try {
    return new URL(url).origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function countExternalImages(products: Sneaker[]): number {
  const urls = new Set<string>();
  products.forEach((p) => getProductImages(p).forEach((u) => isExternalImage(u) && urls.add(u)));
  return urls.size;
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

async function fetchImage(url: string): Promise<Blob> {
  const attempt = async (target: string) => {
    const res = await fetch(target, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (!IMAGE_TYPES.includes(blob.type)) {
      throw new Error(`formato ${blob.type || 'desconocido'} no admitido (usa JPG, PNG, WebP o AVIF)`);
    }
    return blob;
  };
  try {
    return await attempt(url);
  } catch (direct) {
    // Si el hosting bloquea la descarga directa (CORS), se usa la ruta del plugin WTC Exportador
    const proxy = `${new URL(url).origin}/?rest_route=/wtc/v1/imagen&src=${encodeURIComponent(url)}`;
    try {
      return await attempt(proxy);
    } catch {
      throw direct instanceof Error ? direct : new Error(String(direct));
    }
  }
}

function fileNameFromUrl(url: string, type: string): string {
  const base =
    decodeURIComponent(new URL(url).pathname.split('/').pop() || 'foto').replace(/\.[^.]+$/, '') ||
    'foto';
  const ext = type.split('/')[1] || 'jpg';
  return `${base}.${ext}`;
}

export interface PhotoCopyResult {
  products: Sneaker[];
  copied: number;
  failed: { url: string; error: string }[];
}

/**
 * Descarga las fotos externas de los productos, las comprime y las sube a img.linnk.pro.
 * Las que fallan se dejan con su enlace original y se reportan.
 */
export async function copyProductPhotosToStorage(
  products: Sneaker[],
  onProgress?: (done: number, total: number) => void,
  concurrency = 4
): Promise<PhotoCopyResult> {
  const queue: string[] = [];
  products.forEach((p) =>
    getProductImages(p).forEach((u) => {
      if (isExternalImage(u) && !queue.includes(u)) queue.push(u);
    })
  );

  const mainPhotos = new Set(products.map((p) => getProductImages(p)[0]).filter(Boolean));
  const replaced = new Map<string, string>();
  const thumbnails = new Map<string, string>(); // foto principal original => miniatura
  const failed: PhotoCopyResult['failed'] = [];
  let done = 0;
  let next = 0;
  onProgress?.(0, queue.length);

  const worker = async () => {
    while (next < queue.length) {
      const url = queue[next++];
      try {
        const blob = await fetchImage(url);
        const file = new File([blob], fileNameFromUrl(url, blob.type), { type: blob.type });
        const hint = file.name.replace(/\.[^.]+$/, '');
        replaced.set(url, await uploadProductImageToStorage(file, hint));
        if (mainPhotos.has(url)) {
          try {
            thumbnails.set(url, await uploadProductThumbnail(blob, hint));
          } catch {
            // Sin miniatura la tienda usa la foto principal
          }
        }
      } catch (err) {
        failed.push({ url, error: err instanceof Error ? err.message : String(err) });
      }
      done++;
      onProgress?.(done, queue.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));

  const updated = products.map((p) => {
    const original = getProductImages(p);
    const images = original.map((u) => replaced.get(u) ?? u).slice(0, MAX_PRODUCT_IMAGES);
    const thumbnail = original[0] ? thumbnails.get(original[0]) : undefined;
    return { ...p, image: images[0] ?? p.image, images, ...(thumbnail ? { thumbnail } : {}) };
  });

  return { products: updated, copied: replaced.size, failed };
}
