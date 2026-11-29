import { OrderShippingDialog } from './OrderShippingDialog';
import { MetaIntegrationPanel } from './MetaIntegrationPanel';
import { PRODUCT_LIMIT, PRODUCT_LIMIT_MESSAGE } from '../config/limits';
import { INVENTORY_PAGE_SIZES, readAdminRoute, writeAdminRoute } from '../utils/adminRoute';
import { ADDI_FINAL_FAIL, AddiStatus, fetchAddiStatus } from '../lib/addi';
import { enableSizesForGender } from '../utils/sizes';
import { downloadMetaCatalogCsv } from '../utils/metaCatalog';
import { defaultSizeCurve } from '../utils/sizes';
import { PAYMENT_METHOD_LABELS, needsPaymentProof } from '../data/payments';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  Check,
  CloudUpload,
  Copy,
  ExternalLink,
  HardDrive,
  ImageDown,
  ImagePlus,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Mail,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Download,
  Ruler,
  Truck,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import firestoreRulesText from '../../firestore.rules?raw';
import storageRulesText from '../../storage.rules?raw';
import {
  deleteStoredProductImage,
  firebaseStorageBucketUrl,
  formatFileSize,
  ImageCompressionStats,
  listStoredProductImages,
  OrderStats,
  StoredMediaItem,
  uploadProductImageToStorage,
  uploadProductThumbnail,
} from '../lib/firebase';
import {
  DeliveryMethod,
  DropReservation,
  Order,
  OrderStatus,
  PaymentMethod,
  ReservationStatus,
  SizeAvailability,
  Sneaker,
  SneakerCategory,
  StoreSettings,
  UsSize,
} from '../types/store';
import { formatCOP, formatCOPNumber, SIZE_CONVERSION } from '../utils/formatters';
import { getProductImages, MAX_PRODUCT_IMAGES, setProductImageSlot, getProductThumb } from '../utils/productImages';
import { ImageOptimizerDialog } from './ImageOptimizerDialog';
import { ProductImportDialog } from './ProductImportDialog';
import { ResilientImage } from './ResilientImage';

export type AdminSection = 'resumen' | 'productos' | 'pedidos' | 'reservas' | 'meta' | 'configuracion';

interface AdminPanelViewProps {
  products: Sneaker[];
  orders: Order[];
  /** Hay pedidos más antiguos sin cargar (se cargan por páginas para ahorrar lecturas). */
  ordersHasMore?: boolean;
  ordersLoadingMore?: boolean;
  onLoadMoreOrders?: () => void;
  /** Totales de todos los pedidos calculados en el servidor. */
  orderStats?: OrderStats | null;
  reservations: DropReservation[];
  settings: StoreSettings;
  adminEmail: string;
  emailVerified: boolean;
  firebaseProjectId: string;
  firestoreSyncError: string | null;
  cloudProductIds?: Set<string>;
  missingPageProductsCount?: number;
  onAddMissingPageProductsToCloud?: () => void;
  onImportProducts?: (
    products: Sneaker[],
    onProgress?: (saved: number, total: number) => void
  ) => Promise<void>;
  onReloadAllProducts?: () => Promise<void>;
  onBulkSaveProducts?: (
    products: Sneaker[],
    onProgress?: (saved: number, total: number) => void
  ) => Promise<void>;
  /** Habilita las tallas según la categoría (Dama 36–39, Hombre 40–44, Unisex 36–44). */
  onBulkEnableSizesByGender?: (onProgress?: (saved: number, total: number) => void) => Promise<number>;
  onRetryFirestoreSync?: () => void;
  onSendVerification: () => void;
  onSyncCatalogToCloud: () => void;
  onSignOut: () => void;
  onSaveProduct: (product: Sneaker, isNew: boolean) => void;
  onDeleteProduct: (productId: string) => void;
  onToggleProductSize: (productId: string, colSize: string) => void;
  onResetCatalog: () => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onCreateManualOrder: (order: Order) => void;
  onUpdateReservationStatus: (reservationId: string, status: ReservationStatus) => void;
  onDeleteReservation: (reservationId: string) => void;
  onDeleteOrder?: (order: Order) => Promise<void>;
  onSaveSettings: (settings: StoreSettings) => void;
  onResetSettings: () => void;
  requestedNav?: { section: AdminSection; openNewProduct?: boolean; nonce: number } | null;
  /** Avisa qué sección está abierta (para cargar de Firebase solo lo necesario). */
  onSectionChange?: (section: AdminSection) => void;
  onInspectProduct: (sneaker: Sneaker) => void;
  onBackToStore: () => void;
}

const LOCAL_PRODUCT_IMAGES: { label: string; src: string }[] = [
  { label: 'Hero Neon Drop', src: '/src/assets/images/hero_sneaker_drop_1795326726653.jpg' },
  { label: 'Volt Vanguard', src: '/src/assets/images/sneaker_volt_vanguard_1795326726459.jpg' },
  { label: 'Court Monolith', src: '/src/assets/images/sneaker_court_monolith_1795326726301.jpg' },
  { label: 'Obsidian Runner', src: '/src/assets/images/sneaker_obsidian_runner_1795326726671.jpg' },
  { label: 'Carbon Trainer', src: '/src/assets/images/sneaker_carbon_trainer_1795326726623.jpg' },
  { label: 'Sand Archive', src: '/src/assets/images/sneaker_sand_archive_1795326726649.jpg' },
  { label: 'Flagship Granada', src: '/src/assets/images/cali_flagship_editorial_1795326726967.jpg' },
];

const ADDI_STATUS_LABELS: Record<string, string> = {
  APPROVED: 'crédito aprobado',
  PENDING: 'en proceso',
  CREATED: 'solicitud enviada, esperando al cliente',
  REJECTED: 'rechazado',
  DECLINED: 'cliente desistió',
  ABANDONED: 'abandonado',
  INTERNAL_ERROR: 'error en Addi',
  UNKNOWN: 'sin respuesta todavía',
};

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'Pendiente — Verificando Pago',
  'Pendiente — Esperando aprobación Addi',
  'Confirmado — Pago Addi aprobado',
  'Confirmado — Preparando Despacho',
  'Confirmado — Pago Contraentrega',
  'Empacando en Bodega',
  'En Ruta Nacional',
  'Listo para Recoger en Granada',
  'Entregado',
  'Cancelado',
];

const RESERVATION_STATUS_OPTIONS: ReservationStatus[] = [
  'Pendiente',
  'Confirmada',
  'Asistió',
  'Cancelada',
];

const CATEGORIES: SneakerCategory[] = [
  'Drop Limitado',
  'Running',
  'Baloncesto',
  'Trail',
  'Archivo',
];

const DEFAULT_SIZE_TEMPLATE: SizeAvailability[] = defaultSizeCurve(true);

const SECTION_LABELS: Record<AdminSection, string> = {
  resumen: 'Resumen',
  productos: 'Productos e Inventario',
  pedidos: 'Pedidos y Ventas',
  reservas: 'Reservas Granada',
  meta: 'Meta · Pixel y Catálogo',
  configuracion: 'Configuración Tienda',
};

function createEmptyProduct(): Sneaker {
  const num = Math.floor(100 + Math.random() * 900);
  return {
    id: `custom-sneaker-${Date.now()}`,
    sku: `WTC-NEW-${num}`,
    brand: 'WORLDTENNISCALI LAB',
    edition: 'DROP 2026',
    name: '',
    category: 'Drop Limitado',
    gender: 'Unisex',
    isNew: true,
    isBestSeller: false,
    isOffer: false,
    priceCop: 599900,
    image: LOCAL_PRODUCT_IMAGES[0].src,
    colorway: 'Negro Mate / Volt',
    badge: 'NUEVO DROP',
    releaseDate: 'NOV 2026',
    description:
      'Silueta de edición limitada verificada en Tienda Granada Cali con materiales técnicos de alto desempeño.',
    sizes: DEFAULT_SIZE_TEMPLATE.map((s) => ({ ...s })),
    specs: [
      { label: 'Capellada', value: 'Malla balística y cuero técnico' },
      { label: 'Entresuela', value: 'EVA de doble densidad' },
      { label: 'Disponibilidad', value: 'Bodega Granada Cali' },
    ],
  };
}

