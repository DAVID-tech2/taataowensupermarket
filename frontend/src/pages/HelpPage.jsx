import React from 'react';
import { Truck, Smartphone, RotateCcw, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsappLink } from '../lib/constants';

export default function HelpPage() {
  const { settings } = useStore();
  return (
    <main className="max-w-4xl mx-auto px-3 sm:px-4 py-6 space-y-4">
      <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-100">
        <h1 className="text-2xl font-extrabold text-slate-900">Help Center & Policies</h1>
        <p className="text-sm text-slate-500 mt-1">Everything you need to know about shopping at Taata Owen Supermarket.</p>
      </div>

      <section id="delivery" className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-2">
        <h2 className="font-bold text-slate-900 flex items-center gap-2"><Truck className="w-5 h-5 text-[#F68B1E]" /> How Delivery Fees Work</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          At checkout, you pay <strong>ONLY for the products</strong>. We do NOT charge fixed online delivery fees because rider rates vary across Jinja City, Njeru, Bugembe, Kakira, Mpumudde, Iganga, Kamuli, Mayuge, and surrounding Busoga areas. Immediately after your order is placed, our support team calls or WhatsApps you to agree on a fair boda/rider fee and confirm dispatch time. <strong>In-store pickup is always FREE.</strong>
        </p>
      </section>

      <section id="payments" className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-2">
        <h2 className="font-bold text-slate-900 flex items-center gap-2"><Smartphone className="w-5 h-5 text-[#00875A]" /> Mobile Money & Payment Options</h2>
        <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-5">
          <li><strong>MTN MoMo:</strong> Automated push prompt or dial <code>*165*3#</code> using Merchant Code <strong>{settings.mtnMerchantCode}</strong>.</li>
          <li><strong>Airtel Money:</strong> Automated push prompt or dial <code>*185*9#</code> using Merchant Code <strong>{settings.airtelMerchantCode}</strong>.</li>
          <li><strong>Cash on Delivery / Pickup:</strong> Pay in cash when your items arrive or at the store counter.</li>
          <li><strong>WhatsApp Order:</strong> Send your basket straight to our support desk and pay on confirmation.</li>
        </ul>
      </section>

      <section id="returns" className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-2">
        <h2 className="font-bold text-slate-900 flex items-center gap-2"><RotateCcw className="w-5 h-5 text-sky-600" /> Return & Refund Policy</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Damaged, expired, or wrong items can be returned or exchanged within 24 hours of delivery. Fresh/perishable items should be inspected upon handover. Electronics and appliances carry a 6–12 month store warranty.
        </p>
      </section>

      <div className="bg-[#1E293B] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold">Still need help?</h3>
          <p className="text-xs text-slate-300">{settings.hours} • {settings.phone}</p>
        </div>
        <a
          href={buildWhatsappLink('Hello Taata Owen Supermarket support!', settings.whatsapp)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 bg-[#00875A] hover:bg-[#166534] text-white font-bold px-5 py-2.5 rounded-xl text-sm"
        >
          <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
        </a>
      </div>
    </main>
  );
}
