import {
  ArrowDownCircle,
  ArrowUpDown,
  Heart,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import {
  GenderFilter,
  Sneaker,
  SneakerCategory,
  SortOption,
  UsSize,
} from '../types/store';
import { formatCOP, formatCOPNumber, FREE_SHIPPING_THRESHOLD_COP, SIZE_CONVERSION } from '../utils/formatters';
import { ResilientImage } from './ResilientImage';

interface CatalogGalleryViewProps {
  title: string;
  sneakers: Sneaker[];
  totalCatalogCount: number;
  genderFilter: GenderFilter;
  categoryFilter: 'Todos' | SneakerCategory;
  selectedColSize: string | null;
  immediateStockOnly: boolean;
  offersOnly: boolean;
  sortOption: SortOption;
  wishlistIds: string[];
  freeShippingThresholdCop?: number;
  onChangeGender: (g: GenderFilter) => void;
  onChangeCategory: (c: 'Todos' | SneakerCategory) => void;
  onChangeColSize: (col: string | null) => void;
  onToggleImmediateStock: () => void;
  onToggleOffersOnly: () => void;
  onChangeSort: (s: SortOption) => void;
  onResetAllFilters: () => void;
  onToggleWishlist: (sneakerId: string) => void;
  onSelectSneaker: (sneaker: Sneaker) => void;
  onQuickBuy: (sneaker: Sneaker, size: UsSize) => void;
}

const COL_SIZES = ['38', '39', '40', '41', '42', '43', '44'];
const CATEGORIES: ('Todos' | SneakerCategory)[] = [
  'Todos',
  'Drop Limitado',
  'Running',
  'Baloncesto',
  'Trail',
  'Archivo',
];

export function CatalogGalleryView({
  title,
  sneakers,
  totalCatalogCount,
  genderFilter,
  categoryFilter,
  selectedColSize,
  immediateStockOnly,
  offersOnly,
  sortOption,
  wishlistIds,
  freeShippingThresholdCop = FREE_SHIPPING_THRESHOLD_COP,
  onChangeGender,
  onChangeCategory,
  onChangeColSize,
  onToggleImmediateStock,
  onToggleOffersOnly,
  onChangeSort,
  onResetAllFilters,
  onToggleWishlist,
  onSelectSneaker,
  onQuickBuy,
}: CatalogGalleryViewProps) {
  const [sizeTableOpen, setSizeTableOpen] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(6);

  const displayed = sneakers.slice(0, visibleLimit);
  const remaining = Math.max(0, sneakers.length - displayed.length);
  const progressPct =
    sneakers.length === 0 ? 0 : Math.round((displayed.length / sneakers.length) * 100);

  const activeFilterCount =
    (genderFilter !== 'Todos' ? 1 : 0) +
    (categoryFilter !== 'Todos' ? 1 : 0) +
    (selectedColSize ? 1 : 0) +
    (immediateStockOnly ? 1 : 0) +
    (offersOnly ? 1 : 0);

  return (
    <div className="bg-white pb-20 md:pb-12">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-5 pb-8 space-y-5">
        {/* Fila Título + Ordenar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.03em] text-black truncate">
              {title}
            </h1>
            <span className="text-xs font-medium text-[#707070] whitespace-nowrap">
              ({sneakers.length} MODELOS)
            </span>
          </div>

          <div className="relative flex items-center shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#026e00] absolute left-3 pointer-events-none" />
            <select
              aria-label="Ordenar galería"
              value={sortOption}
              onChange={(e) => onChangeSort(e.target.value as SortOption)}
              className="h-9 pl-8 pr-3 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] text-xs font-semibold text-black focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00] cursor-pointer"
            >
              <option value="featured">Más populares</option>
              <option value="price-asc">Menor precio</option>
              <option value="price-desc">Mayor precio</option>
            </select>
          </div>
        </div>

        {/* Chips de Filtros Activos */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {genderFilter !== 'Todos' && (
              <button
                type="button"
                onClick={() => onChangeGender('Todos')}
                className="h-7 px-3 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] text-[11px] font-medium text-black inline-flex items-center gap-1.5 hover:border-black cursor-pointer"
              >
                <span>{genderFilter}</span>
                <X className="w-3 h-3 text-[#707070]" />
              </button>
            )}
            {categoryFilter !== 'Todos' && (
              <button
                type="button"
                onClick={() => onChangeCategory('Todos')}
                className="h-7 px-3 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] text-[11px] font-medium text-black inline-flex items-center gap-1.5 hover:border-black cursor-pointer"
              >
                <span>{categoryFilter}</span>
                <X className="w-3 h-3 text-[#707070]" />
              </button>
            )}
            {selectedColSize && (
              <button
                type="button"
                onClick={() => onChangeColSize(null)}
                className="h-7 px-3 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] text-[11px] font-medium text-black inline-flex items-center gap-1.5 hover:border-black cursor-pointer"
              >
                <span>Talla {selectedColSize} COL</span>
                <X className="w-3 h-3 text-[#707070]" />
              </button>
            )}
            {immediateStockOnly && (
              <button
                type="button"
                onClick={onToggleImmediateStock}
                className="h-7 px-3 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] text-[11px] font-medium text-black inline-flex items-center gap-1.5 hover:border-black cursor-pointer"
              >
                <span>Stock Inmediato Cali</span>
                <X className="w-3 h-3 text-[#707070]" />
              </button>
            )}
            {offersOnly && (
              <button
                type="button"
                onClick={onToggleOffersOnly}
                className="h-7 px-3 rounded-full border border-[#E5E5E5] bg-[#00FF00] text-[11px] font-bold text-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Solo Ofertas</span>
                <X className="w-3 h-3 text-black" />
              </button>
            )}
          </div>
        )}

        {/* Selector Rápido Talla Colombiana (COL) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-display font-bold uppercase tracking-[0.06em] text-black">
              TALLA COLOMBIANA (COL)
            </span>
            <button
              type="button"
              onClick={() => setSizeTableOpen(true)}
              className="text-[10px] font-display font-bold uppercase tracking-[0.08em] text-[#026e00] hover:underline cursor-pointer"
            >
              VER TABLA
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {COL_SIZES.map((col) => {
              const isSelected = selectedColSize === col;
              return (
                <button
                  key={col}
                  type="button"
                  onClick={() => onChangeColSize(isSelected ? null : col)}
                  className={`h-11 min-w-[44px] px-3 rounded-lg border font-display text-sm font-bold tabular-nums transition-colors cursor-pointer shrink-0 ${
                    isSelected
                      ? 'border-black bg-[#1c1b1b] text-[#00FF00]'
                      : 'border-[#E5E5E5] bg-[#F5F5F5] text-black hover:border-black'
                  }`}
                >
                  {col}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tarjeta Oscura Despacho Nacional Express */}
        <div className="bg-[#1c1b1b] text-white rounded-xl p-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-9 w-9 rounded-lg bg-[#00FF00] text-black flex items-center justify-center shrink-0">
              <Truck className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="block font-display text-[10px] font-bold uppercase tracking-[0.08em] text-[#00FF00]">
                DESPACHO NACIONAL EXPRESS
              </span>
              <span className="block text-xs text-white/90 truncate">
                Envío <strong className="text-white">GRATIS</strong> en compras &gt;{' '}
                {formatCOP(freeShippingThresholdCop)}
              </span>
            </div>
          </div>
          <ShieldCheck className="w-5 h-5 text-white/45 shrink-0" />
        </div>

        {/* Grilla de Galería de Productos (2 col móvil, 3 col tablet, 4 col escritorio) */}
        {displayed.length === 0 ? (
          <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded-xl p-10 text-center space-y-3">
            <h2 className="font-display text-lg font-bold uppercase">
              Sin Modelos Disponibles Con Estos Filtros
            </h2>
            <p className="text-xs text-[#707070] max-w-sm mx-auto">
              Ajusta la talla colombiana o limpia los filtros activos para explorar los {totalCatalogCount} pares disponibles.
            </p>
            <button
              type="button"
              onClick={onResetAllFilters}
              className="h-10 px-5 rounded-lg border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase hover:bg-[#00FF00] cursor-pointer"
            >
              Limpiar Filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {displayed.map((sneaker) => {
              const isWishlisted = wishlistIds.includes(sneaker.id);
              const matchingCol = selectedColSize
                ? sneaker.sizes.find((s) => s.colSize === selectedColSize && s.inStock)
                : undefined;
              const buySize =
                matchingCol?.size ??
                sneaker.sizes.find((s) => s.inStock)?.size ??
                'US 9';

              const badgeText = sneaker.discountPercent
                ? `OFERTA -${sneaker.discountPercent}%`
                : sneaker.badge === 'NUEVO DROP'
                  ? 'NUEVO DROP'
                  : sneaker.badge === 'EXCLUSIVO'
                    ? 'ED. LIMITADA'
                    : sneaker.badge === 'MÁS VENDIDO'
                      ? 'POPULAR'
                      : sneaker.badge ?? 'ESENCIAL';

              const isOfferBadge = Boolean(sneaker.discountPercent);
              const isNeonBadge =
                !isOfferBadge &&
                (badgeText === 'NUEVO DROP' || badgeText === 'ED. LIMITADA');

              return (
                <article
                  key={sneaker.id}
                  className="group border border-[#E5E5E5] hover:border-black rounded-xl p-2.5 sm:p-3 bg-white flex flex-col justify-between transition-colors"
                >
                  <div>
                    <div
                      onClick={() => onSelectSneaker(sneaker)}
                      className="relative bg-[#F5F5F5] rounded-lg overflow-hidden aspect-[4/3] cursor-pointer mb-2.5"
                    >
                      <ResilientImage
                        src={sneaker.image}
                        alt={sneaker.name}
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-200"
                      />

                      <span
                        className={`absolute top-2 left-2 font-display text-[9px] font-bold uppercase tracking-[0.06em] px-2 py-0.5 rounded ${
                          isOfferBadge
                            ? 'bg-[#ba1a1a] text-white'
                            : isNeonBadge
                              ? 'bg-[#00FF00] text-black'
                              : 'bg-white text-black border border-[#E5E5E5]'
                        }`}
                      >
                        {badgeText}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWishlist(sneaker.id);
                        }}
                        aria-label={isWishlisted ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                        className={`absolute top-2 right-2 h-7 w-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                          isWishlisted
                            ? 'bg-[#00FF00] border-black text-black'
                            : 'bg-white/95 border-[#E5E5E5] text-black hover:border-black hover:bg-[#00FF00]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-black' : ''}`} />
                      </button>
                    </div>

                    <span className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.06em] text-[#707070] truncate mb-0.5">
                      {sneaker.brand}
                    </span>

                    <button
                      type="button"
                      onClick={() => onSelectSneaker(sneaker)}
                      className="text-left font-display text-xs sm:text-sm font-bold text-black hover:underline leading-snug line-clamp-2 cursor-pointer mb-2"
                    >
                      {sneaker.name}
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span
                        className={`font-display text-sm sm:text-base font-bold tabular-nums ${
                          sneaker.originalPriceCop ? 'text-[#ba1a1a]' : 'text-black'
                        }`}
                      >
                        {formatCOP(sneaker.priceCop)}
                      </span>
                      {sneaker.originalPriceCop && (
                        <span className="text-[10px] font-mono line-through text-[#707070] tabular-nums">
                          {formatCOPNumber(sneaker.originalPriceCop)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onQuickBuy(sneaker, buySize)}
                      className="h-9 sm:h-10 w-full rounded-lg bg-[#1c1b1b] text-white font-display text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Zap className="w-3 h-3 fill-current" />
                      <span>COMPRAR</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Barra de Progreso y Botón Cargar Más */}
        {sneakers.length > 0 && (
          <div className="pt-4 space-y-3 max-w-md mx-auto">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#707070]">
                Mostrando <strong className="text-black">{displayed.length}</strong> de{' '}
                <strong className="text-black">{sneakers.length}</strong> sneakers
              </span>
              <span className="font-mono font-bold text-[#026e00] tabular-nums">
                {progressPct}%
              </span>
            </div>

            <div className="h-1.5 w-full bg-[#E5E5E5] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#00FF00] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {remaining > 0 && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 6)}
                className="h-11 w-full rounded-xl border border-[#E5E5E5] bg-white hover:border-black hover:bg-[#F5F5F5] font-display text-xs font-bold text-black inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ArrowDownCircle className="w-4 h-4" />
                <span>Cargar más ({remaining} restantes)</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Botón Flotante FILTROS */}
      <div className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-30">
        <button
          type="button"
          onClick={() => setFilterDrawerOpen(true)}
          className="h-11 px-5 rounded-full bg-[#1c1b1b] text-white border border-black shadow-lg font-display text-xs font-bold uppercase tracking-[0.08em] inline-flex items-center gap-2.5 hover:bg-black cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#00FF00]" />
          <span>FILTROS</span>
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#00FF00] text-black font-mono text-[11px] font-bold flex items-center justify-center tabular-nums">
            {activeFilterCount}
          </span>
        </button>
      </div>

      {/* Modal de Filtros Avanzados */}
      {filterDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Filtros del Catálogo"
          onClick={() => setFilterDrawerOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white border-t-[1.5px] sm:border-[1.5px] border-black rounded-t-2xl sm:rounded-xl p-6 space-y-5 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-black">
              <h2 className="font-display text-lg font-bold uppercase tracking-[-0.02em]">
                Filtrar Catálogo ({sneakers.length})
              </h2>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Cerrar filtros"
                className="h-9 w-9 rounded border-[1.5px] border-black flex items-center justify-center hover:bg-[#00FF00] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Género */}
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070] mb-2">
                Género
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['Todos', 'Hombre', 'Mujer'] as GenderFilter[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onChangeGender(g)}
                    className={`h-10 rounded-lg border-[1.5px] font-display text-xs font-bold uppercase cursor-pointer ${
                      genderFilter === g
                        ? 'border-black bg-black text-[#00FF00]'
                        : 'border-[#E5E5E5] bg-[#F5F5F5] text-black hover:border-black'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {/* Categoría */}
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070] mb-2">
                Categoría
              </span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onChangeCategory(cat)}
                    className={`h-9 px-3 rounded-lg border-[1.5px] font-display text-[11px] font-bold uppercase cursor-pointer ${
                      categoryFilter === cat
                        ? 'border-black bg-[#00FF00] text-black'
                        : 'border-[#E5E5E5] bg-[#F5F5F5] text-black hover:border-black'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={onToggleImmediateStock}
                className={`w-full h-11 px-4 rounded-lg border-[1.5px] flex items-center justify-between text-xs font-bold cursor-pointer ${
                  immediateStockOnly
                    ? 'border-black bg-black text-[#00FF00]'
                    : 'border-[#E5E5E5] bg-white text-black'
                }`}
              >
                <span>Stock Inmediato Sede Cali</span>
                <span>{immediateStockOnly ? 'ACTIVO' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleOffersOnly}
                className={`w-full h-11 px-4 rounded-lg border-[1.5px] flex items-center justify-between text-xs font-bold cursor-pointer ${
                  offersOnly
                    ? 'border-black bg-[#00FF00] text-black'
                    : 'border-[#E5E5E5] bg-white text-black'
                }`}
              >
                <span>Solo Ofertas Especiales</span>
                <span>{offersOnly ? 'ACTIVO' : 'OFF'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  onResetAllFilters();
                  setFilterDrawerOpen(false);
                }}
                className="h-11 rounded-lg border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase hover:bg-[#F5F5F5] cursor-pointer"
              >
                Limpiar Todo
              </button>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="h-11 rounded-lg border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase cursor-pointer"
              >
                Ver {sneakers.length} Pares
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tabla de Tallas */}
      {sizeTableOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tabla de Tallas Colombia"
          onClick={() => setSizeTableOpen(false)}
        >
          <div
            className="bg-white border-[1.5px] border-black rounded-lg brutalist-shadow w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-black mb-4">
              <h3 className="font-display text-lg font-bold uppercase tracking-[-0.02em]">
                Tabla de Tallas (COL / US)
              </h3>
              <button
                type="button"
                onClick={() => setSizeTableOpen(false)}
                aria-label="Cerrar tabla"
                className="h-9 w-9 flex items-center justify-center rounded border-[1.5px] border-black hover:bg-[#00FF00] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b-[1.5px] border-black text-[#707070] uppercase">
                  <th className="py-2">COL / EU</th>
                  <th className="py-2">US</th>
                  <th className="py-2 text-right">Largo (CM)</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(SIZE_CONVERSION) as UsSize[]).map((us, i) => (
                  <tr
                    key={us}
                    className={i % 2 === 1 ? 'bg-[#F5F5F5]' : 'bg-white'}
                  >
                    <td className="py-2.5 px-1 font-bold">{SIZE_CONVERSION[us].eu} COL</td>
                    <td className="py-2.5 px-1">{us}</td>
                    <td className="py-2.5 px-1 text-right">
                      {SIZE_CONVERSION[us].cm} cm
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
