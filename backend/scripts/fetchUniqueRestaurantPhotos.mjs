import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import ImageKit from 'imagekit';
import { initFirebaseAdmin } from '../lib/firebaseAdmin.js';

dotenv.config();

const ROOT = 'C:\\Users\\MUHWANA DAVID\\.gemini\\antigravity\\scratch\\taata-owen-supermarket';
const LOCAL_IMG_DIR = path.join(ROOT, 'frontend', 'public', 'restaurant');
const ASSETS_DIR = path.join(ROOT, 'scripts', 'restaurant-assets');
const MENU_JSON = path.join(ROOT, 'frontend', 'src', 'data', 'restaurantMenu.json');
const BACKEND_JSON = path.join(ROOT, 'backend', 'data', 'products.json');

fs.mkdirSync(LOCAL_IMG_DIR, { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });

// Fetch real photo candidates from TheMealDB & TheCocktailDB (100% real photos, zero AI, zero duplicates)
async function mealSearch(term) {
  try {
    const r = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(term)}`);
    const d = await r.json();
    return (d?.meals || []).map((m) => ({ url: m.strMealThumb, name: m.strMeal }));
  } catch {
    return [];
  }
}

async function drinkSearch(term) {
  try {
    const r = await fetch(`https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(term)}`);
    const d = await r.json();
    return (d?.drinks || []).map((m) => ({ url: m.strDrinkThumb, name: m.strDrink }));
  } catch {
    return [];
  }
}

async function nonAlcDrinks() {
  try {
    const r = await fetch('https://www.thecocktaildb.com/api/json/v1/1/filter.php?a=Non_Alcoholic');
    const d = await r.json();
    return (d?.drinks || []).map((m) => ({ url: m.strDrinkThumb, name: m.strDrink }));
  } catch {
    return [];
  }
}

function pickUnique(pool, used, preferRegex = null) {
  if (preferRegex) {
    const hit = pool.find((x) => x.url && !used.has(x.url) && preferRegex.test(x.name));
    if (hit) {
      used.add(hit.url);
      return hit;
    }
  }
  const any = pool.find((x) => x.url && !used.has(x.url));
  if (any) {
    used.add(any.url);
    return any;
  }
  return null;
}

async function main() {
  const ik = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
  });

  // Load real pools in parallel
  const [
    chickenPool,
    burgerPool,
    pizzaPool,
    cakePool,
    wrapPool,
    ricePool,
    fryPool,
    flatbreadPool,
    drinkPool,
    coffeePool,
    samosaPool,
  ] = await Promise.all([
    mealSearch('chicken'),
    mealSearch('burger'),
    mealSearch('pizza'),
    mealSearch('cake'),
    mealSearch('shawarma'),
    mealSearch('biryani'),
    mealSearch('fries'),
    mealSearch('bread'),
    nonAlcDrinks(),
    drinkSearch('coffee'),
    mealSearch('pie'),
  ]);

  const chickenWingsPool = await mealSearch('wings');
  const chickenWrapPool = await mealSearch('fajita');
  const chocolatePool = await mealSearch('chocolate');
  const milkshakePool = await drinkSearch('shake');

  const usedUrls = new Set();

  // Map EVERY SINGLE menu item ID -> a DISTINCT, UNIQUE real photograph
  const assignments = [
    { id: 'rest-t1', pick: () => pickUnique([...chickenPool], usedUrls, /karaage|katsu|fried|roast/i) },
    { id: 'rest-t2', pick: () => pickUnique([...chickenPool], usedUrls, /teriyaki|basquaise|parmentier/i) },
    { id: 'rest-t3', pick: () => pickUnique([...chickenPool], usedUrls, /handi|alfredo|curry/i) },
    { id: 'rest-t4', pick: () => pickUnique([...chickenPool], usedUrls, /casserole|stew|pie/i) },
    { id: 'rest-t5', pick: () => pickUnique([...chickenPool], usedUrls, /chicken/i) },
    { id: 'rest-plain-burger', pick: () => pickUnique([...burgerPool, ...chickenPool], usedUrls, /burger/i) },
    { id: 'rest-kids-burger-combo', pick: () => pickUnique([...burgerPool, ...fryPool], usedUrls, /burger|fries/i) },
    { id: 'rest-chicken-burger-combo', pick: () => pickUnique([...burgerPool, ...chickenPool], usedUrls, /chicken|burger/i) },
    { id: 'rest-bbq-wings', pick: () => pickUnique([...chickenWingsPool, ...chickenPool], usedUrls, /wing|bbq|spicy/i) },
    { id: 'rest-plain-wrap', pick: () => pickUnique([...wrapPool, ...chickenWrapPool], usedUrls, /shawarma|fajita/i) },
    { id: 'rest-wrap-combo', pick: () => pickUnique([...chickenWrapPool, ...wrapPool], usedUrls, /fajita|wrap|shawarma/i) },
    { id: 'rest-premium-fries', pick: () => pickUnique([...fryPool, ...chickenPool], usedUrls, /fries|chip|potato/i) },
    { id: 'rest-pizza-medium', pick: () => pickUnique([...pizzaPool], usedUrls, /pizza/i) },
    { id: 'rest-pizza-large', pick: () => pickUnique([...pizzaPool], usedUrls, /pizza/i) },
    { id: 'rest-cake-slice', pick: () => pickUnique([...cakePool, ...chocolatePool], usedUrls, /red velvet|chocolate|gateau|cake/i) },
    { id: 'rest-milkshake', pick: () => pickUnique([...milkshakePool, ...drinkPool], usedUrls, /shake|milk|cream/i) },
    { id: 'rest-fresh-juice', pick: () => pickUnique([...drinkPool], usedUrls, /mango|orange|passion|fruit|smoothie/i) },
    { id: 'rest-coffee', pick: () => pickUnique([...coffeePool, ...drinkPool], usedUrls, /coffee|latte|espresso|iced/i) },
    { id: 'rest-sumbusa', pick: () => pickUnique([...samosaPool, ...flatbreadPool], usedUrls, /empanada|pasty|pie|samosa/i) },
    { id: 'rest-chapati', pick: () => pickUnique([...flatbreadPool, ...wrapPool], usedUrls, /flatbread|roti|naan|bread/i) },
    { id: 'rest-beef-pilau', pick: () => pickUnique([...ricePool, ...chickenPool], usedUrls, /biryani|pilaf|pilau|rice/i) },
  ];

  const menu = JSON.parse(fs.readFileSync(MENU_JSON, 'utf8'));
  const menuById = new Map(menu.map((m) => [m.id, m]));
  const nowIso = new Date().toISOString();
  const updatedMenu = [];

  for (const a of assignments) {
    const item = menuById.get(a.id);
    if (!item) continue;

    let chosen = a.pick();
    if (!chosen) chosen = pickUnique([...chickenPool, ...drinkPool, ...cakePool, ...flatbreadPool], usedUrls);

    if (chosen?.url) {
      try {
        const res = await fetch(chosen.url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const fileName = `${a.id}.jpg`;
        fs.writeFileSync(path.join(LOCAL_IMG_DIR, fileName), buf);
        fs.writeFileSync(path.join(ASSETS_DIR, fileName), buf);

        const up = await ik.upload({
          file: buf,
          fileName: `unique-${a.id}.jpg`,
          folder: '/taata-owen-restaurant',
          useUniqueFileName: true,
        });

        updatedMenu.push({
          ...item,
          isTopSelling: false, // STRICTLY remove restaurant items from Top Selling
          isFeatured: false,
          isNewArrival: false,
          imageUrl: up.url,
          imagekitFileId: up.fileId,
          localImage: `/restaurant/${fileName}`,
          photoSource: `real-unique:${chosen.name}`,
          updatedAt: nowIso,
        });
        console.log(`[UNIQUE] ${a.id} -> ${chosen.name} (${Math.round(buf.length / 1024)} KB)`);
      } catch (e) {
        console.warn(`[WARN] ${a.id}: ${e.message}`);
        updatedMenu.push({ ...item, isTopSelling: false, updatedAt: nowIso });
      }
    } else {
      updatedMenu.push({ ...item, isTopSelling: false, updatedAt: nowIso });
    }
  }

  fs.writeFileSync(MENU_JSON, JSON.stringify(updatedMenu, null, 2));
  const backendAll = JSON.parse(fs.readFileSync(BACKEND_JSON, 'utf8')).filter((p) => p.category !== 'restaurant');
  fs.writeFileSync(BACKEND_JSON, JSON.stringify([...updatedMenu, ...backendAll], null, 2));

  // Sync live Firestore
  const { db, isLiveFirebase } = await initFirebaseAdmin();
  if (isLiveFirebase) {
    for (const d of updatedMenu) {
      await db.collection('products').doc(d.id).set(
        {
          imageUrl: d.imageUrl,
          localImage: d.localImage,
          isTopSelling: false,
          photoSource: d.photoSource || 'real-unique',
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }
    console.log(`[Firestore] Updated all ${updatedMenu.length} restaurant items (unique photos + isTopSelling=false)!`);
  }
  console.log(`DONE! Total unique photo URLs used: ${usedUrls.size}/${assignments.length}`);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
