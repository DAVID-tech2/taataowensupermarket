import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Zap, Truck, ShieldCheck, Smartphone, Clock, UtensilsCrossed, Flame, ArrowRight } from 'lucide-react';
import { CATEGORIES, RESTAURANT_INFO } from '../lib/constants';
import { useStore } from '../context/StoreContext';
import ProductShelf from '../components/ProductShelf';

function useCountdown(targetMs) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, targetMs - now);
  const h = String(Math.floor(diff / 3600000)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
  const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
  return { h, m, s };
}

export default function HomePage() {
  const { products, banners, flashSaleEndsAt, isPizzaPromoActive } = useStore();
  const [slide, setSlide] = useState(0);
  const timer = useCountdown(flashSaleEndsAt);

  useEffect(() => {
    if (banners.length <= 1) return;
    const id = setInterval(() => setSlide((s) => (s + 1) % banners.length), 5500);
    return () => clearInterval(id);
  }, [banners.length]);

  const flashSales = useMemo(() => {
    const flagged = products.filter((p) => p.isFlashSale || p.discountPercent >= 22);
    return (flagged.length >= 6 ? flagged : products).slice(0, 12);
  }, [products]);

  const topSelling = useMemo(() => {
    // Strictly exclude restaurant items from Top Selling unless manually enabled by admin
    const supermarketOnly = products.filter(
      (p) => p.category !== 'restaurant' && !p.isRestaurant
    );
    const flagged = supermarketOnly.filter((p) => p.isTopSelling);
    return (flagged.length >= 6 ? flagged : supermarketOnly).slice(0, 12);
  }, [products]);

  const featuredProducts = useMemo(() => {
    const flagged = products.filter((p) => p.isFeatured);
    return flagged.slice(0, 12);
  }, [products]);

  const newArrivals = useMemo(() => {
    const flagged = products.filter((p) => p.isNewArrival);
    return flagged.slice(0, 12);
  }, [products]);

  const byCat = (slug, limit = 12) => products.filter((p) => p.category === slug).slice(0, limit);

  // Quick-category rounded photo tiles (pick first real product photo from each category)
  const quickTiles = useMemo(() => {
    return CATEGORIES.slice(0, 8).map((c) => {
      const sample = products.find((p) => p.category === c.slug);
      return {
        ...c,
        image: sample?.localImage || sample?.imageUrl || '',
      };
    });
  }, [products]);

  const activeBanner = banners[slide] || banners[0];

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 space-y-5">
      {/* Hero Banner Carousel + Side Trust Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-9 relative rounded-2xl overflow-hidden shadow-card min-h-[240px] sm:min-h-[320px] flex items-center">
          <div className={`absolute inset-0 bg-gradient-to-r ${activeBanner?.gradient || 'from-[#F68B1E] to-[#c94e0c]'} transition-all duration-500`} />
          <div className="relative z-10 p-6 sm:p-10 max-w-xl text-white">
            <span className="inline-block bg-black/25 backdrop-blur-sm text-[11px] font-bold tracking-wider uppercase px-3 py-1 rounded-full mb-3">
              {activeBanner?.eyebrow || activeBanner?.badge}
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
              {activeBanner?.title}
            </h1>
            <p className="text-xs sm:text-sm text-white/90 mt-2.5 leading-relaxed">
              {activeBanner?.subtitle}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link
                to={activeBanner?.link || activeBanner?.linkUrl || '/search'}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm px-6 py-2.5 rounded-full transition shadow-lg"
              >
                {activeBanner?.cta || activeBanner?.ctaText || 'Shop Now'} →
              </Link>
              <Link
                to="/track-order"
                className="bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-full transition"
              >
                Track Order
              </Link>
            </div>
          </div>

          {(activeBanner?.image || activeBanner?.imageUrl) && (
            <img
              src={activeBanner.image || activeBanner.imageUrl}
              alt="Featured"
              className="hidden md:block absolute right-8 bottom-4 w-52 h-52 object-contain rounded-2xl bg-white/95 p-3 shadow-2xl rotate-2"
            />
          )}

          {banners.length > 1 && (
            <>
              <button
                onClick={() => setSlide((s) => (s - 1 + banners.length) % banners.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center"
                aria-label="Previous slide"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setSlide((s) => (s + 1) % banners.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center"
                aria-label="Next slide"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-20">
                {banners.map((b, i) => (
                  <button
                    key={b.id}
                    onClick={() => setSlide(i)}
                    className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-6 bg-white' : 'w-2 bg-white/50'}`}
                    aria-label={`Slide ${i + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right info column (trust badges) */}
        <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-3">
          <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#F68B1E] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">Products-Only Checkout</div>
              <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                Delivery fee is agreed with support after placing your order.
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#00875A] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">MTN MoMo & Airtel</div>
              <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                Instant USSD push, Merchant Codes, or Pay on Delivery.
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 flex items-start gap-3 col-span-2 lg:col-span-1">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">Free In-Store Pickup</div>
              <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                Order online & pick up ready-packed at Taata Owen Supermarket.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rounded Category Photo Tiles with Dark Frosted Pill Labels */}
      <section className="grid grid-cols-4 md:grid-cols-8 gap-2.5 sm:gap-3">
        {quickTiles.map((tile) => (
          <Link
            key={tile.slug}
            to={`/category/${tile.slug}`}
            className="group relative aspect-square rounded-2xl overflow-hidden bg-white shadow-card border border-slate-100 hover:shadow-cardHover transition"
          >
            {tile.image ? (
              <img
                src={tile.image}
                alt={tile.name}
                loading="lazy"
                className="w-full h-full object-contain p-2 pb-6 group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className={`w-full h-full bg-gradient-to-br ${tile.color}`} />
            )}
            <div className="absolute inset-x-1.5 bottom-1.5 bg-slate-900/75 backdrop-blur-md text-white text-[10px] sm:text-[11px] font-semibold text-center px-1.5 py-1 rounded-full truncate">
              {tile.name}
            </div>
          </Link>
        ))}
      </section>

      {/* Flash Sales with live HH:MM:SS countdown & stock progress bars */}
      <ProductShelf
        title={
          <span className="inline-flex items-center gap-1.5">
            <Zap className="w-5 h-5 fill-yellow-300 text-yellow-300" />
            Flash Sales
          </span>
        }
        headerClass="bg-gradient-to-r from-[#E61601] via-[#F68B1E] to-[#E0780E] text-white"
        badge={
          <span className="inline-flex items-center gap-1 bg-black/25 px-2.5 py-1 rounded-full text-xs font-mono font-bold">
            <Clock className="w-3.5 h-3.5" />
            Ends in: {timer.h}h : {timer.m}m : {timer.s}s
          </span>
        }
        products={flashSales}
        seeAllLink="/search?discounted=1"
        showStockBar
      />

      {/* Top Selling Items */}
      <ProductShelf
        title="Top Selling Items"
        subtitle="Jinja & Busoga favorites"
        products={topSelling}
        seeAllLink="/search?sort=popular"
      />

      {/* TAATA OWEN RESTAURANT — STRICTLY BETWEEN Top Selling Items AND Cooking Essentials / Groceries */}
      <section className="rounded-2xl overflow-hidden shadow-card border border-orange-200 bg-white">
        <div className="bg-gradient-to-r from-[#991B1B] via-[#C2410C] to-[#F68B1E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <UtensilsCrossed className="w-5 h-5 text-yellow-200" />
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight">Taata Owen Restaurant</h2>
            <span className="bg-black/30 text-yellow-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
              OPEN 24/7
            </span>
            <span className="inline-flex items-center gap-1 bg-white/20 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
              <Flame className="w-3 h-3 text-yellow-300 fill-yellow-300" />
              Tue &amp; Fri: Buy 1 Large Pizza, Get 1 Small FREE
              {isPizzaPromoActive ? ' (ACTIVE!)' : ''}
            </span>
          </div>
          <Link
            to="/restaurant"
            className="inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full shrink-0 transition"
          >
            Restaurant Page <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="p-3 sm:p-4">
          <ProductShelf
            title={RESTAURANT_INFO.address}
            subtitle={RESTAURANT_INFO.tagline}
            products={byCat('restaurant', 12)}
            seeAllLink="/restaurant"
            headerClass="bg-orange-50/60 text-slate-800 border-b border-orange-100"
          />
        </div>
      </section>

      {/* Department Shelves */}
      <ProductShelf
        title="Cooking Essentials & Groceries"
        subtitle="Sugar, oil, rice, flour, spices & pantry"
        products={byCat('supermarket-groceries')}
        seeAllLink="/category/supermarket-groceries"
        headerClass="bg-amber-50 text-slate-900 border-b border-amber-100"
      />

      <ProductShelf
        title="Cold Drinks & Dairy"
        subtitle="Sodas, milk, juices & hot beverages"
        products={byCat('beverages-drinks')}
        seeAllLink="/category/beverages-drinks"
        headerClass="bg-sky-50 text-slate-900 border-b border-sky-100"
      />

      <ProductShelf
        title="Home Appliances"
        subtitle="Kettles, blenders, irons, cookers & fans"
        products={byCat('appliances')}
        seeAllLink="/category/appliances"
        headerClass="bg-orange-50 text-slate-900 border-b border-orange-100"
      />

      <ProductShelf
        title="Personal Care & Beauty"
        subtitle="Soaps, lotions, oral care & feminine care"
        products={byCat('health-beauty')}
        seeAllLink="/category/health-beauty"
        headerClass="bg-pink-50 text-slate-900 border-b border-pink-100"
      />

      <ProductShelf
        title="Household & Cleaning"
        subtitle="Detergents, bleach, dish soap & cleaning tools"
        products={byCat('household-cleaning')}
        seeAllLink="/category/household-cleaning"
        headerClass="bg-emerald-50 text-slate-900 border-b border-emerald-100"
      />

      {/* Admin-controlled Featured & New Arrivals shelves */}
      {featuredProducts.length > 0 && (
        <ProductShelf
          title="Featured Products"
          subtitle="Hand-picked by Taata Owen"
          products={featuredProducts}
          seeAllLink="/search?sort=popular"
          headerClass="bg-sky-600 text-white"
        />
      )}

      {newArrivals.length > 0 && (
        <ProductShelf
          title="New Arrivals"
          subtitle="Fresh additions to our shelves"
          products={newArrivals}
          seeAllLink="/search?sort=newest"
          headerClass="bg-[#00875A] text-white"
        />
      )}

      {/* Additional Category Shelves (keeping all existing homepage sections untouched!) */}
      <ProductShelf
        title="Fresh & Bakery"
        subtitle="Bread, breakfast spreads & deli"
        products={byCat('fresh-bakery')}
        seeAllLink="/category/fresh-bakery"
        headerClass="bg-amber-50 text-slate-900 border-b border-amber-100"
      />

      <ProductShelf
        title="Baby Products"
        subtitle="Diapers, wipes, baby food & gentle care"
        products={byCat('baby-products')}
        seeAllLink="/category/baby-products"
        headerClass="bg-sky-50 text-slate-900 border-b border-sky-100"
      />

      <ProductShelf
        title="Home & Office"
        subtitle="Cookware, kitchenware, storage & stationery"
        products={byCat('home-office')}
        seeAllLink="/category/home-office"
        headerClass="bg-teal-50 text-slate-900 border-b border-teal-100"
      />

      <ProductShelf
        title="Electronics & Lighting"
        subtitle="Extension cables, bulbs, batteries & radios"
        products={byCat('electronics')}
        seeAllLink="/category/electronics"
        headerClass="bg-slate-100 text-slate-900 border-b border-slate-200"
      />

      <ProductShelf
        title="Fashion & Everyday Wear"
        subtitle="Apparel, bedding & essentials"
        products={byCat('fashion')}
        seeAllLink="/category/fashion"
        headerClass="bg-violet-50 text-slate-900 border-b border-violet-100"
      />

      <ProductShelf
        title="Official Brands / Wholesale"
        subtitle="Bulk packs & cartons for homes & businesses"
        products={byCat('official-brands-wholesale')}
        seeAllLink="/category/official-brands-wholesale"
        headerClass="bg-orange-50 text-slate-900 border-b border-orange-100"
      />
    </main>
  );
}
