import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

import { initFirebaseAdmin } from './lib/firebaseAdmin.js';
import { startExpiryWatcher } from './jobs/expiryWatcher.js';
import { createMomoCheckoutRouter } from './routes/momoCheckout.js';
import paymentsRouter from './routes/payments.js';
import chatRouter from './routes/chat.js';
import imagekitRouter from './routes/imagekit.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// Required on Render so express-rate-limit uses the real client IP
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: false }));
const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((s) => s.trim())
  : ['https://taataowensupermarket.web.app', 'https://taataowensupermarket.firebaseapp.com'];
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:')) {
        return cb(null, true);
      }
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Global basic rate limit
app.use(
  '/api/',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// Initialize Firebase Admin (or in-memory store for local dev)
const { db, auth: firebaseAuth, isLiveFirebase } = await initFirebaseAdmin();

// Load seed products for API fallback / AI RAG catalog search / server-side price calc
let seedProducts = [];
try {
  const raw = fs.readFileSync(path.join(__dirname, 'data', 'products.json'), 'utf8');
  seedProducts = JSON.parse(raw);
} catch {
  seedProducts = [];
}
app.locals.products = seedProducts;
app.locals.orders = new Map();
app.locals.db = db;

// UptimeRobot keep-alive health check
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'taata-owen-supermarket-api',
    firebaseConnected: isLiveFirebase,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    productsLoaded: seedProducts.length,
  });
});

app.get('/api/products', (req, res) => {
  const { category, q, limit = 60 } = req.query;
  let list = [...app.locals.products];
  if (category && category !== 'all') {
    list = list.filter((p) => p.category === category);
  }
  if (q) {
    const term = String(q).toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.brand.toLowerCase().includes(term) ||
        p.categoryName.toLowerCase().includes(term)
    );
  }
  res.json({ total: list.length, products: list.slice(0, Number(limit) || 60) });
});

app.get('/api/config/public', (_req, res) => {
  res.json({
    storeName: process.env.STORE_NAME || 'Taata Owen Supermarket',
    storePhone: process.env.STORE_PHONE || '+256703427192',
    storeWhatsapp: process.env.WHATSAPP_SUPPORT_NUMBER || process.env.STORE_WHATSAPP || '256703427192',
    storeLocation: process.env.STORE_LOCATION || 'Jinja & Busoga Region, Uganda',
    mtnMerchantCode: process.env.MTN_MERCHANT_CODE || '123456',
    airtelMerchantCode: process.env.AIRTEL_MERCHANT_CODE || '6543210',
    checkoutNotice:
      'At checkout you pay ONLY for the products. Delivery fees are agreed with our support team after order confirmation.',
  });
});

// MacroDroid SMS MoMoPay & Airtel Money Pay routes
app.use('/api', createMomoCheckoutRouter({ db, firebaseAuth, seedProducts }));

// Existing routes
app.use('/api/payments', paymentsRouter);
app.use('/api/chat', chatRouter);
app.use('/api/imagekit', imagekitRouter);

app.use((err, _req, res, _next) => {
  console.error('[API ERROR]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// Start Spark-tier ($0) expiry watcher (runs every 5 minutes)
startExpiryWatcher(db, 5 * 60 * 1000);

const PORT = Number(process.env.PORT) || 5000;
app.listen(PORT, () => {
  console.log(`Taata Owen Supermarket API listening on http://localhost:${PORT}`);
  console.log(`Health check ready at http://localhost:${PORT}/health`);
});
