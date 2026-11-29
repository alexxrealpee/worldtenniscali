import { MapPin, PackageCheck, Truck, Zap } from 'lucide-react';
import { formatCOPNumber } from '../utils/formatters';

interface FreeShippingBannerProps {
  /** Monto mínimo para envío gratis (Configuración del admin). 0 = siempre gratis. */
  thresholdCop: number;
  onShopNow: () => void;
}

/** Franja "ENVÍO GRATIS" de la página de inicio. */
export function FreeShippingBanner({ thresholdCop, onShopNow }: FreeShippingBannerProps) {
  const condition =
    thresholdCop > 0 ? `en compras desde ${formatCOPNumber(thresholdCop)} COP` : 'en todos tus pedidos';

  return (
    <section id="envio-gratis" className="bg-[#00FF00] border-y-[1.5px] border-black">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4 sm:gap-5 min-w-0">
          <span className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-black text-[#00FF00] flex items-center justify-center shrink-0">
            <Truck className="w-7 h-7 sm:w-8 sm:h-8" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-3xl sm:text-5xl font-black uppercase tracking-[-0.04em] text-black leading-none">
              Envío GRATIS
            </h2>
            <p className="text-sm sm:text-base font-semibold text-black mt-1.5">
              A toda Colombia {condition}.
            </p>
          </div>
        </div>

        <ul className="grid grid-cols-3 gap-2 sm:gap-6 text-black">
          {[
            { icon: Zap, label: 'Despacho 24–48 h' },
            { icon: MapPin, label: 'Guía de rastreo' },
            { icon: PackageCheck, label: 'Paga en cuotas con Addi' },
          ].map(({ icon: Icon, label }) => (
            <li key={label} className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 text-center sm:text-left">
              <Icon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.04em] leading-tight">{label}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onShopNow}
          className="h-12 px-6 rounded bg-black text-[#00FF00] font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-white hover:text-black transition-colors cursor-pointer shrink-0"
        >
          Comprar ahora
        </button>
      </div>
    </section>
  );
}
