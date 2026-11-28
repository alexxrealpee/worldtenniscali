import { useEffect, useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  /** Imagen alterna si falla la principal (p. ej. foto completa si falla la miniatura). */
  fallbackSrc?: string;
  /** 'lazy' (por defecto) solo descarga la imagen cuando se acerca a la pantalla. */
  loading?: 'lazy' | 'eager';
}

function isSafeImageSrc(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel = 'ARCHIVO CALI SOLE',
  fallbackSrc,
  loading = 'lazy',
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    setHasError(false);
    setUseFallback(false);
  }, [src]);

  const currentSrc = useFallback && fallbackSrc ? fallbackSrc : src;

  if (hasError || !isSafeImageSrc(currentSrc)) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F5F5F5] text-black p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="mb-2 text-[#707070]"
          aria-hidden="true"
        >
          <path d="M3 16h18v3H3z" />
          <path d="M5 16l2.5-7 5 3 4.5-4 2.5 8" />
        </svg>
        <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#707070]">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (!useFallback && fallbackSrc && fallbackSrc !== src) {
          setUseFallback(true);
        } else {
          setHasError(true);
        }
      }}
      className={className}
    />
  );
}
