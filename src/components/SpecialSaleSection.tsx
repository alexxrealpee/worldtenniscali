import { ArrowRight, ShoppingBag } from 'lucide-react';
import { Sneaker, UsSize } from '../types/store';
import { formatCOPNumber } from '../utils/formatters';
import { getProductThumb } from '../utils/productImages';
import { ResilientImage } from './ResilientImage';

interface SpecialSaleSectionProps {
  saleSneakers: Sneaker[];
  onViewAllOffers: () => void;
  onSelectSneaker: (sneaker: Sneaker) => void;
  onQuickAdd: (sneaker: Sneaker, size: UsSize) => void;
}

export function SpecialSaleSection({
  saleSneakers,
  onViewAllOffers,
  onSelectSneaker,
  onQuickAdd,
}: SpecialSaleSectionProps) {
  const maxDiscount = Math.max(0, ...saleSneakers.map((s) => s.discountPercent ?? 0));
  if (saleSneakers.length === 0) return null;

  return (
    <section className="bg-white md:bg-[#F6F3F2] border-b border-[#E5E5E5]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 md:py-16">
        {/* Encabezado */}
        <div className="flex items-end justify-between gap-4 mb-5 md:mb-8">
          <div>
            <span className="hidden md:inline-block bg-[#ffdad6] text-[#93000a] font-display text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-0.5 rounded mb-2">
              OFERTAS POR TIEMPO LIMITADO
            </span>
            <h2 className="font-display text-xl sm:text-3xl lg:text-4xl font-bold uppercase tracking-[-0.03em] text-black">
              <span className="md:hidden">SPECIAL SALE</span>
              <span className="hidden md:inline">SPECIAL SALE · ÚLTIMOS PARES</span>
            </h2>
          </div>

          {maxDiscount > 0 && (
            <span className="md:hidden bg-[#ffdad6] text-[#93000a] font-display text-[9px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded whitespace-nowrap shrink-0">
              HASTA -{maxDiscount}% OFF
            </span>
          )}

          <button
            type="button"
            onClick={onViewAllOffers}
            className="hidden md:inline-flex text-xs font-display font-bold uppercase tracking-[0.08em] text-black hover:underline underline-offset-4 items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>VER TODAS LAS OFERTAS</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Carrusel Horizontal Móvil / Grilla 3 Columnas Escritorio */}
        <div className="flex md:grid md:grid-cols-3 gap-3 md:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2 md:pb-0 scroll-px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {saleSneakers.map((sneaker) => {
            const availableSizes = sneaker.sizes.filter((s) => s.inStock);
            const firstAvailable = availableSizes[0]?.size ?? 'EUR 41';
            const colList = availableSizes
              .slice(0, 4)
              .map((s) => s.colSize)
              .join(' · ');

            return (
              <article
                key={sneaker.id}
                className="group w-[62vw] max-w-[250px] sm:w-[280px] sm:max-w-none md:w-auto snap-start border border-[#E5E5E5] hover:border-black rounded-xl p-2.5 md:p-4 bg-white flex flex-col justify-between gap-2.5 md:gap-4 transition-colors shrink-0 md:shrink min-w-0"
              >
                <div>
                  <div
                    onClick={() => onSelectSneaker(sneaker)}
                    className="relative bg-[#F5F5F5] rounded-lg aspect-square md:aspect-[16/10] overflow-hidden cursor-pointer mb-2.5 md:mb-4"
                  >
                    <ResilientImage
                      src={getProductThumb(sneaker)}
                      fallbackSrc={sneaker.image}
                      alt={sneaker.name}
                      className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-200"
                    />
                    {sneaker.discountPercent && (
                      <span className="absolute top-2 left-2 md:top-2.5 md:left-2.5 bg-[#00FF00] text-black font-display text-[9px] md:text-[10px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded">
                        -{sneaker.discountPercent}% OFF
                      </span>
                    )}
                  </div>

                  <span className="text-[9px] md:text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] block mb-0.5">
                    {sneaker.brand}
                  </span>

                  <button
                    type="button"
                    onClick={() => onSelectSneaker(sneaker)}
                    className="text-left font-display text-sm md:text-lg font-bold text-black hover:underline cursor-pointer mb-1 block truncate w-full"
                  >
                    {sneaker.name}
                  </button>

                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="font-display text-base md:text-xl font-bold tabular-nums text-[#ba1a1a] md:text-[#026e00]">
                      {formatCOPNumber(sneaker.priceCop)}{' '}
                      <span className="text-[9px] md:text-[10px] font-bold text-[#707070]">COP</span>
                    </span>
                    {sneaker.originalPriceCop && (
                      <span className="text-[10px] md:text-xs font-mono line-through text-[#707070] tabular-nums">
                        {formatCOPNumber(sneaker.originalPriceCop)}
                      </span>
                    )}
                  </div>

                  <div className="hidden md:block text-[11px] text-[#707070]">
                    Tallas disponibles: <span className="font-mono font-semibold text-black">{colList}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onQuickAdd(sneaker, firstAvailable)}
                  className="h-9 md:h-11 w-full rounded border-[1.5px] border-black bg-[#F5F5F5] md:bg-black text-black md:text-white font-display text-[10px] md:text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="hidden md:block w-3.5 h-3.5" />
                  <span className="md:hidden">VER OFERTA</span>
                  <span className="hidden md:inline">APROVECHAR OFERTA</span>
                </button>
              </article>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onViewAllOffers}
          className="md:hidden mt-4 h-11 w-full rounded border-[1.5px] border-black bg-white font-display text-[11px] font-bold uppercase tracking-[0.08em] text-black inline-flex items-center justify-center gap-2 hover:bg-[#00FF00] cursor-pointer"
        >
          Ver todas las ofertas
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
}
