import { useState } from 'react';
import { KeyRound, MailCheck } from 'lucide-react';
import { sendPasswordLink } from '../lib/tienda';

/**
 * "Crear o recuperar contraseña": envía un enlace al correo. Sirve para quien olvidó su contraseña
 * y para quien entraba con Google en la versión anterior de la tienda.
 */
export function RecuperarClave({ emailInicial = '', tema = 'claro' }: { emailInicial?: string; tema?: 'claro' | 'admin' }) {
  const [abierto, setAbierto] = useState(false);
  const [email, setEmail] = useState(emailInicial);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState('');

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await sendPasswordLink(email);
      setEnviado(true);
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^permission-denied:\s*/, '') : String(err));
    } finally {
      setEnviando(false);
    }
  };

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="w-full text-xs font-bold underline underline-offset-2 text-black hover:text-[#026e00] cursor-pointer"
      >
        ¿Olvidaste tu contraseña o entrabas con Google? Crear o recuperar contraseña
      </button>
    );
  }

  return (
    <div className={`rounded-lg border p-4 space-y-3 text-xs ${tema === 'admin' ? 'border-black' : 'border-[#E5E5E5] bg-[#F5F5F5]'}`}>
      {enviado ? (
        <p className="flex items-start gap-2 text-black" aria-live="polite">
          <MailCheck className="w-4 h-4 shrink-0 text-[#026e00]" />
          <span>
            Si <strong>{email}</strong> tiene cuenta o pedidos con nosotros, te llegará un correo con el enlace para crear tu
            contraseña. Revisa también la carpeta de spam. El enlace vence en 2 horas.
          </span>
        </p>
      ) : (
        <form onSubmit={enviar} className="space-y-2.5">
          <p className="text-[#333]">
            Escribe tu correo y te enviamos un enlace para crear una contraseña nueva. Si antes entrabas con Google, usa el
            mismo correo: tus pedidos siguen en tu cuenta.
          </p>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
          />
          {error && <p className="text-[#ba1a1a] font-medium">{error}</p>}
          <button
            type="submit"
            disabled={enviando}
            className="h-10 w-full rounded border-[1.5px] border-black bg-black text-white font-display text-xs font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {enviando ? 'Enviando…' : 'Enviarme el enlace'}
          </button>
        </form>
      )}
    </div>
  );
}
