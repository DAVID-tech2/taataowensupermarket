import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Minus, Trash2, ShoppingBag, Truck, Tag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatUGX } from '../lib/constants';

export default function CartPage() {
  const {
    cart,
    updateCartQty,
    removeFromCart,
    productsSubtotal,
    discountAmount,
    payableNowTotal,
    appliedCoupon,
    applyCoupon,
    setAppliedCoupon,
    coupons,
  } = useStore();
  const [code, setCode] = useState('');

  const handleCoupon = (e) => {
    e.preventDefault();
    if (applyCoupon(code)) setCode('');
  };

  if (cart.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl p-10 shadow-card border border-slate-100">
          <ShoppingBag className="w-14 h-14 text-slate-300 mx-auto mb-3" />
          <h1 className="text-xl font-extrabold text-slate-900">Your cart is empty</h1>
          <p className="text-sm text-slate-500 mt-1 mb-6">Explore fresh groceries, beverages, appliances, and everyday essentials.</p>
          <Link to="/" className="bg-[#F68B1E] hover:bg-[#E0780E] text-white font-bold px-7 py-3 rounded-full text-sm transition">
            Start Shopping
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 py-5">
      <h1 className="text-xl font-extrabold text-slate-900 mb-4">Shopping Cart ({cart.reduce((s, i) => s + i.qty, 0)} items)</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 space-y-3">
          {cart.map((item) => (
            <div key={`${item.id}-${item.variant}`} className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 flex gap-4">
              <img
                src={item.image}
                alt={item.name}
                className="w-20 h-20 object-contain rounded-xl bg-slate-50 p-1.5 border border-slate-100 shrink-0"
              />
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div className="flex justify-between gap-2">
                  <div>
                    <Link to={`/product/${item.id}`} className="font-bold text-sm text-slate-900 hover:text-[#F68B1E] line-clamp-2">
                      {item.name}
                    </Link>
                    <div className="text-xs text-slate-500 mt-0.5">{item.brand} • {item.variant}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-extrabold text-slate-900">{formatUGX(item.price * item.qty)}</div>
                    <div className="text-[11px] text-slate-400">{formatUGX(item.price)} each</div>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <button
                    onClick={() => removeFromCart(item.id, item.variant)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateCartQty(item.id, item.variant, item.qty - 1)}
                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center hover:border-[#F68B1E]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-bold text-sm w-6 text-center">{item.qty}</span>
                    <button
                      onClick={() => updateCartQty(item.id, item.variant, item.qty + 1)}
                      className="w-7 h-7 rounded-full bg-[#F68B1E] text-white flex items-center justify-center hover:bg-[#E0780E]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4 space-y-3">
          <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-4">
            <h2 className="font-extrabold text-slate-900">Order Summary</h2>

            {/* Promo code */}
            <form onSubmit={handleCoupon} className="space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Promo code (e.g. OWEN5)"
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs uppercase outline-none focus:border-[#F68B1E]"
                  />
                </div>
                <button type="submit" className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 rounded-xl">
                  Apply
                </button>
              </div>
              {appliedCoupon ? (
                <div className="text-[11px] text-[#00875A] font-semibold flex items-center justify-between">
                  <span>Applied: {appliedCoupon.code}</span>
                  <button type="button" onClick={() => setAppliedCoupon(null)} className="text-red-500 hover:underline">Remove</button>
                </div>
              ) : (
                <div className="text-[10px] text-slate-400">
                  Available codes: {coupons.map((c) => c.code).join(', ')}
                </div>
              )}
            </form>

            <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 flex gap-2 text-xs text-sky-900">
              <Truck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <span>
                <strong>Products Only:</strong> Delivery fee is agreed with our support team after order confirmation.
              </span>
            </div>

            <div className="space-y-2 text-sm border-t border-slate-100 pt-3">
              <div className="flex justify-between text-slate-600">
                <span>Products Subtotal</span>
                <span className="font-semibold text-slate-900">{formatUGX(productsSubtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#00875A]">
                  <span>Promo Discount</span>
                  <span className="font-semibold">-{formatUGX(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-slate-500">
                <span>Delivery Fee</span>
                <span className="italic">Agreed with support</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Payable Now</span>
                <span>{formatUGX(payableNowTotal)}</span>
              </div>
            </div>

            <Link
              to="/checkout"
              className="block w-full text-center bg-[#F68B1E] hover:bg-[#E0780E] text-white font-bold py-3 rounded-xl text-sm transition shadow-sm"
            >
              Proceed to Checkout ({formatUGX(payableNowTotal)})
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
