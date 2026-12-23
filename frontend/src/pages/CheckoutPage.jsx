import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Smartphone,
  Copy,
  CheckCircle2,
  MessageCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Truck,
  AlertTriangle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { API_BASE, buildWhatsappLink, formatUGX } from '../lib/constants';

function useSessionCountdown(expiresAt) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!expiresAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  if (!expiresAt) return { expired: false, label: '--:--' };
  const diff = Math.max(0, new Date(expiresAt).getTime() - now);
  const mins = String(Math.floor(diff / 60000)).padStart(2, '0');
  const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
  return { expired: diff <= 0, label: `${mins}:${secs}` };
}

export default function CheckoutPage() {
  const {
    cart,
    productsSubtotal,
    discountAmount,
    payableNowTotal,
    user,
    settings,
    createOrder,
    clearCart,
    showToast,
  } = useStore();

  const [step, setStep] = useState(1); // 1: Details, 2: Pay & Listen, 3: Confirmed Receipt
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [network, setNetwork] = useState('MTN'); // 'MTN' | 'AIRTEL'
  const [payerPhone, setPayerPhone] = useState('');
  const [kitchenNotes, setKitchenNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const hasRestaurantItems = cart.some((i) => i.category === 'restaurant' || i.isRestaurant);

  // Step 2 live session state
  const [session, setSession] = useState(null);
  const [instructions, setInstructions] = useState(null);
  const [orderSnapshot, setOrderSnapshot] = useState([]);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualTxnId, setManualTxnId] = useState('');
  const [manualBusy, setManualBusy] = useState(false);
  const [manualMsg, setManualMsg] = useState('');
  const [extendBusy, setExtendBusy] = useState(false);

  const countdown = useSessionCountdown(session?.expiresAt);

  const copyText = (val, label) => {
    navigator.clipboard?.writeText(String(val));
    showToast(`${label} copied: ${val}`);
  };

  // Real-time listener: Firestore onSnapshot on payment_sessions/{sessionToken}
  // + graceful polling fallback if backend is running without Firebase client key
  useEffect(() => {
    if (step !== 2 || !session?.sessionToken) return;
    const token = session.sessionToken;

    let unsub = null;
    if (isFirebaseConfigured && db) {
      unsub = onSnapshot(doc(db, 'payment_sessions', token), (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setSession((prev) => ({ ...prev, ...data }));
        if (data.paymentStatus === 'paid') {
          clearCart();
          setStep(3);
        }
      });
    }

    const poll = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/sessions/${token}`);
        if (!res.ok) return;
        const json = await res.json();
        if (json.session) {
          setSession((prev) => ({ ...prev, ...json.session }));
          if (json.session.paymentStatus === 'paid') {
            clearCart();
            setStep(3);
          }
        }
      } catch {}
    }, 4000);

    return () => {
      if (unsub) unsub();
      clearInterval(poll);
    };
  }, [step, session?.sessionToken]);

  const merchantCode = useMemo(() => {
    if (session?.merchantCode) return session.merchantCode;
    return network === 'AIRTEL'
      ? settings.airtelMerchantCode
      : settings.mtnMerchantCode;
  }, [session?.merchantCode, network, settings]);

  const handleStep1Submit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!customerName.trim() || !deliveryLocation.trim() || !payerPhone.trim()) {
      setFormError('Please fill in your name, delivery location, and Mobile Money phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const itemsCopy = [...cart];
      const res = await fetch(`${API_BASE}/api/orders/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          deliveryLocation: deliveryLocation.trim(),
          network,
          payerPhone: payerPhone.trim(),
          items: itemsCopy.map((i) => ({ id: i.id, name: i.name, variant: i.variant, qty: i.qty })),
          kitchenNotes: kitchenNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create order.');

      // Keep local order mirror in StoreContext for Account/Track Order views
      createOrder({
        customerName: customerName.trim(),
        customerPhone: payerPhone.trim(),
        deliveryMethod: 'delivery',
        address: { zone: deliveryLocation.trim(), stage: '', landmark: deliveryLocation.trim(), notes: '' },
        items: itemsCopy,
        productsSubtotal: data.session.totalAmount,
        discountAmount,
        amountPayable: data.session.totalAmount,
        paymentMethod: network === 'AIRTEL' ? 'AIRTEL_MONEY' : 'MTN_MOMO',
        transactionId: '',
      });

      setOrderSnapshot(itemsCopy);
      setSession(data.session);
      setInstructions(data.instructions);
      setStep(2);
    } catch (err) {
      // Fallback error display if backend is unreachable
      setFormError(
        err.message === 'Failed to fetch'
          ? 'Payment server is unreachable right now. Start the backend server or try again shortly.'
          : err.message
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleExtend = async () => {
    if (!session?.sessionToken) return;
    setExtendBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/sessions/${session.sessionToken}/extend`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not extend session.');
      setSession((prev) => ({ ...prev, expiresAt: data.expiresAt, paymentStatus: data.paymentStatus }));
      showToast('Payment session extended by +30 minutes!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setExtendBusy(false);
    }
  };

  const handleManualVerify = async (e) => {
    e.preventDefault();
    if (!manualTxnId.trim() || !session?.sessionToken) return;
    setManualBusy(true);
    setManualMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/sessions/${session.sessionToken}/verify-manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ txnId: manualTxnId.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setManualMsg(data.error || 'Could not verify transaction ID.');
      } else {
        setSession((prev) => ({ ...prev, paymentStatus: 'paid', maskedTxnId: data.maskedTxnId }));
        clearCart();
        setStep(3);
      }
    } catch {
      setManualMsg('Network error. Please try again.');
    } finally {
      setManualBusy(false);
    }
  };

  if (step === 1 && cart.length === 0) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl p-8 shadow-card border border-slate-100">
          <h1 className="text-lg font-bold text-slate-900">Your cart is empty</h1>
          <Link to="/" className="inline-block mt-4 bg-[#F68B1E] text-white px-6 py-2.5 rounded-full text-sm font-semibold">
            Back to Shop
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-3 sm:px-4 py-5">
      {/* 3-Step Indicator */}
      <div className="flex items-center justify-center gap-3 sm:gap-8 mb-5 text-xs">
        {[
          { n: 1, label: 'Order & Phone' },
          { n: 2, label: 'Pay via MoMo / Airtel' },
          { n: 3, label: 'Confirmed Receipt' },
        ].map((s) => (
          <div key={s.n} className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center font-bold ${
                step >= s.n ? 'bg-[#F68B1E] text-white' : 'bg-slate-200 text-slate-500'
              }`}
            >
              {s.n}
            </div>
            <span className={`hidden sm:inline font-semibold ${step >= s.n ? 'text-slate-900' : 'text-slate-400'}`}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {/* Products-only reminder */}
      {step < 3 && (
        <div className="mb-4 rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 flex items-start gap-2.5 text-xs text-sky-900">
          <Truck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <span>
            <strong>Products-Only Checkout:</strong> You pay only for your products now. Delivery fees are agreed with our support team after confirmation.
          </span>
        </div>
      )}

      {/* ---------------- STEP 1 ---------------- */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleStep1Submit} className="lg:col-span-8 bg-white rounded-2xl p-5 sm:p-6 shadow-card border border-slate-100 space-y-4">
            <h1 className="text-lg font-extrabold text-slate-900">1. Customer Details & Mobile Money Network</h1>

            {formError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Customer Name *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Sarah Nakato"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#F68B1E]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Payer Phone Number *</label>
                <input
                  required
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder={network === 'AIRTEL' ? '0752 123 456' : '0772 123 456'}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#F68B1E]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Delivery Location & Nearest Landmark *</label>
              <input
                required
                value={deliveryLocation}
                onChange={(e) => setDeliveryLocation(e.target.value)}
                placeholder="e.g. Bugembe, Mpumudde, Njeru, Kakira, Iganga Rd — near stage/landmark"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#F68B1E]"
              />
            </div>

            {hasRestaurantItems && (
              <div>
                <label className="text-xs font-semibold text-slate-700">Kitchen / Prep Notes (Restaurant Items)</label>
                <input
                  value={kitchenNotes}
                  onChange={(e) => setKitchenNotes(e.target.value)}
                  placeholder="e.g. no chili, extra sauce, well done chips..."
                  className="mt-1 w-full rounded-xl border border-orange-300 bg-orange-50/40 px-3.5 py-2.5 text-sm outline-none focus:border-[#F68B1E]"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700 mb-2 block">Choose Payment Network *</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setNetwork('MTN')}
                  className={`p-4 rounded-xl border-2 text-left transition ${
                    network === 'MTN'
                      ? 'border-yellow-500 bg-yellow-50'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-yellow-400 text-slate-900 font-extrabold text-[10px] flex items-center justify-center">
                      MTN
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">MTN MoMo</div>
                      <div className="text-[11px] text-slate-600">Dial *165*3#</div>
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setNetwork('AIRTEL')}
                  className={`p-4 rounded-xl border-2 text-left transition ${
                    network === 'AIRTEL'
                      ? 'border-red-500 bg-red-50'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-red-600 text-white font-extrabold text-[9px] flex items-center justify-center">
                      Airtel
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">Airtel Money</div>
                      <div className="text-[11px] text-[#00875A] font-semibold">0% network fee</div>
                    </div>
                  </div>
                </button>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                {network === 'AIRTEL'
                  ? 'Airtel Money Pay is free of network fees.'
                  : 'Standard MTN MoMo sending tariffs apply.'}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#F68B1E] hover:bg-[#E0780E] disabled:opacity-60 text-white font-extrabold py-3.5 rounded-xl text-sm shadow-md transition"
            >
              {submitting ? 'Creating Payment Session...' : `Continue to Pay ${formatUGX(payableNowTotal)} →`}
            </button>
          </form>

          <aside className="lg:col-span-4">
            <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-100 space-y-2.5 text-sm sticky top-36">
              <h3 className="font-extrabold text-slate-900">Basket Summary</h3>
              <div className="flex justify-between text-slate-600">
                <span>Products ({cart.reduce((s, i) => s + i.qty, 0)})</span>
                <span className="font-semibold text-slate-900">{formatUGX(productsSubtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#00875A]">
                  <span>Promo Discount</span>
                  <span>-{formatUGX(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-slate-500">
                <span>Delivery Fee</span>
                <span className="italic">Agreed after order</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                <span>Payable Now</span>
                <span className="text-[#F68B1E]">{formatUGX(payableNowTotal)}</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ---------------- STEP 2: LIVE PAYMENT SESSION ---------------- */}
      {step === 2 && session && (
        <div className="max-w-2xl mx-auto bg-white rounded-2xl p-5 sm:p-7 shadow-card border border-slate-100 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">Order Reference</div>
              <div className="text-xl font-mono font-extrabold text-[#F68B1E]">{session.orderId}</div>
            </div>
            <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
              countdown.expired || session.paymentStatus === 'expired'
                ? 'bg-red-100 text-red-700'
                : 'bg-amber-100 text-amber-800'
            }`}>
              <Clock className="w-3.5 h-3.5" />
              {countdown.expired || session.paymentStatus === 'expired'
                ? 'Session Expired'
                : `Expires in ${countdown.label}`}
            </div>
          </div>

          <div className="text-center bg-slate-50 rounded-2xl p-4 border border-slate-200">
            <div className="text-xs uppercase font-bold tracking-wider text-slate-500">Exact Amount to Send</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1">{formatUGX(session.totalAmount)}</div>
            <div className="text-[11px] text-slate-500 mt-1">
              {session.network === 'AIRTEL'
                ? 'Airtel Money Pay is free of network fees.'
                : 'Standard MTN MoMo sending tariffs apply.'}
            </div>
          </div>

          {/* Merchant Code + 1-Tap Copy */}
          <div className={`rounded-2xl p-4 border-2 ${session.network === 'AIRTEL' ? 'border-red-300 bg-red-50/60' : 'border-yellow-400 bg-yellow-50/70'} space-y-3`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase text-slate-600">
                  {session.network === 'AIRTEL' ? 'Airtel Money Pay Merchant Code' : 'MTN MoMoPay Merchant Code'}
                </div>
                <div className="text-2xl font-mono font-extrabold text-slate-900 tracking-wider">
                  {merchantCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(merchantCode, 'Merchant Code')}
                className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl shrink-0"
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </button>
            </div>

            {session.network === 'AIRTEL' ? (
              <div className="space-y-2 text-xs text-slate-700">
                <div className="bg-white rounded-xl p-3 border border-red-200 flex items-center justify-between">
                  <span>
                    Reference Number (Enter at prompt):{' '}
                    <strong className="font-mono text-base text-red-600">{session.shortRef}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(session.shortRef, 'Reference')}
                    className="text-red-600 font-bold hover:underline"
                  >
                    Copy
                  </button>
                </div>
                <ol className="list-decimal pl-5 space-y-1 leading-relaxed">
                  <li>Tap the Dial button below or dial <strong>*185*9*{merchantCode}*{session.totalAmount}#</strong></li>
                  <li>When prompted for Reference, enter <strong>{session.shortRef}</strong></li>
                  <li>Enter your Airtel Money PIN to complete payment.</li>
                </ol>
                <a
                  href={`tel:*185*9*${merchantCode}*${session.totalAmount}%23`}
                  className="mt-2 w-full inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl text-sm transition"
                >
                  <PhoneCall className="w-4 h-4" /> Dial *185*9*{merchantCode}*{session.totalAmount}#
                </a>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-700">
                <ol className="list-decimal pl-5 space-y-1 leading-relaxed">
                  <li>Tap the Dial button below or dial <strong>*165*3#</strong></li>
                  <li>Choose <strong>Pay with MoMoPay</strong> and enter Merchant Code <strong>{merchantCode}</strong></li>
                  <li>Enter exact amount <strong>{formatUGX(session.totalAmount)}</strong> and your MoMo PIN.</li>
                </ol>
                <a
                  href="tel:*165*3%23"
                  className="mt-2 w-full inline-flex items-center justify-center gap-2 bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-extrabold py-3 rounded-xl text-sm transition"
                >
                  <PhoneCall className="w-4 h-4" /> Dial *165*3# (MTN MoMoPay)
                </a>
              </div>
            )}
          </div>

          {/* Live Waiting Status */}
          {!countdown.expired && session.paymentStatus === 'pending_payment' && (
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 py-1">
              <RefreshCw className="w-4 h-4 animate-spin text-[#F68B1E]" />
              Waiting for automatic SMS confirmation… (Updates instantly)
            </div>
          )}

          {/* Extend Session Button when expired */}
          {(countdown.expired || session.paymentStatus === 'expired') && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-center space-y-2">
              <div className="flex items-center justify-center gap-1.5 text-sm font-bold text-red-700">
                <AlertTriangle className="w-4 h-4" /> This payment session expired.
              </div>
              <button
                onClick={handleExtend}
                disabled={extendBusy}
                className="bg-[#F68B1E] hover:bg-[#E0780E] text-white text-xs font-bold px-5 py-2.5 rounded-full"
              >
                {extendBusy ? 'Extending...' : 'Extend Session (+30 mins)'}
              </button>
            </div>
          )}

          {/* Collapsible Manual Transaction ID Input */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setManualOpen((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100"
            >
              <span>Paid from another number? Enter Transaction ID</span>
              {manualOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {manualOpen && (
              <form onSubmit={handleManualVerify} className="p-4 space-y-2.5 bg-white">
                <div className="flex gap-2">
                  <input
                    value={manualTxnId}
                    onChange={(e) => setManualTxnId(e.target.value)}
                    placeholder="e.g. 12345678901"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono outline-none focus:border-[#F68B1E]"
                  />
                  <button
                    type="submit"
                    disabled={manualBusy}
                    className="bg-slate-900 hover:bg-[#F68B1E] text-white text-xs font-bold px-4 rounded-xl"
                  >
                    {manualBusy ? 'Checking...' : 'Verify'}
                  </button>
                </div>
                {manualMsg && <div className="text-xs text-red-600">{manualMsg}</div>}
              </form>
            )}
          </div>

          <a
            href={buildWhatsappLink(`Hello Taata Owen Supermarket! I need help with order ${session.orderId} (${formatUGX(session.totalAmount)} on ${session.network}).`, settings.whatsapp)}
            target="_blank"
            rel="noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 border border-[#00875A] text-[#00875A] hover:bg-emerald-50 font-bold py-2.5 rounded-xl text-xs transition"
          >
            <MessageCircle className="w-4 h-4" /> Need Help? Chat on WhatsApp (Ref: {session.orderId})
          </a>
        </div>
      )}

      {/* ---------------- STEP 3: CONFIRMED RECEIPT ---------------- */}
      {step === 3 && session && (
        <div className="max-w-xl mx-auto bg-white rounded-2xl p-6 sm:p-8 shadow-card border border-slate-100 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#00875A] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Payment Confirmed!</h1>
          <p className="text-sm text-slate-600">
            Order <strong className="font-mono text-[#F68B1E]">{session.orderId}</strong> has been paid automatically.
          </p>

          <div className="bg-slate-50 rounded-xl p-4 text-left text-xs space-y-2 border border-slate-200">
            <div className="flex justify-between">
              <span className="text-slate-500">Amount Paid (Products)</span>
              <span className="font-extrabold text-slate-900">{formatUGX(session.totalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Network</span>
              <span className="font-bold">{session.network}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Transaction Ref</span>
              <span className="font-mono font-bold text-[#00875A]">{session.maskedTxnId || 'Verified'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Delivery Fee</span>
              <span className="italic text-slate-600">Agreed with support team</span>
            </div>
          </div>

          {orderSnapshot.length > 0 && (
            <div className="text-left text-xs border-t border-slate-100 pt-3 space-y-1">
              <div className="font-bold text-slate-700 mb-1">Items Summary</div>
              {orderSnapshot.map((i) => (
                <div key={`${i.id}-${i.variant}`} className="flex justify-between text-slate-600">
                  <span>{i.name} ×{i.qty}</span>
                  <span>{formatUGX(i.price * i.qty)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#00875A]" />
            Verified via Taata Owen automated Mobile Money reconciliation.
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to={`/track-order?ref=${session.orderId}`} className="bg-slate-900 text-white font-bold px-6 py-2.5 rounded-xl text-sm">
              Track Order
            </Link>
            <Link to="/" className="bg-[#F68B1E] text-white font-bold px-6 py-2.5 rounded-xl text-sm">
              Continue Shopping
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
