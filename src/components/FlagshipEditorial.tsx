import { whatsAppLink } from './WhatsAppButton';
import { Calendar, Check, MapPin, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FLAGSHIP_EDITORIAL_IMAGE } from '../data/sneakers';
import { CustomerProfile, DropReservation, UsSize } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface FlagshipEditorialProps {
  customerProfile?: CustomerProfile | null;
  onCreateReservation: (reservation: DropReservation) => void;
}

const SIZES: UsSize[] = ['EUR 36', 'EUR 37', 'EUR 38', 'EUR 39', 'EUR 40', 'EUR 41', 'EUR 42', 'EUR 43', 'EUR 44'];

export function FlagshipEditorial({
  customerProfile = null,
  onCreateReservation,
}: FlagshipEditorialProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredSize, setPreferredSize] = useState<UsSize>('EUR 41');
  const [visitType, setVisitType] = useState<'Sorteo de Drop' | 'Prueba Privada en Tienda'>(
    'Sorteo de Drop'
  );
  const [dateSlot, setDateSlot] = useState('Sáb · 11:00 AM');
  const [confirmed, setConfirmed] = useState<DropReservation | null>(null);

  useEffect(() => {
    if (customerProfile) {
      setFullName((prev) => prev || customerProfile.fullName);
      setEmail((prev) => prev || customerProfile.email);
      setPhone((prev) => prev || customerProfile.phone);
    }
  }, [customerProfile, modalOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !phone.trim()) return;

    const reservation: DropReservation = {
      id: `RSVP-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toLocaleDateString('es-CO', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      preferredSize,
      visitType,
      dateSlot,
    };
    onCreateReservation(reservation);
    setConfirmed(reservation);
  };

  const resetAndClose = () => {
    setModalOpen(false);
    setConfirmed(null);
    setFullName('');
    setEmail('');
    setPhone('');
  };

  return (
    <section id="flagship" className="border-t-[1.5px] border-black bg-white">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Foto Tienda */}
        <div className="lg:col-span-7 bg-black border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] border-black min-h-[280px] sm:min-h-[380px] lg:min-h-[480px] overflow-hidden flex items-center justify-center p-8 sm:p-12">
          <ResilientImage
            src="/brand-wtc.webp"
            fallbackSrc={FLAGSHIP_EDITORIAL_IMAGE}
            alt="Logo World Tennis Colombia"
            className="w-full max-w-[420px] h-auto max-h-[380px] object-contain"
            fallbackLabel="World Tennis Colombia"
          />
        </div>

        {/* Narrativa Tienda Cali */}
        <div className="lg:col-span-5 px-4 sm:px-8 lg:px-12 py-10 lg:py-14 flex flex-col justify-between gap-8">
          <div>
            <span className="inline-block bg-[#F5F5F5] border border-black text-black font-display text-[10px] font-bold uppercase tracking-[0.1em] px-2.5 py-1 rounded mb-5">
              TIENDA VIRTUAL · CALI
            </span>

            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.03em] leading-[1.08] text-black [text-wrap:balance] mb-4">
              WORLD TENNIS COLOMBIA
            </h2>

            <p className="text-sm sm:text-base text-[#333333] leading-relaxed mb-6">
              Somos una tienda virtual de la ciudad de Cali con 9 años en el mercado, cumpliendo con envíos gratis a toda Colombia.
            </p>

            <div className="border-t border-[#E5E5E5] pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="flex items-center gap-1.5 font-bold uppercase tracking-[0.08em] text-[#707070] mb-1">
                  <MapPin className="w-3.5 h-3.5 text-black" />
                  Tienda virtual
                </span>
                <p className="font-semibold text-black">Cali, Valle del Cauca</p>
                <p className="text-[#707070]">9 años en el mercado</p>
              </div>
              <div>
                <span className="flex items-center gap-1.5 font-bold uppercase tracking-[0.08em] text-[#707070] mb-1">
                  <Truck className="w-3.5 h-3.5 text-black" />
                  Envíos
                </span>
                <p className="font-semibold text-black">Gratis a toda Colombia</p>
                <p className="text-[#707070]">Paga por transferencia, Nequi o Addi</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={whatsAppLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="h-12 px-6 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] active:translate-x-[1px] active:translate-y-[1px] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center"
            >
              Escríbenos por WhatsApp
            </a>
          </div>
        </div>
      </div>

      {/* Modal de Reserva */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reserva de Tienda y Sorteo de Drop"
          onClick={resetAndClose}
        >
          <div
            className="bg-white border-[1.5px] border-black rounded-lg brutalist-shadow w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b-[1.5px] border-black mb-5">
              <div>
                <span className="text-[10px] font-display font-bold uppercase tracking-[0.1em] text-[#707070] block">
                  Boutique Granada · Cali
                </span>
                <h3 className="font-display text-xl font-bold uppercase tracking-[-0.02em]">
                  {confirmed ? 'Reserva Confirmada' : 'Sorteo de Drop y Cita Privada'}
                </h3>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Cerrar ventana"
                className="h-9 w-9 flex items-center justify-center rounded border-[1.5px] border-black hover:bg-[#00FF00] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmed ? (
              <div className="space-y-4">
                <div className="bg-[#00FF00] border-[1.5px] border-black rounded p-4 flex items-center gap-3">
                  <Check className="w-5 h-5 text-black shrink-0" />
                  <div>
                    <p className="font-display text-xs font-bold uppercase tracking-wider text-black">
                      Pase {confirmed.id} Registrado
                    </p>
                    <p className="text-xs text-black/80">
                      Guardado en tu sección de Pedidos y Pases. Presenta tu documento en Av. 9 Norte #15N-42.
                    </p>
                  </div>
                </div>
                <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded p-4 text-xs space-y-1.5">
                  <p>
                    <span className="font-bold uppercase text-[#707070]">Invitado:</span>{' '}
                    <span className="font-semibold text-black">{confirmed.fullName}</span>
                  </p>
                  <p>
                    <span className="font-bold uppercase text-[#707070]">Tipo:</span>{' '}
                    <span className="font-semibold text-black">{confirmed.visitType}</span>
                  </p>
                  <p>
                    <span className="font-bold uppercase text-[#707070]">Horario y Talla:</span>{' '}
                    <span className="font-semibold text-black">
                      {confirmed.dateSlot} · {confirmed.preferredSize}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="h-11 w-full rounded border-[1.5px] border-black bg-black text-white font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black cursor-pointer"
                >
                  Listo
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {(['Sorteo de Drop', 'Prueba Privada en Tienda'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setVisitType(type)}
                      className={`h-10 px-2 rounded border-[1.5px] border-black font-display text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap truncate ${
                        visitType === type
                          ? 'bg-black text-[#00FF00]'
                          : 'bg-white text-black hover:bg-[#F5F5F5]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                    Nombre Completo
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Mateo Valencia"
                    className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="mateo@correo.co"
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                      WhatsApp / Celular
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+57 315 000 0000"
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                      Talla Preferida
                    </label>
                    <select
                      value={preferredSize}
                      onChange={(e) => setPreferredSize(e.target.value as UsSize)}
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm font-medium focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    >
                      {SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                      Franja de Visita
                    </label>
                    <select
                      value={dateSlot}
                      onChange={(e) => setDateSlot(e.target.value)}
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm font-medium focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    >
                      <option value="Sáb · 11:00 AM">Sáb · 11:00 AM</option>
                      <option value="Sáb · 04:00 PM">Sáb · 04:00 PM</option>
                      <option value="Dom · 01:00 PM">Dom · 01:00 PM</option>
                      <option value="Mar · 05:30 PM">Mar · 05:30 PM</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="h-11 w-full rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] transition-colors cursor-pointer"
                >
                  Confirmar Reserva
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
