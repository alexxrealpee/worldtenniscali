import { withStorePromo } from '../utils/storePromo';
import { Check, Heart, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Sneaker, UsSize } from '../types/store';
import { formatCOPNumber } from '../utils/formatters';
import { getProductThumb } from '../utils/productImages';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  sneaker: Sneaker;
  isWishlisted?: boolean;
  onToggleWishlist?: (sneakerId: string) => void;
  onSelectSneaker: (sneaker: Sneaker) => void;
  onQuickAdd: (sneaker: Sneaker, size: UsSize) => void;
}

export function ProductCard({
  sneaker,
  isWishlisted = false,
  onToggleWishlist,
  onSelectSneaker,
  onQuickAdd,
}: ProductCardProps) {
  const inStockSizes = sneaker.sizes.filter((s) => s.inStock);
  const displaySizes = (inStockSizes.length > 0 ? inStockSizes : sneaker.sizes).slice(0, 4);
  const firstInStock = displaySizes.find((s) => s.inStock)?.size ?? sneaker.sizes[0].size;
  const [selectedSize, setSelectedSize] = useState<UsSize>(firstInStock);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    onQuickAdd(sneaker, selectedSize);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1200);
  };

  return (
    <article className="group flex flex-col justify-between bg-white border border-[#E5E5E5] hover:border-black rounded-xl p-2.5 sm:p-3 transition-colors">
      <div>
        {/* Contenedor de Imagen */}
        <div
          onClick={() => onSelectSneaker(sneaker)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectSneaker(sneaker);
            }
          }}
          aria-label={`Ver detalles de ${sneaker.name}`}
          className="relative bg-[#F5F5F5] rounded-lg overflow-hidden aspect-[4/3] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF00]"
        >
          <ResilientImage
            src={getProductThumb(sneaker)}
            fallbackSrc={sneaker.image}
            alt={sneaker.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-200 ease-out"
            fallbackLabel={sneaker.brand}
          />

          {/* Etiqueta Superior Izquierda */}
          {sneaker.badge && (
            <span
              className={`absolute top-2 left-2 font-display text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.08em] px-1.5 sm:px-2 py-0.5 rounded ${
                sneaker.badge === 'NUEVO DROP' || sneaker.badge === 'EXCLUSIVO'
                  ? 'bg-[#00FF00] text-black'
                  : sneaker.badge === 'MÁS VENDIDO'
                    ? 'bg-black text-white'
                    : 'bg-white text-black border border-black'
              }`}
            >
              {sneaker.badge}
            </span>
          )}

          {/* Botón Favorito Superior Derecho */}
          {onToggleWishlist && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(sneaker.id);
              }}
              aria-label={isWishlisted ? 'Quitar de favoritos' : 'Guardar en favoritos'}
              className={`absolute top-2 right-2 h-7 w-7 sm:h-8 sm:w-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                isWishlisted
                  ? 'bg-[#00FF00] border-black text-black'
                  : 'bg-white/95 border-[#E5E5E5] text-black hover:border-black hover:bg-[#00FF00]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-black' : ''}`} />
            </button>
          )}
        </div>

        {/* Metadatos y Precio */}
        <div className="pt-2.5 flex flex-col gap-0.5">
          <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.06em] text-[#707070] truncate">
            {sneaker.brand}
          </span>

          <button
            type="button"
            onClick={() => onSelectSneaker(sneaker)}
            className="text-left font-display text-xs sm:text-base font-bold tracking-[-0.01em] text-black group-hover:underline underline-offset-4 decoration-[1.5px] cursor-pointer truncate"
          >
            {sneaker.name}
          </button>

          {(() => {
            const promo = withStorePromo(sneaker);
            const onSale = !!(promo.isOffer && promo.originalPriceCop && promo.originalPriceCop > promo.priceCop);
            return (
              <div className="flex flex-wrap items-baseline gap-x-1.5 pt-0.5">
                {onSale && (
                  <span className="text-[10px] sm:text-xs font-mono tabular-nums text-[#707070] line-through">
                    {formatCOPNumber(promo.originalPriceCop!)}
                  </span>
                )}
                <span
                  className={`font-display text-sm sm:text-lg font-bold tabular-nums tracking-[-0.02em] ${
                    onSale ? 'text-[#ba1a1a]' : 'text-black'
                  }`}
                >
                  {formatCOPNumber(promo.priceCop)}
                </span>
                <span className="text-[9px] sm:text-[10px] font-bold uppercase text-[#707070]">
                  COP
                </span>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Selector Tallas COL + Botón Agregar */}
      <div className="pt-2.5 mt-2 border-t border-[#F0EDEC] space-y-2">
        <div className="flex items-center justify-between gap-1">
          <span className="hidden sm:inline text-[9px] font-bold uppercase tracking-[0.06em] text-[#707070] whitespace-nowrap">
            EUR:
          </span>
          <div className="w-full sm:w-auto grid grid-cols-4 sm:flex items-center gap-1">
            {displaySizes.map(({ size, colSize, inStock }) => {
              const isSelected = selectedSize === size && inStock;
              return (
                <button
                  key={size}
                  type="button"
                  disabled={!inStock}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSize(size);
                  }}
                  className={`h-6 px-1 rounded border text-[10px] font-mono font-bold transition-colors ${
                    !inStock
                      ? 'border-[#E5E5E5] text-[#B5B5B5] line-through cursor-not-allowed'
                      : isSelected
                        ? 'border-black bg-black text-[#00FF00] cursor-pointer'
                        : 'border-[#E5E5E5] bg-white text-black hover:border-black cursor-pointer'
                  }`}
                >
                  {colSize}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          className={`h-9 sm:h-10 w-full rounded border-[1.5px] border-black font-display text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] transition-colors duration-150 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            addedFeedback
              ? 'bg-[#00FF00] text-black'
              : 'bg-black text-white md:bg-white md:text-black hover:bg-[#00FF00] hover:text-black'
          }`}
        >
          {addedFeedback ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>AGREGADO ({sneaker.sizes.find((s) => s.size === selectedSize)?.colSize})</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="sm:hidden">AÑADIR</span>
              <span className="hidden sm:inline">AGREGAR AL CARRITO</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
