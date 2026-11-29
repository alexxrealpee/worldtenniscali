export type SneakerCategory = 'Drop Limitado' | 'Running' | 'Baloncesto' | 'Trail' | 'Archivo';

export type GenderFilter = 'Todos' | 'Hombre' | 'Mujer' | 'Unisex';

/** Clave de talla, p. ej. 'EUR 41' (pedidos antiguos pueden tener 'US 9'). */
export type UsSize = string;

export interface SizeAvailability {
  size: UsSize;
  colSize: string;
  inStock: boolean;
}

export interface SneakerSpec {
  label: string;
  value: string;
}

export interface Sneaker {
  id: string;
  sku: string;
  brand: string;
  edition: string;
  name: string;
  category: SneakerCategory;
  gender: 'Hombre' | 'Mujer' | 'Unisex';
  isNew?: boolean;
  isBestSeller?: boolean;
  isOffer?: boolean;
  discountPercent?: number;
  originalPriceCop?: number;
  priceCop: number;
  image: string;
  /** Hasta 3 fotos; images[0] coincide con `image` (foto principal). */
  images?: string[];
  /** Miniatura liviana (480 px) para tarjetas del catálogo. */
  thumbnail?: string;
  colorway: string;
  badge?: 'NUEVO DROP' | 'MÁS VENDIDO' | 'EXCLUSIVO' | 'SOLO 3 PARES' | 'ARCHIVO';
  releaseDate: string;
  description: string;
  sizes: SizeAvailability[];
  specs: SneakerSpec[];
}

export interface CartItem {
  sneaker: Sneaker;
  size: UsSize;
  quantity: number;
}

export type DeliveryMethod = 'cali-same-day' | 'national-express' | 'granada-pickup';

export type PaymentMethod = 'transferencia' | 'efecty' | 'contraentrega' | 'addi' | 'nequi-pse' | 'card';

export type OrderStatus =
  | 'Pendiente — Verificando Pago'
  | 'Pendiente — Esperando aprobación Addi'
  | 'Confirmado — Pago Addi aprobado'
  | 'Confirmado — Preparando Despacho'
  | 'Confirmado — Pago Contraentrega'
  | 'Empacando en Bodega'
  | 'En Ruta Nacional'
  | 'Listo para Recoger en Granada'
  | 'Entregado'
  | 'Cancelado';

export interface Order {
  id: string;
  userId?: string;
  createdAt: string;
  /** Momento exacto de creación (ms). Permite ordenar y paginar los pedidos. */
  createdTs?: number;
  customerName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  items: {
    id: string;
    name: string;
    brand: string;
    size: UsSize;
    quantity: number;
    unitPriceCop: number;
    image: string;
  }[];
  subtotalCop: number;
  discountCop: number;
  shippingCop: number;
  totalCop: number;
  status: OrderStatus | string;
  /** Foto del comprobante de pago (Firebase Storage), subida por el cliente. */
  paymentProofUrl?: string;
  paymentProofAt?: string;
}

export type ReservationStatus = 'Pendiente' | 'Confirmada' | 'Asistió' | 'Cancelada';

export interface DropReservation {
  id: string;
  userId?: string;
  createdAt: string;
  fullName: string;
  email: string;
  phone: string;
  preferredSize: UsSize;
  visitType: 'Sorteo de Drop' | 'Prueba Privada en Tienda';
  dateSlot: string;
  status?: ReservationStatus;
}

export interface CustomerProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  preferredColSize?: string;
  role: 'customer';
  createdAt: string;
  updatedAt?: string;
}

export interface StoreSettings {
  freeShippingThresholdCop: number;
  promoCode: string;
  promoDiscountPercent: number;
  topAnnouncement: string;
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc';
