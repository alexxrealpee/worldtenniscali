import { PaymentProofUploader } from './PaymentProof';
import { PAYMENT_METHOD_LABELS, needsPaymentProof } from '../data/payments';
import type { User } from '../lib/tienda';
import { ArrowLeft, CalendarCheck, Layers, LayoutDashboard, Package, Pencil, Plus } from 'lucide-react';
import { CustomerProfile, DropReservation, Order } from '../types/store';
import { formatCOP } from '../utils/formatters';
import { AdminSection } from './AdminPanelView';
import { CustomerAccountCard } from './CustomerAccountCard';

interface OrdersViewProps {
  orders: Order[];
  reservations: DropReservation[];
  authReady: boolean;
  firebaseUser: User | null;
  isAdminUser: boolean;
  customerProfile: CustomerProfile | null;
  onSaveCustomerProfile: (profile: CustomerProfile) => void;
  onAccountToast: (message: string) => void;
  onBackToStore: () => void;
  onOpenAdminSection?: (section: AdminSection, openNewProduct?: boolean) => void;
}

export function OrdersView({
  orders,
  reservations,
  authReady,
  firebaseUser,
  isAdminUser,
  customerProfile,
  onSaveCustomerProfile,
  onAccountToast,
  onBackToStore,
  onOpenAdminSection,
}: OrdersViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b-[1.5px] border-black mb-8">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070] block mb-1">
            {isAdminUser ? 'Cuenta de Administrador y Registro' : 'Mi Cuenta y Registro de Cliente'}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.03em]">
            Cuenta, Pedidos y Pases
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdminUser && onOpenAdminSection && (
            <button
              type="button"
              onClick={() => onOpenAdminSection('resumen')}
              className="h-11 px-4 rounded border-[1.5px] border-black bg-[#1c1b1b] text-[#00FF00] font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] hover:text-black inline-flex items-center gap-2 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Panel Admin</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToStore}
            className="h-11 px-5 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#00FF00] inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la Tienda</span>
          </button>
        </div>
      </div>

      {/* Accesos directos exclusivos para el administrador alexxrealpee@gmail.com */}
      {isAdminUser && onOpenAdminSection && (
        <section className="mb-8 border-[1.5px] border-black rounded-lg bg-[#1c1b1b] text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <span className="inline-block bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.1em] px-2.5 py-0.5 rounded mb-2">
              ADMINISTRADOR AUTORIZADO
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[-0.02em]">
              Gestión de Tienda · WORLDTENNISCALI
            </h2>
            <p className="text-xs text-white/75 mt-1">
              Sesión activa como <strong className="text-[#00FF00]">{firebaseUser?.email}</strong>. Administra catálogo, precios, tallas y pedidos de clientes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAdminSection('productos', true)}
              className="h-11 px-4 rounded border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.06em] hover:bg-white transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Subir Producto</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdminSection('productos')}
              className="h-11 px-4 rounded border border-white/40 bg-black text-white font-display text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#00FF00] hover:text-black transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-4 h-4" />
              <span>Editar Productos</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdminSection('pedidos')}
              className="h-11 px-4 rounded border border-white/40 bg-black text-white font-display text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#00FF00] hover:text-black transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-4 h-4" />
              <span>Mirar Pedidos ({orders.length})</span>
            </button>
          </div>
        </section>
      )}

      {/* Cuenta de Cliente: Crear Cuenta / Iniciar Sesión / Perfil */}
      <CustomerAccountCard
        authReady={authReady}
        firebaseUser={firebaseUser && !firebaseUser.isAnonymous ? firebaseUser : null}
        isAdminUser={isAdminUser}
        profile={customerProfile}
        onProfileSaved={onSaveCustomerProfile}
        onAccountToast={onAccountToast}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Columna de Pedidos */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-lg font-bold uppercase tracking-[-0.01em] flex items-center gap-2">
            <Package className="w-4 h-4" />
            <span>Pedidos Realizados ({orders.length})</span>
          </h2>

          {firebaseUser?.isAnonymous && orders.length > 0 && (
            <p className="text-xs text-[#5E5E5E] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg px-3 py-2">
              Compraste sin cuenta: tus pedidos se ven en este dispositivo. Entra con Google arriba para verlos desde
              cualquier lugar (se conservan).
            </p>
          )}
          {orders.length === 0 ? (
            <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg p-8 text-center">
              <p className="font-display text-sm font-bold uppercase text-black mb-1">
                Aún No Tienes Pedidos
              </p>
              <p className="text-xs text-[#707070]">
                Completa una compra desde tu Bolsa para generar un recibo de pedido aquí.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="border-[1.5px] border-black rounded-lg p-5 bg-white space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                  <div>
                    <span className="font-mono text-sm font-bold text-black">
                      #{order.id}
                    </span>
                    <span className="text-xs text-[#707070] ml-3">
                      {order.createdAt}
                    </span>
                  </div>
                  <span className="bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.1em] px-2.5 py-1 rounded">
                    {order.status}
                  </span>
                </div>

                <div className="space-y-2">
                  {order.items.map((item) => (
                    <div
                      key={`${order.id}-${item.id}-${item.size}`}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-black">
                        {item.name} · {item.size} × {item.quantity}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatCOP(item.unitPriceCop * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#707070]">
                    {order.city} · {order.address} · Pago: {PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod}
                  </span>
                  <span className="font-display text-base font-bold tabular-nums text-black">
                    {formatCOP(order.totalCop)}
                  </span>
                </div>

                {!isAdminUser &&
                  needsPaymentProof(order.paymentMethod) &&
                  order.status !== 'Cancelado' &&
                  order.userId &&
                  order.userId === firebaseUser?.uid && (
                    <PaymentProofUploader orderId={order.id} existingUrl={order.paymentProofUrl} />
                  )}
              </div>
            ))
          )}
        </div>

        {/* Columna de Reservas */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-bold uppercase tracking-[-0.01em] flex items-center gap-2">
            <CalendarCheck className="w-4 h-4" />
            <span>Reservas Granada ({reservations.length})</span>
          </h2>

          {reservations.length === 0 ? (
            <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg p-8 text-center">
              <p className="font-display text-sm font-bold uppercase text-black mb-1">
                Sin Pases Activos en Tienda
              </p>
              <p className="text-xs text-[#707070]">
                Agenda una prueba privada o inscríbete a un sorteo en la sección Tienda Cali.
              </p>
            </div>
          ) : (
            reservations.map((res) => (
              <div
                key={res.id}
                className="bg-[#F5F5F5] border-[1.5px] border-black rounded-lg p-4 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-black">{res.id}</span>
                  <span className="bg-black text-[#00FF00] font-display text-[10px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded">
                    {res.visitType}
                  </span>
                </div>
                <p className="font-semibold text-black">{res.fullName}</p>
                <p className="text-[#707070]">
                  {res.dateSlot} · Talla Preferida {res.preferredSize}
                  {res.status ? ` · Estado: ${res.status}` : ''}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
