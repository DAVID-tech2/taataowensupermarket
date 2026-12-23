import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import ImageKit from 'imagekit';
import { initFirebaseAdmin } from '../lib/firebaseAdmin.js';

dotenv.config();

const ROOT = 'C:\\Users\\MUHWANA DAVID\\.gemini\\antigravity\\scratch\\taata-owen-supermarket';
const LOCAL_IMG_DIR = path.join(ROOT, 'frontend', 'public', 'restaurant');
const ASSETS_DIR = path.join(ROOT, 'scripts', 'restaurant-assets');
const OUT_JSON = path.join(ROOT, 'frontend', 'src', 'data', 'restaurantMenu.json');

const IMAGE_FILES = ['combo', 'burger', 'wings', 'wrap', 'pizza', 'cake', 'drinks', 'pilau'];

// Exact Taata Owen Restaurant Menu (Plot 77 Main Street, Jinja City — Open 24/7)
const MENU = [
  // A. Confirmed Flyer / Menu Board Prices
  { id: 'rest-t1', name: 'T1 Combo (1 Pc Chicken, Chips, Sauce, 330ml Soda)', subcategory: 'Combos (T1–T5)', price: 15000, priceEstimated: false, unit: '1 Meal', variants: ['1 Meal'], imgKey: 'combo', isTopSelling: true, description: '1 piece crispy fried chicken, golden chips, signature sauce, and chilled 330ml soda.' },
  { id: 'rest-t2', name: 'T2 Combo (2 Pcs Chicken, Chips, Sauce, 330ml Soda)', subcategory: 'Combos (T1–T5)', price: 20000, priceEstimated: false, unit: '1 Meal', variants: ['1 Meal'], imgKey: 'combo', isTopSelling: true, description: '2 pieces crispy fried chicken, golden chips, signature sauce, and chilled 330ml soda.' },
  { id: 'rest-t3', name: 'T3 Combo (3 Pcs Chicken, Chips, Sauce, 330ml Soda)', subcategory: 'Combos (T1–T5)', price: 28000, priceEstimated: false, unit: '1 Meal', variants: ['1 Meal'], imgKey: 'combo', isTopSelling: true, description: '3 pieces crispy fried chicken, golden chips, signature sauce, and chilled 330ml soda.' },
  { id: 'rest-t4', name: 'T4 Combo (4 Pcs Chicken, Chips, Sauce, 330ml Soda)', subcategory: 'Combos (T1–T5)', price: 35000, priceEstimated: false, unit: 'Family Pack', variants: ['Family Pack'], imgKey: 'combo', isTopSelling: false, description: '4 pieces crispy fried chicken, golden chips, sauce, and chilled 330ml soda.' },
  { id: 'rest-t5', name: 'T5 Combo (5 Pcs Chicken, Chips, Sauce, 330ml Soda)', subcategory: 'Combos (T1–T5)', price: 45000, priceEstimated: false, unit: 'Sharing Pack', variants: ['Sharing Pack'], imgKey: 'combo', isTopSelling: false, description: '5 pieces crispy fried chicken, golden chips, sauce, and chilled 330ml soda.' },
  { id: 'rest-plain-burger', name: 'Plain Chicken Burger', subcategory: 'Burgers & Wraps', price: 20000, priceEstimated: false, unit: 'Single', variants: ['Single'], imgKey: 'burger', isTopSelling: true, description: 'Juicy crispy chicken fillet with lettuce, tomato, and house mayo in a toasted bun.' },
  { id: 'rest-kids-burger-combo', name: 'Kids Burger Combo', subcategory: 'Burgers & Wraps', price: 20000, priceEstimated: false, unit: 'Kids Meal', variants: ['Kids Meal'], imgKey: 'burger', isTopSelling: false, description: 'Kid-sized crispy chicken burger paired with golden fries and a chilled drink.' },
  { id: 'rest-chicken-burger-combo', name: 'Chicken Burger Combo', subcategory: 'Burgers & Wraps', price: 30000, priceEstimated: false, unit: 'Combo', variants: ['Combo'], imgKey: 'burger', isTopSelling: true, description: 'Signature chicken burger with melted cheese, golden fries, sauce, and chilled soda.' },
  { id: 'rest-bbq-wings', name: 'BBQ Chicken Wings', subcategory: 'Chicken & Fries', price: 27000, priceEstimated: false, unit: 'Plate', variants: ['Regular Plate'], imgKey: 'wings', isTopSelling: true, description: 'Tender glossy BBQ-glazed chicken wings served with creamy dipping sauce.' },
  { id: 'rest-plain-wrap', name: 'Plain Wrap', subcategory: 'Burgers & Wraps', price: 15000, priceEstimated: false, unit: 'Single', variants: ['Single'], imgKey: 'wrap', isTopSelling: false, description: 'Toasted tortilla wrapped with crispy chicken, fresh veggies, and herb sauce.' },
  { id: 'rest-wrap-combo', name: 'Wrap Combo', subcategory: 'Burgers & Wraps', price: 20000, priceEstimated: false, unit: 'Combo', variants: ['Combo'], imgKey: 'wrap', isTopSelling: true, description: 'Grilled crispy chicken wrap served with golden chips and dipping sauce.' },
  { id: 'rest-premium-fries', name: 'Premium Fries', subcategory: 'Chicken & Fries', price: 10000, priceEstimated: false, unit: 'Large Box', variants: ['Large Box'], imgKey: 'combo', isTopSelling: false, description: 'Crispy golden seasoned potato fries freshly cooked to order.' },

  // B. Unpriced Flyer Items (Ugandan Market Estimates — editable in /admin)
  { id: 'rest-pizza-medium', name: 'Pizza — Medium', subcategory: 'Pizza & Cake', price: 28000, priceEstimated: true, isPizzaLarge: false, unit: 'Medium', variants: ['Chicken', 'Beef', 'Margherita', 'Vegetable'], imgKey: 'pizza', isTopSelling: true, description: 'Freshly baked medium pizza with bubbling mozzarella and your choice of topping.' },
  { id: 'rest-pizza-large', name: 'Pizza — Large (Tue/Fri BOGO Promo)', subcategory: 'Pizza & Cake', price: 36000, priceEstimated: true, isPizzaLarge: true, unit: 'Large', variants: ['Chicken', 'Beef', 'Margherita', 'Vegetable'], imgKey: 'pizza', isTopSelling: true, description: 'Freshly baked large pizza. On Tuesdays & Fridays: Buy 1 Large Pizza, Get 1 Small Pizza FREE!' },
  { id: 'rest-cake-slice', name: 'Cake (Slice)', subcategory: 'Pizza & Cake', price: 10000, priceEstimated: true, unit: '1 Slice', variants: ['Red Velvet', 'Chocolate', 'Vanilla'], imgKey: 'cake', isTopSelling: false, description: 'Rich, moist bakery cake slice freshly cut every day.' },
  { id: 'rest-milkshake', name: 'Milkshake', subcategory: 'Drinks & Snacks', price: 13000, priceEstimated: true, unit: 'Tall Glass', variants: ['Vanilla', 'Strawberry', 'Chocolate'], imgKey: 'drinks', isTopSelling: false, description: 'Thick, creamy blended milkshake served ice cold.' },
  { id: 'rest-fresh-juice', name: 'Fresh Juice', subcategory: 'Drinks & Snacks', price: 8000, priceEstimated: true, unit: '500ml Cup', variants: ['Passion', 'Mango', 'Pineapple'], imgKey: 'drinks', isTopSelling: false, description: '100% freshly blended natural Ugandan fruit juice.' },
  { id: 'rest-coffee', name: 'Coffee', subcategory: 'Drinks & Snacks', price: 7000, priceEstimated: true, unit: 'Hot Cup', variants: ['Black Coffee', 'Cappuccino', 'Cafe Latte'], imgKey: 'cake', isTopSelling: false, description: 'Freshly brewed aromatic Ugandan coffee served hot 24/7.' },
  { id: 'rest-sumbusa', name: 'Sumbusa (Samosa) — Pair (2 pcs)', subcategory: 'Drinks & Snacks', price: 5000, priceEstimated: true, unit: '2 pcs', variants: ['Beef', 'Vegetable'], imgKey: 'pilau', isTopSelling: false, description: 'Crispy golden deep-fried samosas (2 pieces per order).' },
  { id: 'rest-chapati', name: 'Chapati', subcategory: 'Drinks & Snacks', price: 2000, priceEstimated: true, unit: '1 pc', variants: ['1 pc', 'Pack of 3'], imgKey: 'pilau', isTopSelling: false, description: 'Soft layered pan-fried chapati made fresh.' },
  { id: 'rest-beef-pilau', name: 'Beef Pilau', subcategory: 'Chicken & Fries', price: 14000, priceEstimated: true, unit: '1 Plate', variants: ['Beef Pilau', 'Plain Pilau', 'Chicken Pilau'], imgKey: 'pilau', isTopSelling: true, description: 'Fragrant East African spiced rice cooked with tender beef and whole spices.' },
];

