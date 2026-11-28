import { useMemo, useState } from 'react';

const LOGO_EXTENSIONS = ['svg', 'png'];
import { BrandEntry, FAVORITE_BRANDS, matchesBrand } from '../data/brands';
import { Sneaker } from '../types/store';

interface BrandShowcaseProps {
  products: Sneaker[];
  onSelectBrand: (brand: BrandEntry) => void;
}

/** "Tus marcas favoritas": cuadrícula de marcas que abre el catálogo filtrado. */
export function BrandShowcase({ products, onSelectBrand }: BrandShowcaseProps) {
  // Prueba cada formato de logo en public/brands/<slug>.(svg|png); si ninguno existe, texto
  const [attempt, setAttempt] = useState<Record<string, number>>({});
  const logoFor = (brand: BrandEntry) => {
    const i = attempt[brand.slug] ?? 0;
    return i < LOGO_EXTENSIONS.length ? `/brands/${brand.slug}.${LOGO_EXTENSIONS[i]}` : null;
  };
  const markMissing = (slug: string) => setAttempt((prev) => ({ ...prev, [slug]: (prev[slug] ?? 0) + 1 }));

  const counts = useMemo(
    () => FAVORITE_BRANDS.map((b) => products.filter((p) => matchesBrand(p, b)).length),
    [products]
  );

  return (
    <section id="marcas" className="bg-white border-b border-[#E5E5E5]">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <h2 className="text-center font-display text-2xl sm:text-4xl font-medium tracking-[0.06em] text-[#1c1b1b] mb-8 sm:mb-10">
          Tus marcas favoritas
        </h2>
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {FAVORITE_BRANDS.map((brand, i) => {
            const count = counts[i];
            return (
              <button
                key={brand.name}
                type="button"
                onClick={() => onSelectBrand(brand)}
                aria-label={`Ver sneakers ${brand.name}${count ? ` (${count} modelos)` : ''}`}
                className="group aspect-square sm:aspect-[6/5] rounded-xl sm:rounded-2xl border border-[#E1E8E3] bg-[#F4F7F5] hover:bg-white hover:border-[#0F6B3F] hover:shadow-[0_6px_18px_rgba(15,107,63,0.12)] transition-all flex flex-col items-center justify-center gap-1.5 sm:gap-2.5 px-2 cursor-pointer"
              >
                <span className="h-7 sm:h-11 w-full flex items-center justify-center">
                  {logoFor(brand) ? (
                    <img
                      src={logoFor(brand)!}
                      alt=""
                      className="h-full w-auto max-w-[55%] object-contain group-hover:scale-105 transition-transform"
                      loading="lazy"
                      onError={() => markMissing(brand.slug)}
                    />
                  ) : (
                    <span
                      className={`font-display font-black text-[#0F6B3F] leading-none tracking-[-0.02em] group-hover:scale-105 transition-transform ${
                        brand.wordmark.length > 6 ? 'text-[13px] sm:text-lg' : 'text-lg sm:text-2xl'
                      }`}
                    >
                      {brand.wordmark}
                    </span>
                  )}
                </span>
                <span className="text-[10px] leading-tight sm:text-base text-[#1c1b1b] text-center">{brand.name}</span>
                <span className="text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.06em] text-[#8A9A90] h-3">
                  {count > 0 ? `${count} ${count === 1 ? 'modelo' : 'modelos'}` : 'Próximamente'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
