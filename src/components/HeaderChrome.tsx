import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useState } from 'react';

export type ActivePage = 'storefront' | 'catalog' | 'detail' | 'orders' | 'admin';
export type NavHighlight =
  | 'inicio'
  | 'hombre'
  | 'mujer'
  | 'nuevos'
  | 'ofertas'
  | 'colecciones'
  | 'pedidos'
  | 'admin';

interface HeaderChromeProps {
  activePage: ActivePage;
  activeNav: NavHighlight;
  cartCount: number;
  wishlistCount: number;
  searchQuery: string;
  topAnnouncement?: string;
  customerInitials?: string | null;
  onSearchChange: (value: string) => void;
  onSelectNav: (nav: NavHighlight) => void;
  onOpenWishlist: () => void;
  onOpenBag: () => void;
}

const TICKER_ITEMS = [
  { text: 'CALI FLAGSHIP STORE · ENVÍOS NACIONALES 24-48H', accent: true },
  { text: 'GARANTÍA DE AUTENTICIDAD CERTIFICADA 100%', accent: false },
  { text: 'NUEVO DROP LIMITADO DISPONIBLE', accent: true },
  { text: 'PAGA EN CUOTAS CON ADDI', accent: false },
];

export function HeaderChrome({
  activeNav,
  cartCount,
  wishlistCount,
  searchQuery,
  topAnnouncement = 'ENVÍOS SEGUROS A TODA COLOMBIA',
  customerInitials = null,
  onSearchChange,
  onSelectNav,
  onOpenWishlist,
  onOpenBag,
}: HeaderChromeProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSelectNav('colecciones');
    setSearchOpen(false);
  };

  const navItems: { id: NavHighlight; label: string }[] = [
    { id: 'inicio', label: 'INICIO' },
    { id: 'hombre', label: 'HOMBRE' },
    { id: 'mujer', label: 'MUJER' },
    { id: 'nuevos', label: 'NUEVOS LANZAMIENTOS' },
    { id: 'ofertas', label: 'OFERTAS' },
    { id: 'colecciones', label: 'COLECCIONES' },
  ];

  const handleMobileNavClick = (id: NavHighlight) => {
    onSelectNav(id);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Franja superior: Verde neón en móvil, Negra en escritorio */}
      <div className="bg-[#00FF00] text-black md:bg-black md:text-white h-7 md:h-8 px-3 flex items-center justify-center text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-[0.08em] border-b border-black md:border-b-0">
        <div className="flex items-center gap-2 sm:gap-5 whitespace-nowrap overflow-hidden">
          <span className="md:hidden">{topAnnouncement} · 100% ORIGINALES</span>
          <span className="hidden md:inline">{topAnnouncement}</span>
          <span aria-hidden="true" className="hidden md:inline text-white/40">|</span>
          <span className="hidden md:inline text-[#00FF00]">100% ORIGINALES</span>
          <span aria-hidden="true" className="hidden md:inline text-white/40">|</span>
          <span className="hidden md:inline">CAMBIOS SIN COSTO</span>
        </div>
      </div>

      {/* Barra de navegación principal (48px en móvil para respetar <=15% sticky junto a la barra inferior, 64px en escritorio) */}
      <header className="sticky top-0 z-40 h-12 md:h-16 bg-white border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto h-full px-3 sm:px-6 lg:px-10 flex items-center justify-between gap-2 lg:gap-8">
          {/* Izquierda: Menú hamburguesa móvil + Logotipo */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              className="xl:hidden h-8 w-8 flex items-center justify-center rounded text-black hover:bg-[#F5F5F5] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => onSelectNav('inicio')}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF00]"
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
                className="hidden sm:block shrink-0"
              >
                <rect width="28" height="28" rx="4" fill="#000000" />
                <path
                  d="M5 9L8.5 19L12 12L15.5 19L19 9"
                  stroke="#00FF00"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="22.5" cy="18.5" r="1.8" fill="#00FF00" />
              </svg>
              <span className="font-display text-base sm:text-xl font-bold uppercase tracking-[-0.04em] text-black">
                WORLDTENNISCALI
              </span>
            </button>
          </div>

          {/* Enlaces centrales escritorio */}
          <nav
            aria-label="Navegación principal"
            className="hidden xl:flex items-center gap-6 text-[11px] font-display font-bold uppercase tracking-[0.06em]"
          >
            {navItems.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNav(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#00FF00] text-black'
                      : 'border-transparent text-[#5E5E5E] hover:text-black hover:border-black'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Acciones derechas */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label={searchOpen ? 'Cerrar buscador' : 'Buscar en el catálogo'}
              aria-expanded={searchOpen}
              className="h-8 w-8 md:h-9 md:w-9 flex items-center justify-center rounded md:border md:border-[#E5E5E5] md:bg-[#F5F5F5] text-black hover:bg-[#00FF00] transition-colors cursor-pointer"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            <span className="hidden md:inline-flex items-center h-9 px-2.5 rounded border border-[#E5E5E5] bg-[#F5F5F5] font-display text-[11px] font-bold uppercase text-black whitespace-nowrap shrink-0">
              COP $
            </span>

            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label={`Favoritos (${wishlistCount})`}
              className="hidden md:flex relative h-9 w-9 items-center justify-center rounded border border-[#E5E5E5] bg-[#F5F5F5] text-black hover:border-black hover:bg-[#00FF00] transition-colors cursor-pointer"
            >
              <Heart className="w-4 h-4" />
              {wishlistCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00FF00] border border-black text-black font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Bolsa de compras (${cartCount})`}
              className="relative h-8 w-8 md:h-9 md:w-9 flex items-center justify-center rounded md:border md:border-[#E5E5E5] md:bg-[#F5F5F5] text-black hover:bg-[#00FF00] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 md:-top-1.5 md:-right-1.5 min-w-[16px] md:min-w-[18px] h-4 md:h-[18px] px-1 rounded-full bg-[#00FF00] border border-black text-black font-mono text-[9px] md:text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectNav('pedidos')}
              aria-label={customerInitials ? `Mi cuenta (${customerInitials}) y pedidos` : 'Mi cuenta, crear cuenta o pedidos'}
              className={`h-8 w-8 md:h-9 md:w-9 rounded-full flex items-center justify-center border border-black transition-colors cursor-pointer font-display text-[11px] font-bold ${
                activeNav === 'pedidos'
                  ? 'bg-[#00FF00] text-black'
                  : customerInitials
                    ? 'bg-black text-[#00FF00] hover:bg-[#00FF00] hover:text-black'
                    : 'bg-[#026e00] text-white hover:bg-[#00FF00] hover:text-black'
              }`}
            >
              {customerInitials ? <span>{customerInitials}</span> : <User className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Barra de búsqueda desplegable */}
        {searchOpen && (
          <div className="bg-white border-b-[1.5px] border-black px-4 sm:px-8 lg:px-12 py-3">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-[1440px] mx-auto flex items-center gap-2.5"
            >
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  onSelectNav('colecciones');
                }}
                placeholder="Buscar silueta, marca, SKU (ej. NEO-STREET, Trail, Gamuza)..."
                aria-label="Buscar zapatillas"
                className="flex-1 h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm text-black placeholder:text-[#707070] focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="h-10 px-3 rounded border-[1.5px] border-black bg-[#F5F5F5] text-xs font-display font-bold uppercase tracking-wider hover:bg-[#00FF00] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Limpiar
                </button>
              )}
              <button
                type="submit"
                className="h-10 px-4 rounded border-[1.5px] border-black bg-white text-black font-display text-xs font-bold uppercase tracking-wider hover:bg-[#00FF00] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Buscar
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Cajón Lateral de Menú Móvil */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menú móvil"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 bg-white border-r-[1.5px] border-black h-full flex flex-col p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b-[1.5px] border-black mb-4">
              <span className="font-display text-lg font-bold uppercase tracking-[-0.04em]">
                WORLDTENNISCALI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="h-8 w-8 flex items-center justify-center rounded border-[1.5px] border-black hover:bg-[#00FF00] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {[
                ...navItems,
                { id: 'pedidos' as const, label: customerInitials ? 'MI CUENTA Y PEDIDOS' : 'CREAR CUENTA / INGRESAR' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMobileNavClick(item.id)}
                  className={`h-11 px-3 rounded text-left font-display text-xs font-bold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                    activeNav === item.id
                      ? 'bg-[#00FF00] text-black border border-black'
                      : 'text-black hover:bg-[#F5F5F5]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Segunda marquesina urbana negra (solo escritorio/tablet para mantener limpia la vista móvil) */}
      <div className="hidden md:flex bg-black h-9 overflow-hidden items-center border-b border-black">
        <div className="animate-marquee flex items-center whitespace-nowrap">
          {[...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span
              key={idx}
              className="text-[10px] font-display font-bold uppercase tracking-[0.12em] px-6 flex items-center gap-6"
            >
              <span className={item.accent ? 'text-[#00FF00]' : 'text-white'}>
                {item.text}
              </span>
              <span aria-hidden="true" className="text-white/35">
                /
              </span>
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
