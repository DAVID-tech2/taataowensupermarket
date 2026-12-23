import express from 'express';

const router = express.Router();

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'you', 'have', 'any', 'how', 'much', 'under', 'below',
  'above', 'over', 'show', 'want', 'need', 'can', 'find', 'buy', 'price',
  'what', 'which', 'with', 'from', 'that', 'this', 'your', 'about', 'tell',
  'please', 'ugx', 'ush', 'shillings', 'cost', 'costs', 'sell', 'got', 'are',
  'there', 'cheapest', 'cheap', 'best', 'good', 'some', 'give', 'list',
]);

function searchCatalogSmart(message, products = []) {
  const lower = String(message || '').toLowerCase();
  const maxMatch = lower.match(/(?:under|below|less than|max|budget)\s*(?:ugx|ush)?\s*([\d,]+)/i);
  const minMatch = lower.match(/(?:above|over|more than|min)\s*(?:ugx|ush)?\s*([\d,]+)/i);
  const maxPrice = maxMatch ? Number(maxMatch[1].replace(/,/g, '')) : null;
  const minPrice = minMatch ? Number(minMatch[1].replace(/,/g, '')) : null;
  const wantsCheapest = /\b(cheap|cheapest|lowest|affordable|budget)\b/.test(lower);
  const wantsDeals = /\b(deal|deals|discount|sale|flash|offer|promo)\b/.test(lower);

  const tokens = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  let list = [...products];
  if (maxPrice) list = list.filter((p) => p.price <= maxPrice);
  if (minPrice) list = list.filter((p) => p.price >= minPrice);
  if (wantsDeals) list = list.filter((p) => (p.discountPercent || 0) >= 15 || p.isFlashSale);

  let scored = [];
  if (tokens.length > 0) {
    scored = list
      .map((p) => {
        const nameL = (p.name || '').toLowerCase();
        const brandL = (p.brand || '').toLowerCase();
        const catL = `${p.categoryName || ''} ${p.subcategory || ''}`.toLowerCase();
        let score = 0;
        for (const t of tokens) {
          if (nameL.includes(t)) score += 5;
          else if (brandL.includes(t)) score += 4;
          else if (catL.includes(t)) score += 2;
        }
        return { p, score };
      })
      .filter((x) => x.score > 0);

    scored.sort((a, b) =>
      wantsCheapest ? a.p.price - b.p.price : b.score - a.score || a.p.price - b.p.price
    );
  } else if (wantsDeals || maxPrice || minPrice) {
    scored = list
      .sort((a, b) =>
        wantsDeals
          ? (b.discountPercent || 0) - (a.discountPercent || 0)
          : wantsCheapest
          ? a.price - b.price
          : (b.reviewCount || 0) - (a.reviewCount || 0)
      )
      .map((p) => ({ p, score: 1 }));
  }

  return scored.slice(0, 5).map(({ p }) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    price: p.price,
    oldPrice: p.oldPrice,
    discountPercent: p.discountPercent,
    stock: p.stock,
    image: p.localImage || p.imageUrl,
    categoryName: p.categoryName,
  }));
}

async function askGemini(systemPrompt, history, userMessage) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const contents = [];
  for (const h of (history || []).slice(-6)) {
    contents.push({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(h.text || '').slice(0, 600) }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: userMessage }] });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.35, maxOutputTokens: 380 },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
}

async function askGroq(systemPrompt, history, userMessage) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const model = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const h of (history || []).slice(-6)) {
    messages.push({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      content: String(h.text || '').slice(0, 600),
    });
  }
  messages.push({ role: 'user', content: userMessage });

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.35,
      max_tokens: 380,
    }),
  });
  if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || null;
}

