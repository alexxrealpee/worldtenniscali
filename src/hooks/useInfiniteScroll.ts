import { useEffect, useRef } from 'react';

/**
 * Llama a `onLoadMore` cuando el elemento centinela se acerca a la pantalla.
 * Devuelve la ref que se pone en ese elemento (al final de la lista).
 */
export function useInfiniteScroll<T extends HTMLElement = HTMLDivElement>(
  onLoadMore: () => void,
  enabled: boolean,
  /** Cambia cuando se cargan más elementos (p. ej. cuántos se muestran); vuelve a revisar el centinela. */
  loadedCount = 0,
  rootMargin = '800px'
) {
  const sentinelRef = useRef<T | null>(null);
  const callbackRef = useRef(onLoadMore);
  callbackRef.current = onLoadMore;

  useEffect(() => {
    const node = sentinelRef.current;
    if (!enabled || !node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) callbackRef.current();
      },
      { rootMargin }
    );
    observer.observe(node);
    return () => observer.disconnect();
    // Al volver a observar, el navegador avisa de inmediato si el centinela sigue visible
  }, [enabled, rootMargin, loadedCount]);

  return sentinelRef;
}
