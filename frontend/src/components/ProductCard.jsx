import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Minus, Star, Heart } from 'lucide-react';
import { formatUGX } from '../lib/constants';
import { useStore } from '../context/StoreContext';

export default function ProductCard({ product, showStockBar = false }) {
  const { cart, addToCart, updateCartQty, wishlist, toggleWishlist } = useStore();
  const variant = product.unit || 'Standard';
  const inCart = cart.find((i) => i.id === product.id && i.variant === variant);
  const isSaved = wishlist.includes(product.id);
  const stockPct = Math.min(100, Math.max(8, Math.round(((product.stock || 10) / 35) * 100)));

  return (
    <div className="group bg-white rounded-xl border border-slate-100 shadow-card hover:shadow-cardHover transition-all duration-200 flex flex-col overflow-hidden relative">
      {/* Discount badge */}
      {product.discountPercent > 0 && (
        <span className="absolute top-2 left-2 z-10 bg-[#00875A] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
          -{product.discountPercent}%
        </span>
      )}

      {/* Wishlist heart */}
      <button
        onClick={(e) => {
          e.preventDefault();
          toggleWishlist(product.id);
        }}
        aria-label="Save item"
        className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-white/90 hover:bg-white shadow-sm flex items-center justify-center transition"
      >
        <Heart
          className={`w-3.5 h-3.5 ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-slate-400 hover:text-rose-500'}`}
        />
      </button>

      {/* Product Image */}
      <div className="relative bg-slate-50/70 aspect-square overflow-hidden">
        <Link to={`/product/${product.id}`} className="block w-full h-full p-2.5">
          <img
            src={product.localImage || product.imageUrl}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        </Link>

        {/* Floating dark circular + quick-add button -> inline - [qty] + stepper */}
        <div className="absolute bottom-2 right-2 z-10">
          {!inCart ? (
            <button
              onClick={() => addToCart(product, 1, variant)}
              aria-label={`Add ${product.name} to cart`}
              className="w-8 h-8 rounded-full bg-slate-900 hover:bg-[#F68B1E] text-white shadow-md flex items-center justify-center transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex items-center bg-slate-900 text-white rounded-full shadow-md h-8 px-1 gap-1">
              <button
                onClick={() => updateCartQty(product.id, variant, inCart.qty - 1)}
                className="w-6 h-6 rounded-full hover:bg-white/20 flex items-center justify-center"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-xs font-bold min-w-[16px] text-center">{inCart.qty}</span>
              <button
                onClick={() => updateCartQty(product.id, variant, inCart.qty + 1)}
                className="w-6 h-6 rounded-full bg-[#F68B1E] hover:bg-[#E0780E] flex items-center justify-center"
                aria-label="Increase quantity"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Product Info */}
      <Link to={`/product/${product.id}`} className="p-2.5 flex-1 flex flex-col">
        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 truncate">
          {product.brand}
        </div>
        <h3 className="text-xs sm:text-[13px] font-medium text-slate-800 line-clamp-2 min-h-[2.4em] mt-0.5 leading-snug">
          {product.name}
        </h3>

        {/* Rating */}
        <div className="flex items-center gap-1 mt-1.5">
          <div className="flex items-center text-amber-400">
            <Star className="w-3 h-3 fill-amber-400" />
          </div>
          <span className="text-[11px] font-semibold text-slate-700">{product.rating?.toFixed(1) || '4.4'}</span>
          <span className="text-[11px] text-slate-400">({product.reviewCount || 42})</span>
        </div>

        {/* Price */}
        <div className="mt-auto pt-2">
          <div className="text-sm sm:text-[15px] font-extrabold text-slate-900">
            {formatUGX(product.price)}
          </div>
          {product.oldPrice > product.price && (
            <div className="text-[11px] text-slate-400 line-through">
              {formatUGX(product.oldPrice)}
            </div>
          )}
        </div>

        {/* Flash Sale stock progress bar */}
        {showStockBar && (
          <div className="mt-2">
            <div className="text-[10px] text-slate-600 font-medium mb-1">
              {product.stock} items left
            </div>
            <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#F68B1E] rounded-full transition-all"
                style={{ width: `${stockPct}%` }}
              />
            </div>
          </div>
        )}
      </Link>
    </div>
  );
}