function buildSmartFallback({ trimmed, matchedProducts, orderInfo, orderRefMatch, cartContext, whatsapp }) {
  const lower = trimmed.toLowerCase();
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|yello|yo)\b/.test(lower)) {
    return 'Hello! Welcome to **Taata Owen Supermarket**. What can I help you find today — a specific product price, today\'s flash deals, payment steps, or an order check?';
  }
  if (/\b(thank|thanks|asante|webale)\b/.test(lower)) {
    return 'You\'re very welcome! Let me know if you need anything else or tap the green WhatsApp button to reach our team directly.';
  }
  if (orderRefMatch) {
    return orderInfo
      ? `Order **${orderInfo.orderRef || orderInfo.orderId}** is currently **${orderInfo.paymentStatus || orderInfo.status}** (Total: UGX ${(orderInfo.totalAmount || orderInfo.amountPayable || 0).toLocaleString()}). Need help confirming delivery? Tap WhatsApp below.`
      : `I couldn't find **${orderRefMatch[1].toUpperCase()}** right now. Double-check the reference ID or tap WhatsApp (+${whatsapp}) so our staff can look it up immediately.`;
  }
  if (/\bcart|basket|subtotal\b/.test(lower) && cartContext) {
    return cartContext.count > 0
      ? `You currently have **${cartContext.count} item(s)** in your cart totaling **UGX ${Number(cartContext.subtotal || 0).toLocaleString()}** (products only — delivery fee is agreed after ordering). Ready to check out?`
      : 'Your cart is currently empty. Tell me what you\'d like to buy (for example, *"cooking oil"* or *"milk"*) and I\'ll pull it up!';
  }
  if (/\b(airtel.*fee|airtel.*charge|airtel.*tariff|is airtel free)\b/.test(lower)) {
    return '**Airtel Money Pay is FREE of network fees** (0% fee). Dial `*185*9*<merchantCode>*<amount>#` and enter your order reference when prompted.';
  }
  if (/\b(mtn.*fee|mtn.*charge|mtn.*tariff)\b/.test(lower)) {
    return 'For **MTN MoMoPay**, standard MTN sending tariffs apply. Dial `*165*3#` and enter our merchant code with the exact UGX order total.';
  }
  if (/\b(deliver|fee|boda|shipping|pickup|where are you|location|address|open|hours|close)\b/.test(lower)) {
    return 'We deliver across **Jinja City & the Busoga region** (Njeru, Bugembe, Mpumudde, Kakira, Mafubira, Iganga, Kamuli, Mayuge & surrounding areas). At checkout you pay **ONLY for products** — delivery fee is agreed with support via call/WhatsApp after order placement. **In-store pickup in Jinja is FREE**! Open daily **7:30 AM – 10:00 PM**.';
  }
  if (/\b(pay|momo|mtn|airtel|merchant|code|cash)\b/.test(lower)) {
    return `You can pay via:\n• **MTN MoMoPay:** Dial \`*165*3#\` • Code: \`${process.env.MTN_MERCHANT_CODE || '123456'}\` *(standard MTN tariffs apply)*\n• **Airtel Money Pay:** Dial \`*185*9#\` • Code: \`${process.env.AIRTEL_MERCHANT_CODE || '6543210'}\` *(free of network fees)*\n• **WhatsApp Order** (+${whatsapp})`;
  }
  if (matchedProducts.length > 0) {
    const summary = matchedProducts
      .slice(0, 3)
      .map((p) => `• ${p.name} — UGX ${p.price.toLocaleString()}${p.discountPercent ? ` (-${p.discountPercent}%)` : ''}`)
      .join('\n');
    return `Based on your question, here are the best matches in stock right now:\n${summary}\n\nTap any product card below to view details or add it to your cart!`;
  }
  return `I didn't find an exact match for "${trimmed}" in our current catalog. Try a shorter keyword (like *"sugar"*, *"oil"*, *"rice"*, *"milk"*, *"kettle"*, *"soap"*), or tap WhatsApp (+${whatsapp}) to ask our store manager directly!`;
}

