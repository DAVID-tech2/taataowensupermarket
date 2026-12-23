import React, { useMemo, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { SlidersHorizontal, X, Star, ChevronRight } from 'lucide-react';
import { CATEGORIES } from '../lib/constants';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';

export default function CategoryPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').trim();
  const initialDiscounted = searchParams.get('discounted') === '1';
  const initialSort = searchParams.get('sort') || 'popular';

  const { products } = useStore();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [selectedSub, setSelectedSub] = useState('all');
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [discountedOnly, setDiscountedOnly] = useState(initialDiscounted);
  const [sortBy, setSortBy] = useState(initialSort);
  const [visibleCount, setVisibleCount] = useState(24);

  const categoryObj = slug ? CATEGORIES.find((c) => c.slug === slug) : null;

  const baseList = useMemo(() => {
    let list = [...products];
    if (slug) list = list.filter((p) => p.category === slug);
    if (query) {
      const q = query.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, slug, query]);

  const subcategories = useMemo(() => [...new Set(baseList.map((p) => p.subcategory))].sort(), [baseList]);
  const brands = useMemo(() => [...new Set(baseList.map((p) => p.brand))].sort().slice(0, 20), [baseList]);

  const filtered = useMemo(() => {
    let list = baseList;
    if (selectedSub !== 'all') list = list.filter((p) => p.subcategory === selectedSub);
    if (selectedBrand !== 'all') list = list.filter((p) => p.brand === selectedBrand);
    if (minPrice !== '') list = list.filter((p) => p.price >= Number(minPrice));
    if (maxPrice !== '') list = list.filter((p) => p.price <= Number(maxPrice));
    if (minRating > 0) list = list.filter((p) => (p.rating || 0) >= minRating);
    if (discountedOnly) list = list.filter((p) => (p.discountPercent || 0) >= 20);

    switch (sortBy) {
      case 'price_asc':
        list = [...list].sort((a, b) => a.price - b.price);
        break;
      case 'price_desc':
        list = [...list].sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case 'newest':
        list = [...list].reverse();
        break;
      default:
        list = [...list].sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0));
    }
    return list;
  }, [baseList, selectedSub, selectedBrand, minPrice, maxPrice, minRating, discountedOnly, sortBy]);

  const resetFilters = () => {
    setSelectedSub('all');
    setSelectedBrand('all');
    setMinPrice('');
    setMaxPrice('');
    setMinRating(0);
    setDiscountedOnly(false);
  };

  const FilterPanel = (
    <div className="space-y-5 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-slate-900">Filters</h3>
        <button onClick={resetFilters} className="text-xs font-semibold text-[#F68B1E] hover:underline">
          Reset
        </button>
      </div>

      {/* Subcategories */}
      {subcategories.length > 0 && (
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Subcategory</h4>
          <div className="space-y-1">
            <button
              onClick={() => setSelectedSub('all')}
              className={`block w-full text-left px-2.5 py-1.5 rounded-lg text-xs ${selectedSub === 'all' ? 'bg-orange-50 text-[#F68B1E] font-bold' : 'hover:bg-slate-50 text-slate-700'}`}
            >
              All ({baseList.length})
            </button>
            {subcategories.map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSub(sub)}
                className={`block w-full text-left px-2.5 py-1.5 rounded-lg text-xs ${selectedSub === sub ? 'bg-orange-50 text-[#F68B1E] font-bold' : 'hover:bg-slate-50 text-slate-700'}`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Price Range */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Price Range (UGX)</h4>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs outline-none focus:border-[#F68B1E]"
          />
          <input
            type="number"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs outline-none focus:border-[#F68B1E]"
          />
        </div>
      </div>

      {/* Discounted */}
      <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
        <input
          type="checkbox"
          checked={discountedOnly}
          onChange={(e) => setDiscountedOnly(e.target.checked)}
          className="accent-[#00875A] w-4 h-4"
        />
        <span>Discounted Only (20%+ OFF)</span>
      </label>

      {/* Rating */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Star Rating</h4>
        <div className="space-y-1">
          {[4, 3, 0].map((r) => (
            <button
              key={r}
              onClick={() => setMinRating(r)}
              className={`flex items-center gap-1.5 w-full px-2.5 py-1.5 rounded-lg text-xs ${minRating === r ? 'bg-orange-50 text-[#F68B1E] font-bold' : 'hover:bg-slate-50 text-slate-700'}`}
            >
              {r > 0 ? (
                <>
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{r}.0 & above</span>
                </>
              ) : (
                <span>All ratings</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Brands */}
      {brands.length > 0 && (
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Brand</h4>
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-[#F68B1E] bg-white"
          >
            <option value="all">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-3">
        <Link to="/" className="hover:text-[#F68B1E]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-semibold text-slate-800">
          {categoryObj ? categoryObj.fullName : query ? `Search: "${query}"` : 'All Products'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 sticky top-36">
            {FilterPanel}
          </div>
        </aside>

        {/* Mobile Filter Drawer */}
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileFilterOpen(false)} />
            <div className="relative w-72 max-w-[85vw] bg-white h-full p-4 overflow-y-auto shadow-2xl z-10">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
                <span className="font-bold text-slate-900">Filter Products</span>
                <button onClick={() => setMobileFilterOpen(false)}><X className="w-5 h-5" /></button>
              </div>
              {FilterPanel}
            </div>
          </div>
        )}

        {/* Product Grid */}
        <section className="lg:col-span-9 space-y-3">
          <div className="bg-white rounded-2xl p-3.5 shadow-card border border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                {categoryObj ? categoryObj.fullName : query ? `Results for "${query}"` : 'All Supermarket Products'}
              </h1>
              <p className="text-xs text-slate-500">{filtered.length} product(s) found</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setMobileFilterOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
              </button>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium bg-white outline-none focus:border-[#F68B1E]"
              >
                <option value="popular">Sort: Popularity</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
                <option value="newest">Newest Arrivals</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center shadow-card border border-slate-100">
              <p className="font-bold text-slate-800">No products match your filters</p>
              <button onClick={resetFilters} className="mt-3 bg-[#F68B1E] text-white text-xs font-semibold px-5 py-2 rounded-full">
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filtered.slice(0, visibleCount).map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {visibleCount < filtered.length && (
                <div className="text-center pt-3">
                  <button
                    onClick={() => setVisibleCount((c) => c + 24)}
                    className="bg-slate-900 hover:bg-[#F68B1E] text-white text-sm font-semibold px-8 py-2.5 rounded-full transition"
                  >
                    Load More ({filtered.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
