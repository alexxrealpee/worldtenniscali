import { createAddiApplication, fetchAddiConfig, splitFullName } from '../lib/addi';
import { metaEvents } from '../lib/metaPixel';
import { withStorePromo } from '../utils/storePromo';
import { PaymentInstructions, PaymentProofUploader } from './PaymentProof';
import { needsPaymentProof } from '../data/payments';
import { ArrowLeft, Check, Lock, Minus, Plus, ShoppingBag, Trash2, UserCheck, X } from 'lucide-react';
import { ColombiaLocationFields } from './ColombiaLocationFields';
import { normalizeLocation } from '../data/colombia';
import { useEffect, useState } from 'react';
import { formatFirebaseAuthError, signInWithGooglePopup } from '../lib/firebase';
import { CartItem, CustomerProfile, DeliveryMethod, Order, PaymentMethod, UsSize } from '../types/store';
import { formatCOP, FREE_SHIPPING_THRESHOLD_COP } from '../utils/formatters';
import { GoogleSignInButton } from './GoogleSignInButton';
import { getProductThumb } from '../utils/productImages';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  customerProfile?: CustomerProfile | null;
  /** uid del cliente si inició sesión con Google; null si no. Comprar exige Google. */
  googleUserUid?: string | null;
  freeShippingThresholdCop?: number;
  promoCode?: string;
  promoDiscountPercent?: number;
  onClose: () => void;
  onUpdateQty: (sneakerId: string, size: UsSize, delta: number) => void;
  onRemoveItem: (sneakerId: string, size: UsSize) => void;
  onPlaceOrder: (order: Order) => Promise<void>;
  onClearCart: () => void;
  onOpenAccount?: () => void;
  onCustomerRegistered?: (profile: CustomerProfile) => void;
}

type DrawerStep = 'bag' | 'checkout' | 'confirmed';


