import { useRef, useState } from 'react';
import { Check, Copy, ImageUp, Loader2 } from 'lucide-react';
import { PAYMENT_ACCOUNTS } from '../data/payments';
import { uploadPaymentProof } from '../lib/firebase';

/** Cuentas para pagar por transferencia, Nequi o giro, con botón de copiar. */
export function PaymentInstructions({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied((c) => (c === value ? null : c)), 1800);
    } catch {
      // Sin permiso de portapapeles: el número sigue visible para copiarlo a mano
    }
  };

  return (
    <div className={`rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] ${compact ? 'p-3' : 'p-4'} space-y-2.5`}>
      <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-black">
        Formas de pago
      </span>
      {PAYMENT_ACCOUNTS.map((acc) => (
        <div
          key={acc.method}
          className="flex items-center justify-between gap-3 bg-white border border-[#E5E5E5] rounded-md px-3 py-2"
        >
          <div className="min-w-0 text-xs leading-snug">
            <p className="font-display font-bold uppercase text-black">{acc.method}</p>
            <p className="text-[#5E5E5E]">
              {acc.detail}: <span className="font-mono font-bold text-black">{acc.number}</span>
            </p>
            <p className="text-[#707070] text-[11px]">
              {acc.holder}
              {acc.holderId ? ` · ${acc.holderId}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => copy(acc.number)}
            aria-label={`Copiar número ${acc.method}`}
            className="shrink-0 h-8 px-2.5 rounded border border-black bg-white text-[10px] font-display font-bold uppercase inline-flex items-center gap-1 hover:bg-[#00FF00] cursor-pointer"
          >
            {copied === acc.number ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied === acc.number ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

interface PaymentProofUploaderProps {
  orderId: string;
  existingUrl?: string;
  onUploaded?: (url: string, uploadedAt: string) => void;
}

const formatKb = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** El cliente toma foto o elige la captura; se comprime y se sube al pedido. */
export function PaymentProofUploader({ orderId, existingUrl, onUploaded }: PaymentProofUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | undefined>(existingUrl);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedInfo, setSavedInfo] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSavedInfo(null);
    try {
      const result = await uploadPaymentProof(orderId, file, (stage, percent) => {
        setBusy(
          stage === 'compressing'
            ? 'Comprimiendo imagen…'
            : stage === 'uploading'
              ? `Subiendo… ${percent ?? 0}%`
              : 'Guardando en tu pedido…'
        );
      });
      setUrl(result.url);
      setSavedInfo(`${formatKb(result.originalBytes)} → ${formatKb(result.compressedBytes)}`);
      onUploaded?.(result.url, result.uploadedAt);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'No se pudo subir el comprobante. Inténtalo de nuevo.');
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="rounded-lg border-[1.5px] border-black bg-white p-4 space-y-3">
      <div>
        <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-black">
          Comprobante de pago
        </span>
        <p className="text-xs text-[#5E5E5E] mt-0.5">
          {url
            ? 'Recibimos tu comprobante. Lo verificamos y despachamos tu pedido.'
            : 'Cuando pagues, sube la foto o captura del comprobante para despachar tu pedido.'}
        </p>
      </div>

      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 group">
          <img
            src={url}
            alt="Comprobante de pago"
            className="h-16 w-16 rounded border border-[#E5E5E5] object-cover bg-[#F5F5F5]"
          />
          <span className="text-xs font-semibold text-[#026e00] group-hover:underline inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> Comprobante enviado
            {savedInfo ? <span className="text-[#707070] font-normal">({savedInfo})</span> : null}
          </span>
        </a>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        disabled={!!busy}
        onClick={() => inputRef.current?.click()}
        className="h-11 w-full rounded border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer disabled:opacity-60"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageUp className="w-4 h-4" />}
        <span>{busy ?? (url ? 'Cambiar comprobante' : 'Subir comprobante')}</span>
      </button>

      {error && <p className="text-xs text-[#ba1a1a]">{error}</p>}
    </div>
  );
}