router.post('/', async (req, res) => {
  const { message = '', history = [], cartContext = null } = req.body || {};
  const trimmed = String(message).trim();
  if (!trimmed) return res.status(400).json({ error: 'message is required' });

  const whatsapp = process.env.WHATSAPP_SUPPORT_NUMBER || process.env.STORE_WHATSAPP || '256703427192';
  const matchedProducts = searchCatalogSmart(trimmed, req.app.locals.products);
  const orderRefMatch = trimmed.match(/\b((?:TOS|ORD)-\d{3,8})\b/i);
  let orderInfo = null;
  if (orderRefMatch) {
    const id = orderRefMatch[1].toUpperCase();
    orderInfo = req.app.locals.orders?.get(id) || null;
    if (!orderInfo && req.app.locals.db) {
      try {
        const snap = await req.app.locals.db.collection('orders').doc(id).get();
        if (snap.exists) orderInfo = snap.data();
      } catch {}
    }
  }

  const systemPrompt = [
    'You are "Ask Owen", the intelligent shopping assistant for Taata Owen Supermarket AND Taata Owen Restaurant, located at Plot 77 Main Street, Jinja City, serving the entire Busoga region (Njeru, Bugembe, Mpumudde, Mafubira, Kakira, Iganga, Kamuli, Mayuge, Bugiri & surrounding areas), Uganda.',
    'RESTAURANT INFO: Taata Owen Restaurant is OPEN 24/7! Tagline: "Your satisfaction is our priority". Sole Phone/WhatsApp: +256 703 427 192. Route: /restaurant. Confirmed Combos: T1 UGX 15,000, T2 UGX 20,000, T3 UGX 28,000, T4 UGX 35,000, T5 UGX 45,000; Plain Chicken Burger UGX 20,000; Kids Burger Combo UGX 20,000; Chicken Burger Combo UGX 30,000; BBQ Chicken Wings UGX 27,000; Plain Wrap UGX 15,000; Wrap Combo UGX 20,000; Premium Fries UGX 10,000. Pizza Promo: Every Tuesday & Friday, Buy 1 Large Pizza (UGX 36,000 est.) and Get 1 Small Pizza FREE (auto-added to cart!).',
    'CRITICAL RULES:',
    '1. Answer ONLY what the customer actually asked — directly, accurately, and concisely. Do NOT dump unrelated store boilerplate unless relevant to the question.',
    '2. Ground every product, price (UGX), stock count, and discount strictly in the RETRIEVED CATALOG MATCHES below. Never invent prices or products.',
    '3. Payment accuracy: Airtel Money Pay is FREE of network fees. For MTN MoMoPay, standard MTN sending tariffs apply. Never confuse the two!',
    '4. Delivery accuracy: Customers pay ONLY for products at checkout. Delivery fee is agreed with support via call/WhatsApp after order confirmation. In-store pickup is FREE.',
    `5. Store contact: Phone/WhatsApp +${whatsapp}. Open daily 7:30 AM – 10:00 PM.`,
    `   MTN MoMoPay Code: ${process.env.MTN_MERCHANT_CODE || '123456'} (*165*3#) | Airtel Money Pay Code: ${process.env.AIRTEL_MERCHANT_CODE || '6543210'} (*185*9#).`,
    cartContext ? `CUSTOMER CART: ${cartContext.count} item(s), subtotal UGX ${Number(cartContext.subtotal || 0).toLocaleString()}.` : '',
    matchedProducts.length
      ? `RETRIEVED CATALOG MATCHES:\n${matchedProducts
          .map((p) => `- ${p.name} | Brand: ${p.brand} | Price: UGX ${p.price.toLocaleString()} | Discount: ${p.discountPercent || 0}% | Stock: ${p.stock}`)
          .join('\n')}`
      : 'RETRIEVED CATALOG MATCHES: None matched this exact query.',
    orderInfo
      ? `ORDER LOOKUP (${orderInfo.orderRef || orderInfo.orderId}): status=${orderInfo.paymentStatus || orderInfo.status}, total=UGX ${(orderInfo.totalAmount || orderInfo.amountPayable || 0).toLocaleString()}.`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  let reply = null;
  let provider = 'smart-rag-kb';

  try {
    reply = await askGemini(systemPrompt, history, trimmed);
    if (reply) provider = 'gemini';
  } catch (e) {
    console.warn('[Chat] Gemini fallback:', e.message);
  }

  if (!reply) {
    try {
      reply = await askGroq(systemPrompt, history, trimmed);
      if (reply) provider = 'groq';
    } catch (e) {
      console.warn('[Chat] Groq fallback:', e.message);
    }
  }

  if (!reply) {
    reply = buildSmartFallback({ trimmed, matchedProducts, orderInfo, orderRefMatch, cartContext, whatsapp });
  }

  return res.json({
    ok: true,
    provider,
    reply,
    products: matchedProducts.slice(0, 4),
    whatsappUrl: `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hello Taata Owen Supermarket! ${trimmed}`)}`,
  });
});

export default router;
