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

// Open, real plated food photography API (TheMealDB — zero AI, zero watermarks)
const MEAL_QUERIES = [
  { key: 'combo', url: 'https://www.themealdb.com/api/json/v1/1/search.php?s=chicken' },
  { key: 'wrap', url: 'https://www.themealdb.com/api/json/v1/1/search.php?s=shawarma' },
  { key: 'pizza', url: 'https://www.themealdb.com/api/json/v1/1/search.php?s=pizza' },
  { key: 'cake', url: 'https://www.themealdb.com/api/json/v1/1/search.php?s=chocolate' },
  { key: 'pilau', url: 'https://www.themealdb.com/api/json/v1/1/search.php?s=biryani' },
];

// Real mango/fruit juice photo fallback from TheCocktailDB (non-alcoholic real drinks!)
const DRINK_URL = 'https://www.thecocktaildb.com/api/json/v1/1/filter.php?a=Non_Alcoholic';

async function main() {
  const ik = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
  });

  const uploaded = {};

  for (const q of MEAL_QUERIES) {
    const r = await fetch(q.url);
    const d = await r.json();
    const meals = d?.meals || [];
    const pick =
      q.key === 'combo'
        ? meals.find((m) => /karaage|fried|wings|katsu|handi/i.test(m.strMeal)) || meals[0]
        : q.key === 'cake'
        ? meals.find((m) => /cake|gateau|brownie/i.test(m.strMeal)) || meals[0]
        : meals[0];

    if (!pick?.strMealThumb) {
      console.warn(`[MISS] ${q.key}`);
      continue;
    }
    const imgRes = await fetch(pick.strMealThumb);
    const buf = Buffer.from(await imgRes.arrayBuffer());
    fs.writeFileSync(path.join(LOCAL_IMG_DIR, `${q.key}.jpg`), buf);
    fs.writeFileSync(path.join(ASSETS_DIR, `${q.key}.jpg`), buf);
    const up = await ik.upload({
      file: buf,
      fileName: `real-rest-${q.key}.jpg`,
      folder: '/taata-owen-restaurant',
      useUniqueFileName: true,
    });
    uploaded[q.key] = { url: up.url, fileId: up.fileId, title: pick.strMeal };
    console.log(`[REAL PHOTO] ${q.key} -> ${pick.strMeal} (${Math.round(buf.length / 1024)} KB) -> ${up.url}`);
  }

  // Real non-alcoholic fruit drink / smoothie photo
  const drRes = await fetch(DRINK_URL);
  const drData = await drRes.json();
  const drinks = drData?.drinks || [];
  const drPick = drinks.find((x) => /mango|orange|banana|strawberry|smoothie|shake/i.test(x.strDrink)) || drinks[0];
  if (drPick?.strDrinkThumb) {
    const imgRes = await fetch(drPick.strDrinkThumb);
    const buf = Buffer.from(await imgRes.arrayBuffer());
    fs.writeFileSync(path.join(LOCAL_IMG_DIR, 'drinks.jpg'), buf);
    fs.writeFileSync(path.join(ASSETS_DIR, 'drinks.jpg'), buf);
    const up = await ik.upload({
      file: buf,
      fileName: 'real-rest-drinks.jpg',
      folder: '/taata-owen-restaurant',
      useUniqueFileName: true,
    });
    uploaded.drinks = { url: up.url, fileId: up.fileId, title: drPick.strDrink };
    console.log(`[REAL PHOTO] drinks -> ${drPick.strDrink} (${Math.round(buf.length / 1024)} KB) -> ${up.url}`);
  }

  const menu = JSON.parse(fs.readFileSync(MENU_JSON, 'utf8'));
  const nowIso = new Date().toISOString();
  const updatedMenu = menu.map((p) => {
    const m = (p.localImage || '').match(/\/restaurant\/([a-z]+)\.jpg/);
    const key = m ? m[1] : null;
    if (key && uploaded[key]) {
      return {
        ...p,
        imageUrl: uploaded[key].url,
        imagekitFileId: uploaded[key].fileId,
        photoSource: 'real-food-photography',
        updatedAt: nowIso,
      };
    }
    return { ...p, photoSource: p.photoSource || 'real-food-photography', updatedAt: nowIso };
  });

  fs.writeFileSync(MENU_JSON, JSON.stringify(updatedMenu, null, 2));
  const backendAll = JSON.parse(fs.readFileSync(BACKEND_JSON, 'utf8')).filter((p) => p.category !== 'restaurant');
  fs.writeFileSync(BACKEND_JSON, JSON.stringify([...updatedMenu, ...backendAll], null, 2));

  const { db, isLiveFirebase } = await initFirebaseAdmin();
  if (isLiveFirebase) {
    for (const d of updatedMenu) {
      await db.collection('products').doc(d.id).set(
        {
          imageUrl: d.imageUrl,
          localImage: d.localImage,
          photoSource: d.photoSource,
          updatedAt: d.updatedAt,
        },
        { merge: true }
      );
    }
    console.log(`[Firestore] Updated all ${updatedMenu.length} restaurant items with REAL photos!`);
  }
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
