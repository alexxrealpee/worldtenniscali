import { useEffect, useState } from 'react';
import { Database, Loader2 } from 'lucide-react';
import type { ProgresoMigracion } from '../lib/migracionFirebase';

/** Panel del admin: copia única de los datos de Firebase a la base MySQL de Hostinger. */
export function MigracionMySQLPanel() {
  const [estado, setEstado] = useState<{ productos: number; pedidos: number; reservas: number; clientes: number; catalogo: boolean } | null>(null);
  const [error, setError] = useState('');
  const [progreso, setProgreso] = useState<ProgresoMigracion | null>(null);
  const [copiando, setCopiando] = useState(false);

  const cargarEstado = async () => {
    try {
      const { estadoMySQL } = await import('../lib/migracionFirebase');
      setEstado((await estadoMySQL()) ?? null);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  useEffect(() => {
    void cargarEstado();
  }, []);

  const copiar = async () => {
    if (!window.confirm('¿Copiar ahora productos, pedidos, reservas, clientes y ajustes de Firebase a MySQL? Si algo ya existe en MySQL se reemplaza con lo de Firebase.')) return;
    setCopiando(true);
    setError('');
    try {
      const { copiarFirebaseAMySQL } = await import('../lib/migracionFirebase');
      await copiarFirebaseAMySQL(setProgreso);
      await cargarEstado();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCopiando(false);
    }
  };

  return (
    <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 space-y-4">
      <div className="pb-3 border-b border-[#E5E5E5] flex items-start gap-3">
        <Database className="w-5 h-5 mt-0.5 text-black" />
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.04em] text-black">Base de datos MySQL (Hostinger)</h2>
          <p className="text-xs text-[#707070] mt-1">
            La tienda guarda productos, pedidos, reservas, clientes y ajustes en MySQL. Usa este botón una sola vez para
            traer lo que había en Firebase. El inicio de sesión con Google y las fotos siguen en Firebase.
          </p>
        </div>
      </div>
      {estado && (
        <p className="text-sm text-black">
          En MySQL ahora: <strong>{estado.productos}</strong> productos · <strong>{estado.pedidos}</strong> pedidos ·{' '}
          <strong>{estado.reservas}</strong> reservas · <strong>{estado.clientes}</strong> clientes · catálogo{' '}
          {estado.catalogo ? 'publicado' : 'sin publicar'}
        </p>
      )}
      {progreso && (
        <p className="text-sm text-[#707070]" aria-live="polite">
          {progreso.paso === 'Listo' ? 'Copia terminada: ' : `Copiando ${progreso.paso.toLowerCase()}… `}
          {progreso.hecho.productos} productos, {progreso.hecho.pedidos} pedidos, {progreso.hecho.reservas} reservas,{' '}
          {progreso.hecho.clientes} clientes, {progreso.hecho.ajustes} ajustes
          {progreso.omitidos > 0 ? ` (${progreso.omitidos} omitidos por datos incompletos)` : ''}.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="button"
        onClick={copiar}
        disabled={copiando}
        className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-black text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
      >
        {copiando && <Loader2 className="w-4 h-4 animate-spin" />}
        Copiar datos de Firebase a MySQL
      </button>
    </div>
  );
}
