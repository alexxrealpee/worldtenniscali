import { SizeAvailability, Sneaker, SneakerCategory, UsSize } from '../types/store';
import { SIZE_CONVERSION } from './formatters';
import { MAX_PRODUCT_IMAGES } from './productImages';

/** Columnas de la plantilla, en orden. Las marcadas con * son obligatorias. */
export const PRODUCT_CSV_COLUMNS = [
  'sku',
  'nombre',
  'marca',
  'edicion',
  'categoria',
  'genero',
  'precio',
  'precio_original',
  'descuento',
  'nuevo',
  'mas_vendido',
  'oferta',
  'foto1',
  'foto2',
  'foto3',
  'color',
  'etiqueta',
  'lanzamiento',
  'descripcion',
  'tallas',
] as const;

export const REQUIRED_CSV_COLUMNS = ['sku', 'nombre', 'precio'] as const;

const CATEGORIES: SneakerCategory[] = ['Drop Limitado', 'Running', 'Baloncesto', 'Trail', 'Archivo'];
const GENDERS: Sneaker['gender'][] = ['Hombre', 'Mujer', 'Unisex'];
const BADGES: NonNullable<Sneaker['badge']>[] = [
  'NUEVO DROP',
  'MÁS VENDIDO',
  'EXCLUSIVO',
  'SOLO 3 PARES',
  'ARCHIVO',
];
const US_SIZES = Object.keys(SIZE_CONVERSION) as UsSize[];

export interface ParsedProductRow {
  rowNumber: number;
  product: Sneaker | null;
  errors: string[];
  warnings: string[];
  isUpdate: boolean;
}

export interface ProductCsvResult {
  rows: ParsedProductRow[];
  valid: Sneaker[];
  missingColumns: string[];
}

const TEMPLATE_EXAMPLES: Record<string, string>[] = [
  {
    sku: 'WTC-001',
    nombre: 'Air Runner Neo',
    marca: 'WORLDTENNISCALI LAB',
    edicion: 'DROP 2026',
    categoria: 'Running',
    genero: 'Unisex',
    precio: '459900',
    precio_original: '',
    descuento: '',
    nuevo: 'si',
    mas_vendido: 'no',
    oferta: 'no',
    foto1: '/src/assets/images/sneaker_obsidian_runner_1795326726671.jpg',
    foto2: '/src/assets/images/sneaker_carbon_trainer_1795326726623.jpg',
    foto3: '',
    color: 'Negro / Volt',
    etiqueta: 'NUEVO DROP',
    lanzamiento: 'DIC 2026',
    descripcion: 'Tenis de running con amortiguación reactiva.',
    tallas: '38,39,40,41,42',
  },
  {
    sku: 'WTC-002',
    nombre: 'Court Classic Low',
    marca: 'WORLDTENNISCALI LAB',
    edicion: 'ARCHIVO',
    categoria: 'Archivo',
    genero: 'Hombre',
    precio: '389900',
    precio_original: '489900',
    descuento: '20',
    nuevo: 'no',
    mas_vendido: 'si',
    oferta: 'si',
    foto1: '/src/assets/images/sneaker_court_monolith_1795326726301.jpg',
    foto2: '',
    foto3: '',
    color: 'Blanco / Gris',
    etiqueta: 'MÁS VENDIDO',
    lanzamiento: 'NOV 2026',
    descripcion: 'Clásico de cancha en cuero.',
    tallas: '',
  },
];

