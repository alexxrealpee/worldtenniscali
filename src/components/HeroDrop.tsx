import { ArrowRight, ShieldCheck, Truck } from 'lucide-react';
import { Sneaker } from '../types/store';
import { formatCOP } from '../utils/formatters';
import { ResilientImage } from './ResilientImage';

/** Foto principal de la portada (public/hero). */
const HERO_IMAGE = '/hero/hero-principal.webp';

interface HeroDropProps {
  featuredSneaker: Sneaker;
  onInspectDrop: (sneaker: Sneaker) => void;
  onShopGender: (gender: 'Hombre' | 'Mujer') => void;
}

export function HeroDrop({
  featuredSneaker,
  onInspectDrop,
  onShopGender,
}: HeroDropProps) {
  const formattedNumericPrice = formatCOP(featuredSneaker.priceCop).replace(' COP', '');

  return (
    <section id="drop-hero" className="bg-[#0F140F] lg:bg-white border-b border-[#E5E5E5]">
      {/* DISEÑO MÓVIL (< lg) */}
      <div className="lg:hidden">
        <div className="px-4 pt-6 pb-7 text-white relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_40%,rgba(0,255,0,0.18),transparent_60%)]"
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-4">
              <span className="inline-block bg-[#00FF00] text-black font-display text-[9px] font-bold uppercase tracking-[0.1em] px-2.5 py-1 rounded-full">
                DROP OFICIAL CALI
              </span>
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.08em] text-white/65">
                FW 2026 · COL
              </span>
            </div>

            <h1 className="font-display text-[40px] sm:text-[48px] font-bold uppercase leading-[0.98] tracking-[-0.04em] mb-3">
              <span className="block text-white">TU ESTILO.</span>
              <span className="block text-[#00FF00]">TUS REGLAS.</span>
            </h1>

            <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-sm mb-5">
              Lanzamientos exclusivos y drops semanales en Colombia con autenticidad garantizada.
            </p>

            {/* Tarjeta Sneaker Móvil */}
            <div
              onClick={() => onInspectDrop(featuredSneaker)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onInspectDrop(featuredSneaker);
                }
              }}
              className="relative rounded-xl overflow-hidden border border-white/15 bg-[#151A15] aspect-[16/10] mb-5 cursor-pointer"
            >
              <ResilientImage
                src={HERO_IMAGE}
                fallbackSrc={featuredSneaker.image}
                loading="eager"
                alt="Sneakers WORLDTENNISCALI"
                className="w-full h-full object-cover object-[center_62%]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 shadow-[inset_0_0_60px_rgba(0,255,0,0.2)]"
              />
              <div className="absolute bottom-2.5 right-2.5 bg-black/80 border border-white/15 rounded px-2.5 py-1 text-right">
                <span className="block text-[8px] font-display font-bold uppercase tracking-[0.1em] text-[#00FF00]">
                  SERIE LIMITADA
                </span>
                <span className="font-display text-sm font-bold tabular-nums text-white">
                  01 / 50
                </span>
              </div>
            </div>

            {/* Botones Duales Móvil */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onShopGender('Hombre')}
                className="h-11 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>HOMBRE</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onShopGender('Mujer')}
                className="h-11 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>MUJER</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Tira de Confianza Móvil */}
        <div className="bg-white border-t border-[#E5E5E5] px-4 py-3 flex items-center gap-2.5 overflow-x-auto">
          <div className="flex items-center gap-2 bg-[#F6F3F2] border border-[#E5E5E5] rounded-full px-3 py-1.5 whitespace-nowrap shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#026e00]" />
            <span className="text-[10px] font-display font-bold uppercase tracking-[0.06em] text-black">
              100% ORIGINAL VERIFICADO
            </span>
          </div>
          <div className="flex items-center gap-2 bg-[#F6F3F2] border border-[#E5E5E5] rounded-full px-3 py-1.5 whitespace-nowrap shrink-0">
            <Truck className="w-3.5 h-3.5 text-[#026e00]" />
            <span className="text-[10px] font-display font-bold uppercase tracking-[0.06em] text-black">
              ENVÍOS 24-48H
            </span>
          </div>
        </div>
      </div>

      {/* DISEÑO ESCRITORIO (>= lg) */}
      <div className="hidden lg:grid max-w-[1440px] mx-auto px-12 py-16 grid-cols-12 gap-12 items-center">
        {/* Columna Izquierda */}
        <div className="col-span-6 flex flex-col items-start">
          <span className="inline-block bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.1em] px-3 py-1.5 rounded mb-4">
            NUEVO DROP CALI EXCLUSIVE · 2026
          </span>

          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#707070] mb-3">
            STREETWEAR AUTHORITY · CALI, COL
          </span>

          <h1 className="font-display text-[64px] font-bold uppercase leading-[0.98] tracking-[-0.04em] text-black mb-6">
            <span className="block">TU ESTILO.</span>
            <span className="relative inline-block">
              <span>TUS REGLAS.</span>
              <span
                aria-hidden="true"
                className="block h-[5px] w-full bg-[#00FF00] mt-1"
              />
            </span>
          </h1>

          <p className="text-base text-[#5E5E5E] leading-relaxed max-w-lg mb-8">
            Descubre sneakers que llevan tu estilo al siguiente nivel. Lanzamientos exclusivos, siluetas de alta gama y drops semanales directos en Colombia.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 mb-8">
            <button
              type="button"
              onClick={() => onShopGender('Hombre')}
              className="h-12 px-6 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] active:translate-x-[1px] active:translate-y-[1px] transition-all duration-150 inline-flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>COMPRAR HOMBRE</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onShopGender('Mujer')}
              className="h-12 px-6 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] active:translate-x-[1px] active:translate-y-[1px] transition-all duration-150 inline-flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>COMPRAR MUJER</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="w-full grid grid-cols-3 gap-3.5">
            <div className="bg-[#F6F3F2] border border-[#EBE7E7] rounded-lg px-4 py-4">
              <div className="font-display text-2xl font-bold tracking-[-0.02em] text-black tabular-nums">
                100%
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] mt-1">
                ORIGINAL CERTIFICADO
              </div>
            </div>

            <div className="bg-[#F6F3F2] border border-[#EBE7E7] rounded-lg px-4 py-4">
              <div className="font-display text-2xl font-bold tracking-[-0.02em] text-black tabular-nums">
                24-48H
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] mt-1">
                ENVÍO NACIONAL
              </div>
            </div>

            <div className="bg-[#F6F3F2] border border-[#EBE7E7] rounded-lg px-4 py-4">
              <div className="font-display text-2xl font-bold tracking-[-0.02em] text-black tabular-nums">
                +15K
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] mt-1">
                CLIENTES SATISFECHOS
              </div>
            </div>
          </div>
        </div>

        {/* Columna Derecha */}
        <div className="col-span-6">
          <div
            onClick={() => onInspectDrop(featuredSneaker)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onInspectDrop(featuredSneaker);
              }
            }}
            aria-label={`Ver silueta principal ${featuredSneaker.name}`}
            className="group relative rounded-2xl overflow-hidden bg-[#141614] border-[1.5px] border-black aspect-[5/4] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF00]"
          >
            <ResilientImage
              src={HERO_IMAGE}
              fallbackSrc={featuredSneaker.image}
              loading="eager"
              alt="Sneakers WORLDTENNISCALI vitrina principal"
              className="w-full h-full object-cover object-[center_58%] group-hover:scale-105 transition-transform duration-300 ease-out"
              fallbackLabel={featuredSneaker.name}
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 shadow-[inset_0_0_90px_rgba(0,255,0,0.22)]"
            />

            <div className="absolute top-4 left-4 flex flex-col items-start gap-1.5">
              <span className="bg-black text-white font-display text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-1 rounded">
                {featuredSneaker.brand}
              </span>
              <span className="bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-1 rounded">
                {featuredSneaker.edition}
              </span>
            </div>

            <div className="absolute bottom-4 right-4 bg-white/95 border border-black/15 rounded-lg px-4 py-3.5 max-w-[235px] brutalist-shadow">
              <span className="block text-[9px] font-bold uppercase tracking-[0.1em] text-[#707070]">
                SILUETA PRINCIPAL
              </span>
              <span className="block font-display text-lg font-bold uppercase leading-tight text-black mt-0.5">
                {featuredSneaker.name}
              </span>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="font-display text-xl font-bold tabular-nums text-[#026e00]">
                  {formattedNumericPrice}
                </span>
                <span className="text-[10px] font-bold uppercase text-[#707070]">
                  COP
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
