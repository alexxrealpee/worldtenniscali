import {
  KeyRound,
  LogOut,
  MailCheck,
  MapPin,
  Pencil,
  Save,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import {
  firebaseProjectId,
  formatFirebaseAuthError,
  registerCustomerWithEmail,
  sendAdminVerificationEmail,
  signInCustomerWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
} from '../lib/firebase';
import { CustomerProfile } from '../types/store';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CustomerAccountCardProps {
  authReady: boolean;
  firebaseUser: User | null;
  isAdminUser?: boolean;
  profile: CustomerProfile | null;
  onProfileSaved: (profile: CustomerProfile) => void;
  onAccountToast: (message: string) => void;
}

const COLOMBIA_CITIES = [
  'Cali',
  'Bogotá',
  'Medellín',
  'Barranquilla',
  'Cartagena',
  'Pereira',
  'Bucaramanga',
];

const COL_SIZES = ['37', '38', '39', '40', '41', '42', '43', '44'];

export function CustomerAccountCard({
  authReady,
  firebaseUser,
  isAdminUser = false,
  profile,
  onProfileSaved,
  onAccountToast,
}: CustomerAccountCardProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [setupHostHelp, setSetupHostHelp] = useState<string | null>(null);

  // Campos de acceso / registro
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Cali');
  const [address, setAddress] = useState('');
  const [preferredColSize, setPreferredColSize] = useState('41');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Campos de edición de perfil
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('Cali');
  const [editAddress, setEditAddress] = useState('');
  const [editSize, setEditSize] = useState('41');

  useEffect(() => {
    if (profile) {
      setEditName(profile.fullName);
      setEditPhone(profile.phone || '');
      setEditCity(profile.city || 'Cali');
      setEditAddress(profile.address || '');
      setEditSize(profile.preferredColSize || '41');
    }
  }, [profile]);

  const handleAuthFailure = (err: unknown) => {
    const info = formatFirebaseAuthError(err);
    setErrorMsg(info.message);
    setSetupHostHelp(info.needsConsoleSetup ? info.currentHost : null);
  };

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSetupHostHelp(null);

    if (mode === 'register') {
      if (!fullName.trim() || !email.trim() || !password) return;
      if (password !== confirmPassword) {
        setErrorMsg('Las contraseñas no coinciden.');
        return;
      }
      setLoading(true);
      try {
        const res = await registerCustomerWithEmail({
          fullName,
          email,
          password,
          phone,
          city,
          address,
          preferredColSize,
        });
        onProfileSaved(res.profile);
        onAccountToast(`¡Bienvenido, ${res.profile.fullName}! Cuenta creada`);
        setPassword('');
        setConfirmPassword('');
      } catch (err) {
        handleAuthFailure(err);
      } finally {
        setLoading(false);
      }
    } else {
      if (!email.trim() || !password) return;
      setLoading(true);
      try {
        await signInCustomerWithEmail(email, password);
        onAccountToast('Sesión de cliente iniciada');
        setPassword('');
      } catch (err) {
        handleAuthFailure(err);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleGoogleAccess = async () => {
    setLoading(true);
    setErrorMsg(null);
    setSetupHostHelp(null);
    try {
      await signInWithGooglePopup();
      onAccountToast('Conectado con Google');
    } catch (err) {
      handleAuthFailure(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfileEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !editName.trim()) return;
    setLoading(true);
    const updated: CustomerProfile = {
      uid: firebaseUser.uid,
      fullName: editName.trim(),
      email: profile?.email || firebaseUser.email || '',
      phone: editPhone.trim(),
      city: editCity,
      address: editAddress.trim(),
      preferredColSize: editSize,
      role: 'customer',
      createdAt: profile?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    try {
      onProfileSaved(updated);
      setEditing(false);
      onAccountToast('Datos de tu cuenta actualizados');
    } finally {
      setLoading(false);
    }
  };

  if (!authReady) {
    return (
      <div className="border-[1.5px] border-black rounded-lg bg-[#F5F5F5] p-6 mb-8 text-xs font-display font-bold uppercase tracking-wider">
        Verificando estado de tu cuenta...
      </div>
    );
  }

  // Vista de Cliente Autenticado
  if (firebaseUser) {
    const activeName =
      profile?.fullName || firebaseUser.displayName || 'Cliente WORLDTENNISCALI';
    const activeEmail = profile?.email || firebaseUser.email || '';

    return (
      <section className="border-[1.5px] border-black rounded-lg bg-white overflow-hidden mb-8">
        <div className="bg-[#1c1b1b] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-black">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#00FF00] text-black font-display font-bold text-sm flex items-center justify-center border border-black shrink-0">
              {activeName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-base font-bold uppercase tracking-[-0.01em]">
                  {activeName}
                </span>
                <span className="bg-[#00FF00] text-black font-display text-[9px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded inline-flex items-center gap-1">
                  <UserCheck className="w-3 h-3" />
                  <span>{isAdminUser ? 'Administrador de Tienda' : 'Cuenta Cliente'}</span>
                </span>
              </div>
              <p className="text-xs text-white/70 font-mono">{activeEmail}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!firebaseUser.emailVerified && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await sendAdminVerificationEmail(firebaseUser);
                    onAccountToast('Correo de verificación enviado');
                  } catch {
                    onAccountToast('No se pudo enviar el correo ahora');
                  }
                }}
                className="h-9 px-3 rounded border border-[#00FF00]/60 text-[#00FF00] font-display text-[10px] font-bold uppercase tracking-wider hover:bg-[#00FF00] hover:text-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MailCheck className="w-3.5 h-3.5" />
                <span>Verificar Correo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setEditing((prev) => !prev)}
              className="h-9 px-3 rounded border border-white/30 bg-white/10 text-white font-display text-[10px] font-bold uppercase tracking-wider hover:bg-[#00FF00] hover:text-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              {editing ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              <span>{editing ? 'Cancelar' : 'Editar Perfil'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void signOutFirebase();
                onAccountToast('Sesión cerrada');
              }}
              className="h-9 px-3 rounded border border-white/30 bg-black text-white font-display text-[10px] font-bold uppercase tracking-wider hover:bg-[#ba1a1a] hover:border-[#ba1a1a] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>

        {editing ? (
          <form onSubmit={handleSaveProfileEdits} className="p-5 bg-[#F5F5F5] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  Nombre Completo
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm"
                />
              </div>
              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  Celular / WhatsApp
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+57 310 000 0000"
                  className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm"
                />
              </div>
              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  Talla Habitual (COL)
                </label>
                <select
                  value={editSize}
                  onChange={(e) => setEditSize(e.target.value)}
                  className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm font-medium"
                >
                  {COL_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      COL {sz}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  Ciudad de Envío
                </label>
                <select
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm font-medium"
                >
                  {COLOMBIA_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  Dirección Principal de Entrega
                </label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="Cra 34 #5-20, Barrio Granada"
                  className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="h-10 px-5 rounded border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-wider hover:bg-black hover:text-[#00FF00] inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Guardar Datos de Envío</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs bg-[#F5F5F5]">
            <div className="bg-white border border-[#E5E5E5] rounded p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] block mb-1">
                Contacto WhatsApp
              </span>
              <span className="font-semibold text-black">
                {profile?.phone || 'Sin registrar (Edita tu perfil)'}
              </span>
            </div>
            <div className="bg-white border border-[#E5E5E5] rounded p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] flex items-center gap-1 mb-1">
                <MapPin className="w-3 h-3" />
                Dirección Guardada
              </span>
              <span className="font-semibold text-black">
                {profile?.address
                  ? `${profile.city} · ${profile.address}`
                  : `${profile?.city || 'Cali'} · Completa tu dirección para envíos rápidos`}
              </span>
            </div>
            <div className="bg-white border border-[#E5E5E5] rounded p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707070] block mb-1">
                Talla Preferida
              </span>
              <span className="font-mono font-bold text-black">
                COL {profile?.preferredColSize || '41'}
              </span>
            </div>
          </div>
        )}
      </section>
    );
  }

  // Vista para Visitantes (Crear Cuenta de Cliente o Iniciar Sesión)
  return (
    <section className="border-[1.5px] border-black rounded-lg bg-white overflow-hidden mb-8">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Columna izquierda de beneficios */}
        <div className="lg:col-span-5 bg-[#1c1b1b] text-white p-6 sm:p-8 flex flex-col justify-between gap-6 border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] border-black">
          <div className="space-y-3">
            <span className="inline-block bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase tracking-[0.1em] px-2.5 py-1 rounded">
              CLUB WORLDTENNISCALI
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.02em] leading-[1.08]">
              {mode === 'login' ? 'Inicia Sesión en Tu Cuenta' : 'Crea Tu Cuenta de Cliente'}
            </h2>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {mode === 'login'
                ? 'Accede con tu cuenta para consultar tus pedidos, reservas en Tienda Granada y autocompletar tus envíos en toda Colombia.'
                : 'Regístrate gratis para guardar tus datos de entrega en Colombia, hacer seguimiento de tus pedidos en tiempo real y acceder a sorteos en Tienda Granada.'}
            </p>
          </div>

          <ul className="space-y-2.5 text-xs text-white/90">
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#00FF00] shrink-0" />
              <span>Autocompletado rápido en envíos y pagos Nequi / PSE</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#00FF00] shrink-0" />
              <span>Historial sincronizado de compras y pases VIP</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#00FF00] shrink-0" />
              <span>Guarda tu talla colombiana (COL) habitual</span>
            </li>
          </ul>
        </div>

        {/* Columna derecha de formulario */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
          {/* Acceso rápido con Google */}
          <div className="space-y-3">
            <GoogleSignInButton
              label="Acceder con Google"
              loading={loading}
              onClick={handleGoogleAccess}
            />
            <div className="relative flex items-center justify-center">
              <div className="border-t border-[#E5E5E5] w-full" />
              <span className="bg-white px-3 text-[10px] font-bold uppercase tracking-wider text-[#707070] shrink-0">
                O con correo y contraseña
              </span>
              <div className="border-t border-[#E5E5E5] w-full" />
            </div>
          </div>

          {/* Pestañas: Iniciar Sesión primero (izquierda) por ser la acción principal */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F5F5F5] rounded-lg border border-[#E5E5E5]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setSetupHostHelp(null);
              }}
              className={`h-10 rounded-md font-display text-xs font-bold uppercase tracking-[0.04em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                mode === 'login'
                  ? 'bg-black text-[#00FF00]'
                  : 'text-[#5E5E5E] hover:text-black'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>Iniciar Sesión</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
                setSetupHostHelp(null);
              }}
              className={`h-10 rounded-md font-display text-xs font-bold uppercase tracking-[0.04em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                mode === 'register'
                  ? 'bg-black text-[#00FF00]'
                  : 'text-[#5E5E5E] hover:text-black'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Crear Cuenta</span>
            </button>
          </div>

          <form onSubmit={handleSubmitAuth} className="space-y-3.5 text-xs">
            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                      Nombre Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Camila Restrepo"
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                      Celular / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+57 315 000 0000"
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                      Ciudad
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
                    <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                      Talla COL
                    </label>
                    <select
                      value={preferredColSize}
                      onChange={(e) => setPreferredColSize(e.target.value)}
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm font-medium focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    >
                      {COL_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          COL {sz}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                      Dirección (Opcional)
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Cra 34 #5-20"
                      className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                Correo Electrónico *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cliente@correo.co"
                className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
              />
            </div>

            <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
              <div>
                <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                  Contraseña *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] text-black mb-1">
                    Confirmar Contraseña *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite tu contraseña"
                    className="w-full h-10 px-3 rounded border-[1.5px] border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                  />
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-3 text-xs text-[#ba1a1a] font-medium space-y-1.5">
                <p>{errorMsg}</p>
                {setupHostHelp && (
                  <p className="text-[11px] text-black">
                    Firebase Console → <strong>{firebaseProjectId}</strong> → Authentication → Sign-in method (Google) y Settings → Authorized domains → agrega{' '}
                    <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#E5E5E5]">
                      {setupHostHelp}
                    </code>
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded border-[1.5px] border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer disabled:opacity-50"
            >
              {loading
                ? 'Procesando...'
                : mode === 'register'
                  ? 'Crear Mi Cuenta de Cliente'
                  : 'Ingresar a Mi Cuenta'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
