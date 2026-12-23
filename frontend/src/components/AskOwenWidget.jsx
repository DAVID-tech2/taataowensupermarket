import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, MessageCircle, X, Send, Sparkles, ExternalLink } from 'lucide-react';
import { API_BASE, buildWhatsappLink, formatUGX } from '../lib/constants';
import { useStore } from '../context/StoreContext';

export default function AskOwenWidget() {
  const { products, orders, settings, cartCount, productsSubtotal } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I\'m **Ask Owen**, your Taata Owen Supermarket assistant. Ask me to find products (e.g. *"sugar"*, *"milk"*, *"kettle under 60000"*), track an order (`TOS-XXXX`), or ask about MTN/Airtel payments & delivery fees.',
      products: [],
    },
  ]);
  const endRef = useRef(null);

  const localFallback = (msg) => {
    const lower = msg.toLowerCase();
    const orderMatch = msg.match(/\b(TOS-\d{3,8})\b/i);
    if (orderMatch) {
      const ord = orders.find((o) => o.orderRef.toUpperCase() === orderMatch[1].toUpperCase());
      if (ord) {
        return {
          text: `Order ${ord.orderRef} is currently "${ord.status}". Products total: ${formatUGX(ord.amountPayable)}. Delivery fee agreed: ${ord.deliveryFeeAgreed ? formatUGX(ord.deliveryFee) : 'Pending support call'}.`,
          products: [],
        };
      }
      return {
        text: `I couldn't find ${orderMatch[1].toUpperCase()} locally. Tap WhatsApp below so our team can check it right away.`,
        products: [],
      };
    }
    if (/^(hi|hello|hey|good morning|good afternoon|good evening|yello|yo)\b/.test(lower)) {
      return {
        text: 'Hello! Welcome to Taata Owen Supermarket. What can I help you find today — a specific product, price, flash deal, payment info, or order check?',
        products: [],
      };
    }
    if (/\b(airtel.*fee|airtel.*charge|airtel.*tariff|is airtel free)\b/.test(lower)) {
      return { text: 'Airtel Money Pay is FREE of network fees (0% fee).', products: [] };
    }
    if (/\b(mtn.*fee|mtn.*charge|mtn.*tariff)\b/.test(lower)) {
      return { text: 'For MTN MoMoPay, standard MTN sending tariffs apply.', products: [] };
    }
    if (/\bcart|basket|subtotal\b/.test(lower)) {
      return {
        text: cartCount > 0
          ? `You have ${cartCount} item(s) in your cart totaling ${formatUGX(productsSubtotal)} (products only; delivery fee is agreed after ordering).`
          : 'Your cart is empty right now. Ask me for any product to add!',
        products: [],
      };
    }
    if (/deliver|fee|boda|pickup/.test(lower)) {
      return {
        text: 'At checkout you pay ONLY for the products. Delivery fees are agreed with our support team via call/WhatsApp after your order is placed. In-store pickup is FREE!',
        products: [],
      };
    }
    if (/pay|momo|mtn|airtel|merchant|code|cash/.test(lower)) {
      return {
        text: `MTN MoMoPay: Code ${settings.mtnMerchantCode}, dial *165*3# (standard MTN tariffs apply).\nAirtel Money Pay: Code ${settings.airtelMerchantCode}, dial *185*9# (free of network fees).`,
        products: [],
      };
    }
    const maxMatch = msg.match(/(?:under|below)\s*(?:ugx|ush)?\s*([\d,]+)/i);
    const maxPrice = maxMatch ? Number(maxMatch[1].replace(/,/g, '')) : null;
    const words = lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'you', 'have', 'under', 'below', 'want', 'need', 'find', 'show', 'any', 'price', 'ugx'].includes(w));
    const matches = products
      .filter((p) => {
        if (maxPrice && p.price > maxPrice) return false;
        const hay = `${p.name} ${p.brand} ${p.categoryName} ${p.subcategory}`.toLowerCase();
        return words.some((w) => hay.includes(w));
      })
      .slice(0, 3);
    if (matches.length) {
      return {
        text: `Found ${matches.length} matching item(s) in stock — tap any product below:`,
        products: matches,
      };
    }
    return {
      text: 'I can help you search groceries, drinks, appliances, check MTN/Airtel payment codes, or explain delivery fees. Try asking "cooking oil" or "milk"!',
      products: [],
    };
  };

  const send = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setMessages((m) => [...m, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const historyPayload = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          cartContext: { count: cartCount, subtotal: productsSubtotal },
        }),
      });
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: data.reply, products: data.products || [] },
      ]);
    } catch {
      const fb = localFallback(trimmed);
      setMessages((m) => [...m, { role: 'assistant', text: fb.text, products: fb.products }]);
    } finally {
      setLoading(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  return (
    <div className="fixed bottom-20 md:bottom-4 right-3 md:right-4 z-50 no-print">
      {open ? (
        <div className="w-[calc(100vw-24px)] max-w-[370px] h-[min(500px,78vh)] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="bg-[#1E293B] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#F68B1E] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">Ask Owen</div>
                <div className="text-[10px] text-emerald-300">● Online • AI Shopping Assistant</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="p-1 rounded-full hover:bg-white/10">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-[#F5F7FA]">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#F68B1E] text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {m.text.replace(/\*\*/g, '')}
                </div>
                {m.products && m.products.length > 0 && (
                  <div className="mt-2 space-y-1.5 w-full max-w-[90%]">
                    {m.products.map((p) => (
                      <Link
                        key={p.id}
                        to={`/product/${p.id}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 bg-white p-2 rounded-xl border border-slate-200 hover:border-[#F68B1E] transition shadow-sm"
                      >
                        <img
                          src={p.image || p.localImage || p.imageUrl}
                          alt={p.name}
                          className="w-10 h-10 object-contain rounded-lg bg-slate-50 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-slate-800 truncate">{p.name}</div>
                          <div className="text-xs font-extrabold text-[#F68B1E]">{formatUGX(p.price)}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-400 italic px-2">Ask Owen is typing...</div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-slate-200 bg-white p-2.5 space-y-2">
            <form onSubmit={send} className="flex gap-1.5">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about products, prices, delivery..."
                className="flex-1 bg-slate-100 rounded-full px-3.5 py-2 text-xs outline-none focus:ring-2 focus:ring-[#F68B1E]/30"
              />
              <button
                type="submit"
                className="w-9 h-9 rounded-full bg-[#F68B1E] hover:bg-[#E0780E] text-white flex items-center justify-center shrink-0 transition"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <a
              href={buildWhatsappLink('Hello Taata Owen Supermarket, I need help from a support agent.', settings.whatsapp)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#00875A] hover:underline"
            >
              Talk to human support on WhatsApp <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-end gap-2.5">
          <a
            href={buildWhatsappLink('Hello Taata Owen Supermarket! I would like to place an order or ask a question.', settings.whatsapp)}
            target="_blank"
            rel="noreferrer"
            aria-label="Chat on WhatsApp"
            title="Chat on WhatsApp (+256703427192)"
            className="w-12 h-12 rounded-full bg-[#25D366] hover:bg-[#1ebe5a] text-white shadow-xl flex items-center justify-center transition hover:scale-110 active:scale-95"
          >
            <MessageCircle className="w-6 h-6 fill-white/15" />
          </a>
          <button
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 bg-[#F68B1E] hover:bg-[#E0780E] text-white font-bold px-4 py-3 rounded-full shadow-xl transition hover:scale-105 active:scale-95"
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-sm">Ask Owen</span>
          </button>
        </div>
      )}
    </div>
  );
}
