import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  User,
  HelpCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Phone,
  MapPin,
  Package,
  Heart,
  ShieldCheck,
  LogOut,
  MessageCircle,
} from 'lucide-react';
import { CATEGORIES, buildWhatsappLink, formatUGX } from '../lib/constants';
import { useStore } from '../context/StoreContext';
import CategoryIcon from './CategoryIcon';

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const { products, cartCount, setCartOpen, user, logout, settings } = useStore();
  const [query, setQuery] = useState('');
  const [showSuggest, setShowSuggest] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [scrollRatio, setScrollRatio] = useState(0);
  const searchRef = useRef(null);
  const catScrollRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const updateCatScroll = () => {
    const el = catScrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(max > 4 && el.scrollLeft < max - 4);
    setScrollRatio(max > 0 ? Math.min(1, Math.max(0, el.scrollLeft / max)) : 0);
  };

  useEffect(() => {
    updateCatScroll();
    window.addEventListener('resize', updateCatScroll);
    return () => window.removeEventListener('resize', updateCatScroll);
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [query, products]);

  const handleSearch = (e) => {
    e.preventDefault();
    setShowSuggest(false);
    const trimmed = query.trim();
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
  };

  const isAdmin = Boolean(user) && (user.role === 'admin' || user.hasAdminClaim === true);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md shadow-sm border-b border-sky-100 no-print">
      {/* Top utility strip — smoothly hides on scroll so sticky header stays compact */}
      <div
        className={`bg-gradient-to-r from-[#0C4A6E] via-[#0369A1] to-[#0284C7] text-white text-xs overflow-hidden transition-all duration-200 ${
          scrolled ? 'max-h-0 opacity-0 pointer-events-none' : 'max-h-10 opacity-100'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 sm:gap-5 overflow-hidden">
            <a
              href={buildWhatsappLink('Hello Taata Owen Supermarket, I would like to place an order.', settings.whatsapp)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 hover:text-amber-300 transition whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-sky-200" />
              <span>Call/WhatsApp: {settings.phone}</span>
            </a>
            <span className="hidden md:flex items-center gap-1 text-sky-100 whitespace-nowrap">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              Delivering in {settings.location}
            </span>
          </div>
          <div className="flex items-center gap-3 sm:gap-4 whitespace-nowrap">
            <Link to="/track-order" className="hover:text-amber-300 flex items-center gap-1 transition">
              <Package className="w-3.5 h-3.5 text-sky-200" />
              <span>Track Order</span>
            </Link>
            {isAdmin && (
              <Link to="/admin" className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold transition">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main sticky header — Jumia mobile-first: Logo/Actions row 1, full-width Search row 2 on small phones */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 md:gap-5">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 shrink-0 group order-1">
          <img
            src="/logo.jpg"
            alt="Taata Owen Supermarket"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover shadow-sm ring-1 ring-slate-200 group-hover:scale-105 transition"
          />
          <div className="leading-tight">
            <div className="font-extrabold text-slate-900 text-base sm:text-xl tracking-tight">
              Taata Owen
            </div>
            <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#F68B1E]">
              Supermarket
            </div>
          </div>
        </Link>

        {/* Pill search bar with live autocomplete */}
        <div className="relative w-full sm:w-auto sm:flex-1 max-w-2xl order-3 sm:order-2" ref={searchRef}>
          <form onSubmit={handleSearch} className="flex items-center bg-[#F5F7FA] border border-slate-300 rounded-full pl-3.5 pr-1 py-1 focus-within:border-[#F68B1E] focus-within:ring-2 focus-within:ring-[#F68B1E]/20 transition">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggest(true);
              }}
              onFocus={() => setShowSuggest(true)}
              onBlur={() => setTimeout(() => setShowSuggest(false), 180)}
              placeholder="Search products, brands..."
              className="flex-1 bg-transparent px-2.5 py-1.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 min-w-0"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  setShowSuggest(false);
                  searchRef.current?.querySelector('input')?.focus();
                }}
                className="w-6 h-6 rounded-full hover:bg-slate-200 text-slate-500 flex items-center justify-center mr-1 shrink-0 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="bg-[#F68B1E] hover:bg-[#E0780E] text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-1.5 rounded-full transition shrink-0"
            >
              Search
            </button>
          </form>

          {showSuggest && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
              {suggestions.map((p) => (
                <Link
                  key={p.id}
                  to={`/product/${p.id}`}
                  onClick={() => setShowSuggest(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-orange-50/70 transition border-b last:border-b-0 border-slate-100"
                >
                  <img
                    src={p.localImage || p.imageUrl}
                    alt={p.name}
                    className="w-10 h-10 object-contain rounded-lg bg-slate-50 p-0.5 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-800 truncate">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.categoryName}</div>
                  </div>
                  <div className="text-sm font-bold text-slate-900 whitespace-nowrap">
                    {formatUGX(p.price)}
                  </div>
                </Link>
              ))}
              <button
                onMouseDown={handleSearch}
                className="w-full py-2 text-xs font-semibold text-[#F68B1E] bg-slate-50 hover:bg-orange-50 transition"
              >
                See all results for "{query}" →
              </button>
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 order-2 sm:order-3">
          {/* Account Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setAcctOpen((v) => !v);
                setHelpOpen(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 text-slate-700 text-sm font-medium transition"
            >
              <User className="w-5 h-5" />
              <span className="hidden lg:inline max-w-[90px] truncate">{user ? user.name : 'Account'}</span>
              <ChevronDown className="w-3.5 h-3.5 hidden lg:inline" />
            </button>
            {acctOpen && (
              <div
                onMouseLeave={() => setAcctOpen(false)}
                className="absolute right-0 mt-1.5 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50"
              >
                {user ? (
                  <>
                    <div className="px-4 py-2 border-b border-slate-100">
                      <div className="text-sm font-bold text-slate-900 truncate">{user.name}</div>
                      <div className="text-xs text-slate-500 truncate">{user.email}</div>
                    </div>
                    <Link to="/account" onClick={() => setAcctOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50">
                      <User className="w-4 h-4 text-slate-500" /> My Account
                    </Link>
                    <Link to="/account?tab=orders" onClick={() => setAcctOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50">
                      <Package className="w-4 h-4 text-slate-500" /> Orders
                    </Link>
                    <Link to="/account?tab=wishlist" onClick={() => setAcctOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50">
                      <Heart className="w-4 h-4 text-slate-500" /> Saved Items
                    </Link>
                    {isAdmin && (
                      <Link to="/admin" onClick={() => setAcctOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-sky-50 text-sky-700 font-semibold">
                        <ShieldCheck className="w-4 h-4" /> Admin Panel
                      </Link>
                    )}
                    <button
                      onClick={() => {
                        logout();
                        setAcctOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-red-50 text-red-600 border-t border-slate-100 mt-1"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </>
                ) : (
                  <div className="px-3 py-1">
                    <Link
                      to="/account"
                      onClick={() => setAcctOpen(false)}
                      className="block w-full text-center bg-[#F68B1E] hover:bg-[#E0780E] text-white font-semibold py-2 rounded-xl text-sm mb-2 transition"
                    >
                      Sign In / Register
                    </Link>
                    <Link to="/track-order" onClick={() => setAcctOpen(false)} className="flex items-center gap-2 px-2 py-2 text-sm hover:bg-slate-50 rounded-lg">
                      <Package className="w-4 h-4 text-slate-500" /> Track Order
                    </Link>
                    <Link to="/account?tab=wishlist" onClick={() => setAcctOpen(false)} className="flex items-center gap-2 px-2 py-2 text-sm hover:bg-slate-50 rounded-lg">
                      <Heart className="w-4 h-4 text-slate-500" /> Saved Items
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Help Dropdown */}
          <div className="relative hidden sm:block">
            <button
              onClick={() => {
                setHelpOpen((v) => !v);
                setAcctOpen(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 text-slate-700 text-sm font-medium transition"
            >
              <HelpCircle className="w-5 h-5" />
              <span className="hidden lg:inline">Help</span>
              <ChevronDown className="w-3.5 h-3.5 hidden lg:inline" />
            </button>
            {helpOpen && (
              <div
                onMouseLeave={() => setHelpOpen(false)}
                className="absolute right-0 mt-1.5 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50"
              >
                <Link to="/help" onClick={() => setHelpOpen(false)} className="block px-4 py-2 text-sm hover:bg-slate-50">
                  Help Center & FAQs
                </Link>
                <Link to="/track-order" onClick={() => setHelpOpen(false)} className="block px-4 py-2 text-sm hover:bg-slate-50">
                  Track My Order
                </Link>
                <Link to="/help#payments" onClick={() => setHelpOpen(false)} className="block px-4 py-2 text-sm hover:bg-slate-50">
                  MTN & Airtel Payments
                </Link>
                <a
                  href={buildWhatsappLink('Hello Taata Owen Supermarket support, I need help.', settings.whatsapp)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-4 py-2 text-sm text-[#00875A] font-semibold hover:bg-emerald-50 border-t border-slate-100 mt-1"
                >
                  <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
                </a>
              </div>
            )}
          </div>

          {/* Cart Button */}
          <button
            onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl hover:bg-orange-50 text-slate-800 text-sm font-semibold transition"
            aria-label="Open cart"
          >
            <div className="relative">
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F68B1E] text-white text-[10px] font-bold flex items-center justify-center">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </div>
            <span className="hidden lg:inline">Cart</span>
          </button>
        </div>
      </div>

      {/* Horizontal single-line category icon bar with wordless scroll cues */}
      <nav className="relative border-t border-slate-100 bg-white">
        <div className="relative max-w-7xl mx-auto">
          {/* Left fade + arrow */}
          {canScrollLeft && (
            <div className="absolute left-0 top-0 bottom-0 z-10 flex items-center bg-gradient-to-r from-white via-white/90 to-transparent pr-5 pl-1 pointer-events-none">
              <button
                type="button"
                aria-label="Scroll categories left"
                onClick={() => catScrollRef.current?.scrollBy({ left: -200, behavior: 'smooth' })}
                className="pointer-events-auto w-6 h-6 rounded-full bg-white border border-sky-200 shadow-sm text-sky-600 flex items-center justify-center"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div
            ref={catScrollRef}
            onScroll={updateCatScroll}
            className="px-3 sm:px-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1.5 pr-10"
          >
            {CATEGORIES.map((cat) => {
              const active = location.pathname === `/category/${cat.slug}` || (cat.slug === 'restaurant' && location.pathname === '/restaurant');
              return (
                <Link
                  key={cat.slug}
                  to={cat.slug === 'restaurant' ? '/restaurant' : `/category/${cat.slug}`}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'bg-[#F68B1E] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-orange-50 hover:text-[#F68B1E]'
                  }`}
                >
                  <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                  <span>{cat.name}</span>
                </Link>
              );
            })}
          </div>

          {/* Right fade + gentle pulsing chevron (wordless cue that more categories exist) */}
          {canScrollRight && (
            <div className="absolute right-0 top-0 bottom-0 z-10 flex items-center bg-gradient-to-l from-white via-white/95 to-transparent pl-7 pr-1.5 pointer-events-none">
              <button
                type="button"
                aria-label="Scroll categories right"
                onClick={() => catScrollRef.current?.scrollBy({ left: 200, behavior: 'smooth' })}
                className="pointer-events-auto w-6 h-6 rounded-full bg-sky-50 border border-sky-300 shadow-sm text-sky-600 flex items-center justify-center animate-pulse"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Minimal 2px scroll progress track */}
          {(canScrollLeft || canScrollRight) && (
            <div className="h-[2px] w-full bg-slate-100 overflow-hidden md:hidden">
              <div
                className="h-full w-1/3 bg-sky-400 rounded-full transition-transform duration-150"
                style={{ transform: `translateX(${scrollRatio * 200}%)` }}
              />
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
