import { useEffect, useRef, useState } from 'react';
import { ImageUp, Loader2 } from 'lucide-react';
import { api } from '../lib/apiDatos';

/**
 * Panel del admin: pasa a img.linnk.pro (Hostinger) las fotos y comprobantes que aún están en Firebase Storage
 * y cambia los enlaces en productos y pedidos. Va por tandas de 10; se puede pausar y continuar.
 */
export function MudanzaFotosPanel() {
  const [estado, setEstado] = useState<{ pendientes: number; mudadas: number } | null>(null);
  const [corriendo, setCorriendo] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const parar = useRef(false);

  const cargar = async () => {
    try {
      setEstado((await api<{ pendientes: number; mudadas: number }>('/admin/fotos/mudanza')).data);
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^permission-denied:\s*/, '') : String(e));
    }
  };
  useEffect(() => {
    void cargar();
  }, []);

  const mudar = async () => {
    setCorriendo(true);
    setError('');
    parar.current = false;
    let subidasTotal = 0;
    let sinAvance = 0;
    const fallos = new Set<string>();
    try {
      while (!parar.current) {
        const r = (
          await api<{ subidas: number; cambiados: number; fallidas: { url: string }[]; restantes: number }>('/admin/fotos/mudanza', {
            method: 'POST',
            body: { limite: 10 },
          })
        ).data;
        if (!r) break;
        subidasTotal += r.subidas;
        r.fallidas.forEach((f) => fallos.add(f.url));
        setEstado((e) => ({ pendientes: r.restantes, mudadas: (e?.mudadas ?? 0) + r.subidas }));
        setMensaje(`Fotos pasadas en esta sesión: ${subidasTotal}. Faltan ${r.restantes}.`);
        if (r.restantes === 0) break;
        // Si una tanda no avanza (fotos que ya no existen en Firebase), se detiene
        sinAvance = r.subidas === 0 && r.cambiados === 0 ? sinAvance + 1 : 0;
        if (sinAvance >= 2) break;
      }
      if (fallos.size) setMensaje((m) => `${m} ${fallos.size} foto(s) no se pudieron descargar de Firebase (quizá ya no existen).`);
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^permission-denied:\s*/, '') : String(e));
    } finally {
      setCorriendo(false);
    }
  };

  return (
    <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 space-y-4">
      <div className="pb-3 border-b border-[#E5E5E5] flex items-start gap-3">
        <ImageUp className="w-5 h-5 mt-0.5 text-black" />
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.04em] text-black">Fotos en Hostinger (img.linnk.pro)</h2>
          <p className="text-xs text-[#707070] mt-1">
            Las fotos nuevas y los comprobantes ya se guardan en img.linnk.pro. Este botón pasa allí las que aún estaban en
            Firebase y cambia los enlaces en productos y pedidos. Puedes cerrar la página y continuar después.
          </p>
        </div>
      </div>
      {estado && (
        <p className="text-sm text-black">
          Faltan por pasar: <strong>{estado.pendientes}</strong> · Ya pasadas: <strong>{estado.mudadas}</strong>
        </p>
      )}
      {mensaje && (
        <p className="text-sm text-[#707070]" aria-live="polite">
          {mensaje}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={mudar}
          disabled={corriendo || estado?.pendientes === 0}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-black text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
        >
          {corriendo && <Loader2 className="w-4 h-4 animate-spin" />}
          {estado?.pendientes === 0 ? 'Todas las fotos están en Hostinger' : 'Pasar fotos de Firebase a Hostinger'}
        </button>
        {corriendo && (
          <button
            type="button"
            onClick={() => (parar.current = true)}
            className="h-10 px-4 rounded-lg border border-black text-sm font-bold cursor-pointer"
          >
            Pausar
          </button>
        )}
      </div>
    </div>
  );
}
