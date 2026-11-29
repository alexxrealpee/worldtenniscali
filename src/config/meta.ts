/**
 * Meta Business (Facebook / Instagram).
 * Pega aquí el ID del Pixel (Administrador de eventos → Orígenes de datos → tu Pixel).
 * También se puede definir con la variable VITE_META_PIXEL_ID en el archivo .env.
 */
export const META_PIXEL_ID: string = (import.meta.env?.VITE_META_PIXEL_ID as string | undefined) || '';

/** Dominio público de la tienda (para enlaces del catálogo de Meta). */
export const STORE_PUBLIC_URL = 'https://worldtenniscali.com';
