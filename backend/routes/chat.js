import express from 'express';

const router = express.Router();

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'you', 'have', 'any', 'how', 'much', 'under', 'below',
  'above', 'show', 'want', 'need', 'can', 'find', 'buy', 'price', 'prices',
  'cost', 'with', 'from', 'what', 'which', 'best', 'good', 'some', 'give',
  'tell', 'please', 'about', 'that', 'this', 'your', 'store', 'shop', 'sell',
  'does', 'available', 'stock', 'ugx', 'ush', 'shillings', 'cheapest', 'cheap',
  'most', 'expensive', 'discount', 'offer', 'sale', 'deals',
]);

function extractPriceFilter(message) {
  const between = message.match(/between\s*(?:ugx|ush)?\s*([\d,]+)\s*(?:and|to|-)\s*(?:ugx|ush)?\s*([\d,]+)/i);
  if (between) {
    return { minPrice: Number(between[1].replace(/,/g, '')), maxPrice: Number(between[2].replace(/,/g, '')) };
  }
  const under = message.match(/(?:under|below|less than|max|budget)\s*(?:ugx|ush)?\s*([\d,]+)/i);
  if (under) return { minPrice: null, maxPrice: Number(under[1].replace(/,/g, '')) };
  const over = message.match(/(?:above|over|more than|min)\s*(?:ugx|ush)?\s*([\d,]+)/i);
  if (over) return { minPrice: Number(over[1].replace(/,/g, '')), maxPrice: null };
  return { minPrice: null, maxPrice: null };
}

function searchCatalogSmart(message, products = []) {
  const lower = String(message).toLowerCase();
  const { minPrice, maxPrice } = extractPriceFilter(lower);
  const wantsCheapest = /\b(cheapest|lowest|affordable|budget|least)\b/.test(lower);
  const wantsExpensive = /\b(expensive|premium|highest|luxury)\b/.test(lower);
  const wantsDeals = /\b(flash|discount|deal|promo|offer|sale|off)\b/.test(lower);

  const tokens = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  let candidates = [...products];
  if (minPrice !== null) candidates = candidates.filter((p) => p.price >= minPrice);
  if (maxPrice !== null) candidates = candidates.filter((p) => p.price <= maxPrice);
  if (wantsDeals) candidates = candidates.filter((p) => (p.discountPercent || 0) >= 15);

  if (tokens.length > 0) {
    const scored = candidates
      .map((p) => {
        const nameL = p.name.toLowerCase();
        const brandL = p.brand.toLowerCase();
        const catL = `${p.categoryName} ${p.subcategory}`.toLowerCase();
        let score = 0;
        for (const t of tokens) {
          if (nameL.includes(t)) score += 4;
          else if (brandL.includes(t)) score += 3;
          else if (catL.includes(t)) score += 2;
        }
        return { p, score };
      })
      .filter((x) => x.score > 0);

    if (wantsCheapest) scored.sort((a, b) => a.p.price - b.p.price || b.score - a.score);
    else if (wantsExpensive) scored.sort((a, b) => b.p.price - a.p.price || b.score - a.score);
    else scored.sort((a, b) => b.score - a.score || a.p.price - b.p.price);

    return scored.slice(0, 6).map((x) => x.p);
  }

  if (wantsDeals || wantsCheapest || wantsExpensive || minPrice !== null || maxPrice !== null) {
    if (wantsCheapest) candidates.sort((a, b) => a.price - b.price);
    else if (wantsExpensive) candidates.sort((a, b) => b.price - a.price);
    else if (wantsDeals) candidates.sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0));
    return candidates.slice(0, 6);
  }

  return [];
}

async function askGemini(systemPrompt, history, userMessage) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

  const contents = [];
  for (const h of history.slice(-6)) {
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
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.3, maxOutputTokens: 380 },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

async function askGroq(systemPrompt, history, userMessage) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const model = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-6).map((h) => ({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      content: String(h.text || '').slice(0, 600),
    })),
    { role: 'user', content: userMessage },
  ];

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 380 }),
  });
  if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content?.trim() || null;
}

