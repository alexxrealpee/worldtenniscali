import { STORE_PUBLIC_URL } from '../config/meta';
import type { Sneaker } from '../types/store';
import { getProductImages } from './productImages';
import { withStorePromo } from './storePromo';

/** URL absoluta de una imagen (las rutas relativas se completan con el dominio de la tienda). */
function absoluteUrl(src: string): string {
  if (/^https?:\/\//i.test(src)) return src;
  return `${STORE_PUBLIC_URL}${src.startsWith('/') ? '' : '/'}${src}`;
}

function csvCell(value: string | number): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  return /[",;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Archivo CSV para el catálogo de Meta Commerce Manager (Facebook / Instagram Shopping).
 * Columnas oficiales: id, title, description, availability, condition, price, sale_price, link,
 * image_link, additional_image_link, brand.
 */
export function buildMetaCatalogCsv(products: Sneaker[]): string {
  const header = [
    'id',
    'title',
    'description',
    'availability',
    'condition',
    'price',
    'sale_price',
    'link',
    'image_link',
    'additional_image_link',
    'brand',
    'google_product_category',
  ];
  const rows = products
    .filter((p) => p.priceCop > 0)
    .map((raw) => {
      const p = withStorePromo(raw);
      const images = getProductImages(p).map(absoluteUrl);
      const inStock = p.sizes?.some((s) => s.inStock);
      const onSale = !!(p.originalPriceCop && p.originalPriceCop > p.priceCop);
      const description =
        (p.description || '').trim() ||
        `${p.name} ${p.colorway ? `(${p.colorway}) ` : ''}disponible en tallas EUR 36 a 44. Envío gratis contraentrega a toda Colombia.`;
      return [
        p.sku || p.id,
        p.name.slice(0, 150),
        description.slice(0, 5000),
        inStock ? 'in stock' : 'out of stock',
        'new',
        `${onSale ? p.originalPriceCop : p.priceCop} COP`,
        onSale ? `${p.priceCop} COP` : '',
        `${STORE_PUBLIC_URL}/?producto=${encodeURIComponent(p.id)}`,
        images[0] ?? '',
        images.slice(1).join(','),
        p.brand || 'WORLDTENNISCALI',
        'Apparel & Accessories > Shoes',
      ]
        .map(csvCell)
        .join(',');
    });
  return [header.join(','), ...rows].join('\n');
}

export function downloadMetaCatalogCsv(products: Sneaker[]): number {
  const csv = buildMetaCatalogCsv(products);
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `catalogo-meta-worldtenniscali-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return csv.split('\n').length - 1;
}
