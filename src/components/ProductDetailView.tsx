import { ADDI_ALLY_SLUG, loadAddiWidgetScript } from '../lib/addi';
import { SizeGuideModal, SizeGuideTables, defaultSizeGuideTab } from './SizeGuide';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  CreditCard,
  Heart,
  RefreshCw,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Truck,
  User,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getProductImages, getProductThumb } from '../utils/productImages';
import { colorLabelOf } from '../utils/colorVariants';
import { Sneaker, UsSize } from '../types/store';
import { DEFAULT_SIZE_KEY, formatCOP, formatCOPNumber, SIZE_CONVERSION } from '../utils/formatters';
import { ResilientImage } from './ResilientImage';

interface ProductDetailViewProps {
  sneaker: Sneaker;
  relatedSneakers: Sneaker[];
  /** El mismo modelo en otros colores (incluye el producto actual). */
  colorVariants?: Sneaker[];
  /** Mínimo para envío gratis (0 = siempre gratis). */
  freeShippingThresholdCop?: number;
  isWishlisted: boolean;
  cartCount: number;
  onToggleWishlist: (sneakerId: string) => void;
  onBack: () => void;
  onSelectSneaker: (sneaker: Sneaker) => void;
  onAddToBag: (sneaker: Sneaker, size: UsSize, openDrawer?: boolean) => void;
  onOpenBag: () => void;
  onOpenOrders: () => void;
}

