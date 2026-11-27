import { useEffect, useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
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
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError || !isSafeImageSrc(src)) {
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
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
