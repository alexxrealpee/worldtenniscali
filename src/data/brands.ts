/**
 * Marcas que se muestran en "Tus marcas favoritas".
 * `keywords`: textos que identifican la marca en la marca o el nombre del producto.
 * `slug`: nombre del archivo de logo. Guarda el logo como public/brands/<slug>.png
 * (o .svg) y aparece solo en la página de inicio. Si no existe, se muestra el texto.
 */
export interface BrandEntry {
  name: string;
  wordmark: string;
  keywords: string[];
  slug: string;
}

export const FAVORITE_BRANDS: BrandEntry[] = [
  { name: 'Nike', slug: 'nike', wordmark: 'NIKE', keywords: ['nike'] },
  { name: 'Adidas', slug: 'adidas', wordmark: 'ADIDAS', keywords: ['adidas'] },
  { name: 'NB', slug: 'new-balance', wordmark: 'NB', keywords: ['new balance'] },
  { name: 'Jordan', slug: 'jordan', wordmark: 'JORDAN', keywords: ['jordan'] },
  { name: 'On cloud', slug: 'on', wordmark: 'ON', keywords: ['on running', 'on cloud', 'cloudmonster', 'cloudnova', 'cloudtilt'] },
  { name: 'Bape', slug: 'bape', wordmark: 'BAPE', keywords: ['bape', 'a bathing ape'] },
  { name: 'Puma', slug: 'puma', wordmark: 'PUMA', keywords: ['puma'] },
  { name: 'Asics', slug: 'asics', wordmark: 'ASICS', keywords: ['asics'] },
  { name: 'Vans', slug: 'vans', wordmark: 'VANS', keywords: ['vans'] },
  { name: 'Salomon', slug: 'salomon', wordmark: 'SALOMON', keywords: ['salomon'] },
  { name: 'D&G', slug: 'dolce-gabbana', wordmark: 'D&G', keywords: ['dolce', 'd&g'] },
  { name: 'LV', slug: 'louis-vuitton', wordmark: 'LV', keywords: ['louis vuitton', 'lv trainer'] },
  { name: 'Off-White', slug: 'off-white', wordmark: 'OFF-WHITE', keywords: ['off-white', 'off white'] },
  { name: 'Hugo boss', slug: 'hugo-boss', wordmark: 'BOSS', keywords: ['hugo boss', 'boss'] },
  { name: 'Golden Goose', slug: 'golden-goose', wordmark: 'GOLDEN GOOSE', keywords: ['golden goose', 'ggdb'] },
  { name: 'Versace', slug: 'versace', wordmark: 'VERSACE', keywords: ['versace'] },
  { name: 'UGG', slug: 'ugg', wordmark: 'UGG', keywords: ['ugg'] },
];

export function matchesBrand(product: { brand: string; name: string }, brand: Pick<BrandEntry, 'keywords'>): boolean {
  const text = `${product.brand} ${product.name}`.toLowerCase();
  return brand.keywords.some((k) => text.includes(k));
}
