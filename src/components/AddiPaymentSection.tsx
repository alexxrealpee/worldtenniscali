import { CalendarCheck, IdCard, MessageCircle, ShoppingBag } from 'lucide-react';
import { Sneaker } from '../types/store';
import { formatCOPNumber } from '../utils/formatters';
import { getProductThumb } from '../utils/productImages';
import { ResilientImage } from './ResilientImage';

/** Foto del ejemplo de compra con Addi (public/payments). */
const ADDI_EXAMPLE_IMAGE = '/payments/addi-ejemplo.webp';
/** Precio del ejemplo de compra con Addi. */
const ADDI_EXAMPLE_PRICE_COP = 250000;

const ADDI_INSTALLMENTS = 3;
const ADDI_MIN_PURCHASE_COP = 50000;
const ADDI_LOGO = '/payments/addi.svg';

interface AddiPaymentSectionProps {
  /** Producto de ejemplo para mostrar el valor de la cuota. */
  exampleSneaker?: Sneaker | null;
  onShopNow: () => void;
}

/** Bloque informativo "Compra hoy, paga en cuotas con Addi" para la página de inicio. */
export function AddiPaymentSection({ exampleSneaker, onShopNow }: AddiPaymentSectionProps) {
  const installment = exampleSneaker ? Math.ceil(ADDI_EXAMPLE_PRICE_COP / ADDI_INSTALLMENTS) : null;

  return (
    <section id="addi" className="bg-[#F4F7F5] border-b border-[#E5E5E5]">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-8 py-12 sm:py-16 grid lg:grid-cols-[1.15fr_1fr] gap-8 lg:gap-12 items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 bg-[#1c1b1b] text-[#00FF00] font-display text-[10px] font-bold uppercase tracking-[0.1em] px-2.5 py-1 rounded-sm">
            Nuevo medio de pago
          </span>
          <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-[-0.04em] text-[#1c1b1b] mt-3 leading-[0.95]">
            Compra hoy,
            <br />
            paga en cuotas con{' '}
            <img
              src={ADDI_LOGO}
              alt="Addi"
              width={199}
              height={75}
              className="inline-block h-[0.78em] w-auto align-baseline"
            />
          </h2>
          <p className="text-sm text-[#5E5E5E] mt-4 max-w-lg">
            Llévate tus sneakers sin tarjeta de crédito y divide el pago hasta en {ADDI_INSTALLMENTS} cuotas sin
            intereses. La solicitud se hace en minutos, sin papeleo.
          </p>

          <ol className="mt-6 grid sm:grid-cols-3 gap-3">
            {[
              { icon: ShoppingBag, title: 'Elige tus pares', text: 'Agrega tus sneakers a la bolsa.' },
              { icon: CalendarCheck, title: 'Paga con Addi', text: 'Selecciona Addi como medio de pago.' },
              { icon: MessageCircle, title: 'Aprobación rápida', text: 'Confirmas con tu cédula y WhatsApp.' },
            ].map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="bg-white rounded-xl border border-[#E1E8E3] p-4">
                <div className="flex items-center gap-2">
                  <span className="h-7 w-7 rounded-full bg-[#0F6B3F] text-white font-display text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <Icon className="w-4 h-4 text-[#0F6B3F]" />
                </div>
                <h3 className="font-display text-sm font-bold uppercase mt-2.5">{title}</h3>
                <p className="text-[11px] text-[#707070] mt-0.5">{text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onShopNow}
              className="h-12 px-6 rounded bg-[#1c1b1b] text-white font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black transition-colors cursor-pointer"
            >
              Comprar ahora
            </button>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#5E5E5E]">
              <IdCard className="w-4 h-4 text-[#0F6B3F]" />
              Solo necesitas ser mayor de edad, tu cédula y WhatsApp
            </span>
          </div>
        </div>

        {/* Ejemplo de cuota */}
        {exampleSneaker && installment && (
          <div className="bg-white rounded-2xl border border-[#E1E8E3] p-5 sm:p-6 shadow-[0_10px_30px_rgba(15,107,63,0.08)]">
            <div className="bg-[#F4F2EF] rounded-xl aspect-[4/3] flex items-center justify-center overflow-hidden">
              <ResilientImage
                src={ADDI_EXAMPLE_IMAGE}
                fallbackSrc={getProductThumb(exampleSneaker)}
                alt="Sneakers pagados con Addi"
                className="w-full h-full object-cover object-[center_45%]"
              />
            </div>
            <div className="mt-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#707070]">
                  Ejemplo de compra
                </span>
                <h3 className="font-display text-base font-bold uppercase truncate">Tus sneakers con Addi</h3>
              </div>
              <span className="font-mono text-xs text-[#707070] shrink-0 pt-4">
                {formatCOPNumber(ADDI_EXAMPLE_PRICE_COP)}
              </span>
            </div>
            <div className="mt-4 rounded-xl bg-[#0F6B3F] text-white p-4 flex items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-white/80">
                  <span className="bg-white rounded px-1.5 py-1 inline-flex">
                    <img src={ADDI_LOGO} alt="Addi" width={199} height={75} className="h-3.5 w-auto" />
                  </span>
                  desde
                </span>
                <span className="font-display text-2xl sm:text-3xl font-bold tabular-nums">
                  {formatCOPNumber(installment)}
                </span>
              </div>
              <span className="font-display text-sm font-bold uppercase text-right leading-tight">
                x {ADDI_INSTALLMENTS} cuotas
                <br />
                <span className="text-[#00FF00]">sin intereses</span>
              </span>
            </div>
          </div>
        )}

        <p className="lg:col-span-2 text-[10px] text-[#8A9A90] leading-relaxed">
          Crédito otorgado por Addi, sujeto a su estudio y aprobación. Cuotas sin intereses en compras elegibles
          desde {formatCOPNumber(ADDI_MIN_PURCHASE_COP)} COP; plazos más largos pueden tener intereses. El valor de la
          cuota es un ejemplo y puede variar según tu perfil.
        </p>
      </div>
    </section>
  );
}
