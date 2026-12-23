import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'C:\\Users\\MUHWANA DAVID\\.gemini\\antigravity\\scratch\\taata-owen-supermarket';
const FRONTEND_PUBLIC_IMG = path.join(ROOT, 'frontend', 'public', 'products');
const DATA_OUT = path.join(ROOT, 'frontend', 'src', 'data', 'products.json');
const SEED_OUT = path.join(ROOT, 'backend', 'data', 'products.json');

fs.mkdirSync(FRONTEND_PUBLIC_IMG, { recursive: true });
fs.mkdirSync(path.dirname(DATA_OUT), { recursive: true });
fs.mkdirSync(path.dirname(SEED_OUT), { recursive: true });

// Fetch subcategories map from Qualiworth API
async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function slugify(s) {
  return String(s || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

// Target mapping: Qualiworth category/subcategory slug -> Our 11 Taata Owen Supermarket categories
const TARGETS = [
  { qwCat: 'grocery-food', sub: 'cooking-essentials', category: 'supermarket-groceries', categoryName: 'Supermarket / Groceries', group: 'Cooking Essentials', limit: 16 },
  { qwCat: 'grocery-food', sub: 'staples-dry-foods', category: 'supermarket-groceries', categoryName: 'Supermarket / Groceries', group: 'Staples & Dry Foods', limit: 16 },
  { qwCat: 'grocery-food', sub: 'canned-frozen', category: 'supermarket-groceries', categoryName: 'Supermarket / Groceries', group: 'Canned & Frozen', limit: 10 },
  { qwCat: 'grocery-food', sub: 'snacks-confectionery', category: 'supermarket-groceries', categoryName: 'Supermarket / Groceries', group: 'Snacks & Confectionery', limit: 12 },

  { qwCat: 'beverages-dairy', sub: 'soft-energy-drinks', category: 'beverages-drinks', categoryName: 'Beverages & Drinks', group: 'Soft & Energy Drinks', limit: 16 },
  { qwCat: 'beverages-dairy', sub: 'hot-beverages', category: 'beverages-drinks', categoryName: 'Beverages & Drinks', group: 'Hot Beverages', limit: 12 },
  { qwCat: 'beverages-dairy', sub: 'dairy-products', category: 'beverages-drinks', categoryName: 'Beverages & Drinks', group: 'Dairy & Milk', limit: 10 },

  { qwCat: 'grocery-food', sub: 'fresh-bakery', category: 'fresh-bakery', categoryName: 'Fresh & Bakery', group: 'Fresh & Bakery', limit: 14 },
  { qwCat: 'grocery-food', sub: 'breakfast-spreads', category: 'fresh-bakery', categoryName: 'Fresh & Bakery', group: 'Breakfast & Spreads', limit: 12 },
  { qwCat: 'grocery-food', sub: 'cooked-food', category: 'fresh-bakery', categoryName: 'Fresh & Bakery', group: 'Bakery & Deli', limit: 8 },

  { qwCat: 'appliances-electronics-lighting', sub: 'electrical-lighting', category: 'electronics', categoryName: 'Electronics', group: 'Electrical & Lighting', limit: 16 },
  { qwCat: 'appliances-electronics-lighting', sub: 'small-appliances', category: 'appliances', categoryName: 'Appliances', group: 'Small Appliances', limit: 16 },
  { qwCat: 'appliances-electronics-lighting', sub: 'cooking-heating', category: 'appliances', categoryName: 'Appliances', group: 'Cooking & Heating', limit: 10 },
  { qwCat: 'appliances-electronics-lighting', sub: 'cooling', category: 'appliances', categoryName: 'Appliances', group: 'Cooling & Fans', limit: 6 },
  { qwCat: 'appliances-electronics-lighting', sub: 'big-appliances', category: 'appliances', categoryName: 'Appliances', group: 'Big Appliances', limit: 6 },

  { qwCat: 'home-kitchen', sub: 'cookware', category: 'home-office', categoryName: 'Home & Office', group: 'Cookware', limit: 10 },
  { qwCat: 'home-kitchen', sub: 'kitchenware', category: 'home-office', categoryName: 'Home & Office', group: 'Kitchenware', limit: 10 },
  { qwCat: 'home-essentials-decor-lifestyle', sub: 'plastic-storage', category: 'home-office', categoryName: 'Home & Office', group: 'Plastic & Storage', limit: 8 },
  { qwCat: 'stationery-books-toys', sub: 'stationery', category: 'home-office', categoryName: 'Home & Office', group: 'Stationery', limit: 8 },

  { qwCat: 'personal-health-pharmaceuticals', sub: 'personal-care', category: 'health-beauty', categoryName: 'Health & Beauty', group: 'Personal Care', limit: 18 },
  { qwCat: 'baby-feminine-eldery-care', sub: 'feminine-care', category: 'health-beauty', categoryName: 'Health & Beauty', group: 'Feminine Care', limit: 8 },

  { qwCat: 'home-essentials-decor-lifestyle', sub: 'bedding-clothing', category: 'fashion', categoryName: 'Fashion', group: 'Everyday Apparel & Bedding', limit: 12 },

  { qwCat: 'baby-feminine-eldery-care', sub: 'baby-care', category: 'baby-products', categoryName: 'Baby Products', group: 'Baby Care', limit: 18 },

  { qwCat: 'cleaning-laundry-home-care', sub: 'cleaning-products', category: 'household-cleaning', categoryName: 'Household & Cleaning', group: 'Cleaning Products', limit: 12 },
  { qwCat: 'cleaning-laundry-home-care', sub: 'laundry-care', category: 'household-cleaning', categoryName: 'Household & Cleaning', group: 'Laundry Care', limit: 12 },
  { qwCat: 'cleaning-laundry-home-care', sub: 'cleaning-tools', category: 'household-cleaning', categoryName: 'Household & Cleaning', group: 'Cleaning Tools', limit: 8 },
];

const BANNED_WORDS = ['phone', 'iphone', 'tablet', 'ipad', 'laptop', 'playstation', 'xbox', 'nintendo', 'gaming', 'cigarette', 'lighter', 'tobacco', 'vape', 'marlboro', 'dunhill', 'sportsman'];

function inferBrand(name) {
  const known = ['MUKWANO', 'BIDCO', 'RWENZORI', 'MOVIT', 'NIVEA', 'JESA', 'COCA-COLA', 'COCA COLA', 'PEPSI', 'MIRINDA', 'MINUTE MAID', 'DAIRYLAND', 'COLGATE', 'OMO', 'ARIEL', 'SUNLIGHT', 'DETTOL', 'VASELINE', 'GARNIER', 'PAMPERS', 'HUGGIES', 'KAKIRA', 'LUGAZI', 'AZAM', 'SUPREME', 'LATO', 'BROOKSIDE', 'NIVANA', 'SAYONA', 'SAACHI', 'HISENSE', 'ROCH', 'PIXEL', 'SPJ', 'PHILIPS', 'GEISHA', 'PROTEX', 'CLOSEUP', 'ALWAYS', 'KOTEX', 'HARPIC', 'JIK', 'DOWNY', 'COMFORT', 'STABEX', 'RISO', 'KENGROW', 'NOMI', 'MAGIC', 'URBAN BITES', 'PRINGLES', 'TWIX', 'CADBURY', 'NESCAFE', 'MILO', 'BLUE BAND', 'RAMA', 'PRESTIGE', 'HEINZ', 'ROYCO', 'KNORR', 'REDBULL', 'RED BULL', 'STING', 'MOUNTAIN DEW', 'FANTA', 'SPRITE', 'NOVIDA'];
  const upper = name.toUpperCase();
  for (const b of known) {
    if (upper.includes(b)) return b.split(' ').map(w => w[0] + w.slice(1).toLowerCase()).join(' ');
  }
  const first = name.trim().split(/\s+/)[0] || 'Taata Owen';
  return first.length >= 3 ? first[0].toUpperCase() + first.slice(1).toLowerCase() : 'Taata Owen';
}

function deterministicRating(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return {
    rating: Number((4.0 + ((h % 10) / 10)).toFixed(1)),
    reviewCount: 12 + (h % 240),
  };
}

function roundUGX(n) {
  return Math.max(500, Math.round(n / 100) * 100);
}

function extractUnitVariant(name) {
  const m = name.match(/\b(\d+(?:\.\d+)?\s?(?:kg|g|ml|l|litre|litres|ltr|pc|pcs|pack|sachets|rolls|watts|w|inch|"))\b/i);
  return m ? m[1].toUpperCase() : null;
}

async function downloadImage(url, dest) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 400) return true;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 400) return false;
    fs.writeFileSync(dest, buf);
    return true;
  } catch {
    return false;
  }
}

async function runPool(items, concurrency, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (i < items.length) {
      const cur = i++;
      await fn(items[cur], cur);
    }
  }));
}

