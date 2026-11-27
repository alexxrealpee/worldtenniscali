import { ArrowLeft, Check, Minus, Plus, ShoppingBag, Trash2, UserCheck, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatFirebaseAuthError,
  registerCustomerWithEmail,
  signInWithGooglePopup,
} from '../lib/firebase';
import { CartItem, CustomerProfile, DeliveryMethod, Order, PaymentMethod, UsSize } from '../types/store';
import { formatCOP, FREE_SHIPPING_THRESHOLD_COP } from '../utils/formatters';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  customerProfile?: CustomerProfile | null;
  freeShippingThresholdCop?: number;
  promoCode?: string;
  promoDiscountPercent?: number;
  onClose: () => void;
  onUpdateQty: (sneakerId: string, size: UsSize, delta: number) => void;
  onRemoveItem: (sneakerId: string, size: UsSize) => void;
  onPlaceOrder: (order: Order) => void;
  onClearCart: () => void;
  onOpenAccount?: () => void;
  onCustomerRegistered?: (profile: CustomerProfile) => void;
}

type DrawerStep = 'bag' | 'checkout' | 'confirmed';

const COLOMBIA_CITIES = [
  'Cali',
  'Bogotá',
  'Medellín',
  'Barranquilla',
  'Cartagena',
  'Pereira',
  'Bucaramanga',
];

export function CartDrawer({
  isOpen,
  items,
  customerProfile = null,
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
  const [city, setCity] = useState('Cali');
  const [address, setAddress] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('cali-same-day');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('nequi-pse');
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  // Creación opcional de cuenta de cliente durante el pago
  const [createAccount, setCreateAccount] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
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
      setCity(customerProfile.city || 'Cali');
      setAddress((prev) => prev || customerProfile.address);
      setCreateAccount(false);
    }
  }, [customerProfile, isOpen]);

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
    let createdUid: string | undefined = customerProfile?.uid;

    if (!customerProfile && createAccount) {
      if (accountPassword.length < 6) {
        setCheckoutError('La contraseña de tu nueva cuenta debe tener al menos 6 caracteres.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await registerCustomerWithEmail({
          fullName: customerName.trim(),
          email: email.trim(),
          password: accountPassword,
          phone: phone.trim(),
          city,
          address: deliveryMethod === 'granada-pickup' ? '' : address.trim(),
        });
        createdUid = res.user.uid;
        onCustomerRegistered?.(res.profile);
        setAccountPassword('');
        setCreateAccount(false);
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        if (raw.includes('auth/email-already-in-use')) {
          setCheckoutError('Este correo ya tiene una cuenta. Inicia sesión o desmarca crear cuenta.');
        } else if (raw.includes('auth/operation-not-allowed')) {
          setCheckoutError('Habilita Correo/Contraseña en Firebase Console para crear cuentas.');
        } else {
          setCheckoutError(`No se pudo crear la cuenta: ${raw}`);
        }
        setSubmitting(false);
        return;
      }
      setSubmitting(false);
    }

    const newOrder: Order = {
      id: `CS-${Math.floor(10000 + Math.random() * 90000)}`,
      ...(createdUid ? { userId: createdUid } : {}),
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
          : 'Confirmado — Preparando Despacho',
    };

    onPlaceOrder(newOrder);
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
                    Pedido #{placedOrder.id} Confirmado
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
                        src={item.sneaker.image}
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

                        <span className="font-display text-sm font-bold tabular-nums text-black">
                          {formatCOP(item.sneaker.priceCop * item.quantity)}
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
              {customerProfile ? (
                <div className="bg-[#00FF00]/15 border border-black rounded-lg p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-[#026e00] shrink-0" />
                    <span className="truncate font-semibold text-black">
                      Comprando como {customerProfile.fullName}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] uppercase font-bold text-[#026e00] shrink-0">
                    Cuenta Activa
                  </span>
                </div>
              ) : (
                <div className="bg-[#F5F5F5] border-[1.5px] border-black rounded-lg p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-black">
                      ¿Acceder con tu cuenta de cliente?
                    </span>
                    {onOpenAccount && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAccount();
                        }}
                        className="font-display text-[10px] font-bold uppercase tracking-wider text-[#026e00] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Usar correo
                      </button>
                    )}
                  </div>
                  <GoogleSignInButton
                    label="Acceder con Google"
                    loading={googleLoading}
                    onClick={handleQuickGoogleCheckout}
                  />
                </div>
              )}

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
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] mb-1">
                      Ciudad (Colombia)
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm font-medium focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    >
                      {COLOMBIA_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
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
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'nequi-pse' as const, label: 'Nequi / PSE' },
                    { id: 'card' as const, label: 'Tarjeta' },
                    { id: 'contraentrega' as const, label: 'Contraentrega' },
                  ].map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`h-10 rounded border-[1.5px] border-black font-display text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                        paymentMethod === pm.id
                          ? 'bg-black text-[#00FF00]'
                          : 'bg-white text-black hover:bg-[#F5F5F5]'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              {!customerProfile && (
                <div className="border-[1.5px] border-black rounded-lg p-3 bg-[#F5F5F5] space-y-2.5">
                  <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-black">
                    <input
                      type="checkbox"
                      checked={createAccount}
                      onChange={(e) => setCreateAccount(e.target.checked)}
                      className="h-4 w-4 accent-black"
                    />
                    <span className="inline-flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-[#026e00]" />
                      Crear mi cuenta de cliente con estos datos
                    </span>
                  </label>

                  {createAccount && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#5E5E5E] mb-1">
                        Crea una contraseña (mín. 6 caracteres)
                      </label>
                      <input
                        type="password"
                        required={createAccount}
                        minLength={6}
                        value={accountPassword}
                        onChange={(e) => setAccountPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-9 px-3 rounded border border-black bg-white text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                      />
                    </div>
                  )}
                </div>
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
                type="button"
                onClick={() => setStep('checkout')}
                className="h-12 w-full rounded border-[1.5px] border-black bg-black text-white font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black transition-colors cursor-pointer"
              >
                Continuar al Pago
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="h-12 w-full rounded border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Registrando cuenta y pedido...' : `Confirmar Pedido — ${formatCOP(total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
