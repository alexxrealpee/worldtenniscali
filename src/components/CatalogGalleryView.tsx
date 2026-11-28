import {
  ArrowLeftRight,
  Check,
  Heart,
  LayoutGrid,
  Grid3x3,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { GenderFilter, Sneaker, SneakerCategory, SortOption, UsSize } from '../types/store';
import { formatCOPNumber, FREE_SHIPPING_THRESHOLD_COP, SIZE_CONVERSION } from '../utils/formatters';
import { getProductThumb } from '../utils/productImages';
import { ResilientImage } from './ResilientImage';

interface CatalogGalleryViewProps {
  title: string;
  /** Productos ya filtrados por la app (género, categoría, talla, stock, ofertas, búsqueda, orden). */
  sneakers: Sneaker[];
  /** Catálogo completo, para los conteos de género. */
  allSneakers?: Sneaker[];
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
  /** Marca elegida en "Tus marcas favoritas". */
  brandLabel?: string | null;
  onClearBrand?: () => void;
  onToggleWishlist: (sneakerId: string) => void;
  onSelectSneaker: (sneaker: Sneaker) => void;
  onQuickBuy: (sneaker: Sneaker, size: UsSize) => void;
}

const CATEGORIES: SneakerCategory[] = ['Drop Limitado', 'Running', 'Baloncesto', 'Trail', 'Archivo'];
const SIZE_TILES = (Object.keys(SIZE_CONVERSION) as UsSize[])
  .map((us) => ({ us, col: SIZE_CONVERSION[us].eu }))
  .sort((a, b) => Number(a.col) - Number(b.col));

/** Familias de color reconocidas en el texto del colorway. */
const COLOR_FAMILIES: { key: string; label: string; swatch: string; words: string[] }[] = [
  { key: 'negro', label: 'Negro', swatch: '#111111', words: ['negro', 'black', 'obsidian', 'onyx', 'carbon', 'dark'] },
  { key: 'blanco', label: 'Blanco', swatch: '#FFFFFF', words: ['blanco', 'white', 'cream', 'crema', 'sail', 'pristine', 'ivory'] },
  { key: 'verde', label: 'Verde / Volt', swatch: '#00FF00', words: ['verde', 'green', 'volt', 'neon', 'lime', 'forest'] },
  { key: 'gris', label: 'Gris / Plata', swatch: '#D9D9D9', words: ['gris', 'grey', 'gray', 'silver', 'plata', 'metallic', 'cloud'] },
  { key: 'grafito', label: 'Grafito', swatch: '#5E5E5E', words: ['grafito', 'graphite', 'charcoal', 'smoke', 'magnet'] },
  { key: 'rojo', label: 'Rojo', swatch: '#D21F1F', words: ['rojo', 'red', 'bred', 'chicago', 'fire'] },
  { key: 'azul', label: 'Azul', swatch: '#1F4FD2', words: ['azul', 'blue', 'navy', 'royal', 'marino'] },
  { key: 'beige', label: 'Beige / Arena', swatch: '#E8DCC8', words: ['beige', 'sand', 'arena', 'tan', 'gum', 'khaki', 'suede', 'limestone'] },
];

function colorFamiliesOf(s: Sneaker): string[] {
  const text = `${s.colorway} ${s.name}`.toLowerCase();
  return COLOR_FAMILIES.filter((f) => f.words.some((w) => text.includes(w))).map((f) => f.key);
}

function isLimited(s: Sneaker): boolean {
  return s.category === 'Drop Limitado' || s.badge === 'EXCLUSIVO' || s.badge === 'SOLO 3 PARES';
}

function cardBadge(s: Sneaker): { text: string; className: string } | null {
  if (s.isOffer && s.discountPercent) {
    return { text: `OFERTA -${s.discountPercent}%`, className: 'bg-[#ba1a1a] text-white' };
  }
  if (s.badge === 'NUEVO DROP' || s.isNew) return { text: 'NUEVO DROP', className: 'bg-[#00FF00] text-black' };
  if (isLimited(s)) return { text: 'EDICIÓN LIMITADA', className: 'bg-[#1c1b1b] text-white' };
  return null;
}

function cardTag(s: Sneaker): { text: string; className: string } {
  const inStock = s.sizes.filter((z) => z.inStock).length;
  if (inStock > 0 && inStock <= 2) return { text: 'ÚLTIMOS PARES', className: 'text-[#ba1a1a]' };
  if (s.badge === 'EXCLUSIVO') return { text: 'EXCLUSIVO', className: 'bg-[#1c1b1b] text-[#00FF00] px-1.5 rounded-sm' };
  if (s.isBestSeller || s.badge === 'MÁS VENDIDO') return { text: 'POPULAR', className: 'text-[#026e00]' };
  if (s.isNew) return { text: '100% AUTÉNTICO', className: 'text-[#026e00]' };
  return { text: 'ESENCIAL', className: 'text-[#026e00]' };
}

const sectionLabel = 'block font-display text-[10px] font-bold uppercase tracking-[0.1em] text-black mb-2.5';

export function CatalogGalleryView({
  title,
  sneakers,
  allSneakers,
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
  brandLabel = null,
  onClearBrand,
  onToggleWishlist,
  onSelectSneaker,
  onQuickBuy,
}: CatalogGalleryViewProps) {
  const PAGE_SIZE = 24;
  const [sizeTableOpen, setSizeTableOpen] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [dense, setDense] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  // Filtros propios de esta página (se aplican sobre lo que ya filtró la app)
  const [brands, setBrands] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [limitedOnly, setLimitedOnly] = useState(false);
  const priceBounds = useMemo(() => {
    if (sneakers.length === 0) return { min: 0, max: 0 };
    const prices = sneakers.map((s) => s.priceCop);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [sneakers]);
  const [priceMin, setPriceMin] = useState<number | null>(null);
  const [priceMax, setPriceMax] = useState<number | null>(null);
  const effectiveMin = priceMin ?? priceBounds.min;
  const effectiveMax = priceMax ?? priceBounds.max;
  const priceActive = priceMin !== null || priceMax !== null;

  // Conteos para el panel
  const genderCounts = useMemo(() => {
    const base = allSneakers ?? sneakers;
    return {
      Hombre: base.filter((s) => s.gender === 'Hombre' || s.gender === 'Unisex').length,
      Mujer: base.filter((s) => s.gender === 'Mujer' || s.gender === 'Unisex').length,
      Unisex: base.filter((s) => s.gender === 'Unisex').length,
    };
  }, [allSneakers, sneakers]);

  const brandCounts = useMemo(() => {
    const map = new Map<string, number>();
    sneakers.forEach((s) => map.set(s.brand, (map.get(s.brand) ?? 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [sneakers]);

  const presentColors = useMemo(() => {
    const present = new Set(sneakers.flatMap(colorFamiliesOf));
    return COLOR_FAMILIES.filter((f) => present.has(f.key));
  }, [sneakers]);

  const results = useMemo(
    () =>
      sneakers.filter((s) => {
        if (brands.length > 0 && !brands.includes(s.brand)) return false;
        if (colors.length > 0 && !colorFamiliesOf(s).some((c) => colors.includes(c))) return false;
        if (limitedOnly && !isLimited(s)) return false;
        if (s.priceCop < effectiveMin || s.priceCop > effectiveMax) return false;
        return true;
      }),
    [sneakers, brands, colors, limitedOnly, effectiveMin, effectiveMax]
  );

  const displayed = results.slice(0, visibleLimit);
  const remaining = Math.max(0, results.length - displayed.length);
  const progressPct = results.length === 0 ? 0 : Math.round((displayed.length / results.length) * 100);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [genderFilter, categoryFilter, selectedColSize, immediateStockOnly, offersOnly, brands, colors, limitedOnly, priceMin, priceMax]);

  const loadMoreRef = useInfiniteScroll(
    () => setVisibleLimit((prev) => Math.min(prev + PAGE_SIZE, results.length)),
    remaining > 0,
    displayed.length
  );

  const resetLocal = () => {
    setBrands([]);
    setColors([]);
    setLimitedOnly(false);
    setPriceMin(null);
    setPriceMax(null);
  };
  const resetAll = () => {
    resetLocal();
    onResetAllFilters();
  };
  const toggleIn = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  // Chips de filtros activos
  const chips: { label: string; onRemove: () => void }[] = [];
  if (brandLabel && onClearBrand) chips.push({ label: `Marca: ${brandLabel}`, onRemove: onClearBrand });
  if (genderFilter !== 'Todos') chips.push({ label: genderFilter, onRemove: () => onChangeGender('Todos') });
  if (categoryFilter !== 'Todos') chips.push({ label: categoryFilter, onRemove: () => onChangeCategory('Todos') });
  if (selectedColSize) chips.push({ label: `Talla: ${selectedColSize} COL`, onRemove: () => onChangeColSize(null) });
  if (immediateStockOnly) chips.push({ label: 'En Stock', onRemove: onToggleImmediateStock });
  if (offersOnly) chips.push({ label: 'En Rebaja', onRemove: onToggleOffersOnly });
  if (limitedOnly) chips.push({ label: 'Edición Limitada', onRemove: () => setLimitedOnly(false) });
  brands.forEach((b) => chips.push({ label: b, onRemove: () => setBrands((prev) => prev.filter((x) => x !== b)) }));
  colors.forEach((c) =>
    chips.push({
      label: COLOR_FAMILIES.find((f) => f.key === c)?.label ?? c,
      onRemove: () => setColors((prev) => prev.filter((x) => x !== c)),
    })
  );
  if (priceActive) {
    chips.push({
      label: `${formatCOPNumber(effectiveMin)} – ${formatCOPNumber(effectiveMax)}`,
      onRemove: () => {
        setPriceMin(null);
        setPriceMax(null);
      },
    });
  }

  const genderLabel = genderFilter === 'Todos' ? null : genderFilter.toUpperCase();
  const heading = brandLabel
    ? `SNEAKERS ${brandLabel.toUpperCase()}`
    : title === 'CATÁLOGO'
      ? 'SNEAKERS'
      : title === 'OFERTAS' || title === 'LANZAMIENTOS'
        ? title
        : `SNEAKERS ${title}`;

  const applyAndScroll = () => {
    setFilterDrawerOpen(false);
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* ---------------------------- Panel de filtros ---------------------------- */
  const filtersPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <span className="font-display text-base font-bold uppercase inline-flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#026e00]" />
          Filtros
        </span>
        <button
          type="button"
          onClick={resetAll}
          className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] underline hover:text-black cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Categoría & género */}
      <div>
        <span className={sectionLabel}>Categoría &amp; Género</span>
        <div className="space-y-1.5">
          {(
            [
              { g: 'Hombre', label: 'Hombre', count: genderCounts.Hombre },
              { g: 'Mujer', label: 'Mujer', count: genderCounts.Mujer },
              { g: 'Unisex', label: 'Unisex / Collabs', count: genderCounts.Unisex },
            ] as { g: GenderFilter; label: string; count: number }[]
          ).map(({ g, label, count }) => {
            const active = genderFilter === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => onChangeGender(active ? 'Todos' : g)}
                className={`w-full h-10 px-3 rounded flex items-center justify-between text-xs cursor-pointer transition-colors ${
                  active ? 'bg-[#1c1b1b] text-white font-bold' : 'bg-[#F5F5F5] text-black hover:bg-[#ECECEC]'
                }`}
              >
                <span>
                  {label}
                  {active ? ' (Activo)' : ''}
                </span>
                <span
                  className={`min-w-[24px] h-5 px-1.5 rounded text-[10px] font-mono font-bold flex items-center justify-center ${
                    active ? 'bg-[#00FF00] text-black' : 'text-[#707070]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {CATEGORIES.map((c) => {
            const active = categoryFilter === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => onChangeCategory(active ? 'Todos' : c)}
                className={`h-7 px-2.5 rounded-full border text-[10px] font-semibold cursor-pointer ${
                  active ? 'border-black bg-[#00FF00] text-black' : 'border-[#E5E5E5] bg-white text-[#5E5E5E] hover:border-black'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tallas */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <span className="font-display text-[10px] font-bold uppercase tracking-[0.08em] text-black whitespace-nowrap">
            Talla (COL / US)
          </span>
          <button
            type="button"
            onClick={() => setSizeTableOpen(true)}
            className="text-[9px] font-bold uppercase tracking-[0.06em] text-[#026e00] hover:underline cursor-pointer whitespace-nowrap"
          >
            Guía tallas
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {SIZE_TILES.map(({ us, col }) => {
            const active = selectedColSize === col;
            return (
              <button
                key={col}
                type="button"
                onClick={() => onChangeColSize(active ? null : col)}
                className={`h-12 rounded border flex flex-col items-center justify-center cursor-pointer transition-colors ${
                  active ? 'border-black bg-[#00FF00] text-black' : 'border-[#E5E5E5] bg-white text-black hover:border-black'
                }`}
              >
                <span className="font-display text-sm font-bold tabular-nums leading-none">{col}</span>
                <span className={`text-[9px] mt-1 ${active ? 'text-black' : 'text-[#707070]'}`}>
                  {us.replace('US ', '')}US
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Precio */}
      {priceBounds.max > priceBounds.min && (
        <div>
          <span className={sectionLabel}>Rango de precio (COP)</span>
          <input
            type="range"
            min={priceBounds.min}
            max={priceBounds.max}
            step={10000}
            value={effectiveMax}
            onChange={(e) => setPriceMax(Math.max(Number(e.target.value), effectiveMin))}
            aria-label="Precio máximo"
            className="w-full accent-[#00C800] cursor-pointer"
          />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 mt-2">
            {[
              { label: 'Mín', value: effectiveMin, set: (v: number) => setPriceMin(Math.min(v, effectiveMax)) },
              null,
              { label: 'Máx', value: effectiveMax, set: (v: number) => setPriceMax(Math.max(v, effectiveMin)) },
            ].map((f, i) =>
              f ? (
                <label key={f.label} className="bg-[#F5F5F5] rounded px-2 py-1.5 text-center">
                  <span className="block text-[9px] uppercase text-[#707070]">{f.label}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatCOPNumber(f.value)}
                    onChange={(e) => {
                      const n = Number(e.target.value.replace(/[^\d]/g, ''));
                      if (Number.isFinite(n)) f.set(n);
                    }}
                    className="w-full bg-transparent text-center font-mono text-xs font-bold focus:outline-none"
                  />
                </label>
              ) : (
                <span key={i} className="text-[#707070]">
                  –
                </span>
              )
            )}
          </div>
        </div>
      )}

      {/* Colorway */}
      {presentColors.length > 0 && (
        <div>
          <span className={sectionLabel}>Colorway</span>
          <div className="flex flex-wrap gap-2">
            {presentColors.map((c) => {
              const active = colors.includes(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  title={c.label}
                  aria-label={`Color ${c.label}`}
                  aria-pressed={active}
                  onClick={() => setColors((prev) => toggleIn(prev, c.key))}
                  className={`h-8 w-8 rounded-md border flex items-center justify-center cursor-pointer ${
                    active ? 'border-black ring-2 ring-black ring-offset-1' : 'border-[#D0D0D0] hover:border-black'
                  }`}
                  style={{ backgroundColor: c.swatch }}
                >
                  {active && (
                    <Check className={`w-4 h-4 ${['blanco', 'gris', 'beige', 'verde'].includes(c.key) ? 'text-black' : 'text-[#00FF00]'}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Marcas */}
      {brandCounts.length > 0 && (
        <div>
          <span className={sectionLabel}>Marca &amp; Diseñador</span>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {brandCounts.map(([brand, count]) => (
              <label key={brand} className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span className="inline-flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={brands.includes(brand)}
                    onChange={() => setBrands((prev) => toggleIn(prev, brand))}
                    className="h-4 w-4 accent-[#00C800] shrink-0"
                  />
                  <span className="truncate">{brand}</span>
                </span>
                <span className="text-[10px] font-mono text-[#707070]">{count}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Disponibilidad */}
      <div>
        <span className={sectionLabel}>Disponibilidad</span>
        <div className="space-y-2 text-xs">
          {[
            { label: 'Solo en Stock Inmediato', checked: immediateStockOnly, onChange: onToggleImmediateStock },
            { label: 'Edición Limitada / Hype', checked: limitedOnly, onChange: () => setLimitedOnly((v) => !v) },
            { label: 'En Rebaja Especial', checked: offersOnly, onChange: onToggleOffersOnly },
          ].map((o) => (
            <label key={o.label} className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={o.checked} onChange={o.onChange} className="h-4 w-4 accent-[#00C800]" />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={applyAndScroll}
          className="h-11 w-full rounded bg-[#1c1b1b] text-white font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black cursor-pointer"
        >
          Aplicar filtros ({results.length})
        </button>
        <button
          type="button"
          onClick={resetAll}
          className="h-9 w-full rounded bg-[#F0EEEC] text-[#5E5E5E] font-display text-[10px] font-bold uppercase tracking-[0.08em] hover:text-black cursor-pointer"
        >
          Limpiar todos
        </button>
      </div>
    </div>
  );

  /* ------------------------------ Página ------------------------------ */
  return (
    <div className="bg-[#FAF8F6] pb-20 md:pb-0">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-5 pb-10">
        {/* Migas */}
        <nav aria-label="Ruta" className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#5E5E5E] mb-3">
          <span>Inicio</span> <span className="mx-1">/</span> <span>Calzado</span>
          {genderLabel && (
            <>
              {' '}
              <span className="mx-1">/</span> <span>{genderLabel}</span>
            </>
          )}{' '}
          <span className="mx-1">/</span> <span className="text-black">Sneakers</span>
        </nav>

        {/* Encabezado */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 bg-[#00FF00] text-black font-display text-[9px] font-bold uppercase tracking-[0.1em] px-2 py-0.5 rounded-sm mb-2">
              <span className="h-1.5 w-1.5 rounded-full bg-black" /> Drop oficial Cali Flagship
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-[-0.04em] text-black leading-none">
                {heading}
              </h1>
              <span className="h-6 px-2.5 rounded bg-[#ECEAE7] text-[10px] font-bold uppercase tracking-[0.08em] text-[#5E5E5E] inline-flex items-center">
                {results.length} modelos
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#5E5E5E] mt-2 max-w-xl">
              Selección curada de siluetas de alto impacto, colaboraciones limitadas y clásicos urbanos con envío
              garantizado a toda Colombia.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="h-10 pl-3 pr-2 rounded border border-[#E5E5E5] bg-white inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.08em]">
              <span className="text-[#707070]">≡ Ordenar:</span>
              <select
                aria-label="Ordenar"
                value={sortOption}
                onChange={(e) => onChangeSort(e.target.value as SortOption)}
                className="bg-transparent text-[11px] font-bold uppercase text-black focus:outline-none cursor-pointer"
              >
                <option value="featured">Más populares</option>
                <option value="price-asc">Menor precio</option>
                <option value="price-desc">Mayor precio</option>
              </select>
            </label>
            <div className="hidden lg:flex items-center border border-[#E5E5E5] rounded bg-white">
              <button
                type="button"
                onClick={() => setDense(false)}
                aria-label="Vista de 3 columnas"
                aria-pressed={!dense}
                className={`h-10 w-10 flex items-center justify-center cursor-pointer ${!dense ? 'bg-[#1c1b1b] text-white' : 'text-[#707070]'}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDense(true)}
                aria-label="Vista de 4 columnas"
                aria-pressed={dense}
                className={`h-10 w-10 flex items-center justify-center cursor-pointer ${dense ? 'bg-[#1c1b1b] text-white' : 'text-[#707070]'}`}
              >
                <Grid3x3 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Filtros activos */}
        {chips.length > 0 && (
          <div className="flex items-center gap-3 border-y border-[#E5E5E5] py-2.5 mb-6">
            <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] shrink-0">
              Filtros activos:
            </span>
            <div className="flex flex-wrap gap-1.5 flex-1">
              {chips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={c.onRemove}
                  className="h-6 px-2 rounded-sm border border-[#E5E5E5] bg-white text-[10px] font-semibold inline-flex items-center gap-1.5 hover:border-black cursor-pointer"
                >
                  {c.label}
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={resetAll}
              className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#ba1a1a] hover:underline cursor-pointer shrink-0"
            >
              Limpiar todo
            </button>
          </div>
        )}

        <div className="grid lg:grid-cols-[240px_1fr] gap-6 items-start">
          {/* Panel lateral (escritorio) */}
          <aside className="hidden lg:block bg-white rounded-lg p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
            {filtersPanel}
          </aside>

          <div ref={resultsRef} className="min-w-0 space-y-6 scroll-mt-24">
            {/* Banner */}
            <div className="bg-[#1c1b1b] text-white rounded-lg p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-black/40">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 bg-[#00FF00] text-black font-display text-[9px] font-bold uppercase tracking-[0.1em] px-2 py-0.5 rounded-sm mb-2">
                  <Truck className="w-3 h-3" /> Despacho express Cali
                </span>
                <h2 className="font-display text-lg sm:text-2xl font-bold uppercase tracking-[-0.02em]">
                  {freeShippingThresholdCop > 0 ? 'Envío gratis en sneakers seleccionados' : 'Envío gratis a toda Colombia'}
                </h2>
                <p className="text-[11px] text-white/70 mt-1">
                  {freeShippingThresholdCop > 0
                    ? `Aplica en compras mayores a ${formatCOPNumber(freeShippingThresholdCop)} COP a toda Colombia.`
                    : 'En todos tus pedidos, a toda Colombia.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!offersOnly) onToggleOffersOnly();
                }}
                className="h-10 px-5 rounded bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-white cursor-pointer shrink-0"
              >
                Ver selección
              </button>
            </div>

            {/* Grilla */}
            {displayed.length === 0 ? (
              <div className="bg-white rounded-lg p-10 text-center space-y-3">
                <h2 className="font-display text-lg font-bold uppercase">Sin modelos con estos filtros</h2>
                <p className="text-xs text-[#707070] max-w-sm mx-auto">
                  Ajusta la talla o limpia los filtros para explorar los {totalCatalogCount} pares disponibles.
                </p>
                <button
                  type="button"
                  onClick={resetAll}
                  className="h-10 px-5 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase hover:bg-[#00FF00] cursor-pointer"
                >
                  Limpiar filtros
                </button>
              </div>
            ) : (
              <div
                className={`grid grid-cols-2 gap-3 sm:gap-5 ${dense ? 'md:grid-cols-3 xl:grid-cols-4' : 'md:grid-cols-3'}`}
              >
                {displayed.map((s) => {
                  const wish = wishlistIds.includes(s.id);
                  const badge = cardBadge(s);
                  const tag = cardTag(s);
                  const buySize =
                    (selectedColSize && s.sizes.find((z) => z.colSize === selectedColSize && z.inStock)?.size) ||
                    s.sizes.find((z) => z.inStock)?.size ||
                    'US 9';
                  return (
                    <article
                      key={s.id}
                      className="group bg-white rounded-lg p-2.5 sm:p-3 flex flex-col shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] transition-shadow"
                    >
                      <div
                        onClick={() => onSelectSneaker(s)}
                        className="relative bg-[#F4F2EF] rounded aspect-square overflow-hidden cursor-pointer"
                      >
                        <ResilientImage
                          src={getProductThumb(s)}
                          fallbackSrc={s.image}
                          alt={s.name}
                          className="absolute inset-x-[6%] top-1/2 -translate-y-1/2 w-[88%] h-auto max-h-[70%] object-contain group-hover:scale-105 transition-transform duration-200"
                        />
                        {badge && (
                          <span
                            className={`absolute top-2.5 left-2.5 font-display text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-sm ${badge.className}`}
                          >
                            {badge.text}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWishlist(s.id);
                          }}
                          aria-label={wish ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                          className="absolute top-2 right-2 h-8 w-8 rounded-full bg-white flex items-center justify-center shadow-sm hover:scale-105 transition-transform cursor-pointer"
                        >
                          <Heart className={`w-4 h-4 ${wish ? 'fill-[#ba1a1a] text-[#ba1a1a]' : 'text-black'}`} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-3">
                        <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.06em] text-[#5E5E5E] truncate">
                          {s.brand}
                        </span>
                        <span className={`text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.04em] shrink-0 ${tag.className}`}>
                          {tag.text}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectSneaker(s)}
                        title={s.name}
                        className="text-left font-display text-sm sm:text-base font-bold uppercase tracking-[-0.01em] text-black truncate hover:underline cursor-pointer mt-0.5"
                      >
                        {s.name}
                      </button>
                      <span className="text-[10px] sm:text-[11px] text-[#707070] truncate">{s.colorway || ' '}</span>

                      <div className="flex items-end justify-between gap-2 mt-3 pt-1">
                        <div className="min-w-0">
                          {s.isOffer && s.originalPriceCop ? (
                            <span className="block text-[10px] font-mono line-through text-[#9A9A9A] tabular-nums">
                              {formatCOPNumber(s.originalPriceCop)}
                            </span>
                          ) : (
                            <span className="block text-[8px] font-bold uppercase tracking-[0.08em] text-[#9A9A9A]">
                              Precio COP
                            </span>
                          )}
                          <span
                            className={`block font-display text-base sm:text-xl font-bold tabular-nums leading-tight ${
                              s.isOffer ? 'text-[#ba1a1a]' : 'text-black'
                            }`}
                          >
                            {formatCOPNumber(s.priceCop)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onQuickBuy(s, buySize)}
                          className="h-9 px-2.5 sm:px-3 rounded bg-[#1c1b1b] text-white font-display text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 hover:bg-[#00FF00] hover:text-black transition-colors cursor-pointer shrink-0"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Comprar</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div ref={loadMoreRef} aria-hidden="true" className="h-px" />

            {/* Progreso */}
            {results.length > 0 && (
              <div className="max-w-md mx-auto pt-4 space-y-3 text-center">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.08em]">
                  <span className="text-[#5E5E5E]">
                    Mostrando {displayed.length} de {results.length} sneakers
                  </span>
                  <span className="text-black">{progressPct}% cargado</span>
                </div>
                <div className="h-1.5 w-full bg-[#E5E5E5] rounded-full overflow-hidden">
                  <div className="h-full bg-[#00FF00] transition-all duration-200" style={{ width: `${progressPct}%` }} />
                </div>
                {remaining > 0 && (
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                    className="h-11 px-6 rounded bg-white font-display text-[11px] font-bold uppercase tracking-[0.08em] text-black inline-flex items-center gap-2 shadow-sm hover:bg-[#00FF00] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Cargar más sneakers
                  </button>
                )}
                <p className="text-[11px] text-[#707070]">
                  ¿Buscas una silueta específica o talla especial? Contáctanos por WhatsApp al flagship de Cali.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Garantías */}
      <section className="bg-[#F0EEEC]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 grid sm:grid-cols-3 gap-4">
          {[
            { icon: ShieldCheck, title: '100% Originales', text: 'Autenticación de 8 puntos por expertos en calzado urbano antes de cada envío.' },
            { icon: Truck, title: 'Envíos asegurados', text: 'Despachos rápidos vía Servientrega o Coordinadora con guía de rastreo en tiempo real.' },
            { icon: ArrowLeftRight, title: 'Cambios sin costo', text: '¿La talla no fue la adecuada? Gestionamos tu cambio en Colombia sin recargos adicionales.' },
          ].map(({ icon: Icon, title: t, text }) => (
            <div key={t} className="bg-white rounded-lg p-5 flex gap-4">
              <span className="h-11 w-11 rounded bg-[#00FF00]/15 text-[#026e00] flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold uppercase">{t}</h3>
                <p className="text-[11px] text-[#707070] mt-1">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Botón FILTROS (móvil) */}
      <div className="lg:hidden fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-30">
        <button
          type="button"
          onClick={() => setFilterDrawerOpen(true)}
          className="h-11 px-5 rounded-full bg-[#1c1b1b] text-white shadow-lg font-display text-xs font-bold uppercase tracking-[0.08em] inline-flex items-center gap-2.5 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#00FF00]" />
          Filtros
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#00FF00] text-black font-mono text-[11px] font-bold flex items-center justify-center">
            {chips.length}
          </span>
        </button>
      </div>

      {filterDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/45 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Filtros del catálogo"
          onClick={() => setFilterDrawerOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-2xl p-5 max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end mb-1">
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Cerrar filtros"
                className="h-9 w-9 rounded border border-black flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {filtersPanel}
          </div>
        </div>
      )}

      {sizeTableOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Guía de tallas"
          onClick={() => setSizeTableOpen(false)}
        >
          <div className="bg-white border-[1.5px] border-black rounded-lg w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-4 border-b border-black mb-4">
              <h3 className="font-display text-lg font-bold uppercase tracking-[-0.02em]">Guía de tallas (COL / US)</h3>
              <button
                type="button"
                onClick={() => setSizeTableOpen(false)}
                aria-label="Cerrar guía"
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
                  <th className="py-2 text-right">Largo (cm)</th>
                </tr>
              </thead>
              <tbody>
                {SIZE_TILES.map(({ us, col }, i) => (
                  <tr key={us} className={i % 2 ? 'bg-[#F5F5F5]' : ''}>
                    <td className="py-2.5 px-1 font-bold">{col} COL</td>
                    <td className="py-2.5 px-1">{us}</td>
                    <td className="py-2.5 px-1 text-right">{SIZE_CONVERSION[us].cm} cm</td>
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
