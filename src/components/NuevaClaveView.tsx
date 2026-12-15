import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { setNewPassword } from '../lib/tienda';
import PasswordInput from './PasswordInput';

/** Pantalla del enlace del correo: crear la contraseña nueva. Al guardar queda la sesión iniciada. */
export function NuevaClaveView({ token, onListo, onCerrar }: { token: string; onListo: (esAdmin: boolean) => void; onCerrar: () => void }) {
  const [clave, setClave] = useState('');
  const [repetir, setRepetir] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clave !== repetir) return setError('Las contraseñas no coinciden.');
    setGuardando(true);
    setError('');
    try {
      const u = await setNewPassword(token, clave);
      onListo(Boolean(u.admin));
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^permission-denied:\s*/, '') : String(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="nueva-clave-titulo">
      <form onSubmit={guardar} className="w-full max-w-sm bg-white border-[1.5px] border-black rounded-xl p-6 space-y-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#00FF00] text-black flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 id="nueva-clave-titulo" className="font-display text-lg font-bold uppercase text-black">
            Crea tu contraseña
          </h1>
        </div>
        <p className="text-[#333]">Escribe tu contraseña nueva (mínimo 8 caracteres). Con ella entras desde cualquier dispositivo.</p>
        <div>
          <label htmlFor="nc-1" className="block font-bold uppercase tracking-[0.06em] mb-1">
            Contraseña nueva
          </label>
          <PasswordInput
            id="nc-1"
            required
            minLength={8}
            autoComplete="new-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
          />
        </div>
        <div>
          <label htmlFor="nc-2" className="block font-bold uppercase tracking-[0.06em] mb-1">
            Repite la contraseña
          </label>
          <PasswordInput
            id="nc-2"
            required
            minLength={8}
            autoComplete="new-password"
            value={repetir}
            onChange={(e) => setRepetir(e.target.value)}
            className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
          />
        </div>
        {error && <p className="text-[#ba1a1a] font-medium">{error}</p>}
        <button
          type="submit"
          disabled={guardando}
          className="h-11 w-full rounded border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-[#00FF00] cursor-pointer disabled:opacity-50"
        >
          {guardando ? 'Guardando…' : 'Guardar contraseña'}
        </button>
        <button type="button" onClick={onCerrar} className="w-full h-9 font-bold uppercase text-[#5E5E5E] hover:text-black cursor-pointer">
          Cancelar
        </button>
      </form>
    </div>
  );
}
