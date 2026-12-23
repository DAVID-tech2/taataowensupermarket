import express from 'express';

const router = express.Router();

function searchCatalog(message, products = []) {
  const tokens = String(message)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'you', 'have', 'any', 'how', 'much', 'under', 'show', 'want', 'need', 'can', 'find', 'buy', 'price'].includes(w));

  const maxPriceMatch = String(message).match(/(?:under|below|less than)\s*(?:ugx|ush)?\s*([\d,]+)/i);
  const maxPrice = maxPriceMatch ? Number(maxPriceMatch[1].replace(/,/g, '')) : null;

  if (tokens.length === 0 && !maxPrice) return [];

  return products
    .map((p) => {
      const hay = `${p.name} ${p.brand} ${p.categoryName} ${p.subcategory}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (hay.includes(t)) score += p.name.toLowerCase().includes(t) ? 3 : 1;
      }
      if (maxPrice && p.price > maxPrice) score = 0;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.price - b.p.price)
    .slice(0, 4)
    .map((x) => ({
      id: x.p.id,
      name: x.p.name,
      price: x.p.price,
      oldPrice: x.p.oldPrice,
      discountPercent: x.p.discountPercent,
      image: x.p.localImage || x.p.imageUrl,
      categoryName: x.p.categoryName,
    }));
}

async function askGemini(systemPrompt, userMessage) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: `${systemPrompt}\n\nCustomer: ${userMessage}` }] },
        ],
        generationConfig: { temperature: 0.4, maxOutputTokens: 320 },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
}

async function askGroq(systemPrompt, userMessage) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const model = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.4,
      max_tokens: 320,
    }),
  });
  if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || null;
}

router.post('/', async (req, res) => {
  const { message = '' } = req.body || {};
  const trimmed = String(message).trim();
  if (!trimmed) return res.status(400).json({ error: 'message is required' });

  const matchedProducts = searchCatalog(trimmed, req.app.locals.products);
  const orderRefMatch = trimmed.match(/\b(TOS-\d{3,8})\b/i);
  const orderInfo = orderRefMatch ? req.app.locals.orders.get(orderRefMatch[1].toUpperCase()) : null;

  const systemPrompt = [
    'You are "Ask Owen", the friendly shopping assistant for Taata Owen Supermarket in Kampala/Mukono, Uganda.',
    'Always mention clearly when asked about delivery or checkout: customers pay ONLY for products at checkout, and delivery fees are agreed with our support team after placing the order.',
    'In-store pickup at Taata Owen Supermarket is FREE.',
    `Payment options: MTN MoMo (Merchant Code: ${process.env.MTN_MERCHANT_CODE || '123456'}, dial *165*3#), Airtel Money (Merchant Code: ${process.env.AIRTEL_MERCHANT_CODE || '654321'}, dial *185*9#), Cash on Delivery, or WhatsApp Order.`,
    `Store WhatsApp: +${process.env.STORE_WHATSAPP || '256700000000'}. Open daily 7:30 AM – 10:00 PM.`,
    matchedProducts.length
      ? `Matching catalog products: ${matchedProducts.map((p) => `${p.name} (UGX ${p.price.toLocaleString()})`).join('; ')}`
      : 'No exact product keyword match found.',
    orderInfo ? `Order lookup for ${orderInfo.orderRef}: status=${orderInfo.status}, amountPayable=UGX ${orderInfo.amountPayable}.` : '',
    'Keep replies concise, warm, helpful, and in Ugandan retail style (prices in UGX).',
  ].join('\n');

  let reply = null;
  let provider = 'local-kb';

  try {
    reply = await askGemini(systemPrompt, trimmed);
    if (reply) provider = 'gemini';
  } catch (e) {
    console.warn('[Chat] Gemini fallback:', e.message);
  }

  if (!reply) {
    try {
      reply = await askGroq(systemPrompt, trimmed);
      if (reply) provider = 'groq';
    } catch (e) {
      console.warn('[Chat] Groq fallback:', e.message);
    }
  }

  // Deterministic RAG fallback when no LLM API keys are set yet
  if (!reply) {
    const lower = trimmed.toLowerCase();
    if (orderRefMatch) {
      reply = orderInfo
        ? `Order **${orderInfo.orderRef}** is currently **${orderInfo.status}** (Products payable: UGX ${orderInfo.amountPayable.toLocaleString()}). Our team will confirm delivery fee on WhatsApp shortly!`
        : `I couldn't find **${orderRefMatch[1].toUpperCase()}** in this session yet. Please verify your reference ID or message our support team on WhatsApp.`;
    } else if (/deliver|fee|boda|shipping|pickup/.test(lower)) {
      reply =
        'At Taata Owen Supermarket, you pay **ONLY for the products** at checkout. **Delivery fees are agreed with our support team** via call/WhatsApp after your order is placed. In-store pickup is **FREE**!';
    } else if (/pay|momo|mtn|airtel|merchant|code|cash/.test(lower)) {
      reply = `You can pay using:\n• **MTN MoMo** (Merchant Code: \`${process.env.MTN_MERCHANT_CODE || '123456'}\`, dial \`*165*3#\`)\n• **Airtel Money** (Merchant Code: \`${process.env.AIRTEL_MERCHANT_CODE || '654321'}\`, dial \`*185*9#\`)\n• **Cash on Delivery** or **WhatsApp Order**!`;
    } else if (matchedProducts.length > 0) {
      reply = `Here are matching products in stock at Taata Owen Supermarket right now — tap any card below to view or add to cart!`;
    } else {
      reply =
        'Welcome to **Taata Owen Supermarket**! Ask me to find any product (e.g., *"cooking oil"*, *"milk"*, *"diapers"*, *"kettle under 60000"*), track an order (`TOS-XXXX`), or ask about MTN/Airtel payments and delivery.';
    }
  }

  return res.json({
    ok: true,
    provider,
    reply,
    products: matchedProducts,
    whatsappUrl: `https://wa.me/${process.env.STORE_WHATSAPP || '256700000000'}?text=${encodeURIComponent(`Hello Taata Owen Supermarket! ${trimmed}`)}`,
  });
});

export default router;