function escapeCell(value: string, delimiter: string): string {
  if (value.includes(delimiter) || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Plantilla lista para abrir en Excel (separador ; y BOM para que respete tildes). */
export function buildProductCsvTemplate(): string {
  const delimiter = ';';
  const lines = [
    PRODUCT_CSV_COLUMNS.join(delimiter),
    ...TEMPLATE_EXAMPLES.map((row) =>
      PRODUCT_CSV_COLUMNS.map((col) => escapeCell(row[col] ?? '', delimiter)).join(delimiter)
    ),
  ];
  return '﻿' + lines.join('\r\n') + '\r\n';
}

function detectDelimiter(headerLine: string): string {
  const counts = [';', ',', '\t'].map((d) => ({ d, n: headerLine.split(d).length }));
  counts.sort((a, b) => b.n - a.n);
  return counts[0].n > 1 ? counts[0].d : ',';
}

/** Lector CSV con soporte de comillas, saltos de línea dentro de celdas y separador ; , o tabulador. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = detectDelimiter(firstLine);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function matchOption<T extends string>(value: string, options: readonly T[]): T | null {
  const key = normalizeKey(value);
  return options.find((o) => normalizeKey(o) === key) ?? null;
}

function parseBool(value: string): boolean | null {
  const key = normalizeKey(value);
  if (!key) return null;
  if (['si', 's', 'yes', 'y', 'true', '1', 'x'].includes(key)) return true;
  if (['no', 'n', 'false', '0'].includes(key)) return false;
  return null;
}

/** Acepta 459900, 459.900, $459.900, 459,900 (pesos sin decimales). */
function parsePrice(value: string): number | null {
  const digits = value.replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

export function slugifyProductId(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 120) || `producto-${Date.now()}`
  );
}

function buildSizes(value: string, warnings: string[]): SizeAvailability[] {
  const requested = value
    .split(/[,|/\s]+/)
    .map((s) => s.trim().replace(',', '.'))
    .filter(Boolean);
  const all = US_SIZES.map((us) => ({ size: us, colSize: SIZE_CONVERSION[us].eu }));
  if (requested.length === 0) {
    return all.map((s) => ({ ...s, inStock: true }));
  }
  const known = new Set(all.map((s) => s.colSize));
  const unknown = requested.filter((r) => !known.has(r));
  if (unknown.length > 0) {
    warnings.push(`Tallas no reconocidas ignoradas: ${unknown.join(', ')} (usa ${[...known].join(', ')})`);
  }
  const inStock = new Set(requested);
  return all.map((s) => ({ ...s, inStock: inStock.has(s.colSize) }));
}

/**
 * Convierte el texto del CSV en productos listos para guardar.
 * Si un SKU ya existe en el catálogo, la fila actualiza ese producto (mismo id).
 */
export function parseProductCsv(text: string, existing: Sneaker[]): ProductCsvResult {
  const table = parseCsv(text);
  if (table.length === 0) {
    return { rows: [], valid: [], missingColumns: [...REQUIRED_CSV_COLUMNS] };
  }

  const header = table[0].map(normalizeKey);
  const missingColumns = REQUIRED_CSV_COLUMNS.filter((c) => !header.includes(c));
  if (missingColumns.length > 0) {
    return { rows: [], valid: [], missingColumns };
  }

  const existingBySku = new Map(existing.map((p) => [p.sku.trim().toLowerCase(), p]));
  const seenSkus = new Set<string>();
  const seenIds = new Set<string>();
  const rows: ParsedProductRow[] = [];

  table.slice(1).forEach((cells, idx) => {
    const rowNumber = idx + 2; // fila 1 = encabezados
    const get = (col: string) => {
      const i = header.indexOf(col);
      return i >= 0 ? (cells[i] ?? '').trim() : '';
    };
    const errors: string[] = [];
    const warnings: string[] = [];

    const sku = get('sku').slice(0, 64);
    const name = get('nombre').slice(0, 160);
    const price = parsePrice(get('precio'));
    if (!sku) errors.push('Falta el SKU');
    if (!name) errors.push('Falta el nombre');
    if (price === null) errors.push('Precio inválido o vacío');

    const skuKey = sku.toLowerCase();
    if (sku && seenSkus.has(skuKey)) errors.push(`SKU ${sku} repetido en el archivo`);
    seenSkus.add(skuKey);

    const rawCategory = get('categoria');
    const category = rawCategory ? matchOption(rawCategory, CATEGORIES) : 'Drop Limitado';
    if (!category) errors.push(`Categoría "${rawCategory}" no válida (usa: ${CATEGORIES.join(', ')})`);

    const rawGender = get('genero');
    const gender = rawGender ? matchOption(rawGender, GENDERS) : 'Unisex';
    if (!gender) errors.push(`Género "${rawGender}" no válido (usa: ${GENDERS.join(', ')})`);

    const images = [get('foto1'), get('foto2'), get('foto3')]
      .filter(Boolean)
      .slice(0, MAX_PRODUCT_IMAGES);
    const previous = existingBySku.get(skuKey);
    if (images.length === 0 && !previous) {
      warnings.push('Sin foto: se usará una foto de estudio por defecto');
    }

    const isOffer = parseBool(get('oferta')) ?? false;
    const discount = parsePrice(get('descuento'));
    const originalPrice = parsePrice(get('precio_original'));

    const rawBadge = get('etiqueta');
    const badge = rawBadge ? matchOption(rawBadge, BADGES) : null;
    if (rawBadge && !badge) warnings.push(`Etiqueta "${rawBadge}" ignorada (usa: ${BADGES.join(', ')})`);

    const sizes = buildSizes(get('tallas'), warnings);

    if (errors.length > 0 || !category || !gender || price === null) {
      rows.push({ rowNumber, product: null, errors, warnings, isUpdate: Boolean(previous) });
      return;
    }

    const productId = previous?.id ?? slugifyProductId(sku);
    if (seenIds.has(productId)) {
      rows.push({
        rowNumber,
        product: null,
        errors: [`El SKU ${sku} choca con otro SKU del archivo (mismo identificador)`],
        warnings,
        isUpdate: Boolean(previous),
      });
      return;
    }
    seenIds.add(productId);

    const fallbackImage = '/src/assets/images/hero_sneaker_drop_1795326726653.jpg';
    const finalImages =
      images.length > 0 ? images : previous ? [previous.image, ...(previous.images ?? [])] : [fallbackImage];

    const product: Sneaker = {
      id: productId,
      sku,
      brand: get('marca') || previous?.brand || 'WORLDTENNISCALI',
      edition: get('edicion') || previous?.edition || 'DROP 2026',
      name,
      category,
      gender,
      isNew: parseBool(get('nuevo')) ?? false,
      isBestSeller: parseBool(get('mas_vendido')) ?? false,
      isOffer,
      priceCop: price,
      image: finalImages[0],
      images: Array.from(new Set(finalImages)).slice(0, MAX_PRODUCT_IMAGES),
      colorway: get('color') || previous?.colorway || '',
      releaseDate: get('lanzamiento') || previous?.releaseDate || 'NOV 2026',
      description: get('descripcion') || previous?.description || '',
      sizes,
      specs: previous?.specs ?? [],
      ...(badge ? { badge } : {}),
      ...(isOffer
        ? {
            discountPercent: Math.min(95, discount ?? 20),
            originalPriceCop: originalPrice ?? Math.round(price * 1.25),
          }
        : {}),
    };

    rows.push({ rowNumber, product, errors, warnings, isUpdate: Boolean(previous) });
  });

  return {
    rows,
    valid: rows.flatMap((r) => (r.product ? [r.product] : [])),
    missingColumns: [],
  };
}
