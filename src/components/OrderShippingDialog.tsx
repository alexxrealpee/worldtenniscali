import { useState } from 'react';
import { Check, Copy, Mail, MapPin, MessageCircle, Package, Phone, Printer, Truck, X } from 'lucide-react';
import type { Order } from '../types/store';
import { PAYMENT_METHOD_LABELS } from '../data/payments';
import { formatCOP } from '../utils/formatters';

const DELIVERY_LABELS: Record<string, string> = {
  'cali-same-day': 'Mensajería mismo día (Cali)',
  'national-express': 'Envío nacional (24–48 h)',
  'granada-pickup': 'Retiro en tienda',
};

/** Número de celular colombiano listo para WhatsApp (57 + 10 dígitos). */
function waNumber(phone: string): string {
  const d = phone.replace(/\D/g, '');
  if (d.length === 10) return `57${d}`;
  return d;
}

function shippingText(order: Order): string {
  const lines = [
    `PEDIDO #${order.id}`,
    `Destinatario: ${order.customerName}`,
    `Celular: ${order.phone}`,
    `Dirección: ${order.address}`,
    `Ciudad: ${order.city}`,
    `Correo: ${order.email}`,
    `Envío: ${DELIVERY_LABELS[order.deliveryMethod] ?? order.deliveryMethod}`,
    `Contenido: ${order.items.map((i) => `${i.name} (${i.size} x${i.quantity})`).join(', ')}`,
    `Valor: ${formatCOP(order.totalCop)} · Pago: ${PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod}`,
  ];
  return lines.join('\n');
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Abre una ventana con el rótulo de envío listo para imprimir y pegar en el paquete. */
function printLabel(order: Order) {
  const w = window.open('', '_blank', 'width=480,height=640');
  if (!w) return;
  const items = order.items
    .map((i) => `<li>${escapeHtml(i.name)} — talla ${escapeHtml(i.size)} × ${i.quantity}</li>`)
    .join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Rótulo #${escapeHtml(order.id)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;margin:0;padding:16px;color:#000}
  .label{border:2px solid #000;border-radius:8px;padding:16px;max-width:420px}
  h1{font-size:18px;margin:0 0 4px} .muted{color:#555;font-size:12px}
  .box{border-top:1px dashed #000;margin-top:12px;padding-top:12px}
  .big{font-size:20px;font-weight:bold;margin:4px 0} p{margin:3px 0;font-size:14px}
  ul{margin:6px 0 0 18px;padding:0;font-size:13px}
  @media print{button{display:none}}
</style></head><body>
<div class="label">
  <h1>WORLDTENNISCALI</h1>
  <div class="muted">World Tennis Colombia · WhatsApp 318 311 6744</div>
  <div class="box">
    <div class="muted">DESTINATARIO</div>
    <div class="big">${escapeHtml(order.customerName)}</div>
    <p><b>Cel:</b> ${escapeHtml(order.phone)}</p>
    <p><b>Dirección:</b> ${escapeHtml(order.address)}</p>
    <p><b>Ciudad:</b> ${escapeHtml(order.city)}</p>
  </div>
  <div class="box">
    <p><b>Pedido:</b> #${escapeHtml(order.id)} · ${escapeHtml(order.createdAt)}</p>
    <p><b>Contenido:</b></p><ul>${items}</ul>
  </div>
</div>
<p><button onclick="window.print()">Imprimir</button></p>
<script>setTimeout(function(){window.print()},300)</script>
</body></html>`);
  w.document.close();
}

export function OrderShippingDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const wa = waNumber(order.phone);
  const waMsg = encodeURIComponent(
    `Hola ${order.customerName.split(' ')[0]}, te escribimos de WORLDTENNISCALI sobre tu pedido #${order.id}.`
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shippingText(order));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // sin permiso de portapapeles
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalles de envío del pedido ${order.id}`}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white sm:rounded-xl rounded-t-xl border-[1.5px] border-black max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-[#E5E5E5] px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold uppercase text-black">Envío · Pedido #{order.id}</h3>
            <p className="text-[11px] text-[#707070] mt-0.5">
              {order.createdAt} · {order.status}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="h-9 w-9 shrink-0 rounded-lg border border-black flex items-center justify-center hover:bg-[#00FF00] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-sm">
          {/* Destinatario */}
          <section className="space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070]">Destinatario</h4>
            <p className="font-display text-lg font-bold text-black leading-tight">{order.customerName}</p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`tel:${order.phone.replace(/\s/g, '')}`}
                className="h-9 px-3 rounded-lg border border-black text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#F5F5F5]"
              >
                <Phone className="w-3.5 h-3.5" /> {order.phone}
              </a>
              <a
                href={`https://wa.me/${wa}?text=${waMsg}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-lg border border-[#1ebe5b] bg-[#25D366] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
              {order.email && (
                <a
                  href={`mailto:${order.email}`}
                  className="h-9 px-3 rounded-lg border border-[#E5E5E5] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-black max-w-full"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{order.email}</span>
                </a>
              )}
            </div>
          </section>

          {/* Dirección */}
          <section className="rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] p-4 space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-black" /> Dirección de entrega
            </h4>
            <p className="font-semibold text-black break-words">{order.address}</p>
            <p className="text-black">{order.city}</p>
            <p className="text-xs text-[#5E5E5E] flex items-center gap-1.5 pt-1">
              <Truck className="w-3.5 h-3.5" /> {DELIVERY_LABELS[order.deliveryMethod] ?? order.deliveryMethod}
            </p>
          </section>

          {/* Productos */}
          <section className="space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#707070] flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-black" /> Productos a despachar
            </h4>
            <ul className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-lg">
              {order.items.map((it, idx) => (
                <li key={`${it.id}-${it.size}-${idx}`} className="flex items-center gap-3 p-2.5">
                  {it.image ? (
                    <img
                      src={it.image}
                      alt={it.name}
                      loading="lazy"
                      className="h-14 w-14 rounded object-cover bg-[#F5F5F5] border border-[#E5E5E5] shrink-0"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded bg-[#F5F5F5] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-black text-xs leading-snug">{it.name}</p>
                    <p className="text-xs text-[#5E5E5E]">
                      Talla <strong className="text-black">{it.size}</strong> · Cantidad{' '}
                      <strong className="text-black">{it.quantity}</strong>
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-black shrink-0">
                    {formatCOP(it.unitPriceCop * it.quantity)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Totales y pago */}
          <section className="text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-[#707070]">Subtotal</span>
              <span className="font-mono tabular-nums">{formatCOP(order.subtotalCop)}</span>
            </div>
            {order.discountCop > 0 && (
              <div className="flex justify-between">
                <span className="text-[#707070]">Descuento</span>
                <span className="font-mono tabular-nums">-{formatCOP(order.discountCop)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#707070]">Envío</span>
              <span className="font-mono tabular-nums">{order.shippingCop > 0 ? formatCOP(order.shippingCop) : 'GRATIS'}</span>
            </div>
            <div className="flex justify-between text-sm font-bold pt-1 border-t border-[#E5E5E5]">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatCOP(order.totalCop)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-[#707070]">Pago</span>
              <span className="font-semibold">{PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod}</span>
            </div>
            {order.paymentProofUrl && (
              <a
                href={order.paymentProofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block pt-1 font-semibold text-[#026e00] hover:underline"
              >
                Ver comprobante de pago →
              </a>
            )}
          </section>
        </div>

        <div className="sticky bottom-0 bg-white border-t border-[#E5E5E5] p-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copy}
            className="h-11 rounded-lg border-[1.5px] border-black bg-white text-black font-display text-[11px] font-bold uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F5F5F5]"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado' : 'Copiar datos'}
          </button>
          <button
            type="button"
            onClick={() => printLabel(order)}
            className="h-11 rounded-lg border-[1.5px] border-black bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Imprimir rótulo
          </button>
        </div>
      </div>
    </div>
  );
}
