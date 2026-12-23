import React from 'react';
import { Link } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBag, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatUGX } from '../lib/constants';

export default function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateCartQty, removeFromCart, productsSubtotal, payableNowTotal, discountAmount } = useStore();

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]" onClick={() => setCartOpen(false)} />
      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10">
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#F68B1E]" />
            <h2 className="font-bold text-slate-900">Your Cart ({cart.reduce((s, i) => s + i.qty, 0)})</h2>
          </div>
          <button onClick={() => setCartOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100">
            <X className="w-5 h-5 text-slate-600" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-12 h-12 text-slate-300 mb-3" />
              <p className="font-semibold text-slate-700">Your basket is empty</p>
              <p className="text-xs text-slate-500 mt-1 mb-5">Start adding groceries, drinks & essentials.</p>
              <button
                onClick={() => setCartOpen(false)}
                className="bg-[#F68B1E] hover:bg-[#E0780E] text-white text-sm font-semibold px-6 py-2.5 rounded-full transition"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div key={`${item.id}-${item.variant}`} className="flex gap-3 p-2.5 rounded-xl border border-slate-100 bg-slate-50/50">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-16 h-16 object-contain rounded-lg bg-white p-1 border border-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/product/${item.id}`}
                    onClick={() => setCartOpen(false)}
                    className="text-sm font-medium text-slate-800 line-clamp-2 leading-tight hover:text-[#F68B1E]"
                  >
                    {item.name}
                  </Link>
                  <div className="text-[11px] text-slate-500 mt-0.5">{item.variant}</div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm font-bold text-slate-900">{formatUGX(item.price * item.qty)}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => updateCartQty(item.id, item.variant, item.qty - 1)}
                        className="w-6 h-6 rounded-full bg-white border border-slate-300 flex items-center justify-center hover:border-[#F68B1E]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-bold w-5 text-center">{item.qty}</span>
                      <button
                        onClick={() => updateCartQty(item.id, item.variant, item.qty + 1)}
                        className="w-6 h-6 rounded-full bg-[#F68B1E] text-white flex items-center justify-center hover:bg-[#E0780E]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => removeFromCart(item.id, item.variant)}
                        className="ml-1 p-1 text-slate-400 hover:text-red-500"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-slate-200 p-4 space-y-3 bg-white">
            <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 flex gap-2 text-xs text-sky-900">
              <Truck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <span>
                <strong>Products only at checkout:</strong> Delivery fee is agreed with our support team after order confirmation.
              </span>
            </div>

            <div className="space-y-1 text-sm">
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
              <div className="flex justify-between text-slate-500 text-xs">
                <span>Delivery Fee</span>
                <span className="italic">Agreed after order</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1.5 border-t border-slate-100">
                <span>Payable Now</span>
                <span>{formatUGX(payableNowTotal)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/cart"
                onClick={() => setCartOpen(false)}
                className="text-center border border-slate-300 hover:border-slate-900 text-slate-800 font-semibold py-2.5 rounded-xl text-sm transition"
              >
                View Cart
              </Link>
              <Link
                to="/checkout"
                onClick={() => setCartOpen(false)}
                className="text-center bg-[#F68B1E] hover:bg-[#E0780E] text-white font-bold py-2.5 rounded-xl text-sm transition shadow-sm"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
