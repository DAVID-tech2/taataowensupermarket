import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, Clock, ShieldCheck, Smartphone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES } from '../lib/constants';

export default function Footer() {
  const { settings, showToast } = useStore();
  const [email, setEmail] = useState('');

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    showToast('Subscribed to Taata Owen Flash Deals!');
    setEmail('');
  };

  return (
    <footer className="bg-[#0C4A6E] text-sky-50 mt-10 no-print">
      {/* Newsletter strip */}
      <div className="bg-gradient-to-r from-[#082F49] via-[#0C4A6E] to-[#0369A1] border-b border-sky-800/60">
        <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo.jpg"
              alt="Taata Owen Supermarket"
              className="w-11 h-11 rounded-xl object-cover ring-1 ring-white/20 shrink-0"
            />
            <div>
              <h3 className="text-white font-bold text-sm sm:text-base">New to Taata Owen Supermarket?</h3>
              <p className="text-xs text-slate-400">Get weekly Jinja & Busoga grocery deals straight to your inbox.</p>
            </div>
          </div>
          <form onSubmit={handleSubscribe} className="flex w-full md:w-auto gap-2">
            <div className="relative flex-1 md:w-72">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white placeholder:text-slate-400 outline-none focus:border-[#F68B1E]"
              />
            </div>
            <button type="submit" className="bg-[#F68B1E] hover:bg-[#E0780E] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition shrink-0">
              Subscribe
            </button>
          </form>
        </div>
      </div>

      {/* Main columns */}
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
        <div>
          <h4 className="text-white font-bold uppercase tracking-wider mb-3">Customer Service</h4>
          <ul className="space-y-2">
            <li><Link to="/help" className="hover:text-[#F68B1E]">Help Center & FAQs</Link></li>
            <li><Link to="/track-order" className="hover:text-[#F68B1E]">Track Your Order</Link></li>
            <li><Link to="/help#delivery" className="hover:text-[#F68B1E]">Delivery Fee Agreement</Link></li>
            <li><Link to="/help#returns" className="hover:text-[#F68B1E]">Returns & Refunds</Link></li>
            <li><Link to="/account" className="hover:text-[#F68B1E]">My Account</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-white font-bold uppercase tracking-wider mb-3">Top Departments</h4>
          <ul className="space-y-2">
            {CATEGORIES.slice(0, 6).map((c) => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} className="hover:text-[#F68B1E]">{c.fullName}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-white font-bold uppercase tracking-wider mb-3">Payment Methods</h4>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 bg-yellow-400 text-slate-900 font-bold px-2.5 py-1 rounded-lg mr-2">
              <Smartphone className="w-3.5 h-3.5" /> MTN MoMo
            </div>
            <div className="inline-flex items-center gap-1.5 bg-red-600 text-white font-bold px-2.5 py-1 rounded-lg">
              <Smartphone className="w-3.5 h-3.5" /> Airtel Money
            </div>
            <div className="flex items-center gap-1.5 text-slate-300 pt-1">
              <ShieldCheck className="w-4 h-4 text-[#00875A]" /> Cash on Delivery & In-Store Pickup
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
              Pay only for your products at checkout. Our team agrees on the delivery fee with you after placing your order.
            </p>
          </div>
        </div>
        <div>
          <h4 className="text-white font-bold uppercase tracking-wider mb-3">Visit / Contact Us</h4>
          <ul className="space-y-2.5 text-slate-300">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#F68B1E] shrink-0 mt-0.5" />
              <span>{settings.address}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#F68B1E] shrink-0" />
              <span>{settings.phone}</span>
            </li>
            <li className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#F68B1E] shrink-0" />
              <span>{settings.hours}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800 py-4 text-center text-[11px] text-slate-500">
        © {new Date().getFullYear()} Taata Owen Supermarket • Jinja & Busoga Region, Uganda. All rights reserved.
      </div>
    </footer>
  );
}
