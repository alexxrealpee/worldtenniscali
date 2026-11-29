import { AddiReturnNotice } from './components/AddiReturnNotice';
import { applyMetaDomainVerification, initMetaPixel, metaEvents } from './lib/metaPixel';
import { enableSizesForGender, normalizeAllSizes, normalizeProductSizes } from './utils/sizes';
import { withStorePromo } from './utils/storePromo';
import { WhatsAppFloatingButton } from './components/WhatsAppButton';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, User } from 'firebase/auth';
import { ArrowRight, Check } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminPanelView, AdminSection } from './components/AdminPanelView';
import { CartDrawer } from './components/CartDrawer';
import { CatalogGalleryView } from './components/CatalogGalleryView';
import { CategorySplitSection } from './components/CategorySplitSection';
import { BrandShowcase } from './components/BrandShowcase';
import { AddiPaymentSection } from './components/AddiPaymentSection';
import { FreeShippingBanner } from './components/FreeShippingBanner';
import { BrandEntry, matchesBrand } from './data/brands';
import { findColorVariants } from './utils/colorVariants';
import { FlagshipEditorial } from './components/FlagshipEditorial';
import { Footer } from './components/Footer';
import { ActivePage, HeaderChrome, NavHighlight } from './components/HeaderChrome';
import { HeroDrop } from './components/HeroDrop';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OrdersView } from './components/OrdersView';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import { SpecialSaleSection } from './components/SpecialSaleSection';
import { SpotlightDropSection } from './components/SpotlightDropSection';
import { TrustAndConciergeSection } from './components/TrustAndConciergeSection';
import { WishlistDrawer } from './components/WishlistDrawer';
import { HERO_SNEAKER, SNEAKERS, SPOTLIGHT_SNEAKER } from './data/sneakers';
import {
  auth,
  checkIsAdminUser,
  deleteProductFromFirestore,
  deleteReservationFromFirestore,
  ensureAdminRecordInFirestore,
  firebaseProjectId,
  getCustomerProfileFromFirestore,
  saveCustomerProfileToFirestore,
  saveOrderToFirestore,
  fetchMetaIntegration,
  deleteOrderFromFirestore,
  saveProductToFirestore,
  saveReservationToFirestore,
  saveSettingsToFirestore,
  seedProductsToFirestore,
  sendAdminVerificationEmail,
  signOutFirebase,
  subscribeCustomerOrders,
  subscribeCustomerReservations,
  subscribeOrders,
  notifyNewOrder,
  fetchOlderOrders,
  fetchOrderStats,
  backfillOrderTimestamps,
  OrderCursor,
  OrderStats,
  subscribePublicProducts,
  subscribeCatalogSnapshot,
  fetchAllProductsFromServer,
  publishCatalogSnapshot,
  catalogSignature,
  subscribeReservations,
  subscribeStoreSettings,
  testFirestoreConnection,
  updateOrderStatusInFirestore,
  updateReservationStatusInFirestore,
  verifyFirestoreProductsAccess,
} from './lib/firebase';
import { parseOrderDate, sortOrdersNewestFirst } from './utils/orderTime';
import { PRODUCT_LIMIT, PRODUCT_LIMIT_MESSAGE } from './config/limits';
import { readAdminRoute } from './utils/adminRoute';
import { isCatalogNav, readSiteRoute } from './utils/siteRoute';
import {
  CartItem,
  CustomerProfile,
  DropReservation,
  GenderFilter,
  Order,
  OrderStatus,
  ReservationStatus,
  Sneaker,
  SneakerCategory,
  SortOption,
  StoreSettings,
  UsSize,
} from './types/store';
import { FREE_SHIPPING_THRESHOLD_COP } from './utils/formatters';

type FeaturedTab = 'TODOS' | 'LANZAMIENTOS' | 'MÁS VENDIDOS' | 'RETRO ARCHIVO' | 'RUNNING URBANO';

const FEATURED_TABS: FeaturedTab[] = [
  'TODOS',
  'LANZAMIENTOS',
  'MÁS VENDIDOS',
  'RETRO ARCHIVO',
  'RUNNING URBANO',
];

const DEFAULT_STORE_SETTINGS: StoreSettings = {
  freeShippingThresholdCop: FREE_SHIPPING_THRESHOLD_COP,
  promoCode: 'CALI10',
  promoDiscountPercent: 10,
  topAnnouncement: 'ENVÍOS SEGUROS A TODA COLOMBIA',
};

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function isAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash.startsWith('#admin') || window.location.pathname === '/admin';
}

/** "Mis pedidos" también se conserva al actualizar la página. */
function isOrdersUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash === '#pedidos';
}

