import { withStorePromo } from '../utils/storePromo';
import { Heart, Trash2, X } from 'lucide-react';
import { Sneaker } from '../types/store';
import { formatCOP } from '../utils/formatters';
import { getProductThumb } from '../utils/productImages';
import { ResilientImage } from './ResilientImage';

interface WishlistDrawerProps {
  isOpen: boolean;
  items: Sneaker[];
  onClose: () => void;
  onRemove: (sneakerId: string) => void;
  onSelectSneaker: (sneaker: Sneaker) => void;
}

export function WishlistDrawer({
  isOpen,
  items,
  onClose,
  onRemove,
  onSelectSneaker,
}: WishlistDrawerProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Lista de Favoritos"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border-l-[1.5px] border-black h-full flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-16 px-5 border-b-[1.5px] border-black flex items-center justify-between shrink-0">
          <h2 className="font-display text-base font-bold uppercase tracking-[0.04em]">
            Tus Favoritos ({items.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar favoritos"
            className="h-9 w-9 flex items-center justify-center rounded border-[1.5px] border-black hover:bg-[#00FF00] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="h-14 w-14 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-[#707070]" />
              </div>
              <h3 className="font-display text-lg font-bold uppercase mb-1">
                Sin Favoritos Guardados
              </h3>
              <p className="text-xs text-[#707070] max-w-xs mb-6">
                Toca el ícono de corazón en cualquier silueta para seguir su disponibilidad en Cali.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-6 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] cursor-pointer"
              >
                Explorar Catálogo
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E5E5]">
              {items.map((sneaker) => (
                <div key={sneaker.id} className="py-4 flex gap-3.5 items-center">
                  <div
                    onClick={() => {
                      onClose();
                      onSelectSneaker(sneaker);
                    }}
                    className="w-24 h-20 bg-[#F5F5F5] border border-[#E5E5E5] rounded overflow-hidden shrink-0 cursor-pointer"
                  >
                    <ResilientImage
                      src={getProductThumb(sneaker)}
                      fallbackSrc={sneaker.image}
                      alt={sneaker.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] block">
                      {sneaker.brand}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectSneaker(sneaker);
                      }}
                      className="text-left font-display text-sm font-bold uppercase text-black hover:underline cursor-pointer"
                    >
                      {sneaker.name}
                    </button>
                    <div className="font-display text-sm font-bold tabular-nums text-[#026e00] mt-1">
                      {(() => {
                        const promo = withStorePromo(sneaker);
                        return promo.originalPriceCop && promo.originalPriceCop > promo.priceCop ? (
                          <span className="mr-1.5 text-xs font-mono font-normal text-[#707070] line-through">
                            {formatCOP(promo.originalPriceCop)}
                          </span>
                        ) : null;
                      })()}
                      {formatCOP(sneaker.priceCop)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(sneaker.id)}
                    aria-label={`Quitar ${sneaker.name} de favoritos`}
                    className="text-[#707070] hover:text-black p-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
