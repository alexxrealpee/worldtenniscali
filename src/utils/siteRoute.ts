import { FAVORITE_BRANDS, BrandEntry } from '../data/brands';

/**
 * Direcciones de cada sección de la tienda, para que al actualizar (F5) o compartir
 * el enlace se abra la misma página:
 *   /                     inicio
 *   /#hombre, /#mujer, /#nuevos, /#ofertas, /#colecciones   catálogo
 *   /#marca/nike          catálogo de una marca
 *   /?producto=ID         producto
 *   /#pedidos             mis pedidos
 *   /#admin/seccion       panel de administración
 */
export const CATALOG_NAVS = ['hombre', 'mujer', 'nuevos', 'ofertas', 'colecciones'] as const;
export type CatalogNav = (typeof CATALOG_NAVS)[number];

export type SiteRoute =
  | { page: 'inicio' }
  | { page: 'producto'; productId: string }
  | { page: 'catalogo'; nav: CatalogNav }
  | { page: 'marca'; brand: BrandEntry }
  | { page: 'pedidos' }
  | { page: 'admin' };

export function readSiteRoute(): SiteRoute {
  if (typeof window === 'undefined') return { page: 'inicio' };
  const productId = new URLSearchParams(window.location.search).get('producto');
  if (productId) return { page: 'producto', productId };
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('admin') || window.location.pathname === '/admin') return { page: 'admin' };
  if (hash === 'pedidos') return { page: 'pedidos' };
  if ((CATALOG_NAVS as readonly string[]).includes(hash)) return { page: 'catalogo', nav: hash as CatalogNav };
  if (hash.startsWith('marca/')) {
    const slug = decodeURIComponent(hash.slice(6));
    const brand = FAVORITE_BRANDS.find((b) => b.slug === slug);
    if (brand) return { page: 'marca', brand };
  }
  return { page: 'inicio' };
}

export function isCatalogNav(nav: string): nav is CatalogNav {
  return (CATALOG_NAVS as readonly string[]).includes(nav);
}
