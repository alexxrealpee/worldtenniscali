import { ArrowUpRight, Check, CreditCard, Flag, MessageCircle, MessageSquare, ShieldCheck, Truck, X } from 'lucide-react';
import { useState } from 'react';

interface TrustAndConciergeSectionProps {
  onGoToFlagship: () => void;
}

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: '100% Originales',
    description:
      'Garantía de originalidad certificada en cada par. Inspección rigurosa de materiales y autenticidad.',
  },
  {
    icon: Truck,
    title: 'Envíos Rápidos',
    description:
      'Envíos asegurados a toda Colombia: Bogotá, Medellín, Cali, Barranquilla y ciudades intermedias.',
  },
  {
    icon: Flag,
    title: 'Asesoría VIP',
    description:
      'Atención personalizada en tiempo real por WhatsApp y canales oficiales para guiarte con tu talla exacta.',
  },
  {
    icon: CreditCard,
    title: 'Pagos Seguros',
    description:
      'Aceptamos PSE, Tarjetas de Crédito, Nequi, Daviplata y opciones de pago contraentrega autorizadas.',
  },
];

export function TrustAndConciergeSection({
  onGoToFlagship,
}: TrustAndConciergeSectionProps) {
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [modelName, setModelName] = useState('');
  const [desiredSize, setDesiredSize] = useState('EUR 41');
  const [whatsapp, setWhatsapp] = useState('');
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const handleConciergeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelName.trim() || !whatsapp.trim()) return;
    setSubmittedCode(`SRC-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const closeConcierge = () => {
    setConciergeOpen(false);
    setSubmittedCode(null);
    setModelName('');
    setWhatsapp('');
  };

  return (
    <section className="bg-white border-b border-[#E5E5E5]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 md:py-16 space-y-8 md:space-y-10">
        {/* 4 Columnas de Pilares de Confianza (solo tablet/escritorio) */}
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-5">
          {TRUST_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white border border-[#E5E5E5] rounded-xl p-5 flex flex-col gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="h-9 w-9 rounded-lg bg-[#f0fdf0] border border-[#b9ccaf] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#026e00]" />
                  </span>
                  <h3 className="font-display text-sm font-bold text-black">
                    {pillar.title}
                  </h3>
                </div>
                <p className="text-xs text-[#5E5E5E] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Tarjeta Compacta Móvil: ¿BUSCAS UNA TALLA ESPECIAL? */}
        <div className="md:hidden bg-[#F6F3F2] border border-[#E5E5E5] rounded-2xl p-4 space-y-4">
          <div className="flex items-start gap-3">
            <span className="h-10 w-10 rounded-lg bg-[#00FF00] border border-black flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5 text-black" />
            </span>
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-[-0.01em] text-black">
                ¿BUSCAS UNA TALLA ESPECIAL?
              </h2>
              <p className="text-[11px] text-[#5E5E5E] leading-relaxed mt-1">
                Escríbenos al WhatsApp directo del flagship store en Santiago de Cali. Asesoría personalizada en minutos.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E5E5E5]">
            <div className="text-[10px]">
              <span className="block font-bold uppercase text-[#707070]">
                HORARIO DE ATENCIÓN
              </span>
              <span className="font-semibold text-black">
                Lunes a Sábado · 9AM - 8PM
              </span>
            </div>

            <button
              type="button"
              onClick={() => setConciergeOpen(true)}
              className="h-9 px-4 rounded bg-black text-[#00FF00] font-display text-[11px] font-bold uppercase tracking-[0.08em] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>CHATEAR</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Banner Escritorio: Comunidad Streetwear */}
        <div className="hidden md:flex bg-[#F0EDEC] border border-[#E5E5E5] rounded-2xl p-10 flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-xl">
            <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#707070] mb-2">
              COMUNIDAD STREETWEAR
            </span>
            <h2 className="font-display text-3xl font-bold uppercase tracking-[-0.03em] leading-[1.08] text-black [text-wrap:balance] mb-3">
              ¿BUSCAS UN PAR ESPECÍFICO O UNA TALLA AGOTADA?
            </h2>
            <p className="text-sm text-[#5E5E5E] leading-relaxed">
              Nuestro equipo de sourcing rastrea referencias exclusivas bajo pedido. Escríbenos directamente y te ayudamos a conseguirlo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setConciergeOpen(true)}
              className="h-12 px-5 rounded border-[1.5px] border-black bg-black text-white font-display text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>CONTACTAR POR WHATSAPP</span>
            </button>

            <button
              type="button"
              onClick={onGoToFlagship}
              className="h-12 px-5 rounded border-[1.5px] border-black bg-white text-black font-display text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              VER FLAGSHIP EN CALI
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Solicitud de Sourcing VIP */}
      {conciergeOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Solicitud de Sourcing VIP"
          onClick={closeConcierge}
        >
          <div
            className="bg-white border-[1.5px] border-black rounded-lg brutalist-shadow w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b-[1.5px] border-black mb-5">
              <div>
                <span className="text-[10px] font-display font-bold uppercase tracking-[0.1em] text-[#707070] block">
                  Sourcing & Concierge Cali
                </span>
                <h3 className="font-display text-lg font-bold uppercase tracking-[-0.02em]">
                  {submittedCode ? 'Solicitud Enviada' : 'Rastrear Par Exclusivo'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeConcierge}
                aria-label="Cerrar"
                className="h-9 w-9 flex items-center justify-center rounded border-[1.5px] border-black hover:bg-[#00FF00] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submittedCode ? (
              <div className="space-y-4">
                <div className="bg-[#00FF00] border-[1.5px] border-black rounded p-4 flex items-start gap-3">
                  <Check className="w-5 h-5 text-black shrink-0 mt-0.5" />
                  <div>
                    <p className="font-display text-xs font-bold uppercase tracking-wider text-black">
                      Ticket {submittedCode} Creado
                    </p>
                    <p className="text-xs text-black/80 mt-0.5">
                      Un asesor VIP de Cali te escribirá por WhatsApp al {whatsapp} en menos de 2 horas con disponibilidad y cotización en COP.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeConcierge}
                  className="h-11 w-full rounded border-[1.5px] border-black bg-black text-white font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black cursor-pointer"
                >
                  Entendido
                </button>
              </div>
            ) : (
              <form onSubmit={handleConciergeSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                    Silueta / Referencia Buscada
                  </label>
                  <input
                    type="text"
                    required
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    placeholder="Ej. Neo-Street Cali '90 / Jordan 4 Bred"
                    className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                      Talla Requerida
                    </label>
                    <select
                      value={desiredSize}
                      onChange={(e) => setDesiredSize(e.target.value)}
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm font-medium focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    >
                      <option value="EUR 36">EUR 36</option>
                      <option value="EUR 37">EUR 37</option>
                      <option value="EUR 38">EUR 38</option>
                      <option value="EUR 39">EUR 39</option>
                      <option value="EUR 40">EUR 40</option>
                      <option value="EUR 41">EUR 41</option>
                      <option value="EUR 42">EUR 42</option>
                      <option value="EUR 43">EUR 43</option>
                      <option value="EUR 44">EUR 44</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                      Tu WhatsApp
                    </label>
                    <input
                      type="tel"
                      required
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="+57 315 000 0000"
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="h-11 w-full rounded border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer"
                >
                  Enviar Solicitud de Búsqueda
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
