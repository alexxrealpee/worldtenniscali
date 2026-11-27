import { Heart, Home, LayoutGrid, ShoppingCart, User } from 'lucide-react';
import { ActivePage, NavHighlight } from './HeaderChrome';

interface MobileBottomNavProps {
  activePage: ActivePage;
  activeNav: NavHighlight;
  cartCount: number;
  wishlistCount: number;
  onSelectNav: (nav: NavHighlight) => void;
  onOpenWishlist: () => void;
  onOpenBag: () => void;
}

export function MobileBottomNav({
  activePage,
  activeNav,
  cartCount,
  wishlistCount,
  onSelectNav,
  onOpenWishlist,
  onOpenBag,
}: MobileBottomNavProps) {
  const isHomeActive = activePage === 'storefront' && activeNav === 'inicio';
  const isCatalogActive =
    activePage === 'catalog' ||
    activeNav === 'colecciones' ||
    activeNav === 'hombre' ||
    activeNav === 'mujer' ||
    activeNav === 'nuevos' ||
    activeNav === 'ofertas';

  return (
    <nav
      aria-label="Navegación móvil inferior"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-12 bg-white border-t-[1.5px] border-black grid grid-cols-5 items-center"
    >
      <button
        type="button"
        onClick={() => onSelectNav('inicio')}
        className={`flex flex-col items-center justify-center gap-0.5 h-full text-[9px] font-display font-bold uppercase tracking-wider cursor-pointer ${
          isHomeActive ? 'text-[#026e00]' : 'text-[#5E5E5E]'
        }`}
      >
        <Home className="w-4 h-4" />
        <span>INICIO</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectNav('colecciones')}
        className={`flex flex-col items-center justify-center gap-0.5 h-full text-[9px] font-display font-bold uppercase tracking-wider cursor-pointer ${
          isCatalogActive ? 'text-[#026e00]' : 'text-[#5E5E5E]'
        }`}
      >
        <LayoutGrid className="w-4 h-4" />
        <span>CATÁLOGO</span>
      </button>

      <button
        type="button"
        onClick={onOpenWishlist}
        className="relative flex flex-col items-center justify-center gap-0.5 h-full text-[9px] font-display font-bold uppercase tracking-wider text-[#5E5E5E] cursor-pointer"
      >
        <div className="relative">
          <Heart className="w-4 h-4" />
          {wishlistCount > 0 && (
            <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#00FF00] border border-black text-black font-mono text-[8px] font-bold flex items-center justify-center">
              {wishlistCount}
            </span>
          )}
        </div>
        <span>DESEOS</span>
      </button>

      <button
        type="button"
        onClick={onOpenBag}
        className="relative flex flex-col items-center justify-center gap-0.5 h-full text-[9px] font-display font-bold uppercase tracking-wider text-[#5E5E5E] cursor-pointer"
      >
        <div className="relative">
          <ShoppingCart className="w-4 h-4" />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#00FF00] border border-black text-black font-mono text-[8px] font-bold flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </div>
        <span>CARRITO</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectNav('pedidos')}
        className={`flex flex-col items-center justify-center gap-0.5 h-full text-[9px] font-display font-bold uppercase tracking-wider cursor-pointer ${
          activeNav === 'pedidos' ? 'text-[#026e00]' : 'text-[#5E5E5E]'
        }`}
      >
        <User className="w-4 h-4" />
        <span>PERFIL</span>
      </button>
    </nav>
  );
}
