import React, { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Star,
  Heart,
  ShoppingCart,
  Truck,
  Store,
  ShieldCheck,
  ChevronRight,
  Plus,
  Minus,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatUGX } from '../lib/constants';
import ProductShelf from '../components/ProductShelf';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { products, addToCart, wishlist, toggleWishlist, reviews, addReview, user } = useStore();
  const product = products.find((p) => p.id === id);

  const [variant, setVariant] = useState(product?.unit || 'Standard');
  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const related = useMemo(() => {
    if (!product) return [];
    return products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 10);
  }, [products, product]);

  if (!product) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Product not found</h1>
        <Link to="/" className="inline-block mt-4 bg-[#F68B1E] text-white px-6 py-2.5 rounded-full text-sm font-semibold">
          Back to Home
        </Link>
      </main>
    );
  }

  const isSaved = wishlist.includes(product.id);
  const productReviews = reviews[product.id] || [];
  const variants = product.variants?.length ? product.variants : [product.unit || 'Standard'];

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    addReview(product.id, { rating, comment, author: user?.name });
    setComment('');
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 space-y-5">
      <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
        <Link to="/" className="hover:text-[#F68B1E]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to={`/category/${product.category}`} className="hover:text-[#F68B1E]">{product.categoryName}</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-800 font-medium truncate max-w-xs">{product.name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Image & Main Details */}
        <div className="lg:col-span-9 bg-white rounded-2xl p-4 sm:p-6 shadow-card border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-slate-50 rounded-2xl p-6 flex items-center justify-center aspect-square relative overflow-hidden">
            {product.discountPercent > 0 && (
              <span className="absolute top-3 left-3 bg-[#00875A] text-white text-xs font-bold px-2.5 py-1 rounded-full">
                -{product.discountPercent}% OFF
              </span>
            )}
            <img
              src={product.localImage || product.imageUrl}
              alt={product.name}
              className="w-full h-full object-contain hover:scale-105 transition-transform duration-300"
            />
          </div>

          <div className="flex flex-col">
            <div className="text-xs font-bold uppercase tracking-wider text-[#F68B1E]">{product.brand}</div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 leading-snug">{product.name}</h1>

            <div className="flex items-center gap-2 mt-2">
              <div className="flex items-center text-amber-400">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className={`w-4 h-4 ${i < Math.round(product.rating || 4) ? 'fill-amber-400' : 'text-slate-300'}`} />
                ))}
              </div>
              <span className="text-xs font-semibold text-slate-700">{product.rating?.toFixed(1) || '4.4'}</span>
              <span className="text-xs text-slate-400">({(product.reviewCount || 40) + productReviews.length} verified ratings)</span>
            </div>

            <div className="mt-4 pb-4 border-b border-slate-100">
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">{formatUGX(product.price)}</div>
              {product.oldPrice > product.price && (
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-sm text-slate-400 line-through">{formatUGX(product.oldPrice)}</span>
                  <span className="text-xs font-bold text-[#00875A] bg-emerald-50 px-2 py-0.5 rounded-full">
                    Save {formatUGX(product.oldPrice - product.price)}
                  </span>
                </div>
              )}
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                ● In Stock ({product.stock} available)
              </div>
            </div>

            {/* Variants */}
            <div className="mt-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Size / Pack</div>
              <div className="flex flex-wrap gap-2">
                {variants.map((v) => (
                  <button
                    key={v}
                    onClick={() => setVariant(v)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      variant === v
                        ? 'border-[#F68B1E] bg-orange-50 text-[#F68B1E]'
                        : 'border-slate-200 hover:border-slate-400 text-slate-700'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity & Add to Cart */}
            <div className="mt-5 flex items-center gap-3">
              <div className="flex items-center border border-slate-300 rounded-xl h-11">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-3 h-full hover:bg-slate-50 rounded-l-xl">
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-bold text-sm">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(99, q + 1))} className="px-3 h-full hover:bg-slate-50 rounded-r-xl">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                onClick={() => addToCart(product, qty, variant)}
                className="flex-1 h-11 bg-[#F68B1E] hover:bg-[#E0780E] text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.98]"
              >
                <ShoppingCart className="w-4 h-4" /> Add to Cart
              </button>
              <button
                onClick={() => toggleWishlist(product.id)}
                className="w-11 h-11 rounded-xl border border-slate-300 flex items-center justify-center hover:border-rose-400 transition"
                aria-label="Wishlist"
              >
                <Heart className={`w-5 h-5 ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-slate-500'}`} />
              </button>
            </div>

            <p className="mt-5 text-xs text-slate-600 leading-relaxed">{product.description}</p>
          </div>
        </div>

        {/* Delivery & Returns Info Panel */}
        <aside className="lg:col-span-3 space-y-3">
          <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 space-y-3.5 text-xs">
            <h3 className="font-bold text-slate-900 uppercase tracking-wider">Delivery & Returns</h3>
            <div className="flex gap-2.5">
              <Truck className="w-5 h-5 text-[#F68B1E] shrink-0" />
              <div>
                <div className="font-bold text-slate-800">Boda / Rider Delivery</div>
                <p className="text-slate-500 mt-0.5 leading-snug">
                  Pay <strong>only for products</strong> at checkout. Delivery fee is agreed with our support team after placing your order.
                </p>
              </div>
            </div>
            <div className="flex gap-2.5 pt-2 border-t border-slate-100">
              <Store className="w-5 h-5 text-[#00875A] shrink-0" />
              <div>
                <div className="font-bold text-slate-800">Free In-Store Pickup</div>
                <p className="text-slate-500 mt-0.5 leading-snug">
                  Collect your packed basket free of charge at Taata Owen Supermarket.
                </p>
              </div>
            </div>
            <div className="flex gap-2.5 pt-2 border-t border-slate-100">
              <ShieldCheck className="w-5 h-5 text-sky-600 shrink-0" />
              <div>
                <div className="font-bold text-slate-800">Quality Guarantee</div>
                <p className="text-slate-500 mt-0.5 leading-snug">
                  Genuine stock. Damaged or wrong items exchanged within 24 hours.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Specs & Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100">
          <h2 className="font-extrabold text-slate-900 mb-3">Product Specifications</h2>
          <table className="w-full text-xs">
            <tbody>
              {Object.entries(product.specs || { Brand: product.brand, Category: product.categoryName, Size: product.unit }).map(([k, v]) => (
                <tr key={k} className="border-b border-slate-100 last:border-b-0">
                  <td className="py-2.5 text-slate-500 font-medium w-36">{k}</td>
                  <td className="py-2.5 text-slate-900 font-semibold">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-4">
          <h2 className="font-extrabold text-slate-900">Customer Reviews</h2>
          <form onSubmit={handleReviewSubmit} className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl">
            <div className="flex items-center gap-1">
              <span className="text-xs font-semibold text-slate-700 mr-2">Your Rating:</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setRating(n)}>
                  <Star className={`w-4 h-4 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience with this product..."
              className="w-full rounded-lg border border-slate-300 p-2 text-xs outline-none focus:border-[#F68B1E]"
            />
            <button type="submit" className="bg-slate-900 hover:bg-[#F68B1E] text-white text-xs font-semibold px-4 py-1.5 rounded-lg transition">
              Post Review
            </button>
          </form>

          {productReviews.length === 0 ? (
            <p className="text-xs text-slate-500">Be the first to leave a written review for this item!</p>
          ) : (
            <div className="space-y-3 max-h-56 overflow-y-auto">
              {productReviews.map((r) => (
                <div key={r.id} className="border-b border-slate-100 pb-2.5 last:border-b-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{r.author}</span>
                    <span className="text-amber-400 text-xs">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      <ProductShelf
        title="Customers Also Bought"
        products={related}
        seeAllLink={`/category/${product.category}`}
      />
    </main>
  );
}
