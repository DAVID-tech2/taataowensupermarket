import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Settings,
  Plus,
  Trash2,
  MessageCircle,
  CheckCircle2,
  AlertTriangle,
  Tag,
  Wifi,
  WifiOff,
  Link2,
  ShieldAlert,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { API_BASE, CATEGORIES, buildWhatsappLink, formatUGX } from '../lib/constants';
import { auth, isFirebaseConfigured } from '../lib/firebase';

export default function AdminPage() {
  const {
    products,
    upsertProduct,
    deleteProduct,
    toggleProductFlag,
    orders,
    updateOrder,
    coupons,
    setCoupons,
    settings,
    setSettings,
    showToast,
    user,
    pizzaPromoMode,
    setPizzaPromoMode,
    isPizzaPromoActive,
    banners,
    saveBanner,
    deleteBanner,
  } = useStore();
  const [prodFilter, setProdFilter] = useState('all'); // 'all' | 'restaurant' | 'estimated'
  const [prodCat, setProdCat] = useState('all');
  const [editingBanner, setEditingBanner] = useState(null);
  const [uploadingImg, setUploadingImg] = useState(false);

  const isAdmin = Boolean(user) && (user.role === 'admin' || user.hasAdminClaim === true);

  const [tab, setTab] = useState('paid_orders');
  const [prodSearch, setProdSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [newCoupon, setNewCoupon] = useState({ code: '', value: 10, minSpend: 30000, type: 'percent' });

  // Live backend MacroDroid / Reconciliation state
  const [backendOrders, setBackendOrders] = useState([]);
  const [unmatched, setUnmatched] = useState([]);
  const [macrodroid, setMacrodroid] = useState({ lastPingAt: null, lastSmsAt: null });
  const [linkOrderMap, setLinkOrderMap] = useState({});
  const [apiError, setApiError] = useState('');

  const fetchAdminDashboard = async () => {
    try {
      const headers = {};
      if (isFirebaseConfigured) {
        // Wait for Firebase Auth to restore currentUser before calling protected route
        if (!auth?.currentUser) return;
        const idToken = await auth.currentUser.getIdToken();
        headers.Authorization = `Bearer ${idToken}`;
      }
      setApiError('');
      const res = await fetch(`${API_BASE}/api/admin/dashboard`, { headers });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setApiError(
          res.status === 403
            ? 'Signed in, but your Firebase account is missing the custom claim admin: true. Grant it once via Firebase Admin SDK, then sign out and back in.'
            : res.status === 401
            ? 'Admin session expired or missing. Please sign in again at /account.'
            : errData.error || `Backend returned HTTP ${res.status}`
        );
        return;
      }
      const data = await res.json();
      setBackendOrders(data.orders || []);
      setUnmatched(data.unmatched || []);
      if (data.macrodroid) setMacrodroid(data.macrodroid);
    } catch {
      setApiError('Could not reach Render backend API. Check your internet connection.');
    }
  };

  useEffect(() => {
    if (!user?.uid) return;
    fetchAdminDashboard();
    const id = setInterval(fetchAdminDashboard, 30000);
    return () => clearInterval(id);
  }, [user?.uid]);

  // Strictly live backend orders & reconciliation data
  const allOrders = backendOrders;

  const isBridgeOnline = useMemo(() => {
    const last = macrodroid.lastPingAt || macrodroid.lastSmsAt;
    if (!last) return false;
    return Date.now() - new Date(last).getTime() < 20 * 60 * 1000;
  }, [macrodroid]);

  const paidOrders = useMemo(() => allOrders.filter((o) => o.paymentStatus === 'paid'), [allOrders]);
  const unfinishedOrders = useMemo(
    () =>
      allOrders.filter((o) => {
        if (o.paymentStatus !== 'pending_payment') return false;
        const ageMin = (Date.now() - new Date(o.createdAt).getTime()) / 60000;
        return ageMin >= 0; // Highlight > 15 mins in red badge
      }),
    [allOrders]
  );
  const lateReviewOrders = useMemo(
    () => allOrders.filter((o) => o.paymentStatus === 'late_payment_review'),
    [allOrders]
  );
  const unresolvedReceipts = useMemo(() => unmatched.filter((u) => !u.resolved), [unmatched]);

  const stats = useMemo(() => {
    const todaySales = paidOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const lowStock = products.filter((p) => (p.stock || 0) <= 5).length;
    return { todaySales, paidCount: paidOrders.length, pendingCount: unfinishedOrders.length, lowStock };
  }, [paidOrders, unfinishedOrders, products]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    let list = products;
    if (prodFilter === 'restaurant') list = list.filter((p) => p.category === 'restaurant' || p.isRestaurant);
    if (prodFilter === 'estimated') list = list.filter((p) => Boolean(p.priceEstimated));
    if (prodCat !== 'all') list = list.filter((p) => p.category === prodCat);
    if (q) list = list.filter((p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q));
    return list; // Show ALL matching products — never hide items!
  }, [products, prodSearch, prodFilter, prodCat]);

  const handleImageUploadToImageKit = async (file, onDone) => {
    if (!file) return;
    setUploadingImg(true);
    try {
      const authRes = await fetch(`${API_BASE}/api/imagekit/auth`);
      if (!authRes.ok) {
        const errBody = await authRes.json().catch(() => ({}));
        throw new Error(
          errBody.error ||
            'ImageKit keys (IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL_ENDPOINT) need to be added in Render Environment Variables.'
        );
      }
      const authData = await authRes.json();
      const form = new FormData();
      form.append('file', file);
      form.append('fileName', file.name || `banner-${Date.now()}.jpg`);
      form.append('publicKey', import.meta.env.VITE_IMAGEKIT_PUBLIC_KEY || '');
      form.append('signature', authData.signature);
      form.append('expire', String(authData.expire));
      form.append('token', authData.token);
      form.append('folder', '/taata-owen-banners');
      const upRes = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
        method: 'POST',
        body: form,
      });
      const upJson = await upRes.json();
      if (!upRes.ok || !upJson.url) throw new Error(upJson.message || 'Upload failed');
      onDone(upJson.url);
      showToast('Photo uploaded to ImageKit!');
    } catch (err) {
      showToast(`Upload failed: ${err.message}`, 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const adminPost = async (url, body) => {
    const headers = { 'Content-Type': 'application/json' };
    if (isFirebaseConfigured && auth?.currentUser) {
      headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
    }
    const res = await fetch(`${API_BASE}${url}`, { method: 'POST', headers, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Action failed');
    return data;
  };

  const handleMarkPaid = async (orderId) => {
    try {
      await adminPost(`/api/admin/orders/${orderId}/mark-paid`, { txnId: 'ADMIN-CONFIRMED' });
      showToast(`${orderId} marked as PAID`);
      fetchAdminDashboard();
    } catch {
      updateOrder(orderId, { paymentStatus: 'PAID' });
      showToast(`${orderId} marked PAID (local)`);
    }
  };

  const handleFulfillment = async (orderId, fulfillmentStatus) => {
    try {
      await adminPost(`/api/admin/orders/${orderId}/fulfillment`, { fulfillmentStatus });
      showToast(`${orderId} → ${fulfillmentStatus}`);
      fetchAdminDashboard();
    } catch {
      updateOrder(orderId, { status: fulfillmentStatus });
      showToast(`${orderId} updated (local)`);
    }
  };

  const handleLinkReceipt = async (txnKey) => {
    const orderId = (linkOrderMap[txnKey] || '').trim();
    if (!orderId) return showToast('Enter an Order ID (e.g. ORD-1234)', 'error');
    try {
      await adminPost(`/api/admin/unmatched/${txnKey}/link`, { orderId });
      showToast(`Linked receipt to ${orderId}!`);
      fetchAdminDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const saveProduct = (e) => {
    e.preventDefault();
    const cat = CATEGORIES.find((c) => c.slug === editing.category) || CATEGORIES[0];
    const price = Number(editing.price) || 0;
    const oldPrice = editing.oldPrice ? Number(editing.oldPrice) : null;
    upsertProduct({
      ...editing,
      categoryName: cat.fullName,
      price,
      oldPrice,
      discountPercent: oldPrice && oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0,
      stock: Number(editing.stock) || 0,
      localImage: editing.imageUrl || editing.localImage || '/icon.svg',
    });
    setEditing(null);
  };

  if (!isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl p-8 shadow-card border border-sky-100 space-y-4">
          <div className="w-14 h-14 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">Admin Access Required</h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            You do not have permission to view this page. Please sign in with an authorized administrator account.
          </p>
          <Link
            to="/account"
            className="inline-block bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm px-6 py-2.5 rounded-full transition"
          >
            Go to Sign In
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 py-5 space-y-4">
      {/* Header + SMS Bridge Health Badge */}
      <div className="bg-gradient-to-r from-[#0C4A6E] via-[#0369A1] to-[#0284C7] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#F68B1E]">Taata Owen Supermarket</span>
          <h1 className="text-xl font-extrabold">Admin & Mobile Money Reconciliation Console</h1>
          <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border border-white/15 bg-black/25">
            {isBridgeOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">SMS Bridge Online</span>
                <span className="text-slate-400 font-normal">
                  (Last ping: {new Date(macrodroid.lastPingAt || macrodroid.lastSmsAt).toLocaleTimeString()})
                </span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-rose-300">SMS Bridge Offline / No Ping &lt; 20m</span>
              </>
            )}
          </div>
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {[
            { id: 'paid_orders', label: `Paid Orders (${paidOrders.length})` },
            { id: 'unfinished', label: `Unfinished (${unfinishedOrders.length})` },
            { id: 'late_reviews', label: `Late Reviews (${lateReviewOrders.length})` },
            { id: 'unmatched', label: `Unmatched (${unresolvedReceipts.length})` },
            { id: 'products', label: `Products (${products.length})`, icon: Package },
            { id: 'banners', label: `Banners (${banners.length})`, icon: ImageIcon },
            { id: 'promos', label: 'Coupons', icon: Tag },
            { id: 'settings', label: 'Settings', icon: Settings },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition ${
                tab === t.id ? 'bg-[#F68B1E] text-white' : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {t.icon && <t.icon className="w-3.5 h-3.5" />}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      {apiError && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs text-amber-900 flex items-center gap-2 font-medium">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{apiError}</span>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100">
          <div className="text-xs text-slate-500">Confirmed Paid Sales</div>
          <div className="text-2xl font-extrabold text-[#00875A] mt-1">{formatUGX(stats.todaySales)}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100">
          <div className="text-xs text-slate-500">Paid Orders</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.paidCount}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100">
          <div className="text-xs text-slate-500">Unfinished Checkouts</div>
          <div className="text-2xl font-extrabold text-[#F68B1E] mt-1">{stats.pendingCount}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100">
          <div className="text-xs text-slate-500">Low Stock Alerts (≤5)</div>
          <div className="text-2xl font-extrabold text-red-600 mt-1">{stats.lowStock}</div>
        </div>
      </div>

      {/* TAB 1: PAID ORDERS */}
      {tab === 'paid_orders' && (
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 space-y-3">
          <h2 className="font-extrabold text-slate-900">Paid Orders</h2>
          {paidOrders.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No paid orders yet.</p>
          ) : (
            <div className="space-y-3">
              {paidOrders.map((o) => (
                <div key={o.orderId} className="border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-mono font-extrabold text-[#00875A] text-sm">{o.orderId}</div>
                    <div className="font-bold text-slate-900">{o.customerName} • {o.payerPhone}</div>
                    <div className="text-slate-500">{o.deliveryLocation} • {o.network} • TxID: {o.txnId || '—'}</div>
                    {o.kitchenNotes && <div className="mt-1 text-orange-700 font-semibold">🍳 Kitchen Note: {o.kitchenNotes}</div>}
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-extrabold text-sm">{formatUGX(o.totalAmount)}</span>
                    <select
                      value={o.fulfillmentStatus || 'unfulfilled'}
                      onChange={(e) => handleFulfillment(o.orderId, e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold"
                    >
                      <option value="unfulfilled">Unfulfilled</option>
                      <option value="processing">Processing</option>
                      <option value="dispatched">Dispatched</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: UNFINISHED CHECKOUTS */}
      {tab === 'unfinished' && (
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 space-y-3">
          <h2 className="font-extrabold text-slate-900">Unfinished Checkouts (Pending Payment)</h2>
          {unfinishedOrders.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No unfinished checkouts right now.</p>
          ) : (
            <div className="space-y-3">
              {unfinishedOrders.map((o) => {
                const ageMin = Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 60000);
                return (
                  <div key={o.orderId} className="border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-[#F68B1E] text-sm">{o.orderId}</span>
                        {ageMin >= 15 && (
                          <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full text-[10px] font-bold">
                            Abandoned ({ageMin}m ago)
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-slate-900">{o.customerName} • {o.payerPhone} ({o.network})</div>
                      <div className="text-slate-500">{o.deliveryLocation} • {formatUGX(o.totalAmount)}</div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={buildWhatsappLink(`Hello ${o.customerName}, we noticed your Taata Owen Supermarket order ${o.orderId} (${formatUGX(o.totalAmount)}) is awaiting ${o.network} payment. Need help completing it?`, o.payerPhone)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 bg-emerald-100 text-[#00875A] font-bold px-3 py-1.5 rounded-lg"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Recover via WhatsApp
                      </a>
                      <button
                        onClick={() => handleMarkPaid(o.orderId)}
                        className="inline-flex items-center gap-1 bg-[#00875A] text-white font-bold px-3 py-1.5 rounded-lg"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Paid
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LATE PAYMENT REVIEWS */}
      {tab === 'late_reviews' && (
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 space-y-3">
          <h2 className="font-extrabold text-slate-900">Late Payment Reviews (Expired Orders Paid Within 24h)</h2>
          {lateReviewOrders.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No late payments awaiting review.</p>
          ) : (
            <div className="space-y-3">
              {lateReviewOrders.map((o) => (
                <div key={o.orderId} className="border border-rose-200 bg-rose-50/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-mono font-extrabold text-rose-700 text-sm">{o.orderId}</div>
                    <div className="font-bold text-slate-900">{o.customerName} • {o.payerPhone} • {formatUGX(o.totalAmount)}</div>
                    <div className="text-slate-600">TxID: {o.txnId || '—'}</div>
                  </div>
                  <button
                    onClick={() => handleMarkPaid(o.orderId)}
                    className="bg-[#00875A] text-white font-bold px-4 py-2 rounded-lg"
                  >
                    Approve & Mark Paid
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: UNMATCHED & AMBIGUOUS RECEIPTS */}
      {tab === 'unmatched' && (
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 space-y-3">
          <h2 className="font-extrabold text-slate-900">Unmatched & Ambiguous Receipts</h2>
          {unresolvedReceipts.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">All incoming Mobile Money receipts are matched cleanly!</p>
          ) : (
            <div className="space-y-3">
              {unresolvedReceipts.map((u) => (
                <div key={u.networkScopedTxnId} className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-slate-900">{u.networkScopedTxnId}</span>
                      <span className="ml-2 bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        {u.reason}
                      </span>
                    </div>
                    <div className="font-extrabold text-[#00875A]">{formatUGX(u.amount)}</div>
                  </div>
                  <div className="text-slate-600">From: {u.senderPhone} • Ref: {u.extractedRef || 'None'}</div>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      placeholder="Order ID (e.g. ORD-1234)"
                      value={linkOrderMap[u.networkScopedTxnId] || ''}
                      onChange={(e) => setLinkOrderMap((m) => ({ ...m, [u.networkScopedTxnId]: e.target.value }))}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 font-mono"
                    />
                    <button
                      onClick={() => handleLinkReceipt(u.networkScopedTxnId)}
                      className="inline-flex items-center gap-1 bg-slate-900 hover:bg-[#F68B1E] text-white font-bold px-3 py-1.5 rounded-lg"
                    >
                      <Link2 className="w-3.5 h-3.5" /> Link to Order
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PRODUCTS CRUD */}
      {tab === 'products' && (
        <div className="bg-white rounded-2xl p-4 shadow-card border border-slate-100 space-y-4">
          {/* Tue/Fri Pizza Promo Override Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-orange-50 border border-orange-200 rounded-xl px-4 py-2.5 text-xs">
            <div>
              <strong className="text-slate-900">Tue &amp; Fri Pizza Promo:</strong>{' '}
              <span className={isPizzaPromoActive ? 'text-[#00875A] font-bold' : 'text-slate-600'}>
                {isPizzaPromoActive ? 'ACTIVE (Buy 1 Large, Get 1 Small Free)' : 'Inactive today'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {['auto', 'on', 'off'].map((m) => (
                <button
                  key={m}
                  onClick={() => setPizzaPromoMode(m)}
                  className={`px-3 py-1 rounded-full font-bold uppercase text-[10px] ${
                    pizzaPromoMode === m ? 'bg-[#F68B1E] text-white' : 'bg-white border border-orange-300 text-slate-700'
                  }`}
                >
                  {m === 'auto' ? 'Auto (Tue/Fri)' : m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Search products..."
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs w-full sm:w-64 outline-none focus:border-[#F68B1E]"
              />
              {[
                { id: 'all', label: 'All' },
                { id: 'restaurant', label: 'Restaurant Menu' },
                { id: 'estimated', label: 'Estimated Prices' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setProdFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                    prodFilter === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <select
                value={prodCat}
                onChange={(e) => setProdCat(e.target.value)}
                className="rounded-full border border-slate-300 px-3 py-1.5 text-xs bg-white font-semibold"
              >
                <option value="all">All Categories ({products.length})</option>
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.fullName}</option>
                ))}
              </select>
              <span className="text-xs text-slate-500 font-semibold">
                Showing {filteredProducts.length} of {products.length}
              </span>
            </div>
            <button
              onClick={() =>
                setEditing({
                  name: '',
                  brand: 'Taata Owen',
                  category: 'supermarket-groceries',
                  subcategory: 'Cooking Essentials',
                  price: 10000,
                  oldPrice: '',
                  stock: 20,
                  unit: '1kg',
                  imageUrl: '',
                  isFlashSale: false,
                  isTopSelling: false,
                  description: '',
                })
              }
              className="inline-flex items-center gap-1.5 bg-[#F68B1E] hover:bg-[#E0780E] text-white text-xs font-bold px-4 py-2 rounded-xl"
            >
              <Plus className="w-4 h-4" /> Add Product
            </button>
          </div>

          {editing && (
            <form onSubmit={saveProduct} className="bg-orange-50/60 border border-orange-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input required placeholder="Product Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input placeholder="Brand" value={editing.brand} onChange={(e) => setEditing({ ...editing, brand: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.fullName}</option>)}
                </select>
                <input required type="number" placeholder="Price (UGX)" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input type="number" placeholder="Old Price (UGX)" value={editing.oldPrice || ''} onChange={(e) => setEditing({ ...editing, oldPrice: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input required type="number" placeholder="Stock Qty" value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input placeholder="Image URL (or upload below)" value={editing.imageUrl || editing.localImage || ''} onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value, localImage: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white sm:col-span-2" />
                <input placeholder="Size / Unit (e.g. 1kg)" value={editing.unit || ''} onChange={(e) => setEditing({ ...editing, unit: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImg ? 'Uploading to ImageKit...' : 'Upload Product Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUploadToImageKit(e.target.files?.[0], (url) =>
                        setEditing((prev) => ({ ...prev, imageUrl: url, localImage: url }))
                      )
                    }
                  />
                </label>
                {(editing.imageUrl || editing.localImage) && (
                  <img
                    src={editing.imageUrl || editing.localImage}
                    alt="Preview"
                    className="h-12 w-12 rounded-lg object-contain border border-slate-300 bg-white p-0.5"
                  />
                )}
              </div>
              <div className="flex gap-2">
                <button type="submit" className="bg-[#F68B1E] text-white font-bold px-5 py-2 rounded-lg">Save Product</button>
                <button type="button" onClick={() => setEditing(null)} className="border border-slate-300 bg-white px-4 py-2 rounded-lg">Cancel</button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Product</th>
                  <th className="py-2">Category</th>
                  <th className="py-2">Price</th>
                  <th className="py-2">Stock</th>
                  <th className="py-2">Homepage Sections</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-2 flex items-center gap-2">
                      <img src={p.localImage || p.imageUrl} alt="" className="w-9 h-9 object-contain rounded bg-slate-50" />
                      <span className="font-semibold text-slate-800 max-w-xs truncate">{p.name}</span>
                      {p.priceEstimated && (
                        <span className="bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0">
                          EST. PRICE
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-slate-500">{p.categoryName}</td>
                    <td className="py-2 font-bold">{formatUGX(p.price)}</td>
                    <td className="py-2">{p.stock <= 5 ? <span className="inline-flex items-center gap-1 text-red-600 font-bold"><AlertTriangle className="w-3 h-3" /> {p.stock}</span> : p.stock}</td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => toggleProductFlag(p.id, 'isFeatured')}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
                            p.isFeatured ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-500 border-slate-300 hover:border-sky-500'
                          }`}
                        >
                          Featured
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductFlag(p.id, 'isTopSelling')}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
                            p.isTopSelling ? 'bg-[#F68B1E] text-white border-[#F68B1E]' : 'bg-white text-slate-500 border-slate-300 hover:border-[#F68B1E]'
                          }`}
                        >
                          Top Selling
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductFlag(p.id, 'isNewArrival')}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
                            p.isNewArrival ? 'bg-[#00875A] text-white border-[#00875A]' : 'bg-white text-slate-500 border-slate-300 hover:border-[#00875A]'
                          }`}
                        >
                          New
                        </button>
                      </div>
                    </td>
                    <td className="py-2 text-right space-x-2">
                      <button onClick={() => setEditing(p)} className="text-[#F68B1E] font-bold hover:underline">Edit</button>
                      <button onClick={() => deleteProduct(p.id)} className="text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* HERO BANNERS MANAGER (Live Firestore + ImageKit Upload) */}
      {tab === 'banners' && (
        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-slate-900 text-base">Hero Section Banners</h2>
              <p className="text-slate-500">Upload or replace homepage hero slides — syncs live to every phone &amp; browser.</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditingBanner({
                  eyebrow: 'SPECIAL PROMO • JINJA & BUSOGA',
                  title: '',
                  subtitle: '',
                  cta: 'Shop Now',
                  link: '/category/supermarket-groceries',
                  gradient: 'from-[#0C4A6E] via-[#0369A1] to-[#0284C7]',
                  image: '',
                  order: banners.length + 1,
                })
              }
              className="inline-flex items-center gap-1.5 bg-[#F68B1E] hover:bg-[#E0780E] text-white font-bold px-4 py-2 rounded-xl"
            >
              <Plus className="w-4 h-4" /> Add Banner
            </button>
          </div>

          {editingBanner && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveBanner(editingBanner);
                setEditingBanner(null);
              }}
              className="bg-sky-50 border border-sky-200 rounded-xl p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input required placeholder="Banner Title" value={editingBanner.title} onChange={(e) => setEditingBanner({ ...editingBanner, title: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input placeholder="Top Eyebrow Badge (e.g. FLASH SALES • JINJA)" value={editingBanner.eyebrow} onChange={(e) => setEditingBanner({ ...editingBanner, eyebrow: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input placeholder="Subtitle" value={editingBanner.subtitle} onChange={(e) => setEditingBanner({ ...editingBanner, subtitle: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white sm:col-span-2" />
                <input placeholder="Button Label (e.g. Shop Now)" value={editingBanner.cta} onChange={(e) => setEditingBanner({ ...editingBanner, cta: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input placeholder="Link URL (e.g. /restaurant)" value={editingBanner.link} onChange={(e) => setEditingBanner({ ...editingBanner, link: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input placeholder="Image URL (or upload below)" value={editingBanner.image} onChange={(e) => setEditingBanner({ ...editingBanner, image: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
                <input type="number" placeholder="Order (1, 2, 3...)" value={editingBanner.order} onChange={(e) => setEditingBanner({ ...editingBanner, order: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2 bg-white" />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImg ? 'Uploading to ImageKit...' : 'Upload Banner Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUploadToImageKit(e.target.files?.[0], (url) =>
                        setEditingBanner((prev) => ({ ...prev, image: url }))
                      )
                    }
                  />
                </label>
                {editingBanner.image && (
                  <img src={editingBanner.image} alt="Preview" className="h-12 w-12 rounded-lg object-cover border border-slate-300 bg-white" />
                )}
              </div>

              <div className="flex gap-2">
                <button type="submit" disabled={uploadingImg} className="bg-[#F68B1E] text-white font-bold px-5 py-2 rounded-lg">Save Banner Live</button>
                <button type="button" onClick={() => setEditingBanner(null)} className="border border-slate-300 bg-white px-4 py-2 rounded-lg">Cancel</button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {banners.map((b) => (
              <div key={b.id} className="border border-slate-200 rounded-xl p-3 flex items-center gap-3 bg-slate-50/50">
                {b.image ? (
                  <img src={b.image} alt={b.title} className="w-16 h-16 rounded-lg object-cover bg-white border border-slate-200 shrink-0" />
                ) : (
                  <div className={`w-16 h-16 rounded-lg bg-gradient-to-br ${b.gradient || 'from-orange-500 to-amber-500'} shrink-0`} />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold uppercase text-sky-700 truncate">{b.eyebrow}</div>
                  <div className="font-extrabold text-slate-900 truncate">{b.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{b.link}</div>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <button onClick={() => setEditingBanner(b)} className="text-[#F68B1E] font-bold hover:underline">Edit</button>
                  <button onClick={() => deleteBanner(b.id)} className="text-red-500 hover:text-red-700">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PROMOS */}
      {tab === 'promos' && (
        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-4 text-xs">
          <h2 className="font-extrabold text-slate-900 text-base">Promo & Coupon Codes</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCoupon.code.trim()) return;
              setCoupons((prev) => [...prev, { ...newCoupon, code: newCoupon.code.toUpperCase().trim(), label: `${newCoupon.value}${newCoupon.type === 'percent' ? '%' : ' UGX'} off` }]);
              setNewCoupon({ code: '', value: 10, minSpend: 30000, type: 'percent' });
              showToast('Coupon created!');
            }}
            className="grid grid-cols-2 sm:grid-cols-5 gap-2"
          >
            <input placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 uppercase" />
            <select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2">
              <option value="percent">Percent (%)</option>
              <option value="fixed">Fixed (UGX)</option>
            </select>
            <input type="number" placeholder="Value" value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" placeholder="Min Spend" value={newCoupon.minSpend} onChange={(e) => setNewCoupon({ ...newCoupon, minSpend: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <button type="submit" className="bg-[#F68B1E] text-white font-bold rounded-lg px-4 py-2">Add Coupon</button>
          </form>
          <div className="space-y-2">
            {coupons.map((c) => (
              <div key={c.code} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div><span className="font-mono font-bold text-[#F68B1E]">{c.code}</span> — {c.label}</div>
                <button onClick={() => setCoupons((prev) => prev.filter((x) => x.code !== c.code))} className="text-red-500 font-bold">Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {tab === 'settings' && (
        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-3 text-xs max-w-2xl">
          <h2 className="font-extrabold text-slate-900 text-base">Store Settings & Merchant Codes</h2>
          {[
            { k: 'phone', label: 'Store Phone' },
            { k: 'whatsapp', label: 'WhatsApp Number (256...)' },
            { k: 'mtnMerchantCode', label: 'MTN MoMoPay Merchant Code (6 digits)' },
            { k: 'airtelMerchantCode', label: 'Airtel Money Pay Merchant Code (7 digits)' },
          ].map((f) => (
            <div key={f.k}>
              <label className="font-semibold text-slate-700">{f.label}</label>
              <input
                value={settings[f.k] || ''}
                onChange={(e) => setSettings({ ...settings, [f.k]: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-[#F68B1E]"
              />
            </div>
          ))}
          <button onClick={() => showToast('Store settings saved!')} className="bg-[#F68B1E] text-white font-bold px-6 py-2.5 rounded-xl">
            Save Settings
          </button>
        </div>
      )}
    </main>
  );
}