export default function App() {
  // Página inicial según la dirección (al actualizar se queda en la misma sección)
  const initialSiteRoute = useMemo(() => readSiteRoute(), []);
  const [activePage, setActivePage] = useState<ActivePage>(() =>
    isAdminUrl()
      ? 'admin'
      : isOrdersUrl()
        ? 'orders'
        : initialSiteRoute.page === 'catalogo' || initialSiteRoute.page === 'marca'
          ? 'catalog'
          : 'storefront'
  );
  const [previousPage, setPreviousPage] = useState<'storefront' | 'catalog'>('storefront');
  const [activeNav, setActiveNav] = useState<NavHighlight>(() =>
    isAdminUrl()
      ? 'admin'
      : isOrdersUrl()
        ? 'pedidos'
        : initialSiteRoute.page === 'catalogo'
          ? initialSiteRoute.nav
          : initialSiteRoute.page === 'marca'
            ? 'colecciones'
            : 'inicio'
  );
  const [selectedSneaker, setSelectedSneaker] = useState<Sneaker>(HERO_SNEAKER);

  const [products, setProductsState] = useState<Sneaker[]>(() => {
    const stored = loadStorage<Sneaker[]>('wtc_products_v1', SNEAKERS);
    const storedIds = new Set(stored.map((p) => p.id));
    const missingHero = SNEAKERS.filter((p) => p.id === HERO_SNEAKER.id && !storedIds.has(p.id));
    return normalizeAllSizes(missingHero.length > 0 ? [...stored, ...missingHero] : stored);
  });
  // Todas las tallas se manejan como EUR 36–44 (los datos antiguos se convierten al cargarlos)
  const setProducts = useCallback(
    (next: Sneaker[] | ((prev: Sneaker[]) => Sneaker[])) =>
      setProductsState((prev) => normalizeAllSizes(typeof next === 'function' ? next(prev) : next)),
    []
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() =>
    loadStorage('wtc_settings_v2', DEFAULT_STORE_SETTINGS)
  );

  const [featuredTab, setFeaturedTab] = useState<FeaturedTab>('TODOS');
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('Todos');
  const [collectionMode, setCollectionMode] = useState<'all' | 'nuevos' | 'ofertas'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | SneakerCategory>('Todos');
  const [selectedColSize, setSelectedColSize] = useState<string | null>(null);
  const [immediateStockOnly, setImmediateStockOnly] = useState(false);
  const [offersOnly, setOffersOnly] = useState(false);
  const [sortOption, setSortOption] = useState<SortOption>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState<BrandEntry | null>(() =>
    initialSiteRoute.page === 'marca' ? initialSiteRoute.brand : null
  );

  const [cart, setCart] = useState<CartItem[]>(() => loadStorage('wtc_cart', []));
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    loadStorage('wtc_wishlist', ['air-street-cali-neon-90', 'vanguard-runner-pro-x'])
  );
  // Los pedidos no se guardan en el navegador: cada sesión solo ve los suyos (datos personales)
  const [ordersRaw, setOrders] = useState<Order[]>(() => {
    try {
      localStorage.removeItem('wtc_orders');
    } catch {
      // sin acceso al almacenamiento
    }
    return [];
  });
  // Siempre del más reciente al más antiguo
  const orders = useMemo(() => sortOrdersNewestFirst(ordersRaw), [ordersRaw]);
  // Pedidos del admin: últimos en vivo + páginas antiguas bajo demanda (ahorra lecturas)
  const knownOrdersRef = useRef<Map<string, Order>>(new Map());
  const ordersCursorRef = useRef<OrderCursor | null>(null);
  const [ordersHasMore, setOrdersHasMore] = useState(false);
  const [ordersLoadingMore, setOrdersLoadingMore] = useState(false);
  const [orderStats, setOrderStats] = useState<OrderStats | null>(null);
  const statsTimerRef = useRef<number | null>(null);
  const backfillDoneRef = useRef(false);
  // Sección abierta del panel (para leer de Firebase solo lo que se ve)
  const [adminSection, setAdminSection] = useState<AdminSection>(() => readAdminRoute()?.section ?? 'resumen');
  const [reservations, setReservations] = useState<DropReservation[]>(() => {
    try {
      localStorage.removeItem('wtc_rsvps');
    } catch {
      // sin acceso al almacenamiento
    }
    return [];
  });

  const [bagOpen, setBagOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerifiedState, setEmailVerifiedState] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [firestoreSyncError, setFirestoreSyncError] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);
  const [cloudProductIds, setCloudProductIds] = useState<Set<string>>(() => new Set());
  const [cloudProductsLoaded, setCloudProductsLoaded] = useState(false);
  const autoSeedAttemptedRef = useRef(false);
  const [requestedAdminNav, setRequestedAdminNav] = useState<{
    section: AdminSection;
    openNewProduct?: boolean;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      if (isAdminUrl()) {
        setActivePage('admin');
        setActiveNav('admin');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    void testFirestoreConnection();

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setEmailVerifiedState(Boolean(user?.emailVerified));
      if (user) {
        const adminOk = await checkIsAdminUser(user);
        setIsAdminUser(adminOk);
        if (adminOk) {
          await ensureAdminRecordInFirestore(user);
        }

        const localProfile = loadStorage<CustomerProfile | null>(
          `wtc_customer_profile_${user.uid}`,
          null
        );
        const { profile: cloudProfile, permissionDenied } =
          await getCustomerProfileFromFirestore(user.uid);
        if (cloudProfile) {
          setCustomerProfile(cloudProfile);
          try {
            localStorage.setItem(
              `wtc_customer_profile_${user.uid}`,
              JSON.stringify(cloudProfile)
            );
          } catch {
            // Ignore storage quota errors
          }
        } else if (localProfile) {
          setCustomerProfile(localProfile);
        } else {
          const initialProfile: CustomerProfile = {
            uid: user.uid,
            fullName: user.displayName || user.email?.split('@')[0] || 'Cliente WORLDTENNISCALI',
            email: user.email || '',
            phone: '',
            city: 'Cali',
            address: '',
            preferredColSize: '41',
            role: 'customer',
            createdAt: new Date().toISOString(),
          };
          setCustomerProfile(initialProfile);
          try {
            localStorage.setItem(
              `wtc_customer_profile_${user.uid}`,
              JSON.stringify(initialProfile)
            );
          } catch {
            // Ignore storage quota errors
          }
          if (!permissionDenied) {
            void saveCustomerProfileToFirestore(initialProfile).catch(() => {});
          }
        }
      } else {
        setIsAdminUser(false);
        setCustomerProfile(null);
        setEmailVerifiedState(false);
      }
      setAuthReady(true);
    });

    return () => {
      window.removeEventListener('hashchange', onHashChange);
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    const handleCloudProducts = (cloudProducts: Sneaker[]) => {
      setCloudProductIds(new Set(cloudProducts.map((p) => p.id)));
      setCloudProductsLoaded(true);
      // Si es el mismo catálogo que este admin acaba de publicar, no se reemplaza el estado
      // local (podría borrar una edición hecha mientras se publicaba)
      const isOwnPublish =
        lastCatalogSignatureRef.current !== null &&
        catalogSignature(cloudProducts) === lastCatalogSignatureRef.current;
      if (cloudProducts.length > 0 && !isOwnPublish) {
        setProducts(cloudProducts);
      }
      setFirestoreSyncError(null);
    };
    const handleProductsError = (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission') || msg.includes('Missing or insufficient')) {
        setFirestoreSyncError('Permisos de Firestore pendientes para lectura de catálogo y pedidos');
      }
    };

    // Tienda y admin leen el catálogo empaquetado (~4 lecturas en vez de 1 por producto,
    // y 1 sola si no cambió desde la última visita). La colección completa solo se lee
    // si aún no existe el catálogo empaquetado, o bajo demanda desde el admin.
    let unsubProducts: () => void = () => {};
    if (authReady) {
      {
        let unsubFallback: (() => void) | null = null;
        const unsubCatalog = subscribeCatalogSnapshot(
          (catalog) => {
            if (catalog) {
              unsubFallback?.();
              unsubFallback = null;
              handleCloudProducts(catalog);
            } else if (!unsubFallback) {
              // Aún no hay catálogo empaquetado: se lee la colección como antes
              unsubFallback = subscribePublicProducts(handleCloudProducts, handleProductsError);
            }
          },
          handleProductsError
        );
        unsubProducts = () => {
          unsubCatalog();
          unsubFallback?.();
        };
      }
    }

    const unsubSettings = subscribeStoreSettings(
      (cloudSettings) => {
        if (cloudSettings) {
          setStoreSettings(cloudSettings);
        }
      },
      () => {
        // Mantiene configuración local hasta sincronizar reglas
      }
    );

    return () => {
      unsubProducts();
      unsubSettings();
    };
  }, [syncNonce, authReady]);

  // Admin: relee toda la colección (1 lectura por producto) y regenera el catálogo empaquetado
  const handleReloadAllProducts = async () => {
    try {
      const all = await fetchAllProductsFromServer();
      setProducts(all);
      setCloudProductIds(new Set(all.map((p) => p.id)));
      setCloudProductsLoaded(true);
      await publishCatalogSnapshot(all);
      lastCatalogSignatureRef.current = catalogSignature(all);
      showToast(`${all.length} productos releídos de Firestore y catálogo actualizado`);
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
      showToast('No se pudo releer la colección de productos');
    }
  };

  // Admin: mantiene al día el catálogo empaquetado (unos segundos después del último cambio)
  const lastCatalogSignatureRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isAdminUser || !cloudProductsLoaded || products.length === 0) return;
    const timer = window.setTimeout(() => {
      const signature = catalogSignature(products);
      if (signature === lastCatalogSignatureRef.current) return;
      publishCatalogSnapshot(products)
        .then(() => {
          lastCatalogSignatureRef.current = signature;
        })
        .catch(() => {
          // Se reintenta en el próximo cambio
        });
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [products, isAdminUser, cloudProductsLoaded]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdminUser || !emailVerifiedState) return;
    if (!cloudProductsLoaded || cloudProductIds.size > 0 || autoSeedAttemptedRef.current) return;

    autoSeedAttemptedRef.current = true;
    const initialToSeed = SNEAKERS.reduce<Sneaker[]>(
      (acc, item) => (acc.some((x) => x.id === item.id) ? acc : [...acc, item]),
      [...products]
    );
    void seedProductsToFirestore(initialToSeed)
      .then(() => {
        setFirestoreSyncError(null);
        showToast(`${initialToSeed.length} productos de la página agregados a Firebase`);
      })
      .catch((err) => {
        setFirestoreSyncError(err instanceof Error ? err.message : String(err));
      });
  }, [authReady, firebaseUser, isAdminUser, emailVerifiedState, cloudProductsLoaded, cloudProductIds, products]);

  // Lecturas por sección: cada página lee de Firebase solo lo que muestra, cuando se abre
  const needAdminOrders =
    isAdminUser &&
    ((activePage === 'admin' && (adminSection === 'resumen' || adminSection === 'pedidos')) || activePage === 'orders');
  const needAdminReservations =
    isAdminUser && activePage === 'admin' && adminSection === 'reservas';
  const needCustomerData = !isAdminUser && activePage === 'orders';

  useEffect(() => {
    if (!authReady || firebaseUser) return;
    // Sin sesión no se muestra ningún pedido ni reserva
    setOrders([]);
    setReservations([]);
    setOrderStats(null);
  }, [authReady, firebaseUser]);

  // Admin: pedidos (Resumen, Pedidos)
  useEffect(() => {
    if (!authReady || !firebaseUser || !needAdminOrders) return;
    knownOrdersRef.current = new Map();
    ordersCursorRef.current = null;
    let firstSnapshot = true;
    // Completa una sola vez por sesión la marca de tiempo de pedidos antiguos (si falta)
    if (!backfillDoneRef.current) {
      backfillDoneRef.current = true;
      void backfillOrderTimestamps(parseOrderDate)
      .then((fixed) => {
        if (fixed > 0) {
          // Los pedidos antiguos ya tienen marca: se paginan desde el principio
          ordersCursorRef.current = null;
          setOrdersHasMore(true);
        }
      })
      .catch(() => {});
    }
    const unsubOrders = subscribeOrders(
      (cloudOrders, info) => {
        const known = knownOrdersRef.current;
        info.removedIds.forEach((id) => known.delete(id));
        cloudOrders.forEach((o) => known.set(o.id, o));
        if (firstSnapshot) {
          firstSnapshot = false;
          ordersCursorRef.current = info.cursor;
          setOrdersHasMore(info.full);
        }
        setOrders(Array.from(known.values()));
        setFirestoreSyncError(null);
        if (statsTimerRef.current) window.clearTimeout(statsTimerRef.current);
        statsTimerRef.current = window.setTimeout(() => {
          fetchOrderStats().then(setOrderStats).catch(() => {});
        }, 1500);
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        const isPerm = msg.includes('permission') || msg.includes('Missing or insufficient');
        if (isPerm && !emailVerifiedState) {
          setFirestoreSyncError(
            'Verifica tu correo o inicia sesión con Google para activar los permisos de administrador en Firestore'
          );
        } else {
          setFirestoreSyncError(
            isPerm
              ? 'Permisos de Firestore pendientes para lectura de pedidos'
              : msg
          );
        }
      }
    );

    return () => {
      unsubOrders();
      if (statsTimerRef.current) window.clearTimeout(statsTimerRef.current);
    };
  }, [authReady, firebaseUser, needAdminOrders, emailVerifiedState, syncNonce]);

  // Admin: reservas (solo en la sección Reservas)
  useEffect(() => {
    if (!authReady || !firebaseUser || !needAdminReservations) return;
      const unsubReservations = subscribeReservations(
      (cloudReservations) => {
        setReservations(cloudReservations);
      },
      () => {
        // Error capturado en el estado de sincronización
      }
    );

    return () => unsubReservations();
  }, [authReady, firebaseUser, needAdminReservations, syncNonce]);

  // Cliente: sus pedidos y reservas, solo al abrir "Mis pedidos"
  useEffect(() => {
    if (!authReady || !firebaseUser || !needCustomerData) return;
    const unsubCustomerOrders = subscribeCustomerOrders(
      firebaseUser.uid,
      (cloudOrders) => {
        // Solo los pedidos de este cliente (y los suyos recién creados que aún no llegan de la nube)
        const uid = firebaseUser.uid;
        setOrders((prev) => {
          const byId = new Map<string, Order>();
          cloudOrders.filter((o) => o.userId === uid).forEach((o) => byId.set(o.id, o));
          prev.forEach((o) => {
            if (o.userId === uid && !byId.has(o.id)) byId.set(o.id, o);
          });
          return Array.from(byId.values());
        });
      },
      () => {
        // Mantiene respaldo local si las reglas aún no están publicadas
      }
    );

    const unsubCustomerReservations = subscribeCustomerReservations(
      firebaseUser.uid,
      (cloudRes) => {
        setReservations((prev) => {
          const byId = new Map<string, DropReservation>();
          cloudRes.forEach((r) => byId.set(r.id, r));
          prev.forEach((r) => {
            if (r.userId === firebaseUser.uid && !byId.has(r.id)) byId.set(r.id, r);
          });
          return Array.from(byId.values());
        });
      },
      () => {
        // Mantiene respaldo local si las reglas aún no están publicadas
      }
    );

    return () => {
      unsubCustomerOrders();
      unsubCustomerReservations();
    };
  }, [authReady, firebaseUser, needCustomerData, syncNonce]);

  useEffect(() => {
    try {
      localStorage.setItem('wtc_products_v1', JSON.stringify(products));
    } catch {
      // Ignore storage quota errors
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem('wtc_settings_v2', JSON.stringify(storeSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [storeSettings]);

  useEffect(() => {
    try {
      localStorage.setItem('wtc_cart', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('wtc_wishlist', JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistIds]);


  // Productos tal como se muestran en la tienda (con la promoción general aplicada)
  const storeProducts = useMemo(() => products.map(withStorePromo), [products]);

  // Regreso desde Addi: worldtenniscali.com/?addi=CS-12345
  const [addiReturnOrderId, setAddiReturnOrderId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const v = new URLSearchParams(window.location.search).get('addi');
    return v && /^CS-\d{5}$/.test(v) ? v : null;
  });
  const closeAddiReturn = () => {
    setAddiReturnOrderId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('addi');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  };

  // ---------- Meta Pixel (Facebook / Instagram) ----------
  useEffect(() => {
    // El ID del Pixel se configura en el panel (Firestore: integrations/meta)
    let cancelled = false;
    fetchMetaIntegration().then((meta) => {
      if (cancelled) return;
      if (meta?.domainVerification) applyMetaDomainVerification(meta.domainVerification);
      if (meta && !meta.enabled) return;
      initMetaPixel(meta?.pixelId);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Vista de página en cada cambio de sección (la primera la envía el Pixel al iniciar)
  const lastTrackedPageRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastTrackedPageRef.current === null) {
      lastTrackedPageRef.current = activePage;
      return;
    }
    if (lastTrackedPageRef.current !== activePage && activePage !== 'admin') {
      metaEvents.pageView();
    }
    lastTrackedPageRef.current = activePage;
  }, [activePage]);

  // Búsquedas (cuando el cliente deja de escribir)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const t = window.setTimeout(() => metaEvents.search(q), 1200);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  // Enlace directo a un producto: worldtenniscali.com/?producto=ID (para anuncios y catálogo de Meta)
  const deepLinkHandledRef = useRef(false);
  useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === 'undefined') return;
    const wanted = new URLSearchParams(window.location.search).get('producto');
    if (!wanted) {
      deepLinkHandledRef.current = true;
      return;
    }
    const found = storeProducts.find((p) => p.id === wanted || p.sku === wanted);
    if (found) {
      deepLinkHandledRef.current = true;
      setPreviousPage('storefront');
      setSelectedSneaker(found);
      setActivePage('detail');
      metaEvents.viewContent(found);
    }
  }, [storeProducts]);



  // Dirección de cada sección: al actualizar (F5) se abre la misma página; atrás/adelante del navegador funcionan
  const firstUrlSyncRef = useRef(true);
  const popNavigationRef = useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const { pathname, search, hash } = window.location;
    const params = new URLSearchParams(search);
    // En la primera carga el producto del enlace aún se está abriendo: no se quita de la dirección
    if (activePage === 'detail' && selectedSneaker?.id) params.set('producto', selectedSneaker.id);
    else if (deepLinkHandledRef.current && !firstUrlSyncRef.current) params.delete('producto');

    let nextHash = '';
    if (activePage === 'admin') nextHash = hash.startsWith('#admin') ? hash : '#admin';
    else if (activePage === 'orders') nextHash = '#pedidos';
    else if (activePage === 'catalog')
      nextHash = brandFilter
        ? `#marca/${encodeURIComponent(brandFilter.slug)}`
        : `#${isCatalogNav(activeNav) ? activeNav : 'colecciones'}`;
    else if (activePage === 'detail' && !deepLinkHandledRef.current) nextHash = hash;

    const qs = params.toString();
    const nextPath = pathname === '/admin' && activePage !== 'admin' ? '/' : pathname;
    const next = nextPath + (qs ? `?${qs}` : '') + nextHash;
    const current = pathname + search + hash;
    const first = firstUrlSyncRef.current;
    firstUrlSyncRef.current = false;
    const fromPop = popNavigationRef.current;
    popNavigationRef.current = false;
    if (next === current) return;
    // Cambios de sección quedan en el historial (botón atrás); el primero solo corrige la dirección
    const sameSection = current.split('#')[0] === next.split('#')[0] && hash.startsWith('#admin') && nextHash.startsWith('#admin');
    if (first || sameSection || fromPop) window.history.replaceState(null, '', next);
    else window.history.pushState(null, '', next);
  }, [activePage, selectedSneaker, activeNav, brandFilter]);

  const filteredSneakers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return storeProducts.filter((s) => {
      if (genderFilter === 'Hombre' && s.gender !== 'Hombre' && s.gender !== 'Unisex') {
        return false;
      }
      if (genderFilter === 'Mujer' && s.gender !== 'Mujer' && s.gender !== 'Unisex') {
        return false;
      }
      if (genderFilter === 'Unisex' && s.gender !== 'Unisex') {
        return false;
      }
      if (collectionMode === 'nuevos' && !s.isNew) return false;
      if (collectionMode === 'ofertas' && !s.isOffer) return false;

      if (featuredTab === 'LANZAMIENTOS' && !s.isNew) return false;
      if (featuredTab === 'MÁS VENDIDOS' && !s.isBestSeller) return false;
      if (featuredTab === 'RETRO ARCHIVO' && s.category !== 'Archivo' && s.category !== 'Baloncesto') {
        return false;
      }
      if (featuredTab === 'RUNNING URBANO' && s.category !== 'Running' && s.category !== 'Drop Limitado') {
        return false;
      }

      if (query) {
        const haystack = `${s.name} ${s.brand} ${s.edition} ${s.sku} ${s.category} ${s.colorway} ${s.gender}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [storeProducts, genderFilter, collectionMode, featuredTab, searchQuery]);

  const displayedProducts =
    featuredTab === 'TODOS' && genderFilter === 'Todos' && collectionMode === 'all' && !searchQuery
      ? filteredSneakers.slice(0, 4)
      : filteredSneakers;

  const catalogSneakers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = storeProducts.filter((s) => {
      if (genderFilter === 'Hombre' && s.gender !== 'Hombre' && s.gender !== 'Unisex') {
        return false;
      }
      if (genderFilter === 'Mujer' && s.gender !== 'Mujer' && s.gender !== 'Unisex') {
        return false;
      }
      if (genderFilter === 'Unisex' && s.gender !== 'Unisex') {
        return false;
      }
      if (categoryFilter !== 'Todos' && s.category !== categoryFilter) {
        return false;
      }
      if (collectionMode === 'nuevos' && !s.isNew) {
        return false;
      }
      if ((offersOnly || collectionMode === 'ofertas') && !s.isOffer) {
        return false;
      }
      if (selectedColSize) {
        const hasColSize = s.sizes.some((sz) => sz.colSize === selectedColSize && sz.inStock);
        if (!hasColSize) return false;
      }
      if (immediateStockOnly) {
        const inStockPairs = s.sizes.filter((sz) => sz.inStock).length;
        if (inStockPairs === 0) return false;
      }
      if (query) {
        const haystack = `${s.name} ${s.brand} ${s.edition} ${s.sku} ${s.category} ${s.colorway} ${s.gender}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (brandFilter && !matchesBrand(s, brandFilter)) return false;
      return true;
    });

    if (sortOption === 'price-asc') {
      return [...filtered].sort((a, b) => a.priceCop - b.priceCop);
    }
    if (sortOption === 'price-desc') {
      return [...filtered].sort((a, b) => b.priceCop - a.priceCop);
    }
    return filtered;
  }, [
    storeProducts,
    genderFilter,
    categoryFilter,
    collectionMode,
    offersOnly,
    selectedColSize,
    immediateStockOnly,
    searchQuery,
    sortOption,
    brandFilter,
  ]);

  const catalogTitle = useMemo(() => {
    if (offersOnly || collectionMode === 'ofertas') return 'OFERTAS';
    if (collectionMode === 'nuevos') return 'LANZAMIENTOS';
    if (genderFilter === 'Hombre') return 'HOMBRE';
    if (genderFilter === 'Mujer') return 'MUJER';
    if (genderFilter === 'Unisex') return 'UNISEX';
    return 'CATÁLOGO';
  }, [genderFilter, collectionMode, offersOnly]);

  const saleSneakers = useMemo(
    () => storeProducts.filter((s) => s.isOffer).slice(0, 3),
    [storeProducts]
  );

  const wishlistSneakers = useMemo(
    () =>
      [HERO_SNEAKER, ...storeProducts].filter(
        (s, idx, arr) =>
          wishlistIds.includes(s.id) && arr.findIndex((item) => item.id === s.id) === idx
      ),
    [storeProducts, wishlistIds]
  );

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleToggleWishlist = (sneakerId: string) => {
    if (!wishlistIds.includes(sneakerId)) {
      const item = storeProducts.find((p) => p.id === sneakerId);
      if (item) metaEvents.addToWishlist(item);
    }
    setWishlistIds((prev) => {
      const exists = prev.includes(sneakerId);
      const next = exists ? prev.filter((id) => id !== sneakerId) : [...prev, sneakerId];
      showToast(exists ? 'Eliminado de favoritos' : 'Guardado en favoritos');
      return next;
    });
  };

  const handleAddToBag = (sneaker: Sneaker, size: UsSize, _openDrawer = true) => {
    metaEvents.addToCart(sneaker);
    setCart((prev) => {
      const existing = prev.find(
        (item) => item.sneaker.id === sneaker.id && item.size === size
      );
      if (existing) {
        return prev.map((item) =>
          item.sneaker.id === sneaker.id && item.size === size
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { sneaker, size, quantity: 1 }];
    });

    setToastMessage(null);
    setWishlistOpen(false);
    setBagOpen(true);
  };

  const handleUpdateQty = (sneakerId: string, size: UsSize, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.sneaker.id === sneakerId && item.size === size
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (sneakerId: string, size: UsSize) => {
    setCart((prev) =>
      prev.filter((item) => !(item.sneaker.id === sneakerId && item.size === size))
    );
  };

  const scrollToSection = (sectionId?: string) => {
    window.setTimeout(() => {
      if (sectionId) {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 40);
  };

  const handleResetCatalogFilters = () => {
    setGenderFilter('Todos');
    setCategoryFilter('Todos');
    setSelectedColSize(null);
    setImmediateStockOnly(false);
    setOffersOnly(false);
    setCollectionMode('all');
    setSortOption('featured');
    setSearchQuery('');
    setBrandFilter(null);
  };

  // "Tus marcas favoritas": abre el catálogo con esa marca
  const handleShopBrand = (brand: BrandEntry) => {
    handleResetCatalogFilters();
    setBrandFilter(brand);
    setActivePage('catalog');
    setActiveNav('colecciones');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const formatSyncError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('permission') || raw.includes('Missing or insufficient')) {
      return !emailVerifiedState
        ? 'Verifica tu correo o inicia sesión con Google para habilitar escrituras en Firestore'
        : 'Permisos de Firestore pendientes en la nube';
    }
    return raw;
  };

  const handleSaveProduct = async (product: Sneaker, isNew: boolean) => {
    if (isNew && !products.some((p) => p.id === product.id) && products.length >= PRODUCT_LIMIT) {
      showToast(PRODUCT_LIMIT_MESSAGE);
      return;
    }
    setProducts((prev) =>
      isNew ? [product, ...prev] : prev.map((p) => (p.id === product.id ? product : p))
    );
    if (selectedSneaker.id === product.id) {
      setSelectedSneaker(withStorePromo(normalizeProductSizes(product)));
    }
    try {
      await saveProductToFirestore(product);
      setCloudProductIds((prev) => {
        const next = new Set(prev);
        next.add(product.id);
        return next;
      });
      setFirestoreSyncError(null);
      showToast(
        isNew
          ? `${product.name} guardado en Firebase`
          : `${product.name} actualizado en Firebase`
      );
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
      showToast(
        `${product.name} guardado solo localmente — publica firestore.rules en Firebase Console`
      );
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setWishlistIds((prev) => prev.filter((id) => id !== productId));
    try {
      await deleteProductFromFirestore(productId);
      setCloudProductIds((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
      setFirestoreSyncError(null);
      showToast('Producto eliminado de Firebase');
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
      showToast('Eliminado solo localmente — permisos de Firestore pendientes');
    }
  };

  const handleToggleProductSize = async (productId: string, colSize: string) => {
    let updated: Sneaker | undefined;
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        updated = {
          ...p,
          sizes: p.sizes.map((sz) =>
            sz.colSize === colSize ? { ...sz, inStock: !sz.inStock } : sz
          ),
        };
        return updated;
      })
    );
    if (updated) {
      try {
        await saveProductToFirestore(updated);
        setFirestoreSyncError(null);
      } catch (err) {
        setFirestoreSyncError(formatSyncError(err));
      }
    }
  };

  const handleResetCatalog = async () => {
    setProducts(SNEAKERS);
    try {
      await seedProductsToFirestore(SNEAKERS);
      setCloudProductIds(new Set(SNEAKERS.map((p) => p.id)));
      setFirestoreSyncError(null);
      showToast('Catálogo base restaurado en Firebase');
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
      showToast('Catálogo restaurado solo localmente — publica firestore.rules');
    }
  };

  const handleSyncCatalogToCloud = async () => {
    const merged = SNEAKERS.reduce<Sneaker[]>(
      (acc, item) => (acc.some((x) => x.id === item.id) ? acc : [...acc, item]),
      [...products]
    );
    try {
      await seedProductsToFirestore(merged);
      await saveSettingsToFirestore(storeSettings);
      setProducts(merged);
      setCloudProductIds(new Set(merged.map((p) => p.id)));
      setFirestoreSyncError(null);
      showToast(`Catálogo (${merged.length} modelos) guardado en Firebase`);
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
      showToast('No se pudo escribir en Firestore: revisa reglas en Firebase Console');
    }
  };

  const handleImportProducts = async (
    imported: Sneaker[],
    onProgress?: (saved: number, total: number) => void,
    verb = 'importados'
  ): Promise<void> => {
    if (imported.length === 0) return;
    const currentIds = new Set(products.map((p) => p.id));
    const newCount = new Set(imported.filter((p) => !currentIds.has(p.id)).map((p) => p.id)).size;
    if (newCount > 0 && products.length + newCount > PRODUCT_LIMIT) {
      const room = Math.max(0, PRODUCT_LIMIT - products.length);
      showToast(
        room > 0
          ? `Solo caben ${room} productos nuevos (límite ${PRODUCT_LIMIT}). ${PRODUCT_LIMIT_MESSAGE}`
          : PRODUCT_LIMIT_MESSAGE
      );
      throw new Error(PRODUCT_LIMIT_MESSAGE);
    }
    const byId = new Map(imported.map((p) => [p.id, p]));
    setProducts((prev) => {
      const updated = prev.map((p) => byId.get(p.id) ?? p);
      const existingIds = new Set(prev.map((p) => p.id));
      const added = imported.filter((p) => !existingIds.has(p.id));
      return [...added, ...updated];
    });
    try {
      await seedProductsToFirestore(imported, onProgress);
      setCloudProductIds((prev) => {
        const next = new Set(prev);
        imported.forEach((p) => next.add(p.id));
        return next;
      });
      setFirestoreSyncError(null);
      showToast(`${imported.length} productos ${verb} en Firebase`);
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
      showToast(`${verb[0].toUpperCase()}${verb.slice(1)} solo localmente — no se pudo escribir en Firestore`);
      throw err;
    }
  };

  /** Actualización masiva: habilita las tallas según la categoría (solo cambia la disponibilidad). */
  const handleBulkEnableSizesByGender = async (
    onProgress?: (saved: number, total: number) => void
  ): Promise<number> => {
    const demoIds = new Set(SNEAKERS.map((p) => p.id));
    const changed = products
      .filter((p) => !demoIds.has(p.id) || cloudProductIds.has(p.id))
      .map((p) => ({ before: p, after: enableSizesForGender(p) }))
      .filter(({ before, after }) => {
        const a = normalizeProductSizes(before).sizes.map((s) => `${s.colSize}:${s.inStock}`).join('|');
        const b = after.sizes.map((s) => `${s.colSize}:${s.inStock}`).join('|');
        return a !== b;
      })
      .map(({ after }) => after);
    if (changed.length === 0) {
      showToast('Las tallas ya estaban actualizadas');
      return 0;
    }
    await handleImportProducts(changed, onProgress, 'con tallas actualizadas');
    return changed.length;
  };

  const handleAddMissingPageProductsToCloud = async () => {
    const missingFromCloud = SNEAKERS.filter((p) => !cloudProductIds.has(p.id));
    if (missingFromCloud.length === 0) {
      showToast('Todos los productos de la página ya están en Firebase');
      return;
    }
    try {
      await seedProductsToFirestore(missingFromCloud);
      setCloudProductIds((prev) => {
        const next = new Set(prev);
        missingFromCloud.forEach((p) => next.add(p.id));
        return next;
      });
      setFirestoreSyncError(null);
      showToast(`${missingFromCloud.length} productos de la página agregados a Firebase`);
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
      showToast('No se pudieron subir a Firebase: revisa reglas en Firebase Console');
    }
  };

  // Guarda el pedido en Firestore; si falla, el carrito no se vacía y se avisa al cliente
  const handlePlaceOrder = async (order: Order) => {
    await saveOrderToFirestore(order);
    void notifyNewOrder(order.id);
    metaEvents.purchase(order, (id) => products.find((p) => p.id === id)?.sku || id);
    // Sin duplicar si la sincronización en vivo ya trajo el pedido
    setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
  };

  const handleLoadMoreOrders = async () => {
    const cursor = ordersCursorRef.current;
    if (ordersLoadingMore) return;
    setOrdersLoadingMore(true);
    try {
      const page = await fetchOlderOrders(cursor);
      ordersCursorRef.current = page.cursor;
      setOrdersHasMore(page.hasMore);
      page.orders.forEach((o) => {
        if (!knownOrdersRef.current.has(o.id)) knownOrdersRef.current.set(o.id, o);
      });
      setOrders(Array.from(knownOrdersRef.current.values()));
    } catch (err) {
      showToast('No se pudieron cargar más pedidos. Intenta de nuevo.');
      setFirestoreSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setOrdersLoadingMore(false);
    }
  };

  const refreshOrderStats = () => {
    if (isAdminUser) fetchOrderStats().then(setOrderStats).catch(() => {});
  };

  const handleDeleteOrder = async (order: Order) => {
    await deleteOrderFromFirestore(order);
    knownOrdersRef.current.delete(order.id);
    setOrders((prev) => prev.filter((o) => o.id !== order.id));
    refreshOrderStats();
    showToast(`Pedido #${order.id} eliminado`);
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const known = knownOrdersRef.current.get(orderId);
    if (known) knownOrdersRef.current.set(orderId, { ...known, status });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    showToast(`Pedido #${orderId} actualizado`);
    try {
      await updateOrderStatusInFirestore(orderId, status);
      setFirestoreSyncError(null);
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
    }
  };

  const handleCreateReservation = async (rsvp: DropReservation) => {
    setReservations((prev) => [rsvp, ...prev]);
    try {
      await saveReservationToFirestore(rsvp);
    } catch {
      // Respaldo local
    }
  };

  const handleUpdateReservationStatus = async (
    reservationId: string,
    status: ReservationStatus
  ) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === reservationId ? { ...r, status } : r))
    );
    showToast(`Reserva ${reservationId}: ${status}`);
    try {
      await updateReservationStatusInFirestore(reservationId, status);
      setFirestoreSyncError(null);
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
    }
  };

  const handleDeleteReservation = async (reservationId: string) => {
    setReservations((prev) => prev.filter((r) => r.id !== reservationId));
    showToast('Reserva eliminada');
    try {
      await deleteReservationFromFirestore(reservationId);
      setFirestoreSyncError(null);
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
    }
  };

  const handleSaveStoreSettings = async (next: StoreSettings) => {
    setStoreSettings(next);
    showToast('Configuración guardada');
    try {
      await saveSettingsToFirestore(next);
      setFirestoreSyncError(null);
    } catch (err) {
      setFirestoreSyncError(formatSyncError(err));
    }
  };

  const handleSaveCustomerProfile = (profile: CustomerProfile) => {
    setCustomerProfile(profile);
    try {
      localStorage.setItem(
        `wtc_customer_profile_${profile.uid}`,
        JSON.stringify(profile)
      );
    } catch {
      // Ignore storage quota errors
    }
    void saveCustomerProfileToFirestore(profile).catch(() => {});
  };

  const customerInitials = useMemo(() => {
    if (!firebaseUser) return null;
    const baseName = customerProfile?.fullName || firebaseUser.displayName || firebaseUser.email || '';
    const parts = baseName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return baseName.slice(0, 2).toUpperCase() || 'CL';
  }, [firebaseUser, customerProfile]);

  const handleOpenAdminSection = (section: AdminSection, openNewProduct = false) => {
    setRequestedAdminNav({ section, openNewProduct, nonce: Date.now() });
    setActiveNav('admin');
    setActivePage('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectNav = (nav: NavHighlight) => {
    setActiveNav(nav);
    setBrandFilter(null);
    if (nav === 'admin') {
      setActivePage('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (typeof window !== 'undefined' && (window.location.hash.startsWith('#admin') || window.location.pathname === '/admin')) {
      window.history.replaceState(null, '', window.location.pathname === '/admin' ? '/' : window.location.pathname + window.location.search);
    }
    if (nav === 'pedidos') {
      setActivePage('orders');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (nav === 'inicio') {
      setActivePage('storefront');
      setGenderFilter('Todos');
      setCategoryFilter('Todos');
      setSelectedColSize(null);
      setImmediateStockOnly(false);
      setOffersOnly(false);
      setCollectionMode('all');
      setFeaturedTab('TODOS');
      scrollToSection();
      return;
    }

    const wasCatalog = activePage === 'catalog';
    setActivePage('catalog');
    setCategoryFilter('Todos');
    setSelectedColSize(null);
    setImmediateStockOnly(false);
    setFeaturedTab('TODOS');

    if (nav === 'hombre') {
      setGenderFilter('Hombre');
      setCollectionMode('all');
      setOffersOnly(false);
    } else if (nav === 'mujer') {
      setGenderFilter('Mujer');
      setCollectionMode('all');
      setOffersOnly(false);
    } else if (nav === 'nuevos') {
      setGenderFilter('Todos');
      setCollectionMode('nuevos');
      setOffersOnly(false);
    } else if (nav === 'ofertas') {
      setGenderFilter('Todos');
      setCollectionMode('ofertas');
      setOffersOnly(true);
    } else {
      setGenderFilter('Todos');
      setCollectionMode('all');
      setOffersOnly(false);
    }

    if (!wasCatalog) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleShopGender = (gender: 'Hombre' | 'Mujer') => {
    setActivePage('catalog');
    setActiveNav(gender === 'Hombre' ? 'hombre' : 'mujer');
    setGenderFilter(gender);
    setBrandFilter(null);
    setCategoryFilter('Todos');
    setSelectedColSize(null);
    setImmediateStockOnly(false);
    setOffersOnly(false);
    setCollectionMode('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateHome = (sectionId?: string) => {
    if (sectionId === 'catalog') {
      handleSelectNav('colecciones');
      return;
    }
    setActivePage('storefront');
    setActiveNav('inicio');
    scrollToSection(sectionId);
  };

  const handleSelectSneaker = (sneaker: Sneaker) => {
    if (activePage === 'catalog' || activePage === 'storefront') {
      setPreviousPage(activePage);
    }
    const shown = withStorePromo(sneaker);
    setSelectedSneaker(shown);
    setActivePage('detail');
    metaEvents.viewContent(shown);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Abre la sección que indica la dirección (al cargar la página y con atrás/adelante del navegador)
  const storeProductsRef = useRef(storeProducts);
  storeProductsRef.current = storeProducts;
  const applySiteRoute = (fromPop: boolean) => {
    const route = readSiteRoute();
    popNavigationRef.current = fromPop;
    if (route.page === 'producto') {
      const found = storeProductsRef.current.find((p) => p.id === route.productId || p.sku === route.productId);
      if (found) {
        setSelectedSneaker(withStorePromo(found));
        setActivePage('detail');
      }
      return;
    }
    if (route.page === 'admin') {
      setActiveNav('admin');
      setActivePage('admin');
      const adminRoute = readAdminRoute();
      if (fromPop && adminRoute) setRequestedAdminNav({ section: adminRoute.section, nonce: Date.now() });
      return;
    }
    if (route.page === 'pedidos') {
      setActiveNav('pedidos');
      setActivePage('orders');
      return;
    }
    if (route.page === 'catalogo') {
      handleSelectNav(route.nav);
      return;
    }
    if (route.page === 'marca') {
      handleShopBrand(route.brand);
      return;
    }
    if (fromPop) {
      setActivePage('storefront');
      setActiveNav('inicio');
      setBrandFilter(null);
    }
  };
  const applySiteRouteRef = useRef(applySiteRoute);
  applySiteRouteRef.current = applySiteRoute;

  useEffect(() => {
    // Catálogo o marca al entrar: aplica sus filtros
    const first = readSiteRoute();
    if (first.page === 'catalogo' || first.page === 'marca') applySiteRouteRef.current(false);
    const onPop = () => applySiteRouteRef.current(true);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const relatedSneakers = useMemo(
    () => storeProducts.filter((s) => s.id !== selectedSneaker.id).slice(0, 3),
    [storeProducts, selectedSneaker]
  );

  const heroSneaker = useMemo(
    () => storeProducts.find((p) => p.id === HERO_SNEAKER.id) ?? HERO_SNEAKER,
    [storeProducts]
  );

  const spotlightSneaker = useMemo(
    () => storeProducts.find((p) => p.id === SPOTLIGHT_SNEAKER.id) ?? SPOTLIGHT_SNEAKER,
    [storeProducts]
  );

  const missingPageProductsCount = useMemo(
    () => SNEAKERS.filter((p) => !cloudProductIds.has(p.id)).length,
    [cloudProductIds]
  );

  return (
    <div
      className={
        activePage === 'admin'
          ? 'min-h-screen flex flex-col bg-[#F5F5F5] text-black'
          : 'min-h-screen flex flex-col bg-white text-black pb-12 md:pb-0'
      }
    >
      {activePage !== 'admin' && (
        <div className={activePage === 'detail' ? 'hidden lg:block' : ''}>
          <HeaderChrome
            activePage={activePage}
            activeNav={activeNav}
            cartCount={cartCount}
            wishlistCount={wishlistIds.length}
            searchQuery={searchQuery}
            topAnnouncement={storeSettings.topAnnouncement}
            customerInitials={customerInitials}
            onSearchChange={setSearchQuery}
            onSelectNav={handleSelectNav}
            onOpenWishlist={() => setWishlistOpen(true)}
            onOpenBag={() => setBagOpen(true)}
          />
        </div>
      )}

      <main className="flex-1">
        {activePage === 'detail' ? (
          <ProductDetailView
            key={selectedSneaker.id}
            sneaker={selectedSneaker}
            relatedSneakers={relatedSneakers}
            colorVariants={findColorVariants(selectedSneaker, storeProducts)}
            freeShippingThresholdCop={storeSettings.freeShippingThresholdCop}
            isWishlisted={wishlistIds.includes(selectedSneaker.id)}
            cartCount={cartCount}
            onToggleWishlist={handleToggleWishlist}
            onBack={() => {
              setActivePage(previousPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectSneaker={handleSelectSneaker}
            onAddToBag={handleAddToBag}
            onOpenBag={() => setBagOpen(true)}
            onOpenOrders={() => handleSelectNav('pedidos')}
          />
        ) : activePage === 'catalog' ? (
          <CatalogGalleryView
            title={catalogTitle}
            sneakers={catalogSneakers}
            totalCatalogCount={storeProducts.length}
            allSneakers={storeProducts}
            genderFilter={genderFilter}
            categoryFilter={categoryFilter}
            selectedColSize={selectedColSize}
            immediateStockOnly={immediateStockOnly}
            offersOnly={offersOnly}
            sortOption={sortOption}
            wishlistIds={wishlistIds}
            freeShippingThresholdCop={storeSettings.freeShippingThresholdCop}
            onChangeGender={(g) => {
              setGenderFilter(g);
              setActiveNav(g === 'Hombre' ? 'hombre' : g === 'Mujer' ? 'mujer' : 'colecciones');
            }}
            onChangeCategory={setCategoryFilter}
            onChangeColSize={setSelectedColSize}
            onToggleImmediateStock={() => setImmediateStockOnly((prev) => !prev)}
            onToggleOffersOnly={() => {
              setOffersOnly((prev) => !prev);
              setCollectionMode('all');
            }}
            onChangeSort={setSortOption}
            onResetAllFilters={handleResetCatalogFilters}
            brandLabel={brandFilter?.name ?? null}
            onClearBrand={() => setBrandFilter(null)}
            onToggleWishlist={handleToggleWishlist}
            onSelectSneaker={handleSelectSneaker}
            onQuickBuy={(s, size) => handleAddToBag(s, size, true)}
          />
        ) : activePage === 'admin' ? (
          !authReady || !firebaseUser || !isAdminUser ? (
            <AdminAuthGate
              authReady={authReady}
              user={firebaseUser}
              isAdmin={isAdminUser}
              onBackToStore={() => handleSelectNav('inicio')}
            />
          ) : (
            <AdminPanelView
              products={products}
              orders={orders}
              ordersHasMore={ordersHasMore}
              ordersLoadingMore={ordersLoadingMore}
              onLoadMoreOrders={handleLoadMoreOrders}
              orderStats={orderStats}
              reservations={reservations}
              settings={storeSettings}
              adminEmail={firebaseUser.email ?? 'admin@worldtenniscali.co'}
              emailVerified={emailVerifiedState}
              firebaseProjectId={firebaseProjectId}
              firestoreSyncError={firestoreSyncError}
              cloudProductIds={cloudProductIds}
              missingPageProductsCount={missingPageProductsCount}
              onAddMissingPageProductsToCloud={handleAddMissingPageProductsToCloud}
              onImportProducts={handleImportProducts}
              onReloadAllProducts={handleReloadAllProducts}
              onBulkSaveProducts={(list, onProgress) =>
                handleImportProducts(list, onProgress, 'optimizados')
              }
              onBulkEnableSizesByGender={handleBulkEnableSizesByGender}
              onRetryFirestoreSync={async () => {
                setFirestoreSyncError(null);
                await firebaseUser.reload().catch(() => {});
                await firebaseUser.getIdToken(true).catch(() => {});
                const verifiedNow = Boolean(auth.currentUser?.emailVerified);
                setEmailVerifiedState(verifiedNow);
                if (auth.currentUser) {
                  await ensureAdminRecordInFirestore(auth.currentUser);
                }
                const check = await verifyFirestoreProductsAccess();
                setSyncNonce((n) => n + 1);
                if (!check.ok) {
                  setFirestoreSyncError(
                    check.permissionDenied
                      ? 'Permisos de Firestore aún pendientes en Firebase Console'
                      : check.message || 'No se pudo conectar con Firestore'
                  );
                  showToast('Firestore sigue bloqueado: publica firestore.rules en Firebase Console');
                } else {
                  setFirestoreSyncError(null);
                  showToast('¡Firestore verificado! Ya puedes guardar productos en la nube');
                }
              }}
              onSendVerification={async () => {
                try {
                  await sendAdminVerificationEmail(firebaseUser);
                  showToast('Correo de verificación enviado');
                } catch {
                  showToast('No se pudo reenviar el correo ahora');
                }
              }}
              onSyncCatalogToCloud={handleSyncCatalogToCloud}
              onSignOut={() => {
                void signOutFirebase();
                showToast('Sesión cerrada');
              }}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onToggleProductSize={handleToggleProductSize}
              onResetCatalog={handleResetCatalog}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onCreateManualOrder={(order) => {
                handlePlaceOrder(order)
                  .then(() => showToast(`Venta #${order.id} registrada`))
                  .catch(() => showToast(`No se pudo guardar la venta #${order.id} en Firebase`));
              }}
              onUpdateReservationStatus={handleUpdateReservationStatus}
              onDeleteReservation={handleDeleteReservation}
              onDeleteOrder={handleDeleteOrder}
              onSaveSettings={handleSaveStoreSettings}
              onResetSettings={() => handleSaveStoreSettings(DEFAULT_STORE_SETTINGS)}
              requestedNav={requestedAdminNav}
              onSectionChange={setAdminSection}
              onInspectProduct={handleSelectSneaker}
              onBackToStore={() => handleSelectNav('inicio')}
            />
          )
        ) : activePage === 'orders' ? (
          <OrdersView
            orders={orders}
            reservations={reservations}
            authReady={authReady}
            firebaseUser={firebaseUser}
            isAdminUser={isAdminUser}
            customerProfile={customerProfile}
            onSaveCustomerProfile={handleSaveCustomerProfile}
            onAccountToast={showToast}
            onBackToStore={() => handleSelectNav('inicio')}
            onOpenAdminSection={handleOpenAdminSection}
          />
        ) : (
          <>
            {/* 1. Hero: TU ESTILO. TUS REGLAS. */}
            <HeroDrop
              featuredSneaker={heroSneaker}
              onShopAll={() => handleSelectNav('colecciones')}
              onShopGender={handleShopGender}
            />

            {/* 1b. Envío GRATIS */}
            <FreeShippingBanner
              thresholdCop={storeSettings.freeShippingThresholdCop}
              onShopNow={() => handleSelectNav('colecciones')}
            />

            {/* 2. Categorías Clave / Elige Tu Categoría */}
            <CategorySplitSection onSelectGender={handleShopGender} />

            {/* 2b. Tus marcas favoritas */}
            <BrandShowcase products={storeProducts} onSelectBrand={handleShopBrand} />

            {/* 2c. Pagos a cuotas con Addi */}
            <AddiPaymentSection
              exampleSneaker={heroSneaker}
              onShopNow={() => handleSelectNav('colecciones')}
            />

            {/* 3. Productos Destacados (2 columnas en móvil, 4 en escritorio) */}
            <section
              id="catalog"
              className="bg-white border-b border-[#E5E5E5]"
            >
              <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 md:py-16">
                {/* Encabezado y Pestañas */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6 md:mb-8">
                  <div className="flex items-end justify-between gap-4 w-full lg:w-auto">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="hidden md:inline text-[10px] font-bold uppercase tracking-[0.12em] text-[#026e00]">
                          SELECCIÓN SEMANAL
                        </span>
                        {(genderFilter !== 'Todos' || collectionMode !== 'all') && (
                          <button
                            type="button"
                            onClick={() => {
                              setGenderFilter('Todos');
                              setCollectionMode('all');
                              setFeaturedTab('TODOS');
                              setSearchQuery('');
                            }}
                            className="text-[10px] font-display font-bold uppercase bg-[#00FF00] text-black px-2 py-0.5 rounded cursor-pointer"
                          >
                            {genderFilter !== 'Todos'
                              ? `Filtro: ${genderFilter} ×`
                              : collectionMode === 'nuevos'
                                ? 'Solo Nuevos ×'
                                : 'Solo Ofertas ×'}
                          </button>
                        )}
                      </div>
                      <h2 className="font-display text-xl sm:text-3xl lg:text-4xl font-bold uppercase tracking-[-0.03em] text-black">
                        PRODUCTOS DESTACADOS
                      </h2>
                      <p className="md:hidden text-[11px] text-[#707070] mt-0.5">
                        Stock físico listo para despacho
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectNav('colecciones')}
                      className="md:hidden text-[10px] font-display font-bold uppercase tracking-[0.06em] text-[#026e00] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      VER TODO &gt;
                    </button>
                  </div>

                  {/* Pestañas de Filtro */}
                  <div
                    className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0"
                    role="tablist"
                    aria-label="Filtrar productos destacados"
                  >
                    {FEATURED_TABS.map((tab) => {
                      const isActive = featuredTab === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => {
                            setFeaturedTab(tab);
                            setCollectionMode('all');
                          }}
                          className={`h-8 px-3 rounded border text-[10px] font-display font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isActive
                              ? 'border-black bg-black text-white'
                              : 'border-[#E5E5E5] bg-white text-[#5E5E5E] hover:border-black hover:text-black'
                          }`}
                        >
                          {tab}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Grilla de 2 Columnas Móvil / 4 Columnas Escritorio */}
                {displayedProducts.length === 0 ? (
                  <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg p-12 text-center space-y-4">
                    <h3 className="font-display text-xl font-bold uppercase">
                      Ninguna Silueta Coincide Con Tu Filtro
                    </h3>
                    <p className="text-xs text-[#707070] max-w-md mx-auto">
                      Restablece tus filtros activos para explorar toda la selección semanal.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFeaturedTab('TODOS');
                        setGenderFilter('Todos');
                        setCollectionMode('all');
                        setSearchQuery('');
                      }}
                      className="h-10 px-5 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase hover:bg-[#00FF00] cursor-pointer"
                    >
                      Limpiar Filtros
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
                    {displayedProducts.map((sneaker) => (
                      <ProductCard
                        key={sneaker.id}
                        sneaker={sneaker}
                        isWishlisted={wishlistIds.includes(sneaker.id)}
                        onToggleWishlist={handleToggleWishlist}
                        onSelectSneaker={handleSelectSneaker}
                        onQuickAdd={(s, size) => handleAddToBag(s, size, true)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* 4. Drop Exclusivo Oscuro: NEXUS PROTO-01 "CALI GREEN" */}
            <SpotlightDropSection
              sneaker={spotlightSneaker}
              onExplore={() => handleSelectNav('colecciones')}
            />

            {/* 5. Special Sale · Últimos Pares */}
            <SpecialSaleSection
              saleSneakers={saleSneakers}
              onViewAllOffers={() => handleSelectNav('ofertas')}
              onSelectSneaker={handleSelectSneaker}
              onQuickAdd={(s, size) => handleAddToBag(s, size, true)}
            />

            {/* 6. Pilares de Confianza y Sourcing VIP */}
            <TrustAndConciergeSection
              onGoToFlagship={() => scrollToSection('flagship')}
            />

            {/* 7. Editorial Tienda Granada Cali */}
            <FlagshipEditorial
              customerProfile={customerProfile}
              onCreateReservation={handleCreateReservation}
            />
          </>
        )}
      </main>

      {activePage !== 'admin' && (
        <Footer
          onNavigateHome={handleNavigateHome}
          onOpenOrders={() => handleSelectNav('pedidos')}
        />
      )}

      {/* Barra Fija Inferior Móvil (5 pestañas; oculta en PDP y Admin) */}
      {activePage !== 'detail' && activePage !== 'admin' && (
        <MobileBottomNav
          activePage={activePage}
          activeNav={activeNav}
          cartCount={cartCount}
          wishlistCount={wishlistIds.length}
          onSelectNav={handleSelectNav}
          onOpenWishlist={() => setWishlistOpen(true)}
          onOpenBag={() => setBagOpen(true)}
        />
      )}

      {/* Botón flotante de WhatsApp (abajo a la derecha) */}
      {activePage !== 'admin' && (
        <WhatsAppFloatingButton
          aboveMobileNav={activePage !== 'detail'}
          aboveProductBar={activePage === 'detail'}
        />
      )}

      {addiReturnOrderId && <AddiReturnNotice orderId={addiReturnOrderId} onClose={closeAddiReturn} />}

      {/* Cajón Lateral de Favoritos */}
      <WishlistDrawer
        isOpen={wishlistOpen}
        items={wishlistSneakers}
        onClose={() => setWishlistOpen(false)}
        onRemove={handleToggleWishlist}
        onSelectSneaker={handleSelectSneaker}
      />

      {/* Cajón Lateral de Bolsa y Pago */}
      <CartDrawer
        isOpen={bagOpen}
        items={cart}
        customerProfile={customerProfile}
        googleUserUid={
          firebaseUser?.providerData.some((p) => p.providerId === 'google.com')
            ? firebaseUser.uid
            : null
        }
        freeShippingThresholdCop={storeSettings.freeShippingThresholdCop}
        promoCode={storeSettings.promoCode}
        promoDiscountPercent={storeSettings.promoDiscountPercent}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
        onClearCart={() => setCart([])}
        onOpenAccount={() => handleSelectNav('pedidos')}
        onCustomerRegistered={handleSaveCustomerProfile}
      />

      {/* Notificación Brutalista */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-5 right-4 md:right-5 z-50 bg-white border-[1.5px] border-black rounded-lg brutalist-shadow px-4 py-3 flex items-center gap-3 max-w-sm"
        >
          <span className="h-5 w-5 rounded bg-[#00FF00] border border-black flex items-center justify-center shrink-0">
            <Check className="w-3.5 h-3.5 text-black" />
          </span>
          <span className="text-xs font-semibold text-black">{toastMessage}</span>
          <button
            type="button"
            onClick={() => {
              setToastMessage(null);
              setBagOpen(true);
            }}
            className="text-[11px] font-display font-bold uppercase tracking-wider bg-black text-[#00FF00] px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Bolsa</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
