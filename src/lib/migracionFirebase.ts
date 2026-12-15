// Copia única de Firebase (Firestore) a MySQL. La hace el administrador desde el panel:
// su navegador lee Firestore con su propia sesión y envía los datos al servidor por partes.
// Se carga solo al tocar el botón, así la tienda no descarga Firestore.
import { collection, doc, getDoc, getDocs, getFirestore } from 'firebase/firestore';
import { firebaseApp } from './firebase';
import { api } from './apiDatos';

export type TipoMigracion = 'productos' | 'pedidos' | 'reservas' | 'clientes' | 'ajustes';
export interface ProgresoMigracion {
  paso: string;
  hecho: Record<TipoMigracion, number>;
  omitidos: number;
}

async function enviar(tipo: TipoMigracion, items: unknown[], alAvanzar: (n: number, omit: number) => void) {
  for (let i = 0; i < items.length; i += 200) {
    const parte = items.slice(i, i + 200);
    const r = await api<{ guardados: number; omitidos: number }>('/admin/migracion', {
      method: 'POST',
      body: { tipo, items: parte },
    });
    alAvanzar(r.data?.guardados ?? 0, r.data?.omitidos ?? 0);
  }
}

export async function copiarFirebaseAMySQL(onProgreso: (p: ProgresoMigracion) => void): Promise<ProgresoMigracion> {
  const fs = getFirestore(firebaseApp);
  const prog: ProgresoMigracion = { paso: '', hecho: { productos: 0, pedidos: 0, reservas: 0, clientes: 0, ajustes: 0 }, omitidos: 0 };
  const avisar = (paso: string) => onProgreso({ ...prog, paso, hecho: { ...prog.hecho } });
  const sumar = (tipo: TipoMigracion) => (n: number, omit: number) => {
    prog.hecho[tipo] += n;
    prog.omitidos += omit;
    avisar(prog.paso);
  };
  const leer = async (nombre: string) => (await getDocs(collection(fs, nombre))).docs.map((d) => ({ ...d.data(), id: d.data().id ?? d.id }));

  prog.paso = 'Productos';
  avisar(prog.paso);
  await enviar('productos', await leer('products'), sumar('productos'));

  prog.paso = 'Pedidos';
  avisar(prog.paso);
  await enviar('pedidos', await leer('orders'), sumar('pedidos'));

  prog.paso = 'Reservas';
  avisar(prog.paso);
  await enviar('reservas', await leer('reservations'), sumar('reservas'));

  prog.paso = 'Clientes';
  avisar(prog.paso);
  const clientes = (await getDocs(collection(fs, 'customers'))).docs.map((d) => ({ ...d.data(), uid: d.data().uid ?? d.id }));
  await enviar('clientes', clientes, sumar('clientes'));

  prog.paso = 'Ajustes y catálogo';
  avisar(prog.paso);
  const ajustes: { clave: string; valor: unknown }[] = [];
  const tienda = await getDoc(doc(fs, 'settings', 'store'));
  if (tienda.exists()) ajustes.push({ clave: 'tienda', valor: tienda.data() });
  const meta = await getDoc(doc(fs, 'integrations', 'meta'));
  if (meta.exists()) ajustes.push({ clave: 'meta', valor: meta.data() });
  // Catálogo publicado (lo que ve la tienda), en el mismo orden
  const cMeta = await getDoc(doc(fs, 'catalog', 'meta'));
  if (cMeta.exists()) {
    const m = cMeta.data() as { parts?: number; hashes?: string[]; updatedAt?: string };
    const productos: unknown[] = [];
    for (let i = 0; i < (m.parts ?? 0); i++) {
      const parte = await getDoc(doc(fs, 'catalog', `part-${i}`));
      if (parte.exists()) productos.push(...((parte.data().products as unknown[]) ?? []));
    }
    ajustes.push({ clave: 'catalogo', valor: { products: productos, hash: '', updatedAt: m.updatedAt ?? new Date().toISOString() } });
  }
  await enviar('ajustes', ajustes, sumar('ajustes'));

  prog.paso = 'Listo';
  avisar(prog.paso);
  return prog;
}

export async function estadoMySQL() {
  return (
    await api<{ productos: number; pedidos: number; reservas: number; clientes: number; catalogo: boolean }>(
      '/admin/migracion/estado'
    )
  ).data;
}
