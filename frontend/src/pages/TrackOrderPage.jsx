import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, CheckCircle2, Clock, Bike, PackageCheck, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsappLink, formatUGX } from '../lib/constants';

const STEPS = [
  { key: 'Order Placed', label: 'Order Placed', icon: Clock },
  { key: 'Packed', label: 'Delivery Fee Confirmed / Packed', icon: PackageCheck },
  { key: 'Out for Delivery', label: 'Out for Delivery (Boda)', icon: Bike },
  { key: 'Delivered', label: 'Delivered', icon: CheckCircle2 },
];

export default function TrackOrderPage() {
  const [params] = useSearchParams();
  const { orders, settings } = useStore();
  const [refInput, setRefInput] = useState(params.get('ref') || '');
  const [searchedRef, setSearchedRef] = useState(params.get('ref') || '');

  const found = orders.find((o) => o.orderRef.toUpperCase() === searchedRef.trim().toUpperCase());
  const currentIdx = found ? Math.max(0, STEPS.findIndex((s) => s.key === found.status)) : -1;

  return (
    <main className="max-w-3xl mx-auto px-3 sm:px-4 py-8 space-y-5">
      <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-100">
        <h1 className="text-xl font-extrabold text-slate-900">Track Your Order</h1>
        <p className="text-xs text-slate-500 mt-1">Enter your Order Reference ID (e.g. `TOS-4821`) to check live delivery status.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearchedRef(refInput);
          }}
          className="flex gap-2 mt-4"
        >
          <input
            value={refInput}
            onChange={(e) => setRefInput(e.target.value)}
            placeholder="TOS-XXXX"
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm uppercase font-mono outline-none focus:border-[#F68B1E]"
          />
          <button type="submit" className="bg-[#F68B1E] hover:bg-[#E0780E] text-white font-bold px-6 rounded-xl text-sm inline-flex items-center gap-1.5">
            <Search className="w-4 h-4" /> Track
          </button>
        </form>
      </div>

      {searchedRef && !found && (
        <div className="bg-white rounded-2xl p-8 text-center shadow-card border border-slate-100">
          <p className="font-bold text-slate-800">Order "{searchedRef}" not found</p>
          <p className="text-xs text-slate-500 mt-1 mb-4">Double-check your Order ID or reach out on WhatsApp.</p>
          <a
            href={buildWhatsappLink(`Hello Taata Owen Supermarket, please help me track order ${searchedRef}.`, settings.whatsapp)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 bg-[#00875A] text-white text-xs font-bold px-5 py-2.5 rounded-full"
          >
            <MessageCircle className="w-4 h-4" /> Ask Support on WhatsApp
          </a>
        </div>
      )}

      {found && (
        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-100 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="text-xs text-slate-500">Order Reference</div>
              <div className="text-lg font-mono font-extrabold text-[#F68B1E]">{found.orderRef}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Payment Status</div>
              <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                {found.paymentStatus}
              </span>
            </div>
          </div>

          {/* 4-Step Tracking Stepper */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {STEPS.map((s, i) => {
              const done = i <= currentIdx;
              const Icon = s.icon;
              return (
                <div
                  key={s.key}
                  className={`p-3 rounded-xl border text-center ${
                    done ? 'border-[#00875A] bg-emerald-50 text-[#00875A]' : 'border-slate-200 bg-slate-50 text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5 mx-auto mb-1.5" />
                  <div className="text-[11px] font-bold leading-snug">{s.label}</div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl">
            <div><strong>Products Total Paid/Payable:</strong> {formatUGX(found.amountPayable)}</div>
            <div>
              <strong>Delivery Fee:</strong>{' '}
              {found.deliveryFeeAgreed ? formatUGX(found.deliveryFee) : 'Pending support confirmation'}
            </div>
            {found.riderName && <div><strong>Boda Rider:</strong> {found.riderName} ({found.riderPhone})</div>}
            <div><strong>Delivery Method:</strong> {found.deliveryMethod === 'pickup' ? 'Free In-Store Pickup' : 'Boda / Rider Delivery'}</div>
          </div>

          <Link to="/" className="inline-block text-xs font-semibold text-[#F68B1E] hover:underline">
            ← Back to Shopping
          </Link>
        </div>
      )}
    </main>
  );
}
