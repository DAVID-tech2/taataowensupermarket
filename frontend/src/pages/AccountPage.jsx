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
            className="w-full inline-flex items-center justify-center gap-2.5 border border-slate-300 bg-white hover:bg-slate-50 py-2.5 rounded-xl text-sm font-semibold text-slate-700 shadow-sm transition"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            <span>Continue with Google</span>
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