export function ProductDetailView({
  sneaker,
  relatedSneakers,
  colorVariants,
  freeShippingThresholdCop = 0,
  isWishlisted,
  cartCount,
  onToggleWishlist,
  onBack,
  onSelectSneaker,
  onAddToBag,
  onOpenBag,
  onOpenOrders,
}: ProductDetailViewProps) {
  const firstAvailable = sneaker.sizes.find((s) => s.inStock)?.size ?? DEFAULT_SIZE_KEY;
  const [addiWidgetReady, setAddiWidgetReady] = useState(false);
  useEffect(() => {
    let alive = true;
    loadAddiWidgetScript().then(() => {
      if (alive && typeof customElements !== 'undefined' && customElements.get('addi-widget')) setAddiWidgetReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  const [selectedSize, setSelectedSize] = useState<UsSize>(firstAvailable);
  // Colores reales: este producto y el mismo modelo en otros colores
  const variants = colorVariants && colorVariants.length > 0 ? colorVariants : [sneaker];
  const currentColor = colorLabelOf(sneaker);
  const [activeThumbIdx, setActiveThumbIdx] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const [openAccordion, setOpenAccordion] = useState<'vision' | 'specs' | 'sizes' | 'shipping' | null>('specs');

  const selectedSizeObj = sneaker.sizes.find((s) => s.size === selectedSize);
  const colNumber = selectedSizeObj?.colSize ?? SIZE_CONVERSION[selectedSize]?.eu ?? selectedSize.replace(/^\D+/, '');
  const installmentCop = Math.round(sneaker.priceCop / 3);

  // Si el producto tiene varias fotos reales, la galería las muestra;
  // con una sola foto se arman vistas de detalle a partir de ella.
  const productPhotos = getProductImages(sneaker);
  const PHOTO_LABELS = ['Foto principal', 'Foto 2', 'Foto 3'];
  const galleryFrames = productPhotos.length > 1
    ? productPhotos.map((src, i) => ({
        src,
        label: PHOTO_LABELS[i] ?? `Foto ${i + 1}`,
        scaleClass: 'object-contain scale-100',
      }))
    : [
    { src: sneaker.image, label: 'Vista Perfil', scaleClass: 'object-contain scale-100' },
    { src: sneaker.image, label: 'Detalle Talón', scaleClass: 'object-cover scale-125 object-right' },
    { src: sneaker.image, label: 'Detalle Puntera', scaleClass: 'object-cover scale-125 object-left' },
    {
      src: relatedSneakers[0]?.image ?? sneaker.image,
      label: 'Edición Comparativa',
      scaleClass: 'object-cover scale-105',
    },
  ];
  const activeFrame = galleryFrames[Math.min(activeThumbIdx, galleryFrames.length - 1)];

  const handleAdd = (openDrawer = false) => {
    onAddToBag(sneaker, selectedSize, openDrawer);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1400);
  };

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
      }
    } catch {
      // Ignore clipboard permission issues
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 1800);
  };

  const toggleAccordion = (key: 'vision' | 'specs' | 'sizes' | 'shipping') => {
    setOpenAccordion((prev) => (prev === key ? null : key));
  };

  return (
    <div className="bg-white pb-20 md:pb-8">
      {/* Barra Superior PDP (móvil/tablet) */}
      <div className="lg:hidden bg-white border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-[0.08em] text-black hover:underline underline-offset-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Volver al Catálogo</span>
          </button>

          <span className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.06em] text-black">
            DETALLE DE PRODUCTO
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Bolsa (${cartCount})`}
              className="relative h-9 w-9 flex items-center justify-center rounded border border-[#E5E5E5] bg-[#F5F5F5] text-black hover:border-black hover:bg-[#00FF00] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#00FF00] border border-black text-black font-mono text-[9px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenOrders}
              aria-label="Mis pedidos"
              className="h-9 w-9 rounded-full bg-[#026e00] text-white border border-black flex items-center justify-center hover:bg-[#00FF00] hover:text-black transition-colors cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Franja Negra de Drop Activo */}
      <div className="bg-black text-white px-4 py-2 text-[10px] font-display font-bold uppercase tracking-[0.08em]">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          <span className="text-[#00FF00] truncate">
            DROP ACTIVO CALI FLAGSHIP #04 · EDICIÓN LIMITADA
          </span>
          <span className="whitespace-nowrap shrink-0 text-white">ENVÍO HOY</span>
        </div>
      </div>

      {/* Breadcrumb + Compartir / Favorito */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-4 pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070] truncate">
          <button type="button" onClick={onBack} className="hover:text-black cursor-pointer">
            CALI
          </button>
          <span>/</span>
          <span>SNEAKERS</span>
          <span>/</span>
          <span className="text-black font-mono truncate">{sneaker.sku}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleShare}
            aria-label="Compartir producto"
            className="h-8 w-8 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] flex items-center justify-center hover:border-black hover:bg-[#00FF00] transition-colors cursor-pointer"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => onToggleWishlist(sneaker.id)}
            aria-label={isWishlisted ? 'Quitar de favoritos' : 'Guardar en favoritos'}
            className={`h-8 w-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              isWishlisted
                ? 'bg-[#00FF00] border-black text-black'
                : 'border-[#E5E5E5] bg-[#F5F5F5] text-black hover:border-black hover:bg-[#00FF00]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-black' : ''}`} />
          </button>
        </div>
      </div>

      {/* Contenido Principal PDP */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-4 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Columna Izquierda: Galería + Miniaturas */}
          <div className="lg:col-span-6 flex flex-col gap-3 lg:sticky lg:top-20">
            <div className="relative bg-[#F5F5F5] border border-[#E5E5E5] rounded-2xl overflow-hidden aspect-square sm:aspect-[4/3]">
              <ResilientImage
                src={activeFrame.src}
                alt={`${sneaker.name} — ${activeFrame.label}`}
                loading="eager"
                className={`absolute inset-0 w-full h-full transition-transform duration-300 ${activeFrame.scaleClass}`}
                fallbackLabel={sneaker.name}
              />

              {/* Etiqueta Certificación */}
              <span className="absolute top-3 left-3 bg-[#1a1f1a] text-[#00FF00] font-display text-[9px] font-bold uppercase tracking-[0.08em] px-2.5 py-1 rounded-full inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3 h-3" />
                <span>100% ORIGINAL CERTIFICADO</span>
              </span>

              {/* Botón Zoom */}
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Ampliar imagen"
                className="absolute top-3 right-3 h-8 w-8 rounded-full bg-white/95 border border-[#E5E5E5] flex items-center justify-center hover:border-black hover:bg-[#00FF00] transition-colors cursor-pointer"
              >
                <ZoomIn className="w-4 h-4 text-black" />
              </button>

              {/* Puntos Indicadores */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/25 px-2.5 py-1 rounded-full">
                {galleryFrames.map((frame, idx) => (
                  <button
                    key={frame.label}
                    type="button"
                    aria-label={`Ver ${frame.label}`}
                    onClick={() => setActiveThumbIdx(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      activeThumbIdx === idx ? 'w-4 bg-[#00FF00]' : 'w-1.5 bg-white/75'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Tira de 4 Miniaturas */}
            <div className="grid grid-cols-4 gap-2.5">
              {galleryFrames.map((frame, idx) => (
                <button
                  key={frame.label}
                  type="button"
                  onClick={() => setActiveThumbIdx(idx)}
                  className={`relative bg-[#F5F5F5] rounded-lg overflow-hidden aspect-[4/3] border-2 transition-colors cursor-pointer ${
                    activeThumbIdx === idx
                      ? 'border-[#00FF00]'
                      : 'border-[#E5E5E5] hover:border-black'
                  }`}
                >
                  <ResilientImage
                    src={frame.src}
                    alt={frame.label}
                    className={`w-full h-full ${frame.scaleClass}`}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Columna Derecha: Módulo de Compra Completo */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            {/* Reseñas + SKU + Título */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center text-[#026e00]">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-[#00FF00] text-[#026e00]" />
                    ))}
                  </div>
                  <span className="text-xs font-bold text-black tabular-nums">5.0</span>
                  <span className="text-xs text-[#707070]">(48 reseñas)</span>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#707070]">
                  SKU: {sneaker.sku}
                </span>
              </div>

              <span className="block text-[10px] font-display font-bold uppercase tracking-[0.1em] text-[#026e00] mb-1">
                EDICIÓN ESPECIAL LIMITADA
              </span>

              <h1 className="font-display text-2xl sm:text-4xl font-bold uppercase tracking-[-0.03em] leading-[1.05] text-black [text-wrap:balance] mb-2">
                {sneaker.name}
              </h1>

              {currentColor && (
                <span className="inline-block bg-black text-[#00FF00] font-display text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-0.5 rounded">
                  COLOR: {currentColor}
                </span>
              )}
            </div>

            {/* Tarjeta de Precio, Addi/Sistecredito y Despacho Hoy */}
            <div className="bg-[#F6F3F2] border border-[#E5E5E5] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-x-2.5">
                  {sneaker.originalPriceCop && sneaker.originalPriceCop > sneaker.priceCop ? (
                    <span className="text-sm sm:text-base font-mono line-through text-[#707070] tabular-nums">
                      {formatCOPNumber(sneaker.originalPriceCop)}
                    </span>
                  ) : null}
                  <span
                    className={`font-display text-2xl sm:text-3xl font-bold tabular-nums tracking-[-0.02em] ${
                      sneaker.isOffer ? 'text-[#ba1a1a]' : 'text-black'
                    }`}
                  >
                    {formatCOP(sneaker.priceCop)}
                  </span>
                </div>

                <span className="bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded">
                  {sneaker.discountPercent ? `-${sneaker.discountPercent}% OFF` : 'STOCK LIMITADO'}
                </span>
              </div>

              {/* Cuotas con Addi (widget oficial) */}
              <div className="min-h-[24px]">
                <addi-widget key={sneaker.id} price={String(Math.round(sneaker.priceCop))} ally-slug={ADDI_ALLY_SLUG} />
                {!addiWidgetReady && (
                  <div className="flex items-start gap-2.5 text-xs text-[#333333]">
                    <span className="h-6 w-6 rounded bg-[#00FF00] border border-black flex items-center justify-center shrink-0 mt-0.5">
                      <CreditCard className="w-3.5 h-3.5 text-black" />
                    </span>
                    <p>
                      O paga en <strong className="text-black">3 cuotas de {formatCOPNumber(installmentCop)}</strong> con Addi.
                    </p>
                  </div>
                )}
              </div>

              {/* Despacho Inmediato */}
              <div className="bg-white border border-[#E5E5E5] rounded-lg px-3 py-2.5 flex items-start gap-2.5 text-xs">
                <Truck className="w-4 h-4 text-[#026e00] shrink-0 mt-0.5" />
                <p className="text-[#5E5E5E]">
                  <strong className="text-black">Despacho Inmediato Hoy:</strong> Disponible en Flagship Av. 9 Norte, Granada, Cali.
                </p>
              </div>
            </div>

            {/* Selector Colorway (colores reales del modelo) */}
            {currentColor || variants.length > 1 ? (
              <div>
                <div className="flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-[0.06em] mb-2.5">
                  <span className="text-[#707070] shrink-0">
                    {variants.length > 1 ? `Colorway (${variants.length} colores):` : 'Colorway:'}
                  </span>
                  <span className="text-black font-display truncate">{currentColor || 'Único'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {variants.map((v) => {
                    const isActive = v.id === sneaker.id;
                    const label = colorLabelOf(v) || v.name;
                    const available = v.sizes.some((z) => z.inStock);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => !isActive && onSelectSneaker(v)}
                        aria-current={isActive ? 'true' : undefined}
                        title={label}
                        className={`h-12 px-1.5 rounded-lg border-2 flex items-center gap-2 text-[10px] font-display font-bold uppercase tracking-wider transition-colors ${
                          isActive
                            ? 'border-[#00FF00] bg-white text-black cursor-default'
                            : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#5E5E5E] hover:border-black cursor-pointer'
                        }`}
                      >
                        <span className="h-9 w-9 rounded-md bg-[#F4F2EF] border border-black/10 overflow-hidden shrink-0">
                          <ResilientImage
                            src={getProductThumb(v)}
                            fallbackSrc={v.image}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        </span>
                        <span className="min-w-0 text-left leading-tight">
                          <span className="block truncate">{label}</span>
                          {!available && <span className="block text-[8px] text-[#ba1a1a]">Agotado</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Tallas (EUR) */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-black">
                  TALLA:{' '}
                  <span className="font-mono">EUR {colNumber}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-display font-bold uppercase tracking-[0.06em] text-[#026e00] hover:underline underline-offset-4 cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>GUÍA DE TALLAS</span>
                </button>
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5 sm:gap-2">
                {[...sneaker.sizes]
                  .sort((a, b) => Number(a.colSize) - Number(b.colSize))
                  .map(({ size, colSize, inStock }) => {
                  const isSelected = selectedSize === size && inStock;
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={!inStock}
                      onClick={() => setSelectedSize(size)}
                      aria-label={`Talla EUR ${colSize}${inStock ? '' : ' agotada'}`}
                      className={`h-12 rounded-lg border-[1.5px] flex flex-col items-center justify-center transition-all duration-150 ${
                        !inStock
                          ? 'border-[#E5E5E5] bg-[#F5F5F5] text-[#A0A0A0] size-oos cursor-not-allowed'
                          : isSelected
                            ? 'border-black bg-black text-[#00FF00] cursor-pointer'
                            : 'border-[#E5E5E5] bg-white text-black hover:border-black cursor-pointer'
                      }`}
                    >
                      <span className="text-[9px] font-bold uppercase tracking-wider opacity-70 leading-none">
                        EUR
                      </span>
                      <span className="font-display text-sm font-bold leading-none mt-1">
                        {colSize}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#026e00]">
                <Zap className="w-3.5 h-3.5 fill-[#00FF00] text-[#026e00] shrink-0" />
                <span>¡Pocas unidades en talla {colNumber}! Quedan solo 3 pares en bodega.</span>
              </div>
            </div>

            {/* Botones de Compra Escritorio */}
            <div className="hidden md:flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleAdd(false)}
                className={`flex-1 h-12 rounded-lg border-[1.5px] border-black font-display text-xs font-bold uppercase tracking-[0.08em] transition-all duration-150 cursor-pointer inline-flex items-center justify-center gap-2 ${
                  addedFeedback
                    ? 'bg-black text-[#00FF00]'
                    : 'bg-[#00FF00] text-black hover:bg-black hover:text-[#00FF00]'
                }`}
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Agregada EUR {colNumber}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>AGREGAR AL CARRITO</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleAdd(true)}
                className="h-12 px-6 rounded-lg border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                COMPRA RÁPIDA
              </button>
            </div>

            {/* Tarjetas Envío Exprés y Cambio de Talla */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#F6F3F2] border border-[#E5E5E5] rounded-xl p-3 flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#026e00] shrink-0" />
                <div>
                  <span className="block text-xs font-bold text-black">Envío Exprés</span>
                  <span className="block text-[10px] text-[#707070]">24h Cali / 48h Nacional</span>
                </div>
              </div>
              <div className="bg-[#F6F3F2] border border-[#E5E5E5] rounded-xl p-3 flex items-center gap-2.5">
                <RefreshCw className="w-4 h-4 text-[#026e00] shrink-0" />
                <div>
                  <span className="block text-xs font-bold text-black">Cambio de Talla</span>
                  <span className="block text-[10px] text-[#707070]">Gratis en Flagship Cali</span>
                </div>
              </div>
            </div>

            {/* Acordeones Desplegables */}
            <div className="space-y-2.5 pt-1">
              {/* Acordeón 1 */}
              <div className="border border-[#E5E5E5] rounded-xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => toggleAccordion('vision')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F6F3F2] transition-colors"
                >
                  <span className="flex items-center gap-2.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-black">
                    <Compass className="w-4 h-4 text-[#026e00]" />
                    <span>VISIÓN &amp; SILUETA CALEÑA</span>
                  </span>
                  {openAccordion === 'vision' ? (
                    <ChevronUp className="w-4 h-4 text-black" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#707070]" />
                  )}
                </button>
                {openAccordion === 'vision' && (
                  <div className="px-4 pb-4 pt-1 text-xs text-[#5E5E5E] leading-relaxed border-t border-[#F0EDEC]">
                    {sneaker.description}
                  </div>
                )}
              </div>

              {/* Acordeón 2 */}
              <div className="border border-[#E5E5E5] rounded-xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => toggleAccordion('specs')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F6F3F2] transition-colors"
                >
                  <span className="flex items-center gap-2.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-black">
                    <SlidersHorizontal className="w-4 h-4 text-[#026e00]" />
                    <span>ESPECIFICACIONES TÉCNICAS</span>
                  </span>
                  {openAccordion === 'specs' ? (
                    <ChevronUp className="w-4 h-4 text-black" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#707070]" />
                  )}
                </button>
                {openAccordion === 'specs' && (
                  <dl className="border-t border-[#F0EDEC]">
                    {sneaker.specs.map((spec, idx) => (
                      <div
                        key={spec.label}
                        className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#F5F5F5]'
                        }`}
                      >
                        <dt className="font-bold uppercase text-[#707070] text-[10px]">
                          {spec.label}
                        </dt>
                        <dd className="font-medium text-black text-right">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>

              {/* Acordeón: Guía de tallas */}
              <div className="border border-[#E5E5E5] rounded-xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => toggleAccordion('sizes')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F6F3F2] transition-colors"
                >
                  <span className="flex items-center gap-2.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-black">
                    <Ruler className="w-4 h-4 text-[#026e00]" />
                    <span>GUÍA DE TALLAS</span>
                  </span>
                  {openAccordion === 'sizes' ? (
                    <ChevronUp className="w-4 h-4 text-black" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#707070]" />
                  )}
                </button>
                {openAccordion === 'sizes' && (
                  <div className="px-4 pb-4 pt-3 border-t border-[#F0EDEC]">
                    <SizeGuideTables initialTab={defaultSizeGuideTab(sneaker.gender)} />
                  </div>
                )}
              </div>

              {/* Acordeón 3 */}
              <div className="border border-[#E5E5E5] rounded-xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => toggleAccordion('shipping')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F6F3F2] transition-colors"
                >
                  <span className="flex items-center gap-2.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-black">
                    <Truck className="w-4 h-4 text-[#026e00]" />
                    <span>ENVÍOS Y GARANTÍA</span>
                  </span>
                  {openAccordion === 'shipping' ? (
                    <ChevronUp className="w-4 h-4 text-black" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#707070]" />
                  )}
                </button>
                {openAccordion === 'shipping' && (
                  <div className="px-4 pb-4 pt-2 text-xs text-[#5E5E5E] leading-relaxed border-t border-[#F0EDEC] space-y-1.5">
                    <p>• Despacho el mismo día en Santiago de Cali (moto mensajería asegurada).</p>
                    <p>
                      •{' '}
                      {freeShippingThresholdCop > 0
                        ? `Envío gratis a toda Colombia por compras iguales o superiores a ${formatCOP(freeShippingThresholdCop)}.`
                        : 'Envío gratis a toda Colombia en todos los pedidos.'}
                    </p>
                    <p>• Garantía directa de 60 días por defectos de fabricación y certificado 100% original.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sección: COMPLETA TU LOOK */}
        <section className="mt-12 pt-8 border-t border-[#E5E5E5]">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#026e00] mb-0.5">
                MATCH PERFECTO
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[-0.02em] text-black">
                COMPLETA TU LOOK
              </h2>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="text-[11px] font-display font-bold uppercase tracking-[0.08em] text-[#707070] hover:text-black underline underline-offset-4 cursor-pointer"
            >
              VER TODO
            </button>
          </div>

          <div className="flex md:grid md:grid-cols-3 gap-3 md:gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 scroll-px-4 pb-2 md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {relatedSneakers.map((item) => {
              const firstSize = item.sizes.find((s) => s.inStock)?.size ?? DEFAULT_SIZE_KEY;
              return (
                <article
                  key={item.id}
                  className="w-[58vw] max-w-[230px] sm:w-[240px] sm:max-w-none md:w-auto min-w-0 snap-start border border-[#E5E5E5] hover:border-black rounded-xl p-2.5 md:p-3 bg-white flex flex-col justify-between gap-2.5 md:gap-3 shrink-0 md:shrink transition-colors"
                >
                  <div>
                    <div
                      onClick={() => onSelectSneaker(item)}
                      className="relative bg-[#F5F5F5] rounded-lg aspect-square md:aspect-[4/3] overflow-hidden cursor-pointer mb-2.5"
                    >
                      <ResilientImage
                        src={getProductThumb(item)}
                        fallbackSrc={item.image}
                        alt={item.name}
                        className="absolute inset-0 w-full h-full object-cover object-center"
                      />
                      <span className="absolute top-2 left-2 bg-black text-[#00FF00] font-display text-[9px] font-bold uppercase px-1.5 py-0.5 rounded">
                        {item.category}
                      </span>
                    </div>
                    <span className="text-[9px] font-bold uppercase tracking-[0.06em] text-[#707070] block">
                      {item.brand}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectSneaker(item)}
                      className="text-left font-display text-sm font-bold text-black hover:underline truncate w-full cursor-pointer"
                    >
                      {item.name}
                    </button>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span
                        className={`font-display text-sm font-bold tabular-nums ${item.isOffer ? 'text-[#ba1a1a]' : 'text-black'}`}
                      >
                        {formatCOP(item.priceCop)}
                      </span>
                      {item.isOffer && item.originalPriceCop ? (
                        <span className="text-[10px] font-mono line-through text-[#9A9A9A] tabular-nums">
                          {formatCOPNumber(item.originalPriceCop)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddToBag(item, firstSize, false)}
                    className="h-9 w-full rounded bg-[#F5F5F5] border border-[#E5E5E5] hover:border-black hover:bg-[#00FF00] font-display text-[10px] font-bold uppercase tracking-[0.08em] text-black transition-colors cursor-pointer"
                  >
                    + AÑADIR
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* Barra Fija Inferior Móvil de Compra (Reemplaza el bottom nav en PDP) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t-[1.5px] border-black px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <span className="block text-[9px] font-bold uppercase tracking-[0.08em] text-[#707070]">
            ● TALLA: EUR {colNumber}
          </span>
          <span className="font-display text-lg font-bold tabular-nums text-black">
            {formatCOPNumber(sneaker.priceCop)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => handleAdd(false)}
          className="flex-1 max-w-[220px] h-11 rounded-lg border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 cursor-pointer active:translate-x-[1px] active:translate-y-[1px]"
        >
          {addedFeedback ? (
            <>
              <Check className="w-4 h-4" />
              <span>¡AGREGADO!</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-4 h-4" />
              <span>AGREGAR AL CARRITO</span>
            </>
          )}
        </button>
      </div>

      {/* Modal Guía de Tallas */}
      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        initialTab={defaultSizeGuideTab(sneaker.gender)}
      />

      {/* Modal Zoom de Imagen */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada del producto"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-w-3xl w-full bg-[#F5F5F5] rounded-2xl overflow-hidden border-[1.5px] border-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Cerrar vista ampliada"
              className="absolute top-3 right-3 z-10 h-10 w-10 rounded-full bg-white border-[1.5px] border-black flex items-center justify-center hover:bg-[#00FF00] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <ResilientImage
              src={activeFrame.src}
              alt={`${sneaker.name} vista ampliada`}
              className="w-full h-auto max-h-[80vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
