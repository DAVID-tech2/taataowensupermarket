import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import ProductCard from './ProductCard';

export default function ProductShelf({
  title,
  subtitle,
  products = [],
  seeAllLink,
  headerClass = 'bg-white text-slate-900',
  badge = null,
  showStockBar = false,
}) {
  const scrollerRef = useRef(null);

  if (!products.length) return null;

  const scroll = (dir) => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({ left: dir * 640, behavior: 'smooth' });
  };

  return (
    <section className="bg-white rounded-2xl shadow-card overflow-hidden border border-slate-100">
      <div className={`px-4 py-3 flex items-center justify-between gap-2 ${headerClass}`}>
        <div className="flex items-center gap-3 flex-wrap min-w-0">
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight truncate">{title}</h2>
          {subtitle && <span className="text-xs opacity-90 hidden sm:inline">{subtitle}</span>}
          {badge}
        </div>
        {seeAllLink && (
          <Link
            to={seeAllLink}
            className="inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full shrink-0 transition"
          >
            See All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      <div className="relative p-3 sm:p-4">
        <button
          onClick={() => scroll(-1)}
          aria-label="Scroll left"
          className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white shadow-lg border border-slate-200 items-center justify-center text-slate-700 hover:text-[#F68B1E] transition"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div
          ref={scrollerRef}
          className="grid grid-flow-col auto-cols-[44%] sm:auto-cols-[31%] md:auto-cols-[23%] lg:auto-cols-[18.5%] gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar pb-1"
        >
          {products.map((p) => (
            <ProductCard key={p.id} product={p} showStockBar={showStockBar} />
          ))}
        </div>

        <button
          onClick={() => scroll(1)}
          aria-label="Scroll right"
          className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white shadow-lg border border-slate-200 items-center justify-center text-slate-700 hover:text-[#F68B1E] transition"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
}
