import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { ADDI_FINAL_FAIL, AddiStatus, fetchAddiStatus } from '../lib/addi';
import { whatsAppLink } from './WhatsAppButton';

/** Aviso cuando el cliente vuelve de Addi (worldtenniscali.com/?addi=CS-12345). */
export function AddiReturnNotice({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const [status, setStatus] = useState<AddiStatus>('UNKNOWN');
  const [waiting, setWaiting] = useState(true);

  useEffect(() => {
    let stop = false;
    let tries = 0;
    const poll = async () => {
      const st = await fetchAddiStatus(orderId);
      if (stop) return;
      setStatus(st);
      tries += 1;
      if (st === 'APPROVED' || ADDI_FINAL_FAIL.includes(st) || tries >= 20) {
        setWaiting(false);
        return;
      }
      window.setTimeout(poll, 3000);
    };
    poll();
    return () => {
      stop = true;
    };
  }, [orderId]);

  const approved = status === 'APPROVED';
  const failed = ADDI_FINAL_FAIL.includes(status);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Resultado del pago con Addi"
    >
      <div className="w-full max-w-sm bg-white rounded-xl border-[1.5px] border-black p-6 text-center space-y-4">
        <img src="/payments/addi.svg" alt="Addi" className="h-7 w-auto mx-auto" />
        {approved ? (
          <>
            <CheckCircle2 className="w-12 h-12 text-[#026e00] mx-auto" />
            <h3 className="font-display text-lg font-bold uppercase">¡Crédito aprobado!</h3>
            <p className="text-sm text-[#5E5E5E]">
              Tu pedido <strong className="text-black">#{orderId}</strong> quedó pagado con Addi. Ya lo estamos
              preparando para enviarlo.
            </p>
          </>
        ) : failed ? (
          <>
            <XCircle className="w-12 h-12 text-[#ba1a1a] mx-auto" />
            <h3 className="font-display text-lg font-bold uppercase">No se completó el pago</h3>
            <p className="text-sm text-[#5E5E5E]">
              Addi no aprobó o no terminaste la solicitud del pedido #{orderId}. Puedes intentar con otro método de
              pago o escribirnos y te ayudamos.
            </p>
          </>
        ) : waiting ? (
          <>
            <Loader2 className="w-10 h-10 animate-spin text-black mx-auto" />
            <h3 className="font-display text-lg font-bold uppercase">Confirmando tu pago…</h3>
            <p className="text-sm text-[#5E5E5E]">Estamos recibiendo la respuesta de Addi para el pedido #{orderId}.</p>
          </>
        ) : (
          <>
            <h3 className="font-display text-lg font-bold uppercase">Pago en revisión</h3>
            <p className="text-sm text-[#5E5E5E]">
              Aún no recibimos la respuesta de Addi para el pedido #{orderId}. Te confirmaremos por WhatsApp o
              correo apenas llegue.
            </p>
          </>
        )}
        <div className="flex flex-col gap-2 pt-1">
          {!approved && (
            <a
              href={whatsAppLink(`Hola, tengo una pregunta sobre mi pedido #${orderId} pagado con Addi.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-lg border-[1.5px] border-black bg-[#25D366] text-white font-display text-xs font-bold uppercase inline-flex items-center justify-center"
            >
              Escribir por WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-lg border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase cursor-pointer"
          >
            Seguir comprando
          </button>
        </div>
      </div>
    </div>
  );
}
