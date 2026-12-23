import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import ImageKit from 'imagekit';
import { initFirebaseAdmin } from '../lib/firebaseAdmin.js';

dotenv.config();

const SRC_DIR = 'C:\\Users\\MUHWANA DAVID\\Downloads\\restuarant';
const ROOT = 'C:\\Users\\MUHWANA DAVID\\.gemini\\antigravity\\scratch\\taata-owen-supermarket';
const PUBLIC_DIR = path.join(ROOT, 'frontend', 'public', 'restaurant');
const DIST_DIR = path.join(ROOT, 'frontend', 'dist', 'restaurant');
const ASSETS_DIR = path.join(ROOT, 'scripts', 'restaurant-assets');
const MENU_JSON = path.join(ROOT, 'frontend', 'src', 'data', 'restaurantMenu.json');
const BACKEND_JSON = path.join(ROOT, 'backend', 'data', 'products.json');

fs.mkdirSync(PUBLIC_DIR, { recursive: true });
fs.mkdirSync(DIST_DIR, { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });

// Exact mapping of Taata Owen Restaurant menu IDs -> user's own uploaded photos
const MAP = {
  'rest-t1': 'fried chicken recipe_.jpg',
  'rest-t2': 'fried chicken and Fries.jpg',
  'rest-t3': 'Eat or pas.jpg',
  'rest-t4': 'download (10).jpg',
  'rest-t5': 'a bow of joll of rice here.jpg',
  'rest-plain-burger': 'burger.jpg',
  'rest-kids-burger-combo': 'burger (2).jpg',
  'rest-chicken-burger-combo': 'burger (2).jpg',
  'rest-bbq-wings': 'fried chicken recipe_.jpg',
  'rest-plain-wrap': 'Home made Rolex.jpg',
  'rest-wrap-combo': 'Copy of chips (3).jpg',
  'rest-premium-fries': 'chips.jpg',
  'rest-pizza-medium': 'pizza2.jpg',
  'rest-pizza-large': 'Pizza.jpg',
  'rest-cake-slice': 'cake slice.jpg',
  'rest-milkshake': 'milkshake.jpg',
  'rest-fresh-juice': 'juice.jpg',
  'rest-coffee': 'download (9).jpg',
  'rest-sumbusa': 'Sambusas.jpg',
  'rest-chapati': 'chapati.jpg',
  'rest-beef-pilau': 'Trinidad Chicken Pelau Recipe.jpg',
};

async function main() {
  const ik = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
  });

  const uploadedCache = new Map(); // srcFile -> { url, fileId }
  const menu = JSON.parse(fs.readFileSync(MENU_JSON, 'utf8'));
  const nowIso = new Date().toISOString();
  const updatedMenu = [];

  for (const item of menu) {
    const srcFile = MAP[item.id];
    if (!srcFile) {
      updatedMenu.push(item);
      continue;
    }
    const srcAbs = path.join(SRC_DIR, srcFile);
    if (!fs.existsSync(srcAbs)) {
      console.warn(`[MISSING] ${srcAbs}`);
      updatedMenu.push(item);
      continue;
    }

    const buf = fs.readFileSync(srcAbs);
    const outName = `${item.id}.jpg`;
    fs.writeFileSync(path.join(PUBLIC_DIR, outName), buf);
    fs.writeFileSync(path.join(DIST_DIR, outName), buf);
    fs.writeFileSync(path.join(ASSETS_DIR, outName), buf);

    let media = uploadedCache.get(srcFile);
    if (!media) {
      const up = await ik.upload({
        file: buf,
        fileName: `owner-${item.id}.jpg`,
        folder: '/taata-owen-restaurant',
        useUniqueFileName: true,
      });
      media = { url: up.url, fileId: up.fileId };
      uploadedCache.set(srcFile, media);
    }

    updatedMenu.push({
      ...item,
      imageUrl: media.url,
      imagekitFileId: media.fileId,
      localImage: `/restaurant/${outName}`,
      photoSource: `owner-photo:${srcFile}`,
      updatedAt: nowIso,
    });
    console.log(`[OK] ${item.id} <- ${srcFile} (${Math.round(buf.length / 1024)} KB)`);
  }

  fs.writeFileSync(MENU_JSON, JSON.stringify(updatedMenu, null, 2));
  const backendAll = JSON.parse(fs.readFileSync(BACKEND_JSON, 'utf8')).filter(
    (p) => p.category !== 'restaurant'
  );
  fs.writeFileSync(BACKEND_JSON, JSON.stringify([...updatedMenu, ...backendAll], null, 2));

  const { db, isLiveFirebase } = await initFirebaseAdmin();
  if (isLiveFirebase) {
    for (const d of updatedMenu) {
      await db.collection('products').doc(d.id).set(
        {
          imageUrl: d.imageUrl,
          localImage: d.localImage,
          photoSource: d.photoSource,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }
    console.log(`[Firestore] Updated all ${updatedMenu.length} restaurant items with owner photos!`);
  }
  console.log(`DONE! Uploaded ${uploadedCache.size} unique owner photos to ImageKit.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