export function CartDrawer({
  isOpen,
  items,
  customerProfile = null,
  googleUserUid = null,
  freeShippingThresholdCop = FREE_SHIPPING_THRESHOLD_COP,
  promoCode = 'CALI10',
  promoDiscountPercent = 10,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
  onClearCart,
  onOpenAccount,
  onCustomerRegistered,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [promoInput, setPromoInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState('');

  // Datos de envío y pago
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(() => normalizeLocation('Cali'));
  const [address, setAddress] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('cali-same-day');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transferencia');
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Addi (pago en cuotas)
  const [idNumber, setIdNumber] = useState('');
  const [addiRange, setAddiRange] = useState<{ min: number; max: number } | null>(null);
  const [redirectingToAddi, setRedirectingToAddi] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleQuickGoogleCheckout = async () => {
    setGoogleLoading(true);
    setCheckoutError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setCheckoutError(formatFirebaseAuthError(err).message);
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    if (customerProfile) {
      setCustomerName((prev) => prev || customerProfile.fullName);
      setEmail((prev) => prev || customerProfile.email);
      setPhone((prev) => prev || customerProfile.phone);
      setCity(normalizeLocation(customerProfile.city || 'Cali'));
      setAddress((prev) => prev || customerProfile.address);
    }
  }, [customerProfile, isOpen]);

  // Montos que financia Addi (este hook debe ir antes del "if (!isOpen) return null")
  const addiRequestTotal = isOpen && paymentMethod === 'addi'
    ? items.reduce((sum, item) => sum + item.sneaker.priceCop * item.quantity, 0)
    : 0;
  useEffect(() => {
    if (addiRequestTotal <= 0) return;
    let cancelled = false;
    fetchAddiConfig(addiRequestTotal).then((cfg) => {
      if (!cancelled && cfg) setAddiRange({ min: cfg.minAmount, max: cfg.maxAmount });
    });
    return () => {
      cancelled = true;
    };
  }, [addiRequestTotal]);

  if (!isOpen) return null;

  const normalizedPromoCode = promoCode.trim().toUpperCase() || 'CALI10';

  const subtotal = items.reduce(
    (sum, item) => sum + item.sneaker.priceCop * item.quantity,
    0
  );
  const discount = promoApplied
    ? Math.round(subtotal * (promoDiscountPercent / 100))
    : 0;
  const discountedSubtotal = subtotal - discount;

  const baseShipping =
    deliveryMethod === 'granada-pickup'
      ? 0
      : discountedSubtotal >= freeShippingThresholdCop
        ? 0
        : deliveryMethod === 'cali-same-day'
          ? 10000
          : 18000;

  const total = discountedSubtotal + baseShipping;

  const addiOutOfRange =
    paymentMethod === 'addi' && !!addiRange && (total < addiRange.min || total > addiRange.max);
  const freeProgress = Math.min(
    100,
    Math.round((discountedSubtotal / Math.max(1, freeShippingThresholdCop)) * 100)
  );
  const remainingForFree = Math.max(0, freeShippingThresholdCop - discountedSubtotal);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (promoInput.trim().toUpperCase() === normalizedPromoCode) {
      setPromoApplied(true);
      setPromoError('');
    } else {
      setPromoApplied(false);
      setPromoError(
        `Código inválido. Usa ${normalizedPromoCode} para ${promoDiscountPercent}% de descuento.`
      );
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !email.trim() || !phone.trim()) return;
    if (deliveryMethod !== 'granada-pickup' && !address.trim()) return;

    setCheckoutError(null);
    // La compra exige haber entrado con Google
    if (!googleUserUid) {
      setCheckoutError('Para comprar, regístrate o inicia sesión con Google.');
      return;
    }
    const cleanId = idNumber.replace(/\D/g, '');
    if (paymentMethod === 'addi') {
      if (cleanId.length < 5 || cleanId.length > 15) {
        setCheckoutError('Para pagar con Addi escribe tu número de cédula (solo números).');
        return;
      }
      if (phone.replace(/\D/g, '').length < 10) {
        setCheckoutError('Para pagar con Addi escribe un celular de 10 dígitos.');
        return;
      }
      if (addiOutOfRange && addiRange) {
        setCheckoutError(
          `Addi financia compras entre ${formatCOP(addiRange.min)} y ${formatCOP(addiRange.max)}. Elige otro método de pago.`
        );
        return;
      }
    }

    const newOrder: Order = {
      id: `CS-${Math.floor(10000 + Math.random() * 90000)}`,
      userId: googleUserUid,
      createdTs: Date.now(),
      createdAt: new Date().toLocaleDateString('es-CO', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      customerName: customerName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city,
      address:
        deliveryMethod === 'granada-pickup'
          ? 'Retiro en Tienda Granada · Av. 9 Norte #15N-42, Cali'
          : address.trim(),
      deliveryMethod,
      paymentMethod,
      items: items.map((item) => ({
        id: item.sneaker.id,
        name: item.sneaker.name,
        brand: item.sneaker.brand,
        size: item.size,
        quantity: item.quantity,
        unitPriceCop: item.sneaker.priceCop,
        image: item.sneaker.image,
      })),
      subtotalCop: subtotal,
      discountCop: discount,
      shippingCop: baseShipping,
      totalCop: total,
      status:
        paymentMethod === 'contraentrega'
          ? 'Confirmado — Pago Contraentrega'
          : paymentMethod === 'addi'
            ? 'Pendiente — Esperando aprobación Addi'
            : 'Pendiente — Verificando Pago',
    };

    setSubmitting(true);
    try {
      await onPlaceOrder(newOrder);
    } catch {
      setCheckoutError(
        'No pudimos registrar tu pedido. Revisa tu conexión e inténtalo de nuevo; tu bolsa sigue guardada.'
      );
      setSubmitting(false);
      return;
    }
    if (paymentMethod === 'addi') {
      // Se crea la solicitud en Addi y se envía al cliente a terminar su crédito
      try {
        const { firstName, lastName } = splitFullName(newOrder.customerName);
        const redirectUrl = await createAddiApplication({
          orderId: newOrder.id,
          items: newOrder.items.map((it) => ({ id: it.id, quantity: it.quantity, size: it.size })),
          client: {
            idNumber: cleanId,
            firstName,
            lastName,
            email: newOrder.email,
            cellphone: newOrder.phone,
            address: newOrder.address,
            city: newOrder.city,
          },
        });
        setRedirectingToAddi(true);
        onClearCart();
        window.location.href = redirectUrl;
        return;
      } catch (err) {
        setSubmitting(false);
        setCheckoutError(
          `Tu pedido #${newOrder.id} quedó registrado, pero no pudimos abrir Addi: ${
            err instanceof Error ? err.message : 'error desconocido'
          } Escríbenos por WhatsApp y te ayudamos a terminar la compra.`
        );
        return;
      }
    }

    setSubmitting(false);
    onClearCart();
    setPlacedOrder(newOrder);
    setStep('confirmed');
  };

  const handleCloseDrawer = () => {
    if (step === 'confirmed') {
      setStep('bag');
      setPlacedOrder(null);
    }
    setCheckoutError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Bolsa de Compras y Pago"
      onClick={handleCloseDrawer}
    >
      <div
        className="w-full max-w-md bg-white border-l-[1.5px] border-black h-full flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Encabezado */}
        <div className="h-16 px-5 border-b-[1.5px] border-black flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                aria-label="Volver a la bolsa"
                className="h-8 w-8 flex items-center justify-center rounded border border-black hover:bg-[#00FF00] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-base font-bold uppercase tracking-[0.04em]">
              {step === 'bag'
                ? 'Tu Bolsa'
                : step === 'checkout'
                  ? 'Envío y Pago Colombia'
                  : 'Recibo de Pedido'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="Cerrar bolsa"
            className="h-9 w-9 flex items-center justify-center rounded border-[1.5px] border-black hover:bg-[#00FF00] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 'confirmed' && placedOrder ? (
            <div className="space-y-5">
              <div className="bg-[#00FF00] border-[1.5px] border-black rounded p-4 flex items-start gap-3">
                <Check className="w-5 h-5 text-black shrink-0 mt-0.5" />
                <div>
                  <span className="font-display text-xs font-bold uppercase tracking-wider text-black block">
                    Pedido #{placedOrder.id} {needsPaymentProof(placedOrder.paymentMethod) ? 'Registrado' : 'Confirmado'}
                  </span>
                  <span className="text-xs text-black/80">
                    {placedOrder.status}
                  </span>
                </div>
              </div>

              <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg p-4 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#707070] uppercase font-bold">Destinatario</span>
                  <span className="font-semibold text-black">{placedOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#707070] uppercase font-bold">Destino</span>
                  <span className="font-semibold text-black text-right max-w-[60%]">
                    {placedOrder.city} · {placedOrder.address}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E5E5E5]">
                  <span className="text-black uppercase font-bold">Total Pagado / Por Pagar</span>
                  <span className="font-display text-sm font-bold tabular-nums text-black">
                    {formatCOP(placedOrder.totalCop)}
                  </span>
                </div>
              </div>

              {needsPaymentProof(placedOrder.paymentMethod) && (
                <>
                  <PaymentInstructions />
                  <PaymentProofUploader
                    orderId={placedOrder.id}
                    existingUrl={placedOrder.paymentProofUrl}
                    onUploaded={(url, at) =>
                      setPlacedOrder((prev) =>
                        prev ? { ...prev, paymentProofUrl: url, paymentProofAt: at } : prev
                      )
                    }
                  />
                </>
              )}

              <div className="space-y-2.5">
                <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070]">
                  Artículos Serializados ({placedOrder.items.length})
                </span>
                {placedOrder.items.map((item) => (
                  <div
                    key={`${item.id}-${item.size}`}
                    className="flex items-center justify-between text-xs border-b border-[#E5E5E5] pb-2"
                  >
                    <div>
                      <p className="font-display font-bold uppercase text-black">
                        {item.name}
                      </p>
                      <p className="text-[#707070]">
                        {item.size} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono font-bold tabular-nums">
                      {formatCOP(item.unitPriceCop * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCloseDrawer}
                className="h-12 w-full rounded border-[1.5px] border-black bg-black text-white font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black cursor-pointer"
              >
                Seguir Explorando
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="h-14 w-14 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6 text-[#707070]" />
              </div>
              <h3 className="font-display text-lg font-bold uppercase mb-1">
                Tu Bolsa Está Vacía
              </h3>
              <p className="text-xs text-[#707070] max-w-xs mb-6">
                Elige un par del catálogo de Cali o usa los botones de talla rápida para armar tu rotación.
              </p>
              <button
                type="button"
                onClick={handleCloseDrawer}
                className="h-11 px-6 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] cursor-pointer"
              >
                Explorar Siluetas
              </button>
            </div>
          ) : step === 'bag' ? (
            <div className="space-y-5">
              {/* Progreso Envío Gratis */}
              <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg p-3.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.06em] mb-2">
                  <span>
                    {remainingForFree === 0
                      ? 'Envío Exprés Nacional Gratis Desbloqueado'
                      : `Agrega ${formatCOP(remainingForFree)} para Envío Gratis`}
                  </span>
                  <span className="font-mono">{freeProgress}%</span>
                </div>
                <div className="h-2 w-full bg-white border border-black rounded overflow-hidden">
                  <div
                    className="h-full bg-[#00FF00] transition-all duration-200"
                    style={{ width: `${freeProgress}%` }}
                  />
                </div>
              </div>

              {/* Artículos en la Bolsa */}
              <div className="divide-y divide-[#E5E5E5]">
                {items.map((item) => (
                  <div
                    key={`${item.sneaker.id}-${item.size}`}
                    className="py-4 flex gap-3.5"
                  >
                    <div className="w-24 h-20 bg-[#F5F5F5] border border-[#E5E5E5] rounded overflow-hidden shrink-0">
                      <ResilientImage
                        src={getProductThumb(item.sneaker)}
                        fallbackSrc={item.sneaker.image}
                        alt={item.sneaker.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] block">
                            {item.sneaker.brand}
                          </span>
                          <h3 className="font-display text-sm font-bold uppercase text-black leading-tight">
                            {item.sneaker.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.sneaker.id, item.size)}
                          aria-label={`Eliminar ${item.sneaker.name}`}
                          className="text-[#707070] hover:text-black p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="mt-1 text-xs font-mono font-bold text-black">
                        Talla: {item.size}
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-black rounded overflow-hidden">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.sneaker.id, item.size, -1)}
                            aria-label="Disminuir cantidad"
                            className="h-7 w-7 flex items-center justify-center bg-white hover:bg-[#00FF00] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="h-7 px-2.5 flex items-center justify-center font-mono text-xs font-bold tabular-nums border-x border-black">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.sneaker.id, item.size, 1)}
                            aria-label="Aumentar cantidad"
                            className="h-7 w-7 flex items-center justify-center bg-white hover:bg-[#00FF00] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="text-right leading-tight">
                          {(() => {
                            const promo = withStorePromo(item.sneaker);
                            return promo.originalPriceCop && promo.originalPriceCop > promo.priceCop ? (
                              <span className="block text-[10px] font-mono tabular-nums text-[#707070] line-through">
                                {formatCOP(promo.originalPriceCop * item.quantity)}
                              </span>
                            ) : null;
                          })()}
                          <span className="font-display text-sm font-bold tabular-nums text-black">
                            {formatCOP(item.sneaker.priceCop * item.quantity)}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Código Promocional */}
              <form onSubmit={handleApplyPromo} className="pt-2">
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070] mb-1.5">
                  Código Promocional (Usa: {normalizedPromoCode})
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder={normalizedPromoCode}
                    className="flex-1 h-10 px-3 rounded border-[1.5px] border-black text-xs font-mono uppercase focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                  />
                  <button
                    type="submit"
                    className="h-10 px-4 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase hover:bg-[#00FF00] cursor-pointer"
                  >
                    Aplicar
                  </button>
                </div>
                {promoApplied && (
                  <p className="text-[11px] font-bold text-black mt-1.5 bg-[#00FF00] inline-block px-2 py-0.5 rounded">
                    {promoDiscountPercent}% de descuento {normalizedPromoCode} aplicado
                  </p>
                )}
                {promoError && (
                  <p className="text-[11px] text-[#ba1a1a] mt-1">{promoError}</p>
                )}
              </form>
            </div>
          ) : (
            /* Formulario de Pago y Envío */
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {googleUserUid ? (
                <div className="bg-[#00FF00]/15 border border-black rounded-lg p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-[#026e00] shrink-0" />
                    <span className="truncate font-semibold text-black">
                      Comprando como {customerProfile?.fullName || email || 'cliente Google'}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] uppercase font-bold text-[#026e00] shrink-0">
                    Cuenta Google
                  </span>
                </div>
              ) : (
                <div className="bg-[#F5F5F5] border-[1.5px] border-black rounded-lg p-4 space-y-3 text-center">
                  <Lock className="w-6 h-6 mx-auto text-black" />
                  <div className="space-y-1">
                    <p className="font-display text-sm font-bold uppercase text-black">
                      Regístrate con Google para comprar
                    </p>
                    <p className="text-xs text-[#5E5E5E]">
                      Usamos tu cuenta de Google para confirmar tu pedido y que puedas
                      seguir su estado desde Mis Pedidos.
                    </p>
                  </div>
                  <GoogleSignInButton
                    label="Registrarme con Google"
                    loading={googleLoading}
                    onClick={handleQuickGoogleCheckout}
                  />
                </div>
              )}

              {googleUserUid && (
                <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                  Nombre Completo
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Valentina Gómez"
                  className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="valentina@correo.co"
                    className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                    Celular / WhatsApp
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+57 310 000 0000"
                    className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1.5">
                  Método de Entrega
                </label>
                <div className="space-y-2">
                  {[
                    {
                      id: 'cali-same-day' as const,
                      label: 'Mensajería Mismo Día Cali',
                      cost: discountedSubtotal >= freeShippingThresholdCop ? 'GRATIS' : '$10.000 COP',
                    },
                    {
                      id: 'national-express' as const,
                      label: 'Envío Exprés Nacional (24–48h)',
                      cost: discountedSubtotal >= freeShippingThresholdCop ? 'GRATIS' : '$18.000 COP',
                    },
                    {
                      id: 'granada-pickup' as const,
                      label: 'Retiro en Tienda Granada (2h)',
                      cost: 'GRATIS',
                    },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setDeliveryMethod(option.id)}
                      className={`w-full px-3 py-2.5 rounded border-[1.5px] border-black flex items-center justify-between text-xs font-semibold cursor-pointer transition-colors ${
                        deliveryMethod === option.id
                          ? 'bg-black text-[#00FF00]'
                          : 'bg-white text-black hover:bg-[#F5F5F5]'
                      }`}
                    >
                      <span>{option.label}</span>
                      <span className="font-mono">{option.cost}</span>
                    </button>
                  ))}
                </div>
              </div>

              {deliveryMethod !== 'granada-pickup' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ColombiaLocationFields value={city} onChange={setCity} />
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                      Dirección de Entrega
                    </label>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Cra 34 #5-20, El Peñón"
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1.5">
                  Método de Pago
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'transferencia' as const, label: 'Transferencia / Nequi' },
                    { id: 'addi' as const, label: 'Addi · Paga en cuotas' },
                  ].map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`min-h-10 px-1.5 py-1.5 leading-tight rounded border-[1.5px] border-black font-display text-[10px] sm:text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                        paymentMethod === pm.id
                          ? 'bg-black text-[#00FF00]'
                          : 'bg-white text-black hover:bg-[#F5F5F5]'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
                {paymentMethod === 'addi' && (
                  <div className="mt-3 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-3 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <img src="/payments/addi.svg" alt="Addi" className="h-5 w-auto" />
                      <span className="text-xs font-semibold text-black">
                        Paga en cuotas sin tarjeta de crédito
                      </span>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                        Cédula de ciudadanía *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={idNumber}
                        onChange={(e) => setIdNumber(e.target.value.replace(/[^\d]/g, '').slice(0, 15))}
                        placeholder="Solo números"
                        className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                      />
                    </div>
                    <p className="text-[11px] text-[#5E5E5E] leading-relaxed">
                      Al confirmar te llevamos a Addi para aprobar tu crédito en minutos con tu cédula y WhatsApp.
                      Cuando termines, vuelves a la tienda y tu pedido queda confirmado.
                    </p>
                    {addiOutOfRange && addiRange && (
                      <p className="text-[11px] font-semibold text-[#ba1a1a]">
                        Addi financia compras entre {formatCOP(addiRange.min)} y {formatCOP(addiRange.max)}.
                      </p>
                    )}
                  </div>
                )}
                {needsPaymentProof(paymentMethod) && (
                  <div className="mt-3 space-y-2">
                    <PaymentInstructions compact />
                    <p className="text-[11px] text-[#5E5E5E]">
                      Al confirmar el pedido podrás subir la foto de tu comprobante de pago.
                    </p>
                  </div>
                )}
              </div>

                </>
              )}

              {checkoutError && (
                <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-3 text-xs text-[#ba1a1a] font-medium">
                  {checkoutError}
                </div>
              )}
            </form>
          )}
        </div>

        {/* Resumen Inferior */}
        {items.length > 0 && step !== 'confirmed' && (
          <div className="border-t-[1.5px] border-black p-5 bg-white space-y-3 shrink-0">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#707070]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCOP(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-black font-semibold">
                  <span>Descuento ({normalizedPromoCode})</span>
                  <span className="font-mono tabular-nums">-{formatCOP(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#707070]">
                <span>Envío</span>
                <span className="font-mono tabular-nums">
                  {baseShipping === 0 ? 'GRATIS' : formatCOP(baseShipping)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E5E5E5] font-display text-base font-bold text-black">
                <span>TOTAL</span>
                <span className="tabular-nums">{formatCOP(total)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                key="go-checkout"
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setStep('checkout');
                  metaEvents.initiateCheckout(items, total);
                }}
                className="h-12 w-full rounded border-[1.5px] border-black bg-black text-white font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black transition-colors cursor-pointer"
              >
                Continuar al Pago
              </button>
            ) : (
              <button
                key="place-order"
                type="submit"
                form="checkout-form"
                disabled={submitting || !googleUserUid || redirectingToAddi}
                className="h-12 w-full rounded border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer disabled:opacity-50"
              >
                {!googleUserUid
                  ? 'Regístrate con Google para comprar'
                  : redirectingToAddi
                    ? 'Abriendo Addi...'
                    : submitting
                      ? paymentMethod === 'addi'
                        ? 'Conectando con Addi...'
                        : 'Registrando pedido...'
                      : paymentMethod === 'addi'
                        ? `Pagar con Addi — ${formatCOP(total)}`
                        : `Confirmar Pedido — ${formatCOP(total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
