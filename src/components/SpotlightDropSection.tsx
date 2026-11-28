import { ArrowRight, Layers, ShieldCheck, Zap } from 'lucide-react';
import { Sneaker } from '../types/store';
import { ResilientImage } from './ResilientImage';

/** Foto del drop de la semana (public/spotlight). */
const SPOTLIGHT_IMAGE = '/spotlight/drop-semana.webp';

const SPOTLIGHT_TEXT =
  'Sneakers que no ves en cualquier parte: modelos seleccionados uno a uno, nuevas llegadas cada semana y envío gratis contraentrega a toda Colombia.';

interface SpotlightDropSectionProps {
  sneaker: Sneaker;
  /** Abre el catálogo completo. */
  onExplore: () => void;
}

export function SpotlightDropSection({ sneaker, onExplore }: SpotlightDropSectionProps) {
  const explore = () => onExplore();
  return (
    <section className="bg-white lg:bg-[#111311] lg:text-white py-6 lg:py-0 lg:border-y-[1.5px] lg:border-black">
      {/* VISTA MÓVIL (< lg): Tarjeta oscura redondeada */}
      <div className="lg:hidden px-4">
        <div className="bg-[#111311] text-white rounded-2xl border-[1.5px] border-black overflow-hidden">
          {/* Barra superior Drop / Stock */}
          <div className="grid grid-cols-2 border-b border-white/15 text-[9px] font-display font-bold uppercase tracking-[0.08em]">
            <div className="bg-[#00FF00] text-black px-3 py-2 flex items-center justify-center">
              NUEVOS DISEÑOS
            </div>
            <div className="bg-[#1b1e1b] text-white px-3 py-2 flex items-center justify-center">
              ENVÍO GRATIS
            </div>
          </div>

          <div className="p-4 space-y-4">
            {/* Imagen del Producto */}
            <div
              onClick={explore}
              className="relative rounded-xl overflow-hidden bg-[#1a1d1a] border border-white/15 aspect-[4/5] cursor-pointer"
            >
              <ResilientImage
                src={SPOTLIGHT_IMAGE}
                fallbackSrc={sneaker.image}
                alt="Diseños exclusivos WORLDTENNISCALI"
                className="w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 shadow-[inset_0_0_60px_rgba(0,255,0,0.2)]"
              />
            </div>

            <div>
              <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-white/60 mb-1">
                SOLO EN WORLDTENNISCALI
              </span>
              <h2 className="font-display text-2xl font-bold uppercase leading-[1.05] tracking-[-0.03em] mb-2">
                <span className="block text-white">ENCUENTRA LOS DISEÑOS</span>
                <span className="block text-[#00FF00]">MÁS EXCLUSIVOS</span>
              </h2>
              <p className="text-xs text-white/75 leading-relaxed">
                {SPOTLIGHT_TEXT}
              </p>
            </div>

            <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-3">
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-[0.08em] text-white/55">
                  CATÁLOGO
                </span>
                <span className="font-display text-2xl font-bold tabular-nums text-white">
                  +1.000
                </span>
                <span className="text-[10px] font-bold uppercase text-white/65 ml-1">
                  MODELOS
                </span>
              </div>

              <button
                type="button"
                onClick={explore}
                className="h-11 px-4 rounded bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase tracking-[0.06em] hover:bg-white transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>VER DISEÑOS</span>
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
              NUEVOS DISEÑOS CADA SEMANA
            </span>

            <h2 className="font-display text-5xl font-bold uppercase leading-[1.02] tracking-[-0.03em] text-white mb-4">
              <span className="block">ENCUENTRA LOS DISEÑOS</span>
              <span className="block text-[#00FF00]">MÁS EXCLUSIVOS</span>
            </h2>

            <p className="text-sm text-white/75 leading-relaxed">
              {SPOTLIGHT_TEXT}
            </p>
          </div>

          <div className="w-full grid grid-cols-2 gap-3">
            <div className="bg-white/5 border border-white/15 rounded-lg p-3.5">
              <ShieldCheck className="w-4 h-4 text-[#00FF00] mb-2" />
              <div className="font-display text-xs font-bold text-white mb-0.5">
                Diseños seleccionados
              </div>
              <div className="text-[11px] text-white/60">
                Modelos que no encuentras en cualquier tienda
              </div>
            </div>

            <div className="bg-white/5 border border-white/15 rounded-lg p-3.5">
              <Layers className="w-4 h-4 text-[#00FF00] mb-2" />
              <div className="font-display text-xs font-bold text-white mb-0.5">
                Contraentrega a toda Colombia
              </div>
              <div className="text-[11px] text-white/60">
                Pagas al recibir y el envío es gratis
              </div>
            </div>
          </div>

          <div className="w-full pt-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-white/55 mb-0.5">
                CATÁLOGO
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-bold tabular-nums text-white">
                  +1.000
                </span>
                <span className="text-xs font-bold uppercase text-white/65">
                  MODELOS
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={explore}
              className="h-12 px-6 rounded border-[1.5px] border-[#00FF00] bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-white hover:border-white transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>VER DISEÑOS</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="col-span-7">
          <div
            onClick={explore}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                explore();
              }
            }}
            aria-label="Ver los diseños más exclusivos"
            className="group relative rounded-2xl overflow-hidden border border-white/15 bg-[#191c19] aspect-[5/4] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF00]"
          >
            <ResilientImage
              src={SPOTLIGHT_IMAGE}
              fallbackSrc={sneaker.image}
              alt="Diseños exclusivos WORLDTENNISCALI"
              className="w-full h-full object-cover object-[center_45%] group-hover:scale-105 transition-transform duration-300 ease-out"
              fallbackLabel="WORLDTENNISCALI"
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
                  NUEVAS LLEGADAS
                </span>
                <span className="font-display text-2xl font-bold uppercase tracking-[-0.02em] text-white">
                  Diseños que marcan la diferencia
                </span>
              </div>
              <span className="bg-black/80 border border-white/25 text-white font-display text-[10px] font-bold uppercase tracking-[0.08em] px-3 py-1.5 rounded">
                VER CATÁLOGO →
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