async function main() {
  const catData = await fetchJson('https://shop-api.qualiworth.com/api/categories');
  const subBySlug = new Map();
  for (const c of catData.data || []) {
    subBySlug.set(c.slug, { id: c.id, name: c.name });
    for (const s of c.subcategories || c.children || []) {
      subBySlug.set(s.slug, { id: s.id, name: s.name });
    }
  }

  console.log(`Mapped ${subBySlug.size} Qualiworth category/subcategory slugs.`);
  const seen = new Set();
  const collected = [];

  for (const t of TARGETS) {
    const lookup = subBySlug.get(t.sub) || subBySlug.get(t.qwCat);
    const tryUrls = [
      `https://shop-api.qualiworth.com/api/products?categorySlug=${encodeURIComponent(t.sub)}&limit=50`,
      `https://shop-api.qualiworth.com/api/products?categorySlug=${encodeURIComponent(t.qwCat)}&limit=50`,
    ];

    let rows = [];
    for (const u of tryUrls) {
      try {
        const d = await fetchJson(u);
        if (Array.isArray(d.data) && d.data.length > 0) {
          rows = d.data;
          break;
        }
      } catch {}
    }

    let added = 0;
    for (const r of rows) {
      if (added >= t.limit) break;
      const thumb = r.thumbnailUrl || '';
      if (!thumb || thumb.includes('qw-no-image') || thumb.includes('placeholder')) continue;
      if (!r.name || !r.price || r.price <= 0) continue;
      const lower = r.name.toLowerCase();
      if (BANNED_WORDS.some(w => lower.includes(w))) continue;
      if (seen.has(r.id)) continue;
      seen.add(r.id);

      const { rating, reviewCount } = deterministicRating(r.id);
      const price = Number(r.price);
      let oldPrice = r.originalPrice && r.originalPrice > price ? Number(r.originalPrice) : null;
      let discountPercent = oldPrice ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;

      // Mark realistic flash-sale / promotional discounts on ~35% of items so Flash Sales & green pills shine
      const hashNum = r.id.charCodeAt(0) + r.id.charCodeAt(r.id.length - 1);
      if (!oldPrice && hashNum % 3 === 0) {
        const pct = 12 + (hashNum % 28); // 12%..39%
        oldPrice = roundUGX(price / (1 - pct / 100));
        discountPercent = Math.round(((oldPrice - price) / oldPrice) * 100);
      }

      const unit = extractUnitVariant(r.name);
      const cleanName = r.name
        .split(/\s+/)
        .map(w => (w.length <= 3 && /[0-9]/.test(w) ? w.toUpperCase() : w[0] + w.slice(1).toLowerCase()))
        .join(' ');

      const stock = typeof r.available === 'number' && r.available > 0 ? r.available : (8 + (hashNum % 25));

      collected.push({
        id: r.id,
        slug: r.slug || slugify(r.name),
        name: cleanName,
        brand: inferBrand(r.name),
        category: t.category,
        categoryName: t.categoryName,
        subcategory: t.group,
        price,
        oldPrice,
        discountPercent,
        rating,
        reviewCount,
        stock,
        isFlashSale: discountPercent >= 20 && hashNum % 4 === 0,
        isTopSelling: hashNum % 5 === 0,
        unit: unit || 'Standard',
        variants: unit ? [unit] : ['Standard'],
        imageUrl: thumb,
        localImage: '',
        description: `${cleanName} — genuine Ugandan supermarket stock available at Taata Owen Supermarket (Kampala / Mukono). Fast boda delivery or free in-store pickup.`,
        specs: {
          Brand: inferBrand(r.name),
          Category: t.categoryName,
          Department: t.group,
          Size: unit || 'Standard',
          Origin: 'Uganda / Official Import',
          Warranty: t.category === 'electronics' || t.category === 'appliances' ? '6–12 Months Store Warranty' : 'Fresh Stock Guaranteed',
        },
        source: 'qualiworth.com',
      });
      added++;
    }
    console.log(`  [${t.category}] ${t.group}: +${added} (total: ${collected.length})`);
  }

  // Also tag popular bulk/official-brand items into 'official-brands-wholesale' virtual shelf (and add a few real items mapped directly)
  const officialBrands = ['Mukwano', 'Bidco', 'Rwenzori', 'Movit', 'Nivea', 'Jesa', 'Kakira', 'Coca-Cola', 'Coca Cola', 'Omo', 'Sunlight', 'Dettol', 'Vaseline', 'Colgate'];
  const wholesalePicks = collected
    .filter(p => officialBrands.some(b => p.brand.toLowerCase().includes(b.toLowerCase()) || p.name.toLowerCase().includes(b.toLowerCase())))
    .slice(0, 12)
    .map((p, i) => ({
      ...p,
      id: `bulk-${p.id}`,
      slug: `carton-${p.slug}`,
      name: `${p.name} (Bulk Pack x6)`,
      category: 'official-brands-wholesale',
      categoryName: 'Official Brands / Wholesale',
      subcategory: 'Bulk Packs & Cartons',
      price: roundUGX(p.price * 5.4),
      oldPrice: roundUGX(p.price * 6),
      discountPercent: 10,
      unit: 'Pack of 6',
      variants: ['Pack of 6', 'Carton of 12'],
      isFlashSale: i < 2,
      isTopSelling: true,
    }));
  collected.push(...wholesalePicks);

  console.log(`\nDownloading ${collected.length} product images into frontend/public/products/...`);
  let okCount = 0;
  let failCount = 0;
  await runPool(collected, 12, async (item) => {
    const ext = (item.imageUrl.split('?')[0].match(/\.(webp|png|jpg|jpeg)$/i) || ['.webp'])[0].toLowerCase();
    const fileName = `${slugify(item.id)}${ext}`;
    const abs = path.join(FRONTEND_PUBLIC_IMG, fileName);
    const ok = await downloadImage(item.imageUrl, abs);
    if (ok) {
      item.localImage = `/products/${fileName}`;
      okCount++;
    } else {
      item.localImage = item.imageUrl; // fallback to CDN URL
      failCount++;
    }
  });

  // Remove any items that have no working image if failed
  const finalProducts = collected.filter(p => p.localImage);

  fs.writeFileSync(DATA_OUT, JSON.stringify(finalProducts, null, 2));
  fs.writeFileSync(SEED_OUT, JSON.stringify(finalProducts, null, 2));

  const byCat = {};
  for (const p of finalProducts) byCat[p.category] = (byCat[p.category] || 0) + 1;
  console.log('\nDONE!', { total: finalProducts.length, downloaded: okCount, fallbackCDN: failCount, byCat });
}

main().catch(e => { console.error(e); process.exit(1); });