router.post('/', async (req, res) => {
  const { message = '', history = [] } = req.body || {};
  const trimmed = String(message).trim();
  if (!trimmed) return res.status(400).json({ error: 'message is required' });

  const catalog = req.app.locals.products || [];
  // Include previous user message context if the current message is a short follow-up
  const lastUserMsg = [...history].reverse().find((h) => h.role === 'user')?.text || '';
  const searchQuery = trimmed.split(/\s+/).length <= 3 && lastUserMsg ? `${lastUserMsg} ${trimmed}` : trimmed;
  const matchedFull = searchCatalogSmart(searchQuery, catalog);

  const matchedProducts = matchedFull.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    oldPrice: p.oldPrice,
    discountPercent: p.discountPercent,
    stock: p.stock,
    image: p.localImage || p.imageUrl,
    categoryName: p.categoryName,
  }));

  const orderRefMatch = trimmed.match(/\b((?:TOS|ORD)-\d{3,8})\b/i);
  let orderInfo = null;
  if (orderRefMatch && req.app.locals.db) {
    try {
      const snap = await req.app.locals.db.collection('orders').doc(orderRefMatch[1].toUpperCase()).get();
      if (snap.exists) orderInfo = snap.data();
    } catch {}
  }

  const whatsappNum = process.env.WHATSAPP_SUPPORT_NUMBER || process.env.STORE_WHATSAPP || '256703427192';
  const mtnCode = process.env.MTN_MERCHANT_CODE || '123456';
  const airtelCode = process.env.AIRTEL_MERCHANT_CODE || '6543210';

  const systemPrompt = [
    'You are "Ask Owen", the intelligent, warm, strictly grounded shopping assistant for Taata Owen Supermarket in Kampala / Mukono, Uganda.',
    'RULES:',
    '- Answer DIRECTLY and specifically to what the customer just asked. Never give generic canned blurbs.',
    '- NEVER invent products, prices, or stock levels. Only cite products provided in the RETRIEVED CATALOG CONTEXT below.',
    '- If no matching product exists in the context, say clearly that you did not find an exact match in current stock and suggest a closely related search or WhatsApp support.',
    '- Keep replies concise (2-5 crisp sentences), friendly, and quote prices in UGX (e.g. UGX 12,500).',
    '- PAYMENT FACTS: Airtel Money Pay is FREE of network fees (0% charge, dial *185*9*CODE*AMOUNT# with shortRef). MTN MoMoPay applies standard MTN sending tariffs (dial *165*3#).',
    `- Merchant codes: MTN MoMoPay = ${mtnCode}, Airtel Money Pay = ${airtelCode}.`,
    '- DELIVERY RULE: At checkout, customers pay ONLY for the products. Delivery fees are agreed with support via call/WhatsApp after order confirmation. In-store pickup is FREE.',
    `- Store Contact: Phone/WhatsApp +${whatsappNum}, open daily 7:30 AM – 10:00 PM.`,
    `TOTAL STORE CATALOG: ${catalog.length} products across Groceries, Beverages, Fresh & Bakery, Electronics, Appliances, Home & Office, Health & Beauty, Fashion, Baby Products, Household & Cleaning, and Official Brands / Wholesale.`,
    matchedFull.length > 0
      ? `RETRIEVED CATALOG CONTEXT (exact live matches):\n${matchedFull
          .map(
            (p) =>
              `- ${p.name} | Brand: ${p.brand} | Category: ${p.categoryName} | Price: UGX ${p.price.toLocaleString()}${
                p.discountPercent > 0 ? ` (${p.discountPercent}% OFF from UGX ${p.oldPrice?.toLocaleString()})` : ''
              } | In stock: ${p.stock}`
          )
          .join('\n')}`
      : 'RETRIEVED CATALOG CONTEXT: No exact product match found for this query.',
    orderInfo
      ? `LIVE ORDER LOOKUP (${orderInfo.orderId}): paymentStatus=${orderInfo.paymentStatus}, fulfillmentStatus=${orderInfo.fulfillmentStatus}, totalAmount=UGX ${orderInfo.totalAmount?.toLocaleString()}, network=${orderInfo.network}.`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  let reply = null;
  let provider = 'rag-fallback';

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

  // Smart question-specific grounded fallback when LLM keys aren't configured yet
  if (!reply) {
    const lower = trimmed.toLowerCase();
    if (orderRefMatch) {
      reply = orderInfo
        ? `Order ${orderInfo.orderId} is currently **${orderInfo.paymentStatus}** (Fulfillment: ${orderInfo.fulfillmentStatus}). Products total: UGX ${orderInfo.totalAmount?.toLocaleString()}.`
        : `I couldn't find ${orderRefMatch[1].toUpperCase()} in live records yet. Tap WhatsApp below so our team at +${whatsappNum} can check it immediately.`;
    } else if (/airtel/.test(lower) && /fee|tariff|charge|cost|free|pay|how/.test(lower)) {
      reply = `Airtel Money Pay is **100% free of network fees (0% charge)**. Dial *185*9*${airtelCode}*AMOUNT# and enter the 5-digit reference shown at checkout.`;
    } else if (/mtn|momo/.test(lower) && /fee|tariff|charge|cost|pay|how/.test(lower)) {
      reply = `For MTN MoMoPay, standard MTN sending tariffs apply. Dial *165*3#, select Pay with MoMoPay, enter code ${mtnCode}, the exact UGX amount, and your PIN.`;
    } else if (/deliver|fee|boda|pickup|shipping/.test(lower)) {
      reply = `At checkout you pay ONLY for the products. Delivery fees are agreed with our support team (+${whatsappNum}) after your order is placed based on your zone. In-store pickup is FREE!`;
    } else if (/hour|open|close|time|where|location|address/.test(lower)) {
      reply = `Taata Owen Supermarket serves Kampala & Mukono and is open daily from 7:30 AM to 10:00 PM. Call or WhatsApp +${whatsappNum} anytime!`;
    } else if (matchedProducts.length > 0) {
      const top = matchedProducts[0];
      reply = `I found ${matchedFull.length} matching option(s). Top match: ${top.name} at UGX ${top.price.toLocaleString()} (${top.stock} in stock). Tap any card below to view details or add to cart!`;
    } else {
      reply = `I couldn't find an exact match for "${trimmed}" in our current shelf. Try another keyword (e.g. "rice", "cooking oil", "kettle", "milk under 10000"), or tap WhatsApp to ask our team at +${whatsappNum}!`;
    }
  }

  return res.json({
    ok: true,
    provider,
    reply,
    products: matchedProducts,
    whatsappUrl: `https://wa.me/${whatsappNum}?text=${encodeURIComponent(`Hello Taata Owen Supermarket! ${trimmed}`)}`,
  });
});

export default router;
