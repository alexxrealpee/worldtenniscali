import { ArrowLeft, KeyRound, Lock, LogOut, ShieldAlert, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  firebaseProjectId,
  formatFirebaseAuthError,
  registerAdminWithEmail,
  signInAdminWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
} from '../lib/firebase';
import { GoogleSignInButton } from './GoogleSignInButton';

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
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(ADMIN_BOOTSTRAP_EMAIL);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [providerHelpNeeded, setProviderHelpNeeded] = useState(false);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);

  const mapAuthError = (err: unknown): string => {
    const info = formatFirebaseAuthError(err);
    setProviderHelpNeeded(info.needsConsoleSetup);
    setUnauthorizedHost(info.needsConsoleSetup ? info.currentHost : null);
    return info.message;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setErrorMsg(null);
    setProviderHelpNeeded(false);

    try {
      if (mode === 'login') {
        await signInAdminWithEmail(email, password);
      } else {
        await registerAdminWithEmail(email, password);
      }
      setPassword('');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    setProviderHelpNeeded(false);
    try {
      await signInWithGooglePopup();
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
          Conectando con Firebase ({firebaseProjectId})...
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
              <strong className="text-black">{ADMIN_BOOTSTRAP_EMAIL}</strong>.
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
              Firebase · {firebaseProjectId}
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
          {/* Selector de pestañas Iniciar Sesión / Crear Cuenta */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F5F5F5] rounded-lg border border-[#E5E5E5]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`h-9 rounded-md font-display text-[11px] font-bold uppercase tracking-[0.04em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'login' ? 'bg-black text-[#00FF00]' : 'text-[#5E5E5E] hover:text-black'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Iniciar Sesión</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
              }}
              className={`h-9 rounded-md font-display text-[11px] font-bold uppercase tracking-[0.04em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'register' ? 'bg-black text-[#00FF00]' : 'text-[#5E5E5E] hover:text-black'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Crear Cuenta Admin</span>
            </button>
          </div>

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
              <input
                type="password"
                required
                minLength={6}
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
              {loading
                ? 'Procesando...'
                : mode === 'login'
                  ? 'Ingresar al Panel'
                  : 'Crear Cuenta en Firebase Auth'}
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-[#E5E5E5] w-full" />
            <span className="bg-white px-3 text-[10px] font-bold uppercase tracking-wider text-[#707070] shrink-0">
              O accede con Google
            </span>
            <div className="border-t border-[#E5E5E5] w-full" />
          </div>

          <GoogleSignInButton
            label={`Continuar con Google (${ADMIN_BOOTSTRAP_EMAIL})`}
            loading={loading}
            onClick={handleGoogleLogin}
          />

          {errorMsg && (
            <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded-lg p-3 text-xs text-[#ba1a1a] space-y-2">
              <p className="font-semibold">{errorMsg}</p>
              {providerHelpNeeded && (
                <ol className="list-decimal list-inside text-[11px] text-black space-y-1">
                  <li>
                    Abre <strong>Firebase Console → {firebaseProjectId}</strong>.
                  </li>
                  <li>
                    Ve a <strong>Authentication → Sign-in method</strong> y habilita <strong>Correo/contraseña</strong> y <strong>Google</strong>.
                  </li>
                  {unauthorizedHost && (
                    <li>
                      En <strong>Authentication → Settings → Authorized domains</strong> agrega:{' '}
                      <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#E5E5E5]">
                        {unauthorizedHost}
                      </code>
                    </li>
                  )}
                </ol>
              )}
            </div>
          )}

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
