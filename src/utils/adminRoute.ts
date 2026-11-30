/**
 * Ruta del panel guardada en la dirección (#admin/seccion?p=pagina&n=tamaño),
 * así al actualizar la página se queda en la misma sección y página.
 */
export const ADMIN_SECTIONS = ['resumen', 'productos', 'pedidos', 'reservas', 'imagenes', 'meta', 'configuracion'] as const;
export type AdminRouteSection = (typeof ADMIN_SECTIONS)[number];

export const INVENTORY_PAGE_SIZES = [5, 10, 20, 50] as const;

export interface AdminRoute {
  section: AdminRouteSection;
  page: number;
  size: number;
}

export function readAdminRoute(): AdminRoute | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw.startsWith('admin')) return null;
  const [path, qs = ''] = raw.split('?');
  const name = path.split('/')[1] || 'resumen';
  const section = (ADMIN_SECTIONS as readonly string[]).includes(name) ? (name as AdminRouteSection) : 'resumen';
  const params = new URLSearchParams(qs);
  const page = Math.max(1, Math.floor(Number(params.get('p')) || 1));
  const n = Number(params.get('n'));
  const size = (INVENTORY_PAGE_SIZES as readonly number[]).includes(n) ? n : INVENTORY_PAGE_SIZES[0];
  return { section, page, size };
}

export function writeAdminRoute(route: AdminRoute) {
  if (typeof window === 'undefined') return;
  let hash = `#admin/${route.section}`;
  if (route.section === 'productos') {
    const params = new URLSearchParams();
    if (route.page > 1) params.set('p', String(route.page));
    if (route.size !== INVENTORY_PAGE_SIZES[0]) params.set('n', String(route.size));
    const qs = params.toString();
    if (qs) hash += `?${qs}`;
  }
  if (window.location.hash !== hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search + hash);
  }
}
