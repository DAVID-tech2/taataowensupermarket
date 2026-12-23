import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, LayoutGrid, ShoppingCart, UtensilsCrossed, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function MobileBottomNav() {
  const { pathname } = useLocation();
  const { cartCount, setCartOpen } = useStore();

  const isHome = pathname === '/';
  const isCategories =
    pathname === '/search' ||
    (pathname.startsWith('/category/') && pathname !== '/category/restaurant');
  const isRestaurant = pathname === '/restaurant' || pathname === '/category/restaurant';
  const isAccount = pathname === '/account';

  const itemClass = (active) =>
    `flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 text-[10px] font-semibold transition ${
      active ? 'text-sky-600' : 'text-slate-500 hover:text-sky-600'
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-sky-100 shadow-[0_-4px_20px_rgba(2,132,199,0.12)] no-print"
    >
      <div className="flex items-center justify-around h-16 px-1">
        <Link to="/" className={itemClass(isHome)}>
          <Home className={`w-5 h-5 ${isHome ? 'text-sky-600' : ''}`} />
          <span>Home</span>
        </Link>

        <Link to="/search" className={itemClass(isCategories)}>
          <LayoutGrid className={`w-5 h-5 ${isCategories ? 'text-sky-600' : ''}`} />
          <span>Categories</span>
        </Link>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 text-[10px] font-semibold text-slate-600 hover:text-sky-600 transition relative"
          aria-label="Open Cart"
        >
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-2 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#F68B1E] text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </div>
          <span>Cart</span>
        </button>

        <Link to="/restaurant" className={itemClass(isRestaurant)}>
          <UtensilsCrossed className={`w-5 h-5 ${isRestaurant ? 'text-[#F68B1E]' : ''}`} />
          <span className={isRestaurant ? 'text-[#F68B1E]' : ''}>Restaurant</span>
        </Link>

        <Link to="/account" className={itemClass(isAccount)}>
          <User className={`w-5 h-5 ${isAccount ? 'text-sky-600' : ''}`} />
          <span>Account</span>
        </Link>
      </div>
    </nav>
  );
}
