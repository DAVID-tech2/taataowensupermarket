import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { User, Package, Heart, MapPin, LogOut } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatUGX } from '../lib/constants';
import ProductCard from '../components/ProductCard';

export default function AccountPage() {
  const [params] = useSearchParams();
  const { user, login, register, loginWithGoogle, logout, orders, wishlist, products, addresses, setAddresses } = useStore();
  const [mode, setMode] = useState('login');
  const [tab, setTab] = useState(params.get('tab') || 'orders');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [newZone, setNewZone] = useState('');
  const [newLandmark, setNewLandmark] = useState('');

  if (!user) {
    const handleSubmit = async (e) => {
      e.preventDefault();
      setErr('');
      try {
        if (mode === 'login') await login(email, password);
        else await register(name, email, password);
      } catch (e2) {
        setErr(e2.message || 'Authentication failed');
      }
    };

    return (
      <main className="max-w-md mx-auto px-4 py-10">
        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-100 space-y-4">
          <div className="text-center">
            <img
              src="/logo.jpg"
              alt="Taata Owen Supermarket"
              className="w-14 h-14 rounded-2xl object-cover mx-auto mb-2 shadow-sm ring-1 ring-slate-200"
            />
            <h1 className="text-xl font-extrabold text-slate-900">
              {mode === 'login' ? 'Sign In to Taata Owen' : 'Create Your Account'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">Track orders, save wishlists & manage addresses.</p>
          </div>

          {err && <div className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{err}</div>}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <input
                required
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#F68B1E]"
              />
            )}
            <input
              required
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#F68B1E]"
            />
            <input
              required
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#F68B1E]"
            />
            <button type="submit" className="w-full bg-[#F68B1E] hover:bg-[#E0780E] text-white font-bold py-2.5 rounded-xl text-sm transition">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <button
            onClick={loginWithGoogle}
            className="w-full border border-slate-300 hover:bg-slate-50 py-2.5 rounded-xl text-sm font-semibold text-slate-700 transition"
          >
            Continue with Google
          </button>

          <div className="text-center text-xs text-slate-500">
            {mode === 'login' ? (
              <>
                New shopper?{' '}
                <button onClick={() => setMode('register')} className="text-[#F68B1E] font-bold hover:underline">
                  Register
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button onClick={() => setMode('login')} className="text-[#F68B1E] font-bold hover:underline">
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    );
  }

  const savedItems = products.filter((p) => wishlist.includes(p.id));
  // Strictly show only orders belonging to the currently signed-in user
  const myOrders = orders.filter((o) => Boolean(o.userId) && o.userId === user.uid);

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 py-6">
      <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-orange-100 text-[#F68B1E] flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-900">{user.name}</h1>
            <div className="text-xs text-slate-500">{user.email}</div>
          </div>
        </div>
        <button onClick={logout} className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl">
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>

      <div className="flex gap-2 mb-4 overflow-x-auto no-scrollbar">
        {[
          { id: 'orders', label: `Orders (${myOrders.length})`, icon: Package },
          { id: 'wishlist', label: `Saved Items (${savedItems.length})`, icon: Heart },
          { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap ${
              tab === t.id ? 'bg-[#F68B1E] text-white' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="space-y-3">
          {myOrders.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center text-sm text-slate-500 shadow-card">
              No orders yet. <Link to="/" className="text-[#F68B1E] font-bold">Start shopping →</Link>
            </div>
          ) : (
            myOrders.map((o) => (
              <div key={o.orderRef} className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono font-extrabold text-[#F68B1E] text-sm">{o.orderRef}</div>
                  <div className="text-xs text-slate-500">{o.items.length} item(s) • {new Date(o.createdAt).toLocaleString()}</div>
                  <div className="text-xs text-slate-700 mt-1">
                    Delivery fee: {o.deliveryFeeAgreed ? formatUGX(o.deliveryFee) : 'Pending agreement'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-slate-900">{formatUGX(o.amountPayable)}</div>
                  <div className="text-[11px] font-bold text-[#00875A]">{o.status}</div>
                  <Link to={`/track-order?ref=${o.orderRef}`} className="text-xs text-[#F68B1E] font-semibold hover:underline">
                    Track →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        savedItems.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center text-sm text-slate-500 shadow-card">
            No saved items yet. Tap the heart icon on any product!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {savedItems.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )
      )}

      {tab === 'addresses' && (
        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newZone.trim()) return;
              setAddresses((prev) => [...prev, { id: Date.now(), zone: newZone.trim(), landmark: newLandmark.trim() }]);
              setNewZone('');
              setNewLandmark('');
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input value={newZone} onChange={(e) => setNewZone(e.target.value)} placeholder="Zone / Village" className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <input value={newLandmark} onChange={(e) => setNewLandmark(e.target.value)} placeholder="Nearest Landmark / Stage" className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <button type="submit" className="bg-slate-900 text-white text-xs font-bold px-5 py-2 rounded-xl">Save Address</button>
          </form>
          {addresses.map((a) => (
            <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between">
              <span><strong>{a.zone}</strong> — {a.landmark}</span>
              <button onClick={() => setAddresses((prev) => prev.filter((x) => x.id !== a.id))} className="text-red-500 font-semibold">Remove</button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
