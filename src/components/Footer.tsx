import { WHATSAPP_DISPLAY, whatsAppLink } from './WhatsAppButton';
import { Check, CreditCard, Headphones, Ruler } from 'lucide-react';
import { useState } from 'react';

interface FooterProps {
  onNavigateHome: (sectionId?: string) => void;
  onOpenOrders: () => void;
}

export function Footer({ onNavigateHome, onOpenOrders }: FooterProps) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <>
      {/* Footer Móvil Compacto */}
      <footer className="md:hidden bg-[#F5F5F5] text-black border-t border-[#E5E5E5]">
        <div className="px-4 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-display font-bold uppercase tracking-[0.06em] text-[#5E5E5E]">
            <a
              href={whatsAppLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-black cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5 text-[#026e00]" />
              <span>WHATSAPP {WHATSAPP_DISPLAY}</span>
            </a>
            <button
              type="button"
              onClick={() => onNavigateHome('catalog')}
              className="inline-flex items-center gap-1 hover:text-black cursor-pointer"
            >
              <Ruler className="w-3.5 h-3.5 text-[#707070]" />
              <span>GUÍA DE TALLAS</span>
            </button>
            <button
              type="button"
              onClick={onOpenOrders}
              className="inline-flex items-center gap-1 hover:text-black cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5 text-[#707070]" />
              <span>PSE / NEQUI / ADDI</span>
            </button>
          </div>

          <div className="pt-2 border-t border-[#E5E5E5] flex items-center justify-between gap-3">
            <span className="text-[10px] text-[#707070] leading-snug">
              © 2026 WORLDTENNISCALI. Santiago de Cali, Colombia.
            </span>
            <span className="bg-[#00FF00] text-black font-display text-[9px] font-bold uppercase tracking-[0.06em] px-2 py-0.5 rounded shrink-0">
              AUTÉNTICO
            </span>
          </div>
        </div>
      </footer>

      {/* Footer Completo Escritorio */}
      <footer className="hidden md:block bg-black text-white border-t-[1.5px] border-black">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 lg:py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="font-display text-2xl font-bold uppercase tracking-[-0.04em]">
              WORLDTENNISCALI
            </div>
            <p className="text-xs text-white/70 max-w-sm leading-relaxed">
              Tienda insignia de calzado técnico y streetwear arquitectónico en Barrio Granada, Cali, Colombia. Todos los precios están expresados en COP.
            </p>
            <p className="text-[11px] font-mono text-[#00FF00]">
              AV. 9 NORTE #15N-42 · GRANADA · CALI, CO
            </p>
          </div>

          <div className="md:col-span-3 space-y-3 text-xs">
            <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-white/50">
              Directorio
            </span>
            <ul className="space-y-2 font-medium">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHome('drop-hero')}
                  className="hover:text-[#00FF00] transition-colors cursor-pointer"
                >
                  Drops Actuales
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHome('catalog')}
                  className="hover:text-[#00FF00] transition-colors cursor-pointer"
                >
                  Catálogo Completo
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHome('flagship')}
                  className="hover:text-[#00FF00] transition-colors cursor-pointer"
                >
                  Tienda Granada
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenOrders}
                  className="hover:text-[#00FF00] transition-colors cursor-pointer"
                >
                  Pedidos y Pases
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-white/50">
              Lista de Lanzamientos
            </span>
            {subscribed ? (
              <div className="bg-[#00FF00] text-black rounded p-3 text-xs font-display font-bold uppercase tracking-wider flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>Suscrito a Alertas de Drops en Cali</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="correo@dominio.co"
                  aria-label="Correo para alertas de lanzamientos"
                  className="flex-1 h-10 px-3 rounded border border-white/40 bg-black text-white text-xs placeholder:text-white/40 focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-wider hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Unirse
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="border-t border-white/15">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-4 flex flex-wrap items-center justify-between gap-4 text-[11px] text-white/50">
            <span>© 2026 WORLDTENNISCALI. Todos los derechos reservados.</span>
            <span>Cali · Bogotá · Medellín · Barranquilla</span>
          </div>
        </div>
      </footer>
    </>
  );
}
