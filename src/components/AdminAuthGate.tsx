import { ArrowLeft, Lock, LogOut, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import type { User } from '../lib/tienda';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  ADMIN_EMAILS,
  firebaseProjectId,
  formatFirebaseAuthError,
  signInAdminWithEmail,
  signOutFirebase,
} from '../lib/tienda';
import { RecuperarClave } from './RecuperarClave';
import PasswordInput from './PasswordInput';

interface AdminAuthGateProps {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  onBackToStore: () => void;
}

export function AdminAuthGate({
  authReady,
  user,
  isAdmin,
  onBackToStore,
}: AdminAuthGateProps) {
  const [email, setEmail] = useState(ADMIN_BOOTSTRAP_EMAIL);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mapAuthError = (err: unknown): string => {
    const info = formatFirebaseAuthError(err);
    return info.message;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      await signInAdminWithEmail(email, password);
      setPassword('');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  if (!authReady) {
    return (
      <div className="bg-[#F5F5F5] min-h-screen flex items-center justify-center p-6">
        <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 text-xs font-display font-bold uppercase tracking-wider">
          Cargando sesión…
        </div>
      </div>
    );
  }

  // Usuario autenticado pero sin rol de administrador
  if (user && !isAdmin) {
    return (
      <div className="bg-[#F5F5F5] min-h-screen flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-md w-full bg-white border-[1.5px] border-black rounded-xl p-6 space-y-5">
          <div className="h-11 w-11 rounded-lg bg-[#ba1a1a] text-white flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold uppercase text-black">
              Acceso Restringido
            </h1>
            <p className="text-xs text-[#5E5E5E] mt-1.5 leading-relaxed">
              Iniciaste sesión como <strong className="text-black">{user.email}</strong>, pero esta cuenta no tiene permisos de administrador. Inicia sesión con{' '}
              <strong className="text-black">{ADMIN_EMAILS.join(' o ')}</strong>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => signOutFirebase()}
              className="flex-1 h-10 px-4 rounded-lg border border-black bg-[#1c1b1b] text-[#00FF00] font-display text-xs font-bold uppercase inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cambiar Cuenta</span>
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="h-10 px-4 rounded-lg border border-[#E5E5E5] bg-white text-black font-display text-xs font-bold uppercase cursor-pointer"
            >
              Volver a Tienda
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F5F5F5] min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-md w-full bg-white border-[1.5px] border-black rounded-xl overflow-hidden">
        <div className="bg-[#1c1b1b] text-white px-6 py-5 border-b border-black flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-[#00FF00] block">
              Panel · {firebaseProjectId}
            </span>
            <h1 className="font-display text-xl font-bold uppercase tracking-[-0.02em] mt-0.5">
              Acceso Panel Admin
            </h1>
          </div>
          <div className="h-10 w-10 rounded-lg bg-[#00FF00] text-black flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
        </div>

        <div className="p-6 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                Correo de Administrador
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alexxrealpee@gmail.com"
                className="w-full h-10 px-3 rounded-lg border border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                Contraseña
              </label>
              <PasswordInput
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresa tu contraseña"
                className="w-full h-10 px-3 rounded-lg border border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-lg border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Procesando...' : 'Ingresar al Panel'}
            </button>
          </form>

          {errorMsg && (
            <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded-lg p-3 text-xs text-[#ba1a1a] space-y-2">
              <p className="font-semibold">{errorMsg}</p>
            </div>
          )}

          <RecuperarClave emailInicial={email} tema="admin" />

          <button
            type="button"
            onClick={onBackToStore}
            className="w-full h-9 text-xs font-display font-bold uppercase text-[#5E5E5E] hover:text-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a la Tienda</span>
          </button>
        </div>
      </div>
    </div>
  );
}
