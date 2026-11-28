import { ArrowRight, Layers, ShieldCheck, Zap } from 'lucide-react';
import { Sneaker } from '../types/store';
import { formatCOPNumber } from '../utils/formatters';
import { ResilientImage } from './ResilientImage';

/** Foto del drop de la semana (public/spotlight). */
const SPOTLIGHT_IMAGE = '/spotlight/drop-semana.webp';

interface SpotlightDropSectionProps {
  sneaker: Sneaker;
  onInspect: (sneaker: Sneaker) => void;
  onBuyNow: (sneaker: Sneaker) => void;
}

export function SpotlightDropSection({
  sneaker,
  onInspect,
  onBuyNow,
}: SpotlightDropSectionProps) {
  return (
    <section className="bg-white lg:bg-[#111311] lg:text-white py-6 lg:py-0 lg:border-y-[1.5px] lg:border-black">
      {/* VISTA MÓVIL (< lg): Tarjeta oscura redondeada */}
      <div className="lg:hidden px-4">
        <div className="bg-[#111311] text-white rounded-2xl border-[1.5px] border-black overflow-hidden">
          {/* Barra superior Drop / Stock */}
          <div className="grid grid-cols-2 border-b border-white/15 text-[9px] font-display font-bold uppercase tracking-[0.08em]">
            <div className="bg-[#00FF00] text-black px-3 py-2 flex items-center justify-center">
              DROP SEMANAL · 06:00 PM
            </div>
            <div className="bg-[#1b1e1b] text-white px-3 py-2 flex items-center justify-center">
              QUEDAN 14 PARES
            </div>
          </div>

          <div className="p-4 space-y-4">
            {/* Imagen del Producto */}
            <div
              onClick={() => onInspect(sneaker)}
              className="relative rounded-xl overflow-hidden bg-[#1a1d1a] border border-white/15 aspect-[4/5] cursor-pointer"
            >
              <ResilientImage
                src={SPOTLIGHT_IMAGE}
                fallbackSrc={sneaker.image}
                alt={sneaker.name}
                className="w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 shadow-[inset_0_0_60px_rgba(0,255,0,0.2)]"
              />
            </div>

            <div>
              <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-white/60 mb-1">
                EDICIÓN DE COLECCIONISTA
              </span>
              <h2 className="font-display text-2xl font-bold uppercase leading-[1.05] tracking-[-0.03em] mb-2">
                <span className="block text-white">NEXUS PROTO-01</span>
                <span className="block text-[#00FF00]">CALI GREEN</span>
              </h2>
              <p className="text-xs text-white/75 leading-relaxed">
                {sneaker.description}
              </p>
            </div>

            <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-3">
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-[0.08em] text-white/55">
                  PRECIO EXCLUSIVO
                </span>
                <span className="font-display text-2xl font-bold tabular-nums text-white">
                  {formatCOPNumber(sneaker.priceCop)}
                </span>
                <span className="text-[10px] font-bold uppercase text-white/65 ml-1">
                  COP
                </span>
              </div>

              <button
                type="button"
                onClick={() => onBuyNow(sneaker)}
                className="h-11 px-4 rounded bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase tracking-[0.06em] hover:bg-white transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>COMPRAR AHORA</span>
                <Zap className="w-3.5 h-3.5 fill-black" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* VISTA ESCRITORIO (>= lg) */}
      <div className="hidden lg:grid max-w-[1440px] mx-auto px-12 py-16 grid-cols-12 gap-12 items-center">
        <div className="col-span-5 flex flex-col items-start gap-6">
          <div>
            <span className="inline-block bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.1em] px-2.5 py-1 rounded mb-4">
              DROP EXCLUSIVO DE LA SEMANA
            </span>

            <h2 className="font-display text-5xl font-bold uppercase leading-[1.02] tracking-[-0.03em] text-white mb-4">
              <span className="block">NEXUS PROTO-01</span>
              <span className="block text-[#00FF00]">&ldquo;CALI GREEN&rdquo;</span>
            </h2>

            <p className="text-sm text-white/75 leading-relaxed">
              {sneaker.description}
            </p>
          </div>

          <div className="w-full bg-white/5 border border-white/15 rounded-lg p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-[0.08em]">
              <span className="text-white/80">DISPONIBILIDAD EN ALMACÉN</span>
              <span className="text-[#00FF00] font-mono">QUEDAN 14 PARES</span>
            </div>
            <div className="h-2 w-full bg-white/15 rounded-full overflow-hidden">
              <div className="h-full w-[78%] bg-[#00FF00]" />
            </div>
            <div className="flex items-center justify-between text-[10px] text-white/55">
              <span>Lanzamiento oficial: Viernes</span>
              <span>Edición limitada y numerada</span>
            </div>
          </div>

          <div className="w-full grid grid-cols-2 gap-3">
            <div className="bg-white/5 border border-white/15 rounded-lg p-3.5">
              <ShieldCheck className="w-4 h-4 text-[#00FF00] mb-2" />
              <div className="font-display text-xs font-bold text-white mb-0.5">
                Cuero Vacuno Premium
              </div>
              <div className="text-[11px] text-white/60">
                Acabado suave y resistente al agua
              </div>
            </div>

            <div className="bg-white/5 border border-white/15 rounded-lg p-3.5">
              <Layers className="w-4 h-4 text-[#00FF00] mb-2" />
              <div className="font-display text-xs font-bold text-white mb-0.5">
                Suela Dual EVA
              </div>
              <div className="text-[11px] text-white/60">
                Máxima absorción de impactos
              </div>
            </div>
          </div>

          <div className="w-full pt-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-white/55 mb-0.5">
                PRECIO DE LANZAMIENTO
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-bold tabular-nums text-white">
                  {formatCOPNumber(sneaker.priceCop)}
                </span>
                <span className="text-xs font-bold uppercase text-white/65">
                  COP
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onBuyNow(sneaker)}
              className="h-12 px-6 rounded border-[1.5px] border-[#00FF00] bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-white hover:border-white transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>COMPRAR AHORA</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="col-span-7">
          <div
            onClick={() => onInspect(sneaker)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onInspect(sneaker);
              }
            }}
            aria-label={`Inspeccionar ${sneaker.name}`}
            className="group relative rounded-2xl overflow-hidden border border-white/15 bg-[#191c19] aspect-[5/4] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF00]"
          >
            <ResilientImage
              src={SPOTLIGHT_IMAGE}
              fallbackSrc={sneaker.image}
              alt={sneaker.name}
              className="w-full h-full object-cover object-[center_45%] group-hover:scale-105 transition-transform duration-300 ease-out"
              fallbackLabel={sneaker.name}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 shadow-[inset_0_0_90px_rgba(0,255,0,0.22)]"
            />

            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="block font-display text-[10px] font-bold uppercase tracking-[0.1em] text-[#00FF00] mb-1">
                  EDICIÓN COLECCIONISTA
                </span>
                <span className="font-display text-2xl font-bold uppercase tracking-[-0.02em] text-white">
                  {sneaker.edition}
                </span>
              </div>
              <span className="bg-black/80 border border-white/25 text-white font-display text-[10px] font-bold uppercase tracking-[0.08em] px-3 py-1.5 rounded">
                VER DETALLES →
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
