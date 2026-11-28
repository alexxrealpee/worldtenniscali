import {
  compressImageBlob,
  deleteStoredProductImage,
  downloadImageBlob,
  IMAGE_PROFILES,
  isStorageUrl,
  storagePathFromUrl,
  uploadImageBlobToStorage,
  uploadProductThumbnail,
} from '../lib/firebase';
import { Order, Sneaker } from '../types/store';
import { getProductImages } from './productImages';

export interface OptimizeOptions {
  /** Solo se recomprimen fotos que pesen más que esto. */
  recompressAboveBytes: number;
  /** Crear miniaturas a los productos que no tienen. */
  makeThumbnails: boolean;
}

export interface OptimizeProgress {
  done: number;
  total: number;
  beforeBytes: number;
  afterBytes: number;
}

export interface OptimizeResult {
  /** Solo los productos que cambiaron (para guardar menos documentos). */
  changed: Sneaker[];
  /** Archivos viejos que quedan sin uso una vez guardados los productos. */
  obsoletePaths: string[];
  beforeBytes: number;
  afterBytes: number;
  recompressed: number;
  thumbnails: number;
  failures: { url: string; error: string }[];
}

export class StorageCorsError extends Error {}

function hintFromUrl(url: string): string {
  const path = storagePathFromUrl(url) ?? url;
  return (path.split('/').pop() ?? 'foto').replace(/\.[^.]+$/, '').replace(/-\d{10,}[a-z0-9]*$/, '');
}

/**
 * Recomprime las fotos de Storage que pesan más de lo necesario y crea miniaturas.
 * No borra nada: devuelve los archivos que quedarán obsoletos para borrarlos
 * después de guardar los productos.
 */
export async function optimizeProductImages(
  products: Sneaker[],
  options: OptimizeOptions,
  onProgress?: (p: OptimizeProgress) => void,
  concurrency = 4
): Promise<OptimizeResult> {
  const queue: string[] = [];
  const needsThumb = new Set<string>(); // fotos principales sin miniatura
  products.forEach((p) => {
    const photos = getProductImages(p).filter(isStorageUrl);
    photos.forEach((u) => {
      if (!queue.includes(u)) queue.push(u);
    });
    const main = getProductImages(p)[0];
    if (options.makeThumbnails && main && isStorageUrl(main) && !p.thumbnail) needsThumb.add(main);
  });

  // Prueba de descarga: sin CORS en el bucket el navegador no puede leer las fotos
  if (queue.length > 0) {
    try {
      await downloadImageBlob(queue[0]);
    } catch (err) {
      if (err instanceof TypeError) {
        throw new StorageCorsError(
          'El navegador no puede descargar las fotos de Storage: falta configurar CORS en el bucket.'
        );
      }
    }
  }

  const replaced = new Map<string, string>();
  const thumbs = new Map<string, string>();
  const failures: OptimizeResult['failures'] = [];
  let before = 0;
  let after = 0;
  let done = 0;
  let next = 0;
  onProgress?.({ done, total: queue.length, beforeBytes: 0, afterBytes: 0 });

  const worker = async () => {
    while (next < queue.length) {
      const url = queue[next++];
      try {
        const blob = await downloadImageBlob(url);
        const hint = hintFromUrl(url);
        before += blob.size;
        let finalSize = blob.size;

        if (blob.size > options.recompressAboveBytes || blob.type !== 'image/webp') {
          const { blob: smaller } = await compressImageBlob(blob, IMAGE_PROFILES.photo);
          // Solo vale la pena si ahorra al menos 10 %
          if (smaller !== blob && smaller.size < blob.size * 0.9) {
            replaced.set(url, await uploadImageBlobToStorage(smaller, hint));
            finalSize = smaller.size;
          }
        }
        after += finalSize;

        if (needsThumb.has(url)) {
          thumbs.set(url, await uploadProductThumbnail(blob, hint));
        }
      } catch (err) {
        failures.push({ url, error: err instanceof Error ? err.message : String(err) });
      }
      done++;
      onProgress?.({ done, total: queue.length, beforeBytes: before, afterBytes: after });
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));

  const changed: Sneaker[] = [];
  const allAfter = products.map((p) => {
    const photos = getProductImages(p);
    const images = photos.map((u) => replaced.get(u) ?? u);
    const thumbnail = photos[0] ? thumbs.get(photos[0]) : undefined;
    const touched = images.some((u, i) => u !== photos[i]) || Boolean(thumbnail);
    if (!touched) return p;
    const updated: Sneaker = {
      ...p,
      image: images[0] ?? p.image,
      images,
      ...(thumbnail ? { thumbnail } : {}),
    };
    changed.push(updated);
    return updated;
  });

  // Archivos reemplazados que ningún producto sigue usando
  const stillUsed = new Set<string>();
  allAfter.forEach((p) => {
    getProductImages(p).forEach((u) => stillUsed.add(u));
    if (p.thumbnail) stillUsed.add(p.thumbnail);
  });
  const obsoletePaths = [...replaced.keys()]
    .filter((u) => !stillUsed.has(u))
    .map((u) => storagePathFromUrl(u))
    .filter((p): p is string => Boolean(p));

  return {
    changed,
    obsoletePaths,
    beforeBytes: before,
    afterBytes: after,
    recompressed: replaced.size,
    thumbnails: thumbs.size,
    failures,
  };
}

/** Borra de Storage los archivos viejos, sin tocar los que usan pedidos ya hechos. */
export async function deleteObsoleteImages(
  paths: string[],
  orders: Order[],
  onProgress?: (done: number, total: number) => void
): Promise<{ deleted: number; kept: number; failed: number }> {
  const usedByOrders = new Set(
    orders.flatMap((o) => o.items.map((i) => storagePathFromUrl(i.image))).filter(Boolean)
  );
  const toDelete = paths.filter((p) => !usedByOrders.has(p));
  let deleted = 0;
  let failed = 0;
  let next = 0;
  const worker = async () => {
    while (next < toDelete.length) {
      const path = toDelete[next++];
      try {
        await deleteStoredProductImage(path);
        deleted++;
      } catch {
        failed++;
      }
      onProgress?.(deleted + failed, toDelete.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, toDelete.length) }, worker));
  return { deleted, kept: paths.length - toDelete.length, failed };
}
