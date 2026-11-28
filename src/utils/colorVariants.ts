import { Sneaker } from '../types/store';

/** Nombre del modelo sin el color entre paréntesis: "Chuck Taylor (Negro)" → "chuck taylor". */
function modelKey(s: Sneaker): string {
  return `${s.brand}|${s.name.replace(/\s*\([^)]*\)\s*$/, '')}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Color visible del producto: su colorway, o el color entre paréntesis del nombre. */
export function colorLabelOf(s: Sneaker): string {
  if (s.colorway?.trim()) return s.colorway.trim();
  const m = s.name.match(/\(([^)]+)\)\s*$/);
  return m ? m[1].trim() : '';
}

/**
 * Otros colores del mismo modelo (misma marca y mismo nombre sin el color).
 * Incluye el producto actual; ordenados con el actual primero.
 */
export function findColorVariants(current: Sneaker, all: Sneaker[]): Sneaker[] {
  const key = modelKey(current);
  const variants = all.filter((p) => p.id !== current.id && modelKey(p) === key);
  return [current, ...variants];
}