export function AdminPanelView({
  products,
  orders,
  ordersHasMore = false,
  ordersLoadingMore = false,
  onLoadMoreOrders,
  orderStats = null,
  reservations,
  settings,
  adminEmail,
  emailVerified,
  firebaseProjectId,
  firestoreSyncError,
  cloudProductIds,
  missingPageProductsCount = 0,
  onAddMissingPageProductsToCloud,
  onImportProducts,
  onBulkSaveProducts,
  onBulkEnableSizesByGender,
  onReloadAllProducts,
  onRetryFirestoreSync,
  onSendVerification,
  onSyncCatalogToCloud,
  onSignOut,
  onSaveProduct,
  onDeleteProduct,
  onToggleProductSize,
  onResetCatalog,
  onUpdateOrderStatus,
  onCreateManualOrder,
  onUpdateReservationStatus,
  onDeleteReservation,
  onDeleteOrder,
  onSaveSettings,
  onResetSettings,
  requestedNav = null,
  onSectionChange,
  onInspectProduct,
  onBackToStore,
}: AdminPanelViewProps) {
  // Sección y página salen de la dirección, así al actualizar no se pierde dónde estabas
  const initialRoute = useMemo(() => readAdminRoute(), []);
  const [section, setSection] = useState<AdminSection>(
    requestedNav?.section ?? initialRoute?.section ?? 'resumen'
  );

  // Filtros de productos
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState<'Todos' | SneakerCategory>('Todos');
  const [productGender, setProductGender] = useState<'Todos' | 'Hombre' | 'Mujer' | 'Unisex'>('Todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetCatalog, setConfirmResetCatalog] = useState(false);

  // Modal de creación / edición de producto
  const [editingProduct, setEditingProduct] = useState<Sneaker | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [limitDialogOpen, setLimitDialogOpen] = useState(false);
  const atProductLimit = products.length >= PRODUCT_LIMIT;
  const [imageSlot, setImageSlot] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [optimizerOpen, setOptimizerOpen] = useState(false);
  const [confirmReload, setConfirmReload] = useState(false);
  const [reloading, setReloading] = useState(false);

  // Paginación del inventario (página y tamaño guardados en la dirección)
  const [productPage, setProductPage] = useState(initialRoute?.page ?? 1);
  const [productPageSize, setProductPageSize] = useState<number>(initialRoute?.size ?? INVENTORY_PAGE_SIZES[0]);

  const applyImageToSlot = (url: string, slot = imageSlot) => {
    setEditingProduct((prev) => (prev ? setProductImageSlot(prev, slot, url) : prev));
  };

  useEffect(() => {
    if (!requestedNav) return;
    setSection(requestedNav.section);
    if (requestedNav.openNewProduct) {
      setEditingProduct(createEmptyProduct());
      setIsCreatingProduct(true);
    }
  }, [requestedNav]);

  // Filtros de pedidos
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusTab, setOrderStatusTab] = useState<'todos' | 'activos' | 'entregados' | 'cancelados'>('todos');

  // Modal de venta manual POS
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [shippingOrder, setShippingOrder] = useState<Order | null>(null);

  // Estado de los pagos con Addi (se consulta al servidor y se confirma el pedido si fue aprobado)
  const [addiStatuses, setAddiStatuses] = useState<Record<string, AddiStatus>>({});
  useEffect(() => {
    const pendingAddi = orders.filter(
      (o) => o.paymentMethod === 'addi' && !['Cancelado', 'Entregado'].includes(String(o.status))
    );
    if (pendingAddi.length === 0) return;
    let cancelled = false;
    const check = async () => {
      for (const o of pendingAddi.slice(0, 30)) {
        const st = await fetchAddiStatus(o.id);
        if (cancelled) return;
        setAddiStatuses((prev) => (prev[o.id] === st ? prev : { ...prev, [o.id]: st }));
        if (st === 'APPROVED' && o.status === 'Pendiente — Esperando aprobación Addi') {
          onUpdateOrderStatus(o.id, 'Confirmado — Pago Addi aprobado');
        }
      }
    };
    check();
    const t = window.setInterval(check, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);
  const [sizesBulkOpen, setSizesBulkOpen] = useState(false);
  const [sizesBulkState, setSizesBulkState] = useState<
    { phase: 'idle' } | { phase: 'running'; saved: number; total: number } | { phase: 'done'; count: number } | { phase: 'error'; message: string }
  >({ phase: 'idle' });

  const sizesBulkPreview = useMemo(() => {
    const counts = { Mujer: 0, Hombre: 0, Unisex: 0 } as Record<Sneaker['gender'], number>;
    let changes = 0;
    products.forEach((p) => {
      counts[p.gender] = (counts[p.gender] ?? 0) + 1;
      if (enableSizesForGender(p) !== p) changes += 1;
    });
    return { counts, changes };
  }, [products]);

  const runSizesBulk = async () => {
    if (!onBulkEnableSizesByGender) return;
    setSizesBulkState({ phase: 'running', saved: 0, total: sizesBulkPreview.changes });
    try {
      const count = await onBulkEnableSizesByGender((saved, total) =>
        setSizesBulkState({ phase: 'running', saved, total })
      );
      setSizesBulkState({ phase: 'done', count });
    } catch (err) {
      setSizesBulkState({
        phase: 'error',
        message: err instanceof Error && err.message ? err.message : 'No se pudo guardar en Firebase.',
      });
    }
  };
  const [deletingOrder, setDeletingOrder] = useState(false);
  const [deleteOrderError, setDeleteOrderError] = useState<string | null>(null);

  const confirmDeleteOrder = async () => {
    if (!orderToDelete || !onDeleteOrder) return;
    setDeletingOrder(true);
    setDeleteOrderError(null);
    try {
      await onDeleteOrder(orderToDelete);
      setOrderToDelete(null);
    } catch (err) {
      setDeleteOrderError(
        err instanceof Error && err.message
          ? `No se pudo eliminar: ${err.message}`
          : 'No se pudo eliminar el pedido. Revisa tu conexión e inténtalo de nuevo.'
      );
    } finally {
      setDeletingOrder(false);
    }
  };
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posPhone, setPosPhone] = useState('');
  const [posCity, setPosCity] = useState('Cali');
  const [posProductId, setPosProductId] = useState(products[0]?.id ?? '');
  const [posSize, setPosSize] = useState<UsSize>('EUR 41');
  const [posPayment, setPosPayment] = useState<PaymentMethod>('transferencia');
  const [posDelivery, setPosDelivery] = useState<DeliveryMethod>('granada-pickup');

  // Configuración tienda local form
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [settingsSavedNotice, setSettingsSavedNotice] = useState(false);

  // Firebase Storage upload & galería
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [storageGallery, setStorageGallery] = useState<StoredMediaItem[]>([]);
  const [storageLoading, setStorageLoading] = useState(false);
  const [showStoragePicker, setShowStoragePicker] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);
  const [copiedStorageRules, setCopiedStorageRules] = useState(false);

  const loadStorageGallery = async () => {
    setStorageLoading(true);
    setStorageError(null);
    try {
      const items = await listStoredProductImages();
      setStorageGallery(items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(
        msg.includes('unauthorized') || msg.includes('permission')
          ? `Sin permisos para listar ${firebaseStorageBucketUrl}. Publica storage.rules en Firebase Console.`
          : `No se pudo leer Storage: ${msg}`
      );
    } finally {
      setStorageLoading(false);
    }
  };

  const handleUploadImageFile = async (
    file: File | undefined,
    hint: string,
    onUrlReady?: (url: string) => void
  ) => {
    if (!file) return;
    setStorageError(null);
    setStorageNotice(null);
    setUploadProgress(0);
    const statsRef: { current: ImageCompressionStats | null } = { current: null };
    try {
      const url = await uploadProductImageToStorage(
        file,
        hint,
        (pct) => {
          setUploadProgress(pct);
        },
        (stats) => {
          statsRef.current = stats;
        }
      );
      onUrlReady?.(url);
      const stats = statsRef.current;
      if (stats && stats.savedPercent > 0) {
        setStorageNotice(
          `Imagen optimizada (${formatFileSize(stats.originalBytes)} → ${formatFileSize(stats.compressedBytes)}, -${stats.savedPercent}%) y guardada en ${firebaseStorageBucketUrl}`
        );
      } else {
        setStorageNotice(
          `Imagen guardada en ${firebaseStorageBucketUrl} (${formatFileSize(file.size)})`
        );
      }
      void loadStorageGallery();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(
        msg.includes('unauthorized') || msg.includes('permission')
          ? `Permiso denegado en ${firebaseStorageBucketUrl}. Verifica storage.rules y tu sesión verificada.`
          : msg
      );
    } finally {
      setUploadProgress(null);
    }
  };

  // KPIs en vivo
  const kpis = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelado');
    const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalCop, 0);
    const activeOffers = products.filter((p) => p.isOffer).length;

    let totalSizeSlots = 0;
    let availableSizeSlots = 0;
    const lowStockProducts: Sneaker[] = [];

    products.forEach((p) => {
      const inStockCount = p.sizes.filter((s) => s.inStock).length;
      totalSizeSlots += p.sizes.length;
      availableSizeSlots += inStockCount;
      if (inStockCount <= 4) {
        lowStockProducts.push(p);
      }
    });

    const pendingOrders = orders.filter(
      (o) => o.status !== 'Entregado' && o.status !== 'Cancelado'
    ).length;

    const customerKeys = new Set(
      validOrders
        .map((o) => (o.userId || o.email || o.phone || o.customerName || '').trim().toLowerCase())
        .filter(Boolean)
    );
    const unitsSold = validOrders.reduce(
      (sum, o) => sum + o.items.reduce((n, it) => n + (it.quantity || 0), 0),
      0
    );

    // Con pedidos paginados, los totales salen del servidor (todas las ventas, no solo las cargadas)
    const useServer = !!orderStats && orderStats.total > orders.length;
    const revenue = useServer ? orderStats!.revenue : totalRevenue;
    const validCount = useServer ? orderStats!.validCount : validOrders.length;
    return {
      totalRevenue: revenue,
      averageTicket: validCount > 0 ? Math.round(revenue / validCount) : 0,
      customersCount: customerKeys.size,
      unitsSold,
      validOrdersCount: validCount,
      pendingOrders: useServer ? orderStats!.pending : pendingOrders,
      partialSample: useServer ? orders.length : 0,
      activeOffers,
      totalSizeSlots,
      availableSizeSlots,
      lowStockProducts,
    };
  }, [products, orders, orderStats]);

  // Distribución real del catálogo por marca (campo "brand" de cada producto)
  const brandDistribution = useMemo(() => {
    const groups = new Map<string, { brand: string; count: number; offers: number; total: number }>();
    products.forEach((p) => {
      const label = (p.brand || '').trim() || 'Sin marca';
      const key = label.toLowerCase();
      const g = groups.get(key) ?? { brand: label, count: 0, offers: 0, total: 0 };
      g.count += 1;
      g.total += p.priceCop || 0;
      if (p.isOffer) g.offers += 1;
      groups.set(key, g);
    });
    const sorted = [...groups.values()].sort((a, b) => b.count - a.count);
    const TOP = 8;
    const top = sorted.slice(0, TOP);
    const rest = sorted.slice(TOP);
    const rows = top.map((g) => ({
      brand: g.brand,
      search: g.brand,
      count: g.count,
      offers: g.offers,
      avgPrice: g.count > 0 ? Math.round(g.total / g.count) : 0,
    }));
    if (rest.length > 0) {
      const count = rest.reduce((n, g) => n + g.count, 0);
      const total = rest.reduce((n, g) => n + g.total, 0);
      rows.push({
        brand: `Otras marcas (${rest.length})`,
        search: '',
        count,
        offers: rest.reduce((n, g) => n + g.offers, 0),
        avgPrice: count > 0 ? Math.round(total / count) : 0,
      });
    }
    return { rows, brandsCount: groups.size };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productCategory !== 'Todos' && p.category !== productCategory) return false;
      if (productGender !== 'Todos' && p.gender !== productGender) return false;
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.sku} ${p.colorway}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, productSearch, productCategory, productGender]);

  // Al cambiar búsqueda o filtros se vuelve a la página 1 (no al cargar la página)
  const filtersReadyRef = useRef(false);
  useEffect(() => {
    if (!filtersReadyRef.current) {
      filtersReadyRef.current = true;
      return;
    }
    setProductPage(1);
  }, [productSearch, productCategory, productGender]);

  const productTotalPages = Math.max(1, Math.ceil(filteredProducts.length / productPageSize));
  // Mientras llega el catálogo completo no se pierde la página pedida
  const currentProductPage = Math.min(productPage, productTotalPages);
  const visibleProducts = useMemo(
    () =>
      filteredProducts.slice((currentProductPage - 1) * productPageSize, currentProductPage * productPageSize),
    [filteredProducts, currentProductPage, productPageSize]
  );

  const goToProductPage = (page: number) => {
    setProductPage(Math.min(Math.max(1, page), productTotalPages));
    document.getElementById('inventory-list-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    writeAdminRoute({ section, page: productPage, size: productPageSize });
  }, [section, productPage, productPageSize]);

  useEffect(() => {
    onSectionChange?.(section);
  }, [section, onSectionChange]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusTab === 'activos' && (o.status === 'Entregado' || o.status === 'Cancelado')) {
        return false;
      }
      if (orderStatusTab === 'entregados' && o.status !== 'Entregado') return false;
      if (orderStatusTab === 'cancelados' && o.status !== 'Cancelado') return false;
      if (q) {
        const hay = `${o.id} ${o.customerName} ${o.city} ${o.phone} ${o.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, orderStatusTab, orderSearch]);

  const openCreateModal = () => {
    if (atProductLimit) {
      setLimitDialogOpen(true);
      return;
    }
    setEditingProduct(createEmptyProduct());
    setIsCreatingProduct(true);
    setImageSlot(0);
    setStorageError(null);
    setStorageNotice(null);
    setShowStoragePicker(false);
  };

  const openEditModal = (product: Sneaker) => {
    setEditingProduct({
      ...product,
      images: getProductImages(product),
      sizes: product.sizes.map((s) => ({ ...s })),
      specs: product.specs.map((sp) => ({ ...sp })),
    });
    setIsCreatingProduct(false);
    setImageSlot(0);
    setStorageError(null);
    setStorageNotice(null);
    setShowStoragePicker(false);
  };

  const handleProductFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name.trim()) return;

    const cleanProduct: Sneaker = {
      ...editingProduct,
      name: editingProduct.name.trim(),
      brand: editingProduct.brand.trim() || 'WORLDTENNISCALI',
      sku: editingProduct.sku.trim().toUpperCase() || `WTC-${Date.now().toString().slice(-4)}`,
      ...(() => {
        // Precio normal + precio con descuento escrito a mano; el % se calcula solo
        const price = Math.max(10000, Number(editingProduct.priceCop) || 0);
        const normal = Number(editingProduct.originalPriceCop) || 0;
        if (editingProduct.isOffer && normal > price) {
          return {
            priceCop: price,
            isOffer: true,
            originalPriceCop: normal,
            discountPercent: Math.min(95, Math.max(1, Math.round((1 - price / normal) * 100))),
          };
        }
        const finalPrice = editingProduct.isOffer ? Math.max(price, normal) : price;
        return { priceCop: finalPrice, isOffer: false, originalPriceCop: undefined, discountPercent: undefined };
      })(),
    };

    if (isCreatingProduct && atProductLimit) {
      setLimitDialogOpen(true);
      return;
    }
    onSaveProduct(cleanProduct, isCreatingProduct);
    setEditingProduct(null);
  };

  const handlePosSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = products.find((p) => p.id === posProductId) ?? products[0];
    if (!chosen || !posCustomerName.trim()) return;

    const shipping =
      posDelivery === 'granada-pickup'
        ? 0
        : chosen.priceCop >= settings.freeShippingThresholdCop
          ? 0
          : posDelivery === 'cali-same-day'
            ? 10000
            : 18000;

    const manualOrder: Order = {
      id: `POS-${Math.floor(10000 + Math.random() * 90000)}`,
      createdTs: Date.now(),
      createdAt: new Date().toLocaleDateString('es-CO', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      customerName: posCustomerName.trim(),
      email: 'venta.granada@worldtenniscali.co',
      phone: posPhone.trim() || '+57 310 000 0000',
      city: posCity,
      address:
        posDelivery === 'granada-pickup'
          ? 'Retiro en Tienda Granada · Av. 9 Norte #15N-42, Cali'
          : `Despacho registrado por Admin (${posCity})`,
      deliveryMethod: posDelivery,
      paymentMethod: posPayment,
      items: [
        {
          id: chosen.id,
          name: chosen.name,
          brand: chosen.brand,
          size: posSize,
          quantity: 1,
          unitPriceCop: chosen.priceCop,
          image: chosen.image,
        },
      ],
      subtotalCop: chosen.priceCop,
      discountCop: 0,
      shippingCop: shipping,
      totalCop: chosen.priceCop + shipping,
      status:
        posDelivery === 'granada-pickup'
          ? 'Listo para Recoger en Granada'
          : 'Confirmado — Preparando Despacho',
    };

    onCreateManualOrder(manualOrder);
    setPosModalOpen(false);
    setPosCustomerName('');
    setPosPhone('');
    setSection('pedidos');
  };

  const handleSaveSettingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      freeShippingThresholdCop: Math.max(0, Number(settingsDraft.freeShippingThresholdCop) || 0),
      promoCode: settingsDraft.promoCode.trim().toUpperCase() || 'CALI10',
      promoDiscountPercent: Math.min(70, Math.max(1, Number(settingsDraft.promoDiscountPercent) || 10)),
      topAnnouncement:
        settingsDraft.topAnnouncement.trim() || 'ENVÍOS SEGUROS A TODA COLOMBIA',
    });
    setSettingsSavedNotice(true);
    window.setTimeout(() => setSettingsSavedNotice(false), 2600);
  };

  const navItems: { id: AdminSection; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
    { id: 'productos', label: 'Inventario', icon: Layers, count: products.length },
    { id: 'pedidos', label: 'Pedidos', icon: Package, count: orderStats ? Math.max(orderStats.total, orders.length) : orders.length },
    { id: 'reservas', label: 'Reservas', icon: CalendarCheck, count: reservations.length || undefined },
    { id: 'meta', label: 'Meta / Pixel', icon: Megaphone },
    { id: 'configuracion', label: 'Configuración', icon: Settings },
  ];

  return (
    <div className="bg-[#F5F5F5] min-h-screen">
      {/* Barra Superior del Espacio de Trabajo */}
      <div className="bg-white border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#707070] mb-0.5">
              <span>WORLDTENNISCALI</span>
              <span aria-hidden="true">/</span>
              <span>Panel de Administración</span>
              <span aria-hidden="true">/</span>
              <span className="text-black font-semibold">{SECTION_LABELS[section]}</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[-0.02em] text-black">
              {SECTION_LABELS[section]}
            </h1>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:flex-wrap sm:items-center sm:w-auto sm:shrink-0">
            <button
              type="button"
              onClick={openCreateModal}
              className="h-10 px-4 rounded-lg border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.06em] hover:bg-black hover:text-[#00FF00] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo Sneaker</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (products[0]) setPosProductId(products[0].id);
                setPosModalOpen(true);
              }}
              className="h-10 px-4 rounded-lg border border-black bg-[#1c1b1b] text-white font-display text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#00FF00] hover:text-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Venta POS</span>
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="h-10 px-4 rounded-lg border border-[#E5E5E5] bg-white text-black font-display text-xs font-bold uppercase tracking-[0.06em] hover:border-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ver Tienda</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Cerrar sesión de administrador"
              className="h-10 px-3 rounded-lg border border-[#E5E5E5] bg-white text-[#5E5E5E] hover:border-black hover:text-black font-display text-xs font-bold uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </div>

      {/* Avisos de Verificación o Reglas de Firebase */}
      {(!emailVerified || firestoreSyncError) && (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 pt-5 space-y-3">
          {!emailVerified && (
            <div className="bg-white border-[1.5px] border-black rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs">
                <Mail className="w-4 h-4 text-[#026e00] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-black block">
                    Verifica tu correo ({adminEmail}) para habilitar escrituras protegidas en Firestore
                  </span>
                  <span className="text-[#5E5E5E]">
                    Revisa tu bandeja de entrada o inicia sesión con Google para verificación instantánea.
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onSendVerification}
                  className="h-9 px-3.5 rounded-lg border border-black bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase cursor-pointer whitespace-nowrap"
                >
                  Reenviar Verificación
                </button>
                {onRetryFirestoreSync && (
                  <button
                    type="button"
                    onClick={onRetryFirestoreSync}
                    className="h-9 px-3.5 rounded-lg border border-black bg-white text-black font-display text-[11px] font-bold uppercase hover:bg-[#F5F5F5] cursor-pointer whitespace-nowrap"
                  >
                    Ya verifiqué · Actualizar
                  </button>
                )}
              </div>
            </div>
          )}

          {firestoreSyncError && (
            <div className="bg-[#ba1a1a]/10 border-[1.5px] border-[#ba1a1a] rounded-xl p-4 text-xs text-black space-y-3">
              <div className="space-y-1">
                <div className="font-bold text-[#ba1a1a]">
                  Aviso de Firestore ({firebaseProjectId})
                </div>
                <p className="text-[#3A3A3A]">
                  {firestoreSyncError} — Publica el archivo <code className="font-mono font-bold text-black">firestore.rules</code> en Firebase Console → Firestore Database → Rules para activar la lectura y escritura en la nube.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(firestoreRulesText);
                      setCopiedRules(true);
                      window.setTimeout(() => setCopiedRules(false), 2500);
                    } catch {
                      // Clipboard blocked by browser policy
                    }
                  }}
                  className="h-9 px-3.5 rounded-lg border border-black bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-black hover:text-[#00FF00] transition-colors"
                >
                  {copiedRules ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedRules ? '¡Reglas Copiadas!' : 'Copiar firestore.rules'}</span>
                </button>
                <a
                  href={`https://console.firebase.google.com/project/${firebaseProjectId}/firestore/rules`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg border border-black bg-white text-black font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 hover:bg-[#F5F5F5]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir Firebase Console → Rules</span>
                </a>
                {onRetryFirestoreSync && (
                  <button
                    type="button"
                    onClick={onRetryFirestoreSync}
                    className="h-9 px-3.5 rounded-lg border border-black bg-[#1c1b1b] text-white font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-black"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Ya publiqué · Reintentar</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Contenedor Principal: Sidebar 256px + Área de Contenido */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-6 flex flex-col lg:flex-row gap-6 items-start">
        {/* Sidebar Escritorio / Pestañas Móviles */}
        <aside className="w-full lg:w-64 shrink-0 bg-white border border-[#E5E5E5] rounded-xl p-2 lg:p-3">
          <nav
            aria-label="Navegación del panel de administración"
            className="grid grid-cols-2 sm:grid-cols-3 gap-1 lg:flex lg:flex-col"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`h-10 px-3 rounded-lg flex items-center justify-between gap-2 min-w-0 text-[11px] sm:text-xs font-display font-bold uppercase tracking-[0.04em] transition-colors cursor-pointer whitespace-nowrap last:col-span-2 sm:last:col-span-1 lg:w-full ${
                    isActive
                      ? 'bg-[#1c1b1b] text-[#00FF00]'
                      : 'text-[#5E5E5E] hover:bg-[#F5F5F5] hover:text-black'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                        isActive ? 'bg-[#00FF00] text-black' : 'bg-[#F5F5F5] text-black'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block mt-4 pt-4 border-t border-[#E5E5E5] px-2 space-y-1.5 text-[11px] text-[#707070]">
            <div className="font-bold uppercase tracking-[0.06em] text-black">
              Sesión Firebase
            </div>
            <div className="text-black font-medium truncate">{adminEmail}</div>
            <div className="font-mono text-[#026e00]">Proyecto: {firebaseProjectId}</div>
            <div className="font-mono text-[10px] text-[#5E5E5E] break-all">
              Storage: {firebaseStorageBucketUrl}
            </div>
          </div>
        </aside>

        {/* Área Principal */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* ==================== 1. RESUMEN ==================== */}
          {section === 'resumen' && (
            <>
              {/* 4 KPIs Principales */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E5E5E5] rounded-xl p-5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#707070] block mb-2">
                    Ingresos Confirmados
                  </span>
                  <div className="font-display text-2xl font-bold text-black font-mono tabular-nums">
                    {formatCOP(kpis.totalRevenue)}
                  </div>
                  <div className="text-xs text-[#026e00] font-medium mt-1 font-mono tabular-nums">
                    {kpis.validOrdersCount} {kpis.validOrdersCount === 1 ? 'pedido válido' : 'pedidos válidos'} · {kpis.pendingOrders} en curso
                  </div>
                </div>

                <div className="bg-white border border-[#E5E5E5] rounded-xl p-5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#707070] block mb-2">
                    Catálogo Activo
                  </span>
                  <div className="font-display text-2xl font-bold text-black font-mono tabular-nums">
                    {products.length} modelos
                  </div>
                  <div className="text-xs text-[#5E5E5E] mt-1 font-mono tabular-nums">
                    {brandDistribution.brandsCount} marcas · {kpis.activeOffers} con descuento activo
                  </div>
                </div>

                <div className="bg-white border border-[#E5E5E5] rounded-xl p-5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#707070] block mb-2">
                    Disponibilidad Tallas EUR
                  </span>
                  <div className="font-display text-2xl font-bold text-black font-mono tabular-nums">
                    {kpis.availableSizeSlots} / {kpis.totalSizeSlots}
                  </div>
                  <div className="text-xs text-[#5E5E5E] mt-1 font-mono tabular-nums">
                    {kpis.lowStockProducts.length} modelos con 4 tallas o menos
                  </div>
                </div>

                <div className="bg-white border border-[#E5E5E5] rounded-xl p-5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#707070] block mb-2">
                    Ticket Promedio
                  </span>
                  <div className="font-display text-2xl font-bold text-black font-mono tabular-nums">
                    {kpis.averageTicket > 0 ? formatCOP(kpis.averageTicket) : '—'}
                  </div>
                  <div className="text-xs text-[#5E5E5E] mt-1 font-mono tabular-nums">
                    {kpis.customersCount} {kpis.customersCount === 1 ? 'cliente' : 'clientes'} · {kpis.unitsSold} {kpis.unitsSold === 1 ? 'par vendido' : 'pares vendidos'}
                    {kpis.partialSample > 0 && ` (últimos ${kpis.partialSample} pedidos)`}
                  </div>
                </div>
              </div>

              {/* Distribución por Categoría + Alertas de Tallas */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 bg-white border border-[#E5E5E5] rounded-xl p-5">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] mb-4">
                    <h2 className="font-display text-sm font-bold uppercase tracking-[0.04em] text-black">
                      Distribución del Catálogo por Marca
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('productos')}
                      className="text-xs font-display font-bold uppercase text-[#026e00] hover:underline cursor-pointer"
                    >
                      Gestionar Inventario
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E5E5E5] text-[#707070] uppercase text-[10px]">
                          <th className="py-2 font-bold">Marca</th>
                          <th className="py-2 font-bold text-right">Modelos</th>
                          <th className="py-2 font-bold text-right">En oferta</th>
                          <th className="py-2 font-bold text-right">Precio Promedio</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5]">
                        {brandDistribution.rows.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-[#707070]">
                              Aún no hay productos en el catálogo.
                            </td>
                          </tr>
                        )}
                        {brandDistribution.rows.map((row) => (
                          <tr
                            key={row.brand}
                            onClick={() => {
                              setProductSearch(row.search);
                              setSection('productos');
                            }}
                            className="h-10 hover:bg-[#F5F5F5] cursor-pointer"
                            title={row.search ? `Ver productos ${row.brand}` : 'Ver inventario'}
                          >
                            <td className="py-2 font-semibold text-black">{row.brand}</td>
                            <td className="py-2 text-right font-mono tabular-nums">{row.count}</td>
                            <td className="py-2 text-right font-mono tabular-nums">{row.offers}</td>
                            <td className="py-2 text-right font-mono tabular-nums font-semibold">
                              {row.avgPrice > 0 ? formatCOP(row.avgPrice) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-5 bg-white border border-[#E5E5E5] rounded-xl p-5">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] mb-4">
                    <h2 className="font-display text-sm font-bold uppercase tracking-[0.04em] text-black inline-flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#b45309]" />
                      <span>Tallas Agotadas o Parciales</span>
                    </h2>
                  </div>

                  {products.every((p) => p.sizes.every((s) => s.inStock)) ? (
                    <p className="text-xs text-[#707070] py-6 text-center">
                      Todas las siluetas tienen curva completa de tallas en stock.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {products
                        .filter((p) => p.sizes.some((s) => !s.inStock))
                        .slice(0, 5)
                        .map((p) => {
                          const oosSizes = p.sizes
                            .filter((s) => !s.inStock)
                            .map((s) => s.colSize)
                            .join(', ');
                          return (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-3 py-2 border-b border-[#E5E5E5] last:border-b-0 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-black truncate">{p.name}</p>
                                <p className="text-[11px] text-[#707070] font-mono">
                                  Agotadas EUR: {oosSizes}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setProductSearch(p.sku);
                                  setSection('productos');
                                }}
                                className="px-2.5 py-1 rounded border border-[#E5E5E5] text-[10px] font-display font-bold uppercase hover:border-black hover:bg-[#00FF00] cursor-pointer shrink-0"
                              >
                                Ajustar
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>

              {/* Últimos Pedidos */}
              <div className="bg-white border border-[#E5E5E5] rounded-xl p-5">
                <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] mb-4">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.04em] text-black">
                    Actividad Reciente de Pedidos
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection('pedidos')}
                    className="text-xs font-display font-bold uppercase text-[#026e00] hover:underline cursor-pointer"
                  >
                    Ver Todos ({orderStats ? Math.max(orderStats.total, orders.length) : orders.length})
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-xs text-[#707070]">
                      Aún no se han registrado pedidos en línea o ventas en punto físico.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (products[0]) setPosProductId(products[0].id);
                        setPosModalOpen(true);
                      }}
                      className="h-9 px-4 rounded-lg border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase cursor-pointer"
                    >
                      Registrar Primera Venta POS
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E5E5E5] text-[#707070] uppercase text-[10px]">
                          <th className="py-2 font-bold">Pedido</th>
                          <th className="py-2 font-bold">Cliente</th>
                          <th className="py-2 font-bold">Ciudad</th>
                          <th className="py-2 font-bold">Estado</th>
                          <th className="py-2 font-bold text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5]">
                        {orders.slice(0, 5).map((order) => (
                          <tr key={order.id} className="h-11 hover:bg-[#F5F5F5]">
                            <td className="py-2 font-mono font-bold text-black">#{order.id}</td>
                            <td className="py-2 font-medium text-black">{order.customerName}</td>
                            <td className="py-2 text-[#5E5E5E]">{order.city}</td>
                            <td className="py-2">
                              <span className="font-mono text-[11px] font-semibold text-[#026e00]">
                                {order.status}
                              </span>
                            </td>
                            <td className="py-2 text-right font-mono font-bold tabular-nums">
                              {formatCOP(order.totalCop)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ==================== 2. PRODUCTOS E INVENTARIO ==================== */}
          {section === 'productos' && (
            <div id="inventory-list-top" className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-5 scroll-mt-4">
              {/* Uso del almacenamiento de productos */}
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  atProductLimit ? 'border-red-300 bg-red-50' : 'border-[#E5E5E5] bg-[#FAFAFA]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-display font-bold uppercase tracking-[0.04em] text-black">
                    Almacenamiento en la nube
                  </span>
                  <span className={`font-mono tabular-nums font-semibold ${atProductLimit ? 'text-red-700' : 'text-black'}`}>
                    {Math.min(products.length, PRODUCT_LIMIT)} / {PRODUCT_LIMIT} productos
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#E5E5E5] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      atProductLimit ? 'bg-red-600' : products.length >= PRODUCT_LIMIT * 0.95 ? 'bg-amber-500' : 'bg-[#0f6b3f]'
                    }`}
                    style={{ width: `${Math.min(100, (products.length / PRODUCT_LIMIT) * 100)}%` }}
                  />
                </div>
                {atProductLimit ? (
                  <p className="text-xs font-semibold text-red-700">{PRODUCT_LIMIT_MESSAGE}</p>
                ) : (
                  <p className="text-[11px] text-[#707070]">
                    Puedes agregar {PRODUCT_LIMIT - products.length} productos más.
                  </p>
                )}
              </div>

              {/* Aviso de productos de ejemplo sin subir: oculto a pedido de la tienda */}
              {false && missingPageProductsCount > 0 && onAddMissingPageProductsToCloud && (
                <div className="bg-[#00FF00]/15 border-[1.5px] border-black rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs">
                    <span className="font-display font-bold uppercase text-black block">
                      {missingPageProductsCount} {missingPageProductsCount === 1 ? 'producto de la página aún no está' : 'productos de la página aún no están'} en Firebase Firestore
                    </span>
                    <span className="text-[#5E5E5E]">
                      Agrégalos a la base de datos para editar precios, nombres, fotos y tallas en tiempo real.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onAddMissingPageProductsToCloud}
                    className="min-h-9 py-2 px-4 w-full sm:w-auto justify-center text-center rounded-lg border border-black bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase tracking-[0.06em] hover:bg-black hover:text-[#00FF00] transition-colors inline-flex items-center gap-1.5 cursor-pointer sm:whitespace-nowrap sm:shrink-0"
                  >
                    <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                    <span>Agregar Productos de la Página a Firebase</span>
                  </button>
                </div>
              )}

              {/* Barra de filtros */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E5E5E5]">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
                    <Search className="w-4 h-4 text-[#707070] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Buscar nombre, marca o SKU..."
                      aria-label="Buscar productos en inventario"
                      className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] text-xs text-black focus:border-black focus:bg-white focus:outline-none"
                    />
                  </div>

                  <select
                    aria-label="Filtrar por categoría"
                    value={productCategory}
                    onChange={(e) =>
                      setProductCategory(e.target.value as 'Todos' | SneakerCategory)
                    }
                    className="h-10 px-3 rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold text-black cursor-pointer"
                  >
                    <option value="Todos">Todas las categorías</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filtrar por género"
                    value={productGender}
                    onChange={(e) =>
                      setProductGender(
                        e.target.value as 'Todos' | 'Hombre' | 'Mujer' | 'Unisex'
                      )
                    }
                    className="h-10 px-3 rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold text-black cursor-pointer"
                  >
                    <option value="Todos">Todos los géneros</option>
                    <option value="Hombre">Hombre</option>
                    <option value="Mujer">Mujer</option>
                    <option value="Unisex">Unisex</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:justify-end">
                  {onReloadAllProducts &&
                    (confirmReload ? (
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-[#707070] max-w-[150px] leading-tight">
                          Usa {products.length} lecturas de Firestore
                        </span>
                        <button
                          type="button"
                          disabled={reloading}
                          onClick={async () => {
                            setReloading(true);
                            try {
                              await onReloadAllProducts();
                            } finally {
                              setReloading(false);
                              setConfirmReload(false);
                            }
                          }}
                          className="h-9 px-3 rounded-lg bg-black text-[#00FF00] font-display text-[11px] font-bold uppercase cursor-pointer disabled:opacity-50"
                        >
                          {reloading ? 'Leyendo…' : 'Releer'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReload(false)}
                          className="h-9 px-2 rounded-lg border border-[#E5E5E5] text-xs cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReload(true)}
                        title="Lee toda la colección de productos desde Firestore y regenera el catálogo empaquetado"
                        className="h-10 px-3 rounded-lg border border-[#E5E5E5] bg-white text-[#5E5E5E] hover:border-black hover:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Releer todo</span>
                      </button>
                    ))}
                  {onBulkEnableSizesByGender && (
                    <button
                      type="button"
                      onClick={() => {
                        setSizesBulkState({ phase: 'idle' });
                        setSizesBulkOpen(true);
                      }}
                      title="Habilita las tallas según la categoría: Dama 36–39, Hombre 40–44, Unisex 36–44"
                      className="h-10 px-3 rounded-lg border border-black bg-white text-black hover:bg-[#00FF00] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span>Tallas por categoría</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => downloadMetaCatalogCsv(products)}
                    title="Descarga el catálogo para Meta Commerce Manager (Facebook e Instagram Shopping)"
                    className="h-10 px-3 rounded-lg border border-[#E5E5E5] bg-white text-[#5E5E5E] hover:border-black hover:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Catálogo Meta</span>
                  </button>
                  {onBulkSaveProducts && (
                    <button
                      type="button"
                      onClick={() => setOptimizerOpen(true)}
                      className="h-10 px-3 rounded-lg border border-black bg-white text-black hover:bg-[#00FF00] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageDown className="w-3.5 h-3.5" />
                      <span>Optimizar Imágenes</span>
                    </button>
                  )}
                  {confirmResetCatalog ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onResetCatalog();
                          setConfirmResetCatalog(false);
                        }}
                        className="h-9 px-3 rounded-lg bg-[#ba1a1a] text-white font-display text-[11px] font-bold uppercase cursor-pointer"
                      >
                        Confirmar Restaurar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetCatalog(false)}
                        className="h-9 px-3 rounded-lg border border-[#E5E5E5] text-xs font-semibold cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetCatalog(true)}
                      className="h-10 px-3 rounded-lg border border-[#E5E5E5] bg-white text-[#5E5E5E] hover:border-black hover:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restaurar Catálogo</span>
                    </button>
                  )}
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="font-display text-sm font-bold uppercase text-black">
                    Ningún modelo coincide con la búsqueda
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setProductSearch('');
                      setProductCategory('Todos');
                      setProductGender('Todos');
                    }}
                    className="h-9 px-4 rounded-lg border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase cursor-pointer"
                  >
                    Limpiar Filtros
                  </button>
                </div>
              ) : (
                <>
                  {/* Tabla Escritorio */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E5E5E5] text-[#707070] uppercase text-[10px]">
                          <th className="py-2.5 pr-3 font-bold">Silueta / SKU</th>
                          <th className="py-2.5 px-3 font-bold">Categoría</th>
                          <th className="py-2.5 px-3 font-bold">Stock Rápido Tallas EUR (Clic para alternar)</th>
                          <th className="py-2.5 px-3 font-bold text-right">Precio COP</th>
                          <th className="py-2.5 pl-3 font-bold text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5]">
                        {visibleProducts.map((product) => (
                          <tr key={product.id} className="hover:bg-[#F5F5F5]/60">
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-3">
                                <div className="w-14 h-11 rounded bg-[#F5F5F5] border border-[#E5E5E5] overflow-hidden shrink-0">
                                  <ResilientImage
                                    src={getProductThumb(product)}
                                    fallbackSrc={product.image}
                                    alt={product.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-semibold text-black truncate max-w-[200px]">
                                      {product.name}
                                    </span>
                                    {cloudProductIds && (
                                      <span
                                        className={`text-[9px] font-display font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                          cloudProductIds.has(product.id)
                                            ? 'bg-[#00FF00]/30 text-[#026e00]'
                                            : 'bg-[#F5F5F5] text-[#707070] border border-[#E5E5E5]'
                                        }`}
                                      >
                                        {cloudProductIds.has(product.id) ? 'En Firebase' : 'Solo local'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#707070] font-mono">
                                    {product.sku} · {product.brand}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="font-medium text-black">{product.category}</div>
                              <div className="text-[11px] text-[#707070]">{product.gender}</div>
                            </td>

                            <td className="py-3 px-3">
                              <div className="flex flex-wrap gap-1 max-w-[280px]">
                                {product.sizes.map((sz) => (
                                  <button
                                    key={sz.size}
                                    type="button"
                                    onClick={() => onToggleProductSize(product.id, sz.colSize)}
                                    title={`EUR ${sz.colSize}: ${sz.inStock ? 'En stock' : 'Agotado'}`}
                                    className={`h-7 min-w-[32px] px-1.5 rounded border font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                                      sz.inStock
                                        ? 'border-black bg-[#00FF00]/25 text-black hover:bg-[#00FF00]'
                                        : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#9A9A9A] line-through hover:border-black'
                                    }`}
                                  >
                                    {sz.colSize}
                                  </button>
                                ))}
                              </div>
                            </td>

                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <div className="font-mono font-bold text-black tabular-nums">
                                {formatCOP(product.priceCop)}
                              </div>
                              {product.isOffer && product.discountPercent && (
                                <div className="text-[10px] font-mono text-[#ba1a1a] font-bold">
                                  OFERTA -{product.discountPercent}%
                                </div>
                              )}
                            </td>

                            <td className="py-3 pl-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(product)}
                                  aria-label={`Editar ${product.name}`}
                                  className="h-8 px-2.5 rounded border border-[#E5E5E5] bg-white hover:border-black text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Editar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onInspectProduct(product)}
                                  aria-label={`Ver ${product.name} en tienda`}
                                  className="h-8 w-8 rounded border border-[#E5E5E5] bg-white hover:border-black inline-flex items-center justify-center cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                                {confirmDeleteId === product.id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteProduct(product.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="h-8 px-2.5 rounded bg-[#ba1a1a] text-white text-[10px] font-display font-bold uppercase cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(product.id)}
                                    aria-label={`Eliminar ${product.name}`}
                                    className="h-8 w-8 rounded border border-[#E5E5E5] bg-white text-[#707070] hover:border-[#ba1a1a] hover:text-[#ba1a1a] inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Tarjetas Móvil */}
                  <div className="md:hidden space-y-3">
                    {visibleProducts.map((product) => (
                      <div
                        key={product.id}
                        className="border border-[#E5E5E5] rounded-xl p-3.5 space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-12 rounded bg-[#F5F5F5] border border-[#E5E5E5] overflow-hidden shrink-0">
                            <ResilientImage
                              src={getProductThumb(product)}
                                    fallbackSrc={product.image}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-sm text-black truncate">
                                {product.name}
                              </span>
                              {cloudProductIds && (
                                <span
                                  className={`text-[9px] font-display font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                    cloudProductIds.has(product.id)
                                      ? 'bg-[#00FF00]/30 text-[#026e00]'
                                      : 'bg-[#F5F5F5] text-[#707070] border border-[#E5E5E5]'
                                  }`}
                                >
                                  {cloudProductIds.has(product.id) ? 'Firebase' : 'Local'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-[#707070]">
                              {product.sku} · {product.category} · {product.gender}
                            </div>
                            <div className="font-mono text-sm font-bold text-black mt-1 tabular-nums">
                              {formatCOP(product.priceCop)}
                              {product.isOffer && product.discountPercent && (
                                <span className="ml-2 text-xs text-[#ba1a1a]">
                                  (-{product.discountPercent}%)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div>
                          <span className="block text-[10px] font-bold uppercase text-[#707070] mb-1.5">
                            Tallas EUR (toca para alternar stock)
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {product.sizes.map((sz) => (
                              <button
                                key={sz.size}
                                type="button"
                                onClick={() => onToggleProductSize(product.id, sz.colSize)}
                                className={`h-8 min-w-[36px] px-2 rounded border font-mono text-[11px] font-bold cursor-pointer ${
                                  sz.inStock
                                    ? 'border-black bg-[#00FF00]/25 text-black'
                                    : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#9A9A9A] line-through'
                                }`}
                              >
                                {sz.colSize}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E5E5]">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="h-9 px-3 rounded border border-black text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(product.id)}
                            className="h-9 px-3 rounded border border-[#E5E5E5] text-xs font-semibold text-[#ba1a1a] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {filteredProducts.length > 0 && (() => {
                    const total = productTotalPages;
                    const cur = currentProductPage;
                    const nums = Array.from(new Set([1, cur - 1, cur, cur + 1, total]))
                      .filter((n) => n >= 1 && n <= total)
                      .sort((a, b) => a - b);
                    const btn =
                      'h-9 min-w-9 px-3 rounded-lg border font-mono text-xs font-semibold tabular-nums cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';
                    const from = (cur - 1) * productPageSize + 1;
                    const to = Math.min(cur * productPageSize, filteredProducts.length);
                    return (
                      <div className="pt-5 flex flex-col items-center gap-3 text-xs">
                        <nav aria-label="Páginas del inventario" className="flex flex-wrap items-center justify-center gap-1.5">
                          <button type="button" className={`${btn} border-[#E5E5E5] bg-white`} disabled={cur <= 1} onClick={() => goToProductPage(cur - 1)}>
                            ‹ Anterior
                          </button>
                          {nums.map((n, i) => (
                            <span key={n} className="inline-flex items-center gap-1.5">
                              {i > 0 && n - nums[i - 1] > 1 && <span className="text-[#9a9a9a] px-0.5">…</span>}
                              <button
                                type="button"
                                aria-current={n === cur ? 'page' : undefined}
                                onClick={() => goToProductPage(n)}
                                className={`${btn} ${n === cur ? 'border-black bg-black text-[#00FF00]' : 'border-[#E5E5E5] bg-white hover:border-black'}`}
                              >
                                {n}
                              </button>
                            </span>
                          ))}
                          <button type="button" className={`${btn} border-[#E5E5E5] bg-white`} disabled={cur >= total} onClick={() => goToProductPage(cur + 1)}>
                            Siguiente ›
                          </button>
                        </nav>
                        <div className="flex flex-wrap items-center justify-center gap-3 text-[#707070]">
                          <span className="font-mono tabular-nums">
                            {from}–{to} de {filteredProducts.length} · página {cur} de {total}
                          </span>
                          <label className="inline-flex items-center gap-1.5">
                            <span>Ir a</span>
                            <input
                              type="number"
                              min={1}
                              max={total}
                              defaultValue={cur}
                              key={cur}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') goToProductPage(Number((e.target as HTMLInputElement).value) || 1);
                              }}
                              onBlur={(e) => {
                                const v = Number(e.target.value) || 1;
                                if (v !== cur) goToProductPage(v);
                              }}
                              className="w-16 h-8 px-2 rounded-lg border border-[#E5E5E5] bg-white font-mono text-xs tabular-nums"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1.5">
                            <span>Por página</span>
                            <select
                              value={productPageSize}
                              onChange={(e) => {
                                setProductPageSize(Number(e.target.value));
                                setProductPage(1);
                              }}
                              className="h-8 px-2 rounded-lg border border-[#E5E5E5] bg-white text-xs"
                            >
                              {INVENTORY_PAGE_SIZES.map((n) => (
                                <option key={n} value={n}>{n}</option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          )}

          {/* ==================== 3. PEDIDOS Y VENTAS ==================== */}
          {section === 'pedidos' && (
            <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E5E5E5]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'activos', label: 'En Proceso' },
                      { id: 'entregados', label: 'Entregados' },
                      { id: 'cancelados', label: 'Cancelados' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOrderStatusTab(tab.id)}
                      className={`h-9 px-3 rounded-lg border text-xs font-display font-bold uppercase tracking-[0.04em] cursor-pointer ${
                        orderStatusTab === tab.id
                          ? 'border-black bg-[#1c1b1b] text-[#00FF00]'
                          : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#5E5E5E] hover:border-black'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full lg:w-72">
                  <Search className="w-4 h-4 text-[#707070] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Buscar #ID, cliente o ciudad..."
                    aria-label="Buscar pedidos"
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] text-xs text-black focus:border-black focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="font-display text-sm font-bold uppercase text-black">
                    No hay pedidos en esta vista
                  </p>
                  <p className="text-xs text-[#707070] max-w-md mx-auto">
                    Los pedidos completados en el checkout aparecerán aquí automáticamente, o puedes registrar una venta directa de tienda física.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (products[0]) setPosProductId(products[0].id);
                      setPosModalOpen(true);
                    }}
                    className="h-10 px-4 rounded-lg border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase cursor-pointer"
                  >
                    + Registrar Venta POS Granada
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => (
                    <div
                      key={order.id}
                      className="border border-[#E5E5E5] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-black transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-black">#{order.id}</span>
                          <span className="text-[#707070]">·</span>
                          <span className="text-[#707070]">{order.createdAt}</span>
                          <span className="text-[#707070]">·</span>
                          <span className="font-semibold text-black">{order.customerName}</span>
                          <span className="text-[#707070]">({order.phone})</span>
                        </div>

                        <div className="text-xs text-[#5E5E5E]">
                          {order.city} · {order.address} · Pago:{' '}
                          <strong className="text-black uppercase">
                            {PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod}
                          </strong>
                        </div>

                        {order.paymentProofUrl ? (
                          <a
                            href={order.paymentProofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-xs font-semibold text-[#026e00] hover:underline"
                          >
                            <img
                              src={order.paymentProofUrl}
                              alt={`Comprobante del pedido ${order.id}`}
                              loading="lazy"
                              className="h-12 w-12 rounded border border-[#E5E5E5] object-cover bg-[#F5F5F5]"
                            />
                            <span>Ver comprobante de pago</span>
                          </a>
                        ) : needsPaymentProof(order.paymentMethod) && order.status !== 'Cancelado' ? (
                          <div className="text-[11px] font-semibold text-[#b45309]">
                            Sin comprobante de pago todavía
                          </div>
                        ) : null}
                        {order.paymentMethod === 'addi' && addiStatuses[order.id] && (
                          <div
                            className={`text-[11px] font-semibold ${
                              addiStatuses[order.id] === 'APPROVED'
                                ? 'text-[#026e00]'
                                : ADDI_FINAL_FAIL.includes(addiStatuses[order.id])
                                  ? 'text-[#ba1a1a]'
                                  : 'text-[#b45309]'
                            }`}
                          >
                            Addi: {ADDI_STATUS_LABELS[addiStatuses[order.id]] ?? addiStatuses[order.id]}
                          </div>
                        )}

                        <ul className="flex flex-wrap gap-2 pt-1">
                          {order.items.map((i, idx) => (
                            <li
                              key={`${i.id}-${i.size}-${idx}`}
                              className="flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white p-1.5 pr-3 max-w-full"
                            >
                              {i.image ? (
                                <img
                                  src={i.image}
                                  alt={i.name}
                                  loading="lazy"
                                  className="h-12 w-12 rounded object-cover bg-[#F5F5F5] shrink-0"
                                />
                              ) : (
                                <span className="h-12 w-12 rounded bg-[#F5F5F5] shrink-0" />
                              )}
                              <span className="min-w-0 text-xs leading-snug">
                                <span className="block font-semibold text-black truncate max-w-[180px] sm:max-w-[240px]">
                                  {i.name}
                                </span>
                                <span className="text-[#5E5E5E]">
                                  {i.size} · x{i.quantity}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>

                        <button
                          type="button"
                          onClick={() => setShippingOrder(order)}
                          className="mt-1 h-9 px-3 rounded-lg border border-black bg-white text-black text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00FF00] cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          Ver datos de envío
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                        <div className="w-full lg:w-auto text-left lg:text-right">
                          <span className="block text-[10px] font-bold uppercase text-[#707070]">
                            Total COP
                          </span>
                          <span className="font-mono text-base font-bold text-black tabular-nums">
                            {formatCOP(order.totalCop)}
                          </span>
                        </div>

                        <select
                          aria-label={`Estado del pedido ${order.id}`}
                          value={order.status}
                          onChange={(e) =>
                            onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          className="h-10 px-3 rounded-lg border border-black bg-[#F5F5F5] text-xs font-semibold text-black cursor-pointer flex-1 min-w-0 lg:flex-none"
                        >
                          {!ORDER_STATUS_OPTIONS.includes(order.status as OrderStatus) && (
                            <option value={order.status}>{order.status}</option>
                          )}
                          {ORDER_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        {onDeleteOrder && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteOrderError(null);
                              setOrderToDelete(order);
                            }}
                            aria-label={`Eliminar pedido ${order.id}`}
                            title="Eliminar pedido"
                            className="h-10 w-10 shrink-0 rounded-lg border border-[#E5E5E5] text-[#ba1a1a] inline-flex items-center justify-center hover:border-[#ba1a1a] hover:bg-[#ba1a1a]/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(ordersHasMore || orders.length > 0) && (
                <div className="pt-2 flex flex-col items-center gap-2">
                  <p className="text-[11px] text-[#707070] text-center">
                    Mostrando {orders.length}
                    {orderStats && orderStats.total > orders.length ? ` de ${orderStats.total}` : ''} pedidos · del más reciente al más antiguo
                  </p>
                  {ordersHasMore && onLoadMoreOrders && (
                    <button
                      type="button"
                      onClick={onLoadMoreOrders}
                      disabled={ordersLoadingMore}
                      className="w-full sm:w-auto h-10 px-5 rounded-lg border border-black bg-white text-black font-display text-xs font-bold uppercase inline-flex items-center justify-center gap-2 hover:bg-[#F5F5F5] disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${ordersLoadingMore ? 'animate-spin' : ''}`} />
                      {ordersLoadingMore ? 'Cargando…' : 'Cargar pedidos anteriores'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================== 4. RESERVAS GRANADA ==================== */}
          {section === 'reservas' && (
            <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
              <div className="pb-3 border-b border-[#E5E5E5] flex items-center justify-between">
                <div>
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.04em] text-black">
                    Agenda Flagship Barrio Granada ({reservations.length})
                  </h2>
                  <p className="text-xs text-[#707070]">
                    Control de sorteos presenciales y citas privadas en Av. 9 Norte #15N-42.
                  </p>
                </div>
              </div>

              {reservations.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#707070]">
                  No hay reservas registradas desde la sección Tienda Granada aún.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E5E5]">
                  {reservations.map((res) => (
                    <div
                      key={res.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-black">{res.id}</span>
                          <span className="text-[#707070]">·</span>
                          <span className="font-semibold text-black">{res.fullName}</span>
                          <span className="text-[#707070]">·</span>
                          <span className="text-[#026e00] font-semibold">{res.visitType}</span>
                        </div>
                        <div className="text-[#5E5E5E]">
                          {res.dateSlot} · Talla {res.preferredSize} · {res.phone} · {res.email}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Estado reserva ${res.id}`}
                          value={res.status ?? 'Confirmada'}
                          onChange={(e) =>
                            onUpdateReservationStatus(
                              res.id,
                              e.target.value as ReservationStatus
                            )
                          }
                          className="h-9 px-3 rounded-lg border border-black bg-[#F5F5F5] text-xs font-semibold text-black cursor-pointer"
                        >
                          {RESERVATION_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onDeleteReservation(res.id)}
                          aria-label={`Eliminar reserva ${res.id}`}
                          className="h-9 w-9 rounded-lg border border-[#E5E5E5] text-[#707070] hover:border-[#ba1a1a] hover:text-[#ba1a1a] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'meta' && <MetaIntegrationPanel products={products} />}

          {/* ==================== 5. CONFIGURACIÓN TIENDA ==================== */}
          {section === 'configuracion' && (
            <div className="space-y-6 max-w-3xl">
              <form
                onSubmit={handleSaveSettingsSubmit}
                className="bg-white border border-[#E5E5E5] rounded-xl p-6 space-y-5"
              >
                <div className="pb-3 border-b border-[#E5E5E5]">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.04em] text-black">
                    Parámetros Comerciales en Vivo
                  </h2>
                  <p className="text-xs text-[#707070] mt-1">
                    Los cambios aplican inmediatamente en la barra superior, galería de productos y carrito de compras.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-black mb-1.5">
                      Umbral Envío Gratis (COP)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={settingsDraft.freeShippingThresholdCop}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          freeShippingThresholdCop: Number(e.target.value),
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-black font-mono text-sm tabular-nums focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                    <span className="block text-[11px] text-[#707070] mt-1 font-mono">
                      Vista previa: {formatCOP(settingsDraft.freeShippingThresholdCop || 0)}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-black mb-1.5">
                      Texto Barra Superior
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.topAnnouncement}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          topAnnouncement: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-black text-sm focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSettings();
                      setSettingsDraft({
                        freeShippingThresholdCop: 0,
                        promoCode: 'CALI10',
                        promoDiscountPercent: 10,
                        topAnnouncement: 'ENVÍOS SEGUROS A TODA COLOMBIA',
                      });
                    }}
                    className="h-10 px-4 rounded-lg border border-[#E5E5E5] text-xs font-semibold text-[#5E5E5E] hover:border-black hover:text-black cursor-pointer"
                  >
                    Restaurar Valores Base
                  </button>

                  <button
                    type="submit"
                    className="h-10 px-6 rounded-lg border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer"
                  >
                    Guardar Cambios
                  </button>
                </div>

                {settingsSavedNotice && (
                  <div className="bg-[#00FF00]/20 border border-[#026e00] rounded-lg px-3 py-2 text-xs font-semibold text-[#026e00] flex items-center gap-2">
                    <Check className="w-4 h-4" />
                    <span>Configuración actualizada y sincronizada con la tienda.</span>
                  </div>
                )}
              </form>

              {/* Bloque Firebase Storage */}
              <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E5E5]">
                  <div>
                    <h3 className="font-display text-sm font-bold uppercase tracking-[0.04em] text-black flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-[#026e00]" />
                      <span>Almacenamiento de Imágenes (Firebase Storage)</span>
                    </h3>
                    <p className="text-xs font-mono text-[#026e00] mt-1 break-all">
                      Bucket activo: {firebaseStorageBucketUrl}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="h-9 px-3.5 rounded-lg border border-black bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-black hover:text-[#00FF00] transition-colors">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Subir Imágenes</span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="sr-only"
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []);
                          e.target.value = '';
                          void (async () => {
                            for (const file of files) {
                              // El nombre original queda en el archivo para reconocerlo luego
                              await handleUploadImageFile(file, file.name.replace(/\.[^.]+$/, ''));
                            }
                          })();
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void loadStorageGallery()}
                      disabled={storageLoading}
                      className="h-9 px-3.5 rounded-lg border border-black bg-white text-black font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F5F5F5]"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${storageLoading ? 'animate-spin' : ''}`} />
                      <span>Listar Storage</span>
                    </button>
                  </div>
                </div>

                {uploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono font-bold">
                      <span>Comprimiendo y subiendo a {firebaseStorageBucketUrl}...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full bg-[#F5F5F5] border border-black rounded overflow-hidden">
                      <div
                        className="h-full bg-[#00FF00] transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {storageNotice && (
                  <div className="bg-[#00FF00]/20 border border-[#026e00] rounded-lg px-3 py-2 text-xs font-semibold text-[#026e00]">
                    {storageNotice}
                  </div>
                )}

                {storageError && (
                  <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded-lg p-3 text-xs text-[#ba1a1a] font-medium space-y-2">
                    <div>{storageError}</div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(storageRulesText);
                            setCopiedStorageRules(true);
                            window.setTimeout(() => setCopiedStorageRules(false), 2500);
                          } catch {
                            // Clipboard blocked
                          }
                        }}
                        className="h-8 px-3 rounded border border-black bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedStorageRules ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedStorageRules ? '¡Storage Rules Copiadas!' : 'Copiar storage.rules'}</span>
                      </button>
                      <a
                        href={`https://console.firebase.google.com/project/${firebaseProjectId}/storage/rules`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded border border-black bg-white text-black font-display text-[10px] font-bold uppercase inline-flex items-center gap-1.5 hover:bg-[#F5F5F5]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Abrir Storage → Rules</span>
                      </a>
                    </div>
                  </div>
                )}

                {storageGallery.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {storageGallery.map((item) => (
                      <div
                        key={item.fullPath}
                        className="border border-[#E5E5E5] rounded-lg overflow-hidden bg-[#F5F5F5] flex flex-col"
                      >
                        <div className="aspect-square bg-white">
                          <ResilientImage
                            src={item.url}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-2 flex items-center justify-between gap-1 text-[10px]">
                          <span className="font-mono truncate text-[#5E5E5E]" title={item.name}>
                            {item.name}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(item.url);
                                setStorageNotice(`Enlace de ${item.name} copiado (pégalo en foto1/foto2/foto3 del CSV)`);
                              } catch {
                                setStorageError('No se pudo copiar el enlace');
                              }
                            }}
                            aria-label={`Copiar enlace de ${item.name}`}
                            title="Copiar enlace para el CSV"
                            className="text-[#707070] hover:text-black cursor-pointer shrink-0 ml-auto"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteStoredProductImage(item.fullPath);
                                setStorageGallery((prev) =>
                                  prev.filter((g) => g.fullPath !== item.fullPath)
                                );
                                setStorageNotice('Archivo eliminado de Storage');
                              } catch (err) {
                                setStorageError(
                                  err instanceof Error ? err.message : String(err)
                                );
                              }
                            }}
                            aria-label={`Eliminar ${item.name}`}
                            className="text-[#707070] hover:text-[#ba1a1a] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== MODAL CREAR / EDITAR SNEAKER ==================== */}
      {optimizerOpen && onBulkSaveProducts && (
        <ImageOptimizerDialog
          products={products}
          orders={orders}
          onSaveProducts={onBulkSaveProducts}
          onClose={() => setOptimizerOpen(false)}
        />
      )}

      {limitDialogOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Límite de almacenamiento"
          onClick={() => setLimitDialogOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto w-12 h-12 rounded-full bg-red-100 text-red-700 flex items-center justify-center">
              <HardDrive className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-bold uppercase text-black">Alcanzaste el límite de memoria</h2>
            <p className="text-sm text-[#444]">
              Tu tienda llegó a {PRODUCT_LIMIT} productos. Comunícate con soporte para ampliar la memoria de
              almacenamiento en la nube.
            </p>
            <p className="text-xs text-[#707070]">Puedes seguir editando o eliminando los productos existentes.</p>
            <button
              type="button"
              onClick={() => setLimitDialogOpen(false)}
              className="w-full h-11 rounded-lg bg-black text-white font-display text-xs font-bold uppercase cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {importOpen && onImportProducts && (
        <ProductImportDialog
          products={products}
          onImport={onImportProducts}
          onClose={() => setImportOpen(false)}
        />
      )}

      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isCreatingProduct ? 'Nuevo Sneaker' : 'Editar Sneaker'}
          onClick={() => setEditingProduct(null)}
        >
          <div
            className="w-full max-w-2xl bg-white border-[1.5px] border-black rounded-xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-black flex items-center justify-between shrink-0">
              <h2 className="font-display text-lg font-bold uppercase tracking-[-0.02em]">
                {isCreatingProduct ? 'Agregar Nuevo Sneaker' : `Editar: ${editingProduct.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Cerrar editor"
                className="h-9 w-9 rounded border border-black flex items-center justify-center hover:bg-[#00FF00] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              id="admin-product-form"
              onSubmit={handleProductFormSubmit}
              className="p-6 overflow-y-auto space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Nombre del Modelo *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name: e.target.value })
                    }
                    placeholder="Cali Pulse Runner Volt"
                    className="w-full h-10 px-3 rounded-lg border border-black text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Marca / Línea *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProduct.brand}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, brand: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-black text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={editingProduct.sku}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, sku: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-black font-mono text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Colorway
                  </label>
                  <input
                    type="text"
                    value={editingProduct.colorway}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, colorway: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-black text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Categoría
                  </label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as SneakerCategory,
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-black bg-white font-semibold"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Género
                  </label>
                  <select
                    value={editingProduct.gender}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        gender: e.target.value as 'Hombre' | 'Mujer' | 'Unisex',
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-black bg-white font-semibold"
                  >
                    <option value="Hombre">Hombre</option>
                    <option value="Mujer">Mujer</option>
                    <option value="Unisex">Unisex</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Etiqueta Destacada
                  </label>
                  <select
                    value={editingProduct.badge ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        badge: (e.target.value || undefined) as Sneaker['badge'],
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-black bg-white font-semibold"
                  >
                    <option value="">Sin etiqueta</option>
                    <option value="NUEVO DROP">NUEVO DROP</option>
                    <option value="MÁS VENDIDO">MÁS VENDIDO</option>
                    <option value="EXCLUSIVO">EXCLUSIVO</option>
                    <option value="SOLO 3 PARES">SOLO 3 PARES</option>
                    <option value="ARCHIVO">ARCHIVO</option>
                  </select>
                </div>
              </div>

              {/* Precios y Ofertas */}
              <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg p-4 space-y-3">
                {(() => {
                  const offer = Boolean(editingProduct.isOffer);
                  const normalPrice = offer
                    ? Number(editingProduct.originalPriceCop ?? editingProduct.priceCop) || 0
                    : Number(editingProduct.priceCop) || 0;
                  const offerPrice = offer ? Number(editingProduct.priceCop) || 0 : 0;
                  const pct =
                    offer && normalPrice > 0 && offerPrice > 0 && offerPrice < normalPrice
                      ? Math.round((1 - offerPrice / normalPrice) * 100)
                      : 0;
                  const invalidOffer = offer && offerPrice > 0 && offerPrice >= normalPrice;
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold uppercase tracking-[0.06em] mb-1">Precio Normal (COP)</label>
                        <input
                          type="number"
                          min={10000}
                          step={1000}
                          value={normalPrice || ''}
                          onChange={(e) => {
                            const v = Number(e.target.value) || 0;
                            setEditingProduct(
                              offer
                                ? {
                                    ...editingProduct,
                                    originalPriceCop: v,
                                    discountPercent:
                                      v > editingProduct.priceCop
                                        ? Math.round((1 - editingProduct.priceCop / v) * 100)
                                        : editingProduct.discountPercent,
                                  }
                                : { ...editingProduct, priceCop: v }
                            );
                          }}
                          className="w-full h-10 px-3 rounded-lg border border-black bg-white font-mono text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                          Precio con Descuento (COP)
                        </label>
                        <input
                          type="number"
                          min={10000}
                          step={1000}
                          placeholder="Opcional · ej. 120000"
                          value={offer ? offerPrice || '' : ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              setEditingProduct({
                                ...editingProduct,
                                isOffer: false,
                                priceCop: normalPrice,
                                originalPriceCop: undefined,
                                discountPercent: undefined,
                              });
                              return;
                            }
                            const v = Number(raw) || 0;
                            setEditingProduct({
                              ...editingProduct,
                              isOffer: true,
                              originalPriceCop: normalPrice,
                              priceCop: v,
                              discountPercent:
                                normalPrice > v ? Math.round((1 - v / normalPrice) * 100) : undefined,
                            });
                          }}
                          className={`w-full h-10 px-3 rounded-lg border bg-white font-mono text-sm tabular-nums ${
                            invalidOffer ? 'border-red-500' : 'border-black'
                          }`}
                        />
                        {invalidOffer && (
                          <p className="text-[11px] text-red-600 mt-1">Debe ser menor que el precio normal.</p>
                        )}
                      </div>
                      <div>
                        <label className="block font-bold uppercase tracking-[0.06em] mb-1">Descuento</label>
                        <div className="w-full h-10 px-3 rounded-lg border border-[#E5E5E5] bg-white font-mono text-sm tabular-nums flex items-center justify-between">
                          <span className={pct > 0 ? 'text-[#026e00] font-bold' : 'text-[#9a9a9a]'}>
                            {pct > 0 ? `-${pct}%` : 'Sin descuento'}
                          </span>
                          {pct > 0 && (
                            <span className="text-[11px] text-[#707070]">ahorra {formatCOP(normalPrice - offerPrice)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct.isNew)}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isNew: e.target.checked })
                      }
                      className="w-4 h-4 accent-black"
                    />
                    <span>Nuevo Lanzamiento</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct.isBestSeller)}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          isBestSeller: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-black"
                    />
                    <span>Más Vendido</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct.isOffer)}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          isOffer: e.target.checked,
                          priceCop: e.target.checked
                            ? editingProduct.priceCop
                            : Number(editingProduct.originalPriceCop ?? editingProduct.priceCop) || editingProduct.priceCop,
                          discountPercent: e.target.checked ? editingProduct.discountPercent : undefined,
                          originalPriceCop: e.target.checked
                            ? editingProduct.originalPriceCop ?? editingProduct.priceCop
                            : undefined,
                        })
                      }
                      className="w-4 h-4 accent-black"
                    />
                    <span>En Special Sale / Oferta</span>
                  </label>
                </div>
              </div>

              {/* Imagen de Estudio + Firebase Storage */}
              <div className="space-y-3 border border-[#E5E5E5] rounded-lg p-4 bg-[#F5F5F5]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block font-bold uppercase tracking-[0.06em] text-black">
                      Fotos del Producto (hasta {MAX_PRODUCT_IMAGES})
                    </label>
                    <span className="text-[10px] font-mono text-[#026e00]">
                      {firebaseStorageBucketUrl}/sneakers
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="h-9 px-3 rounded-lg border border-black bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-black hover:text-[#00FF00] transition-colors">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Subir Foto {imageSlot + 1}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          const hint = editingProduct.sku || editingProduct.name || 'sneaker';
                          const slot = imageSlot;
                          void handleUploadImageFile(file, hint, (url) => {
                            applyImageToSlot(url, slot);
                            // La foto principal también genera su miniatura liviana para el catálogo
                            if (slot === 0 && file) {
                              void uploadProductThumbnail(file, hint)
                                .then((thumbnail) =>
                                  setEditingProduct((prev) =>
                                    prev && prev.image === url ? { ...prev, thumbnail } : prev
                                  )
                                )
                                .catch(() => {
                                  // Sin miniatura se usa la foto principal
                                });
                            }
                          });
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showStoragePicker;
                        setShowStoragePicker(next);
                        if (next && storageGallery.length === 0) {
                          void loadStorageGallery();
                        }
                      }}
                      className="h-9 px-3 rounded-lg border border-black bg-white text-black font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F5F5F5]"
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      <span>{showStoragePicker ? 'Ocultar Storage' : 'Ver Storage'}</span>
                    </button>
                  </div>
                </div>

                {uploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono font-bold">
                      <span>Comprimiendo y subiendo imagen a Storage...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full bg-white border border-black rounded overflow-hidden">
                      <div
                        className="h-full bg-[#00FF00] transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {storageNotice && (
                  <div className="bg-[#00FF00]/20 border border-[#026e00] rounded px-3 py-1.5 text-[11px] font-semibold text-[#026e00]">
                    {storageNotice}
                  </div>
                )}

                {storageError && (
                  <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-2.5 text-[11px] font-medium text-[#ba1a1a] space-y-2">
                    <div>{storageError}</div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(storageRulesText);
                            setCopiedStorageRules(true);
                            window.setTimeout(() => setCopiedStorageRules(false), 2500);
                          } catch {
                            // Clipboard blocked
                          }
                        }}
                        className="h-7 px-2.5 rounded border border-black bg-[#00FF00] text-black font-display text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedStorageRules ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedStorageRules ? '¡Copiadas!' : 'Copiar storage.rules'}</span>
                      </button>
                      <a
                        href={`https://console.firebase.google.com/project/${firebaseProjectId}/storage/rules`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-7 px-2.5 rounded border border-black bg-white text-black font-display text-[10px] font-bold uppercase inline-flex items-center gap-1 hover:bg-[#F5F5F5]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Abrir Storage → Rules</span>
                      </a>
                    </div>
                  </div>
                )}

                {/* Las 3 fotos: elige una casilla y luego sube, pega un enlace o elige de la galería */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {Array.from({ length: MAX_PRODUCT_IMAGES }, (_, slot) => {
                    const slotUrl = getProductImages(editingProduct)[slot] ?? '';
                    const active = imageSlot === slot;
                    return (
                      <div
                        key={slot}
                        onClick={() => setImageSlot(slot)}
                        className={`rounded-lg border-2 bg-white p-2 space-y-1.5 cursor-pointer ${
                          active ? 'border-black ring-2 ring-[#00FF00]' : 'border-[#E5E5E5]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase">
                            Foto {slot + 1}
                            {slot === 0 ? ' · Principal' : ''}
                          </span>
                          {slotUrl && slot > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                applyImageToSlot('', slot);
                              }}
                              aria-label={`Quitar foto ${slot + 1}`}
                              className="h-5 w-5 rounded border border-[#E5E5E5] flex items-center justify-center hover:border-[#ba1a1a] hover:text-[#ba1a1a]"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <div className="aspect-square rounded border border-[#E5E5E5] bg-[#F5F5F5] overflow-hidden flex items-center justify-center">
                          {slotUrl ? (
                            <ResilientImage
                              src={slotUrl}
                              alt={`${editingProduct.name || 'Producto'} — foto ${slot + 1}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImagePlus className="w-6 h-6 text-[#B0B0B0]" />
                          )}
                        </div>
                        <input
                          type="text"
                          value={slotUrl}
                          onFocus={() => setImageSlot(slot)}
                          onChange={(e) => applyImageToSlot(e.target.value, slot)}
                          placeholder="URL de la foto"
                          aria-label={`URL de la foto ${slot + 1}`}
                          className="w-full h-8 px-2 rounded border border-black bg-white font-mono text-[10px]"
                        />
                      </div>
                    );
                  })}
                </div>
                <p className="text-[10px] text-[#707070]">
                  Casilla activa: <b>Foto {imageSlot + 1}</b>. Lo que subas o elijas abajo se pone en esa casilla.
                </p>

                {showStoragePicker && (
                  <div className="bg-white border border-[#E5E5E5] rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold uppercase text-black">
                        Archivos en gs://worldtenniscali-551d9.firebasestorage.app
                      </span>
                      <button
                        type="button"
                        onClick={() => void loadStorageGallery()}
                        className="text-[#026e00] font-bold uppercase cursor-pointer"
                      >
                        {storageLoading ? 'Cargando...' : 'Actualizar'}
                      </button>
                    </div>
                    {storageGallery.length === 0 ? (
                      <p className="text-[11px] text-[#707070]">
                        {storageLoading
                          ? 'Consultando bucket...'
                          : 'No hay imágenes subidas aún en /sneakers/ o requiere publicar storage.rules.'}
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                        {storageGallery.map((item) => {
                          const selected = getProductImages(editingProduct).includes(item.url);
                          return (
                            <button
                              key={item.fullPath}
                              type="button"
                              onClick={() => applyImageToSlot(item.url)}
                              title={item.name}
                              className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer ${
                                selected ? 'border-[#00FF00] ring-1 ring-black' : 'border-[#E5E5E5]'
                              }`}
                            >
                              <ResilientImage
                                src={item.url}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-[0.06em] text-[#707070] mb-1.5">
                    O elige una fotografía de estudio base
                  </span>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {LOCAL_PRODUCT_IMAGES.map((img) => {
                      const selected = getProductImages(editingProduct).includes(img.src);
                      return (
                        <button
                          key={img.src}
                          type="button"
                          onClick={() => applyImageToSlot(img.src)}
                          title={img.label}
                          className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer ${
                            selected ? 'border-[#00FF00] ring-1 ring-black' : 'border-[#E5E5E5]'
                          }`}
                        >
                          <ResilientImage
                            src={img.src}
                            alt={img.label}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Tallas disponibles */}
              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-2">
                  Curva de Tallas EUR Disponibles
                </label>
                <div className="flex flex-wrap gap-2">
                  {editingProduct.sizes.map((sz, idx) => (
                    <button
                      key={sz.size}
                      type="button"
                      onClick={() => {
                        const nextSizes = [...editingProduct.sizes];
                        nextSizes[idx] = { ...sz, inStock: !sz.inStock };
                        setEditingProduct({ ...editingProduct, sizes: nextSizes });
                      }}
                      className={`h-10 min-w-[54px] px-2.5 rounded-lg border font-mono text-xs font-bold cursor-pointer ${
                        sz.inStock
                          ? 'border-black bg-[#00FF00] text-black'
                          : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#9A9A9A] line-through'
                      }`}
                    >
                      {sz.colSize}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  value={editingProduct.description}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full p-3 rounded-lg border border-black text-xs"
                />
              </div>
            </form>

            <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#F5F5F5] flex flex-wrap items-center justify-between gap-3 shrink-0">
              {firestoreSyncError ? (
                <span className="text-[11px] font-medium text-[#ba1a1a]">
                  Firestore bloqueado en Firebase Console — se guardará solo local hasta publicar <code className="font-mono font-bold">firestore.rules</code>.
                </span>
              ) : (
                <span className="text-[11px] font-medium text-[#026e00]">
                  Se guardará directamente en Firebase Firestore.
                </span>
              )}
              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="h-10 px-4 rounded-lg border border-black bg-white text-xs font-display font-bold uppercase cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  form="admin-product-form"
                  className="h-10 px-6 rounded-lg border border-black bg-[#00FF00] text-black text-xs font-display font-bold uppercase hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer"
                >
                  {isCreatingProduct ? 'Publicar en Tienda' : 'Guardar Cambios'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL VENTA POS GRANADA ==================== */}
      {shippingOrder && (
        <OrderShippingDialog
          order={orders.find((o) => o.id === shippingOrder.id) ?? shippingOrder}
          onClose={() => setShippingOrder(null)}
        />
      )}

      {sizesBulkOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Actualizar tallas por categoría"
          onClick={() => sizesBulkState.phase !== 'running' && setSizesBulkOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border-[1.5px] border-black p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-display text-base font-bold uppercase text-black">Actualizar tallas por categoría</h3>
              <p className="text-xs text-[#5E5E5E] mt-1.5 leading-relaxed">
                Se marcarán como <strong>disponibles</strong> las tallas de cada categoría. Las demás tallas, los
                precios, fotos y textos no se modifican.
              </p>
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-[#E5E5E5]">
                <tr><td className="py-2 font-semibold">Dama</td><td className="py-2 font-mono">EUR 36 – 39</td><td className="py-2 text-right font-mono tabular-nums">{sizesBulkPreview.counts.Mujer} modelos</td></tr>
                <tr><td className="py-2 font-semibold">Hombre</td><td className="py-2 font-mono">EUR 40 – 44</td><td className="py-2 text-right font-mono tabular-nums">{sizesBulkPreview.counts.Hombre} modelos</td></tr>
                <tr><td className="py-2 font-semibold">Unisex</td><td className="py-2 font-mono">EUR 36 – 44</td><td className="py-2 text-right font-mono tabular-nums">{sizesBulkPreview.counts.Unisex} modelos</td></tr>
              </tbody>
            </table>
            <p className="text-xs font-semibold text-black">
              {sizesBulkPreview.changes} {sizesBulkPreview.changes === 1 ? 'producto cambia' : 'productos cambian'}; los
              que ya tienen su rango completo no se vuelven a guardar.
            </p>

            {sizesBulkState.phase === 'running' && (
              <div className="space-y-1.5">
                <div className="h-2 rounded-full bg-[#E5E5E5] overflow-hidden">
                  <div
                    className="h-full bg-[#00FF00] transition-all"
                    style={{ width: `${sizesBulkState.total ? Math.round((sizesBulkState.saved / sizesBulkState.total) * 100) : 0}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#5E5E5E] font-mono tabular-nums">
                  Guardando {sizesBulkState.saved} / {sizesBulkState.total}…
                </p>
              </div>
            )}
            {sizesBulkState.phase === 'done' && (
              <p className="text-xs text-[#026e00] bg-[#00FF00]/15 border border-[#026e00] rounded p-2">
                Listo: {sizesBulkState.count} productos actualizados en Firebase.
              </p>
            )}
            {sizesBulkState.phase === 'error' && (
              <p className="text-xs text-[#ba1a1a] bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-2">
                {sizesBulkState.message}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={sizesBulkState.phase === 'running'}
                onClick={() => setSizesBulkOpen(false)}
                className="flex-1 h-10 rounded-lg border border-black bg-white text-black font-display text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
              >
                {sizesBulkState.phase === 'done' ? 'Cerrar' : 'Cancelar'}
              </button>
              {sizesBulkState.phase !== 'done' && (
                <button
                  type="button"
                  disabled={sizesBulkState.phase === 'running' || sizesBulkPreview.changes === 0}
                  onClick={runSizesBulk}
                  className="flex-1 h-10 rounded-lg border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                >
                  {sizesBulkState.phase === 'running' ? 'Actualizando…' : 'Actualizar tallas'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {orderToDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar eliminación de pedido"
          onClick={() => !deletingOrder && setOrderToDelete(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-xl border-[1.5px] border-black p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-11 w-11 rounded-lg bg-[#ba1a1a]/10 text-[#ba1a1a] flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold uppercase text-black">
                ¿Eliminar pedido #{orderToDelete.id}?
              </h3>
              <p className="text-xs text-[#5E5E5E] mt-1.5 leading-relaxed">
                {orderToDelete.customerName} · {formatCOP(orderToDelete.totalCop)}
                <br />
                Se borrará de Firebase{orderToDelete.paymentProofUrl ? ' junto con su comprobante de pago' : ''}. Esta acción no se puede deshacer.
              </p>
            </div>
            {deleteOrderError && (
              <p className="text-xs text-[#ba1a1a] bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-2">
                {deleteOrderError}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deletingOrder}
                onClick={() => setOrderToDelete(null)}
                className="flex-1 h-10 rounded-lg border border-black bg-white text-black font-display text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingOrder}
                onClick={confirmDeleteOrder}
                className="flex-1 h-10 rounded-lg border border-[#ba1a1a] bg-[#ba1a1a] text-white font-display text-xs font-bold uppercase cursor-pointer disabled:opacity-60"
              >
                {deletingOrder ? 'Eliminando…' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {posModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar Venta POS"
          onClick={() => setPosModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border-[1.5px] border-black rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-black flex items-center justify-between">
              <h2 className="font-display text-base font-bold uppercase">
                Registrar Venta / Pedido POS
              </h2>
              <button
                type="button"
                onClick={() => setPosModalOpen(false)}
                aria-label="Cerrar modal POS"
                className="h-8 w-8 rounded border border-black flex items-center justify-center hover:bg-[#00FF00] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePosSubmit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  Silueta
                </label>
                <select
                  value={posProductId}
                  onChange={(e) => setPosProductId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-black bg-white font-semibold"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatCOPNumber(p.priceCop)} COP
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Talla (EUR)
                  </label>
                  <select
                    value={posSize}
                    onChange={(e) => setPosSize(e.target.value as UsSize)}
                    className="w-full h-10 px-3 rounded-lg border border-black bg-white font-mono font-bold"
                  >
                    {(Object.keys(SIZE_CONVERSION) as UsSize[]).map((us) => (
                      <option key={us} value={us}>
                        EUR {SIZE_CONVERSION[us].eu}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Ciudad
                  </label>
                  <select
                    value={posCity}
                    onChange={(e) => setPosCity(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-black bg-white font-semibold"
                  >
                    <option value="Cali">Cali</option>
                    <option value="Bogotá">Bogotá</option>
                    <option value="Medellín">Medellín</option>
                    <option value="Barranquilla">Barranquilla</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  Nombre del Cliente *
                </label>
                <input
                  type="text"
                  required
                  value={posCustomerName}
                  onChange={(e) => setPosCustomerName(e.target.value)}
                  placeholder="Mateo Valencia"
                  className="w-full h-10 px-3 rounded-lg border border-black text-sm"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                  WhatsApp / Teléfono
                </label>
                <input
                  type="tel"
                  value={posPhone}
                  onChange={(e) => setPosPhone(e.target.value)}
                  placeholder="+57 315 000 0000"
                  className="w-full h-10 px-3 rounded-lg border border-black text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Entrega
                  </label>
                  <select
                    value={posDelivery}
                    onChange={(e) => setPosDelivery(e.target.value as DeliveryMethod)}
                    className="w-full h-10 px-3 rounded-lg border border-black bg-white font-semibold"
                  >
                    <option value="granada-pickup">Retiro Granada</option>
                    <option value="cali-same-day">Mismo Día Cali</option>
                    <option value="national-express">Exprés Nacional</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-[0.06em] mb-1">
                    Pago
                  </label>
                  <select
                    value={posPayment}
                    onChange={(e) => setPosPayment(e.target.value as PaymentMethod)}
                    className="w-full h-10 px-3 rounded-lg border border-black bg-white font-semibold"
                  >
                    <option value="transferencia">Transferencia / Nequi</option>
                    <option value="efecty">Efecty / Supergiros</option>
                    <option value="card">Tarjeta / Datáfono</option>
                    <option value="contraentrega">Contraentrega</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="h-11 w-full rounded-lg border border-black bg-[#00FF00] text-black font-display text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-[#00FF00] transition-colors cursor-pointer"
              >
                Registrar Venta
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
