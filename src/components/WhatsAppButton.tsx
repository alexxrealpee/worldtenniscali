import { metaEvents } from '../lib/metaPixel';
import { MessageCircle } from 'lucide-react';

/** Número de WhatsApp de la tienda (Colombia, +57). */
export const WHATSAPP_NUMBER = '573183116744';
export const WHATSAPP_DISPLAY = '318 311 6744';
const DEFAULT_MESSAGE = 'Hola WORLDTENNISCALI, quiero información sobre unos tenis.';

export function whatsAppLink(message = DEFAULT_MESSAGE) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

interface WhatsAppFloatingButtonProps {
  /** Sube el botón cuando la barra inferior móvil está visible. */
  aboveMobileNav?: boolean;
  /** Sube más el botón en la ficha de producto (barra fija de "Agregar al carrito"). */
  aboveProductBar?: boolean;
  message?: string;
}

/** Botón flotante fijo abajo a la derecha para escribir por WhatsApp. */
export function WhatsAppFloatingButton({ aboveMobileNav = false, aboveProductBar = false, message }: WhatsAppFloatingButtonProps) {
  return (
    <a
      href={whatsAppLink(message)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => metaEvents.contact()}
      aria-label={`Escríbenos por WhatsApp al ${WHATSAPP_DISPLAY}`}
      title={`WhatsApp ${WHATSAPP_DISPLAY}`}
      className={`group fixed right-4 sm:right-6 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] text-white shadow-[0_6px_20px_rgba(0,0,0,0.25)] hover:bg-[#1ebe5b] transition-all h-14 w-14 sm:w-auto sm:pl-4 sm:pr-5 justify-center ${
        aboveProductBar
          ? 'bottom-[5.25rem] md:bottom-6'
          : aboveMobileNav
            ? 'bottom-[4.5rem] md:bottom-6'
            : 'bottom-4 sm:bottom-6'
      }`}
    >
      <MessageCircle className="w-7 h-7 shrink-0" strokeWidth={2.2} />
      <span className="hidden sm:inline font-display text-xs font-bold uppercase tracking-[0.06em]">
        WhatsApp
      </span>
    </a>
  );
}
