import { ArrowRight } from 'lucide-react';
import { ResilientImage } from './ResilientImage';

interface CategorySplitSectionProps {
  onSelectGender: (gender: 'Hombre' | 'Mujer') => void;
}

export function CategorySplitSection({ onSelectGender }: CategorySplitSectionProps) {
  return (
    <section className="bg-white md:bg-[#F6F3F2] border-b border-[#E5E5E5]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 md:py-16">
        {/* Encabezado de Sección */}
        <div className="flex items-end justify-between gap-4 mb-5 md:mb-8">
          <div>
            <span className="hidden md:block text-[10px] font-bold uppercase tracking-[0.12em] text-[#707070] mb-1.5">
              CATÁLOGO PRINCIPAL
            </span>
            <h2 className="font-display text-xl sm:text-3xl lg:text-4xl font-bold uppercase tracking-[-0.03em] text-black">
              <span className="md:hidden">CATEGORÍAS CLAVE</span>
              <span className="hidden md:inline">ELIGE TU CATEGORÍA</span>
            </h2>
          </div>
          <span className="md:hidden text-[10px] font-mono font-bold uppercase tracking-[0.08em] text-[#707070]">
            TEMPORADA 2026
          </span>
          <p className="hidden md:block text-sm text-[#5E5E5E] max-w-md text-right leading-relaxed">
            Diseños concebidos para el pavimento urbano, performance casual y las siluetas más deseadas de la escena internacional.
          </p>
        </div>

        {/* Grilla 2 Columnas tanto en Móvil como en Escritorio */}
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          {/* Tarjeta Hombre */}
          <article
            onClick={() => onSelectGender('Hombre')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectGender('Hombre');
              }
            }}
            className="group relative rounded-xl overflow-hidden border-[1.5px] border-black bg-[#161716] aspect-[3/4] sm:aspect-[16/11] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF00]"
          >
            <ResilientImage
              src="/src/assets/images/sneaker_obsidian_runner_1795326726671.jpg"
              alt="Colección Sneakers Hombre"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
              fallbackLabel="COLECCIÓN HOMBRE"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/15"
            />

            <div className="absolute inset-0 p-3 sm:p-8 flex flex-col justify-between md:justify-end">
              {/* Etiqueta superior en móvil */}
              <div className="md:hidden">
                <span className="inline-block bg-black/80 text-white font-display text-[9px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded">
                  +120 DISEÑOS
                </span>
              </div>

              <div>
                <div className="hidden md:flex items-center justify-between gap-3 mb-2">
                  <span className="inline-block bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-0.5 rounded">
                    +140 REFERENCIAS
                  </span>
                  <span className="text-[10px] font-display font-bold uppercase tracking-[0.1em] text-white/80">
                    COLECCIÓN 2026
                  </span>
                </div>

                <h3 className="font-display text-xl sm:text-3xl lg:text-4xl font-bold uppercase tracking-[-0.02em] text-white mb-2">
                  HOMBRE
                </h3>

                <p className="hidden md:block text-sm text-white/80 max-w-sm mb-5 leading-relaxed">
                  Siluetas chunky, retro basketball, running de vanguardia y drops exclusivos para hombre.
                </p>

                <div>
                  <span className="inline-flex items-center justify-center gap-1.5 h-8 sm:h-10 w-full sm:w-auto px-3 sm:px-5 rounded border-[1.5px] border-black bg-white text-black font-display text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] group-hover:bg-[#00FF00] transition-colors">
                    <span className="md:hidden">EXPLORAR</span>
                    <span className="hidden md:inline">EXPLORAR HOMBRE</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </article>

          {/* Tarjeta Mujer */}
          <article
            onClick={() => onSelectGender('Mujer')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectGender('Mujer');
              }
            }}
            className="group relative rounded-xl overflow-hidden border-[1.5px] border-black bg-[#1c1c1c] aspect-[3/4] sm:aspect-[16/11] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF00]"
          >
            <ResilientImage
              src="/src/assets/images/sneaker_court_monolith_1795326726301.jpg"
              alt="Colección Sneakers Mujer"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
              fallbackLabel="COLECCIÓN MUJER"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/15"
            />

            <div className="absolute inset-0 p-3 sm:p-8 flex flex-col justify-between md:justify-end">
              <div className="md:hidden">
                <span className="inline-block bg-black/80 text-white font-display text-[9px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded">
                  +85 DISEÑOS
                </span>
              </div>

              <div>
                <div className="hidden md:flex items-center justify-between gap-3 mb-2">
                  <span className="inline-block bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-0.5 rounded">
                    +120 REFERENCIAS
                  </span>
                  <span className="text-[10px] font-display font-bold uppercase tracking-[0.1em] text-white/80">
                    NUEVAS ENTRADAS
                  </span>
                </div>

                <h3 className="font-display text-xl sm:text-3xl lg:text-4xl font-bold uppercase tracking-[-0.02em] text-white mb-2">
                  MUJER
                </h3>

                <p className="hidden md:block text-sm text-white/80 max-w-sm mb-5 leading-relaxed">
                  Tendencia platform, minimal luxury, colores audaces y comodidad premium para elevar cada fit.
                </p>

                <div>
                  <span className="inline-flex items-center justify-center gap-1.5 h-8 sm:h-10 w-full sm:w-auto px-3 sm:px-5 rounded border-[1.5px] border-black bg-white text-black font-display text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] group-hover:bg-[#00FF00] transition-colors">
                    <span className="md:hidden">EXPLORAR</span>
                    <span className="hidden md:inline">EXPLORAR MUJER</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
