import React, { useMemo, useState } from 'react';
import { Clock, MapPin, Phone, MessageCircle, Flame, UtensilsCrossed } from 'lucide-react';
import { RESTAURANT_INFO, buildWhatsappLink } from '../lib/constants';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';

export default function RestaurantPage() {
  const { products, isPizzaPromoActive } = useStore();
  const [activeTab, setActiveTab] = useState('All');

  const menuItems = useMemo(
    () => products.filter((p) => p.category === 'restaurant' || p.isRestaurant),
    [products]
  );

  const visibleItems = useMemo(() => {
    if (activeTab === 'All') return menuItems;
    return menuItems.filter((p) => p.subcategory === activeTab);
  }, [menuItems, activeTab]);

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 space-y-5">
      {/* Restaurant Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden shadow-card bg-gradient-to-r from-[#991B1B] via-[#C2410C] to-[#F68B1E] text-white">
        <div className="p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 bg-black/30 backdrop-blur-sm px-3 py-1 rounded-full text-[11px] font-bold">
                <Clock className="w-3.5 h-3.5 text-yellow-300" /> {RESTAURANT_INFO.hours}
              </span>
              <span className="inline-flex items-center gap-1 bg-white/20 px-3 py-1 rounded-full text-[11px] font-semibold">
                <UtensilsCrossed className="w-3.5 h-3.5" /> {RESTAURANT_INFO.tagline}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Taata Owen Restaurant
            </h1>
            <p className="text-xs sm:text-sm text-orange-50 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-4 h-4 text-yellow-300" /> {RESTAURANT_INFO.address}
              </span>
              <span className="text-orange-100/80 text-xs">({RESTAURANT_INFO.promoNote})</span>
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={`tel:${RESTAURANT_INFO.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full transition shadow"
              >
                <Phone className="w-4 h-4" /> Call {RESTAURANT_INFO.phone}
              </a>
              <a
                href={buildWhatsappLink(
                  'Hello Taata Owen Restaurant! I would like to place a food order.',
                  RESTAURANT_INFO.whatsapp
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full transition shadow"
              >
                <MessageCircle className="w-4 h-4" /> Order on WhatsApp
              </a>
            </div>
          </div>

          <img
            src="/restaurant/combo.jpg"
            alt="Taata Owen Restaurant Combo"
            className="hidden md:block w-48 h-48 rounded-2xl object-cover shadow-2xl ring-2 ring-white/40 rotate-2 shrink-0"
          />
        </div>

        {/* Tue & Fri Pizza Promo Strip */}
        <div className="bg-black/25 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-yellow-300 fill-yellow-300 shrink-0" />
            <span>
              TUE &amp; FRI PIZZA PROMO: {RESTAURANT_INFO.pizzaPromoTitle}!
            </span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider ${
              isPizzaPromoActive ? 'bg-emerald-500 text-white' : 'bg-white/20 text-white'
            }`}
          >
            {isPizzaPromoActive ? 'Active Today — Auto-Added!' : 'Every Tuesday & Friday'}
          </span>
        </div>
      </section>

      {/* Sub-category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {RESTAURANT_INFO.subcategories.map((sub) => (
          <button
            key={sub}
            onClick={() => setActiveTab(sub)}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition ${
              activeTab === sub
                ? 'bg-[#F68B1E] text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:border-[#F68B1E]'
            }`}
          >
            {sub}
          </button>
        ))}
      </div>

      {/* Menu Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {visibleItems.map((item) => (
          <div key={item.id} className="relative flex flex-col">
            {item.isPizzaLarge && isPizzaPromoActive && (
              <div className="absolute -top-2 inset-x-2 z-20 bg-red-600 text-white text-[9px] font-extrabold text-center py-0.5 px-2 rounded-full shadow">
                BUY 1 LARGE, GET 1 SMALL FREE
              </div>
            )}
            <ProductCard product={item} />
          </div>
        ))}
      </section>
    </main>
  );
}