async function main() {
  const ikConfigured = Boolean(
    process.env.IMAGEKIT_PUBLIC_KEY &&
      process.env.IMAGEKIT_PRIVATE_KEY &&
      process.env.IMAGEKIT_URL_ENDPOINT
  );
  const ik = ikConfigured
    ? new ImageKit({
        publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
        privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
        urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
      })
    : null;

  const uploadedMap = {};
  for (const key of IMAGE_FILES) {
    const localAbs = path.join(LOCAL_IMG_DIR, `${key}.jpg`);
    if (!fs.existsSync(localAbs)) continue;
    fs.copyFileSync(localAbs, path.join(ASSETS_DIR, `${key}.jpg`));

    if (ik) {
      try {
        const res = await ik.upload({
          file: fs.readFileSync(localAbs),
          fileName: `taata-owen-rest-${key}.jpg`,
          folder: '/taata-owen-restaurant',
          useUniqueFileName: true,
        });
        uploadedMap[key] = { url: res.url, fileId: res.fileId };
        console.log(`[ImageKit] Uploaded ${key} -> ${res.url}`);
      } catch (e) {
        console.warn(`[ImageKit] Upload skipped for ${key}:`, e.message);
        uploadedMap[key] = { url: `/restaurant/${key}.jpg`, fileId: null };
      }
    } else {
      uploadedMap[key] = { url: `/restaurant/${key}.jpg`, fileId: null };
    }
  }

  const nowIso = new Date().toISOString();
  const docs = MENU.map((item) => {
    const media = uploadedMap[item.imgKey] || { url: `/restaurant/${item.imgKey}.jpg`, fileId: null };
    return {
      id: item.id,
      slug: item.id,
      name: item.name,
      brand: 'Taata Owen Restaurant',
      category: 'restaurant',
      categoryName: 'Restaurant',
      subcategory: item.subcategory,
      isRestaurant: true,
      isPizzaLarge: Boolean(item.isPizzaLarge),
      priceEstimated: Boolean(item.priceEstimated),
      price: item.price,
      oldPrice: null,
      discountPercent: 0,
      rating: 4.8,
      reviewCount: 48,
      stock: 99,
      isFlashSale: false,
      isTopSelling: item.isTopSelling,
      isActive: true,
      unit: item.unit,
      variants: item.variants,
      imageUrl: media.url,
      localImage: `/restaurant/${item.imgKey}.jpg`,
      imagekitFileId: media.fileId,
      description: item.description,
      specs: {
        Kitchen: 'Taata Owen Restaurant (Open 24/7)',
        Location: 'Plot 77 Main Street, Jinja City',
        Category: item.subcategory,
        'Price Status': item.priceEstimated ? 'Market Estimate (editable in Admin)' : 'Confirmed Menu Price',
        Order: '+256 703 427 192',
      },
      source: 'taata-owen-restaurant',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // Save JSON for instant frontend rendering
  fs.writeFileSync(OUT_JSON, JSON.stringify(docs, null, 2));
  console.log(`Saved ${docs.length} restaurant menu items to ${OUT_JSON}`);

  // Seed live Firestore `products` collection
  const { db, isLiveFirebase } = await initFirebaseAdmin();
  if (isLiveFirebase) {
    for (const d of docs) {
      const firestoreDoc = { ...d };
      delete firestoreDoc.imagekitFileId;
      delete firestoreDoc.isRestaurant;
      delete firestoreDoc.isPizzaLarge;
      delete firestoreDoc.priceEstimated;
      await db.collection('products').doc(d.id).set(firestoreDoc, { merge: true });
    }
    console.log(`[Firestore] Seeded ${docs.length} restaurant items into live products collection!`);
  } else {
    console.log('[Firestore] Not live — JSON saved locally.');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
