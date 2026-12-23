export const API_BASE = import.meta.env.VITE_API_URL || '';

export const STORE_INFO = {
  name: 'Taata Owen Supermarket',
  shortName: 'Taata Owen',
  phone: import.meta.env.VITE_STORE_PHONE || '+256703427192',
  whatsapp: import.meta.env.VITE_STORE_WHATSAPP || '256703427192',
  location: 'Jinja & Busoga Region, Uganda',
  address: 'Main Street, Jinja City (Serving Busoga Region)',
  hours: 'Open Daily: 7:30 AM – 10:00 PM',
  mtnMerchantCode: import.meta.env.VITE_MTN_MERCHANT_CODE || '123456',
  airtelMerchantCode: import.meta.env.VITE_AIRTEL_MERCHANT_CODE || '654321',
  checkoutNotice:
    'At checkout, you pay ONLY for the products. Delivery fees are agreed with our support team via call/WhatsApp after order confirmation. In-store pickup is FREE.',
};

export const RESTAURANT_INFO = {
  name: 'Taata Owen Restaurant',
  address: 'Plot 77 Main Street, Jinja City',
  promoNote: 'Also featured on our Nizam Road promo flyer',
  hours: 'Open 24/7',
  phone: '+256 703 427 192',
  whatsapp: '256703427192',
  tagline: 'Your satisfaction is our priority',
  pizzaPromoTitle: 'Buy 1 Large Pizza, Get 1 Small Pizza FREE',
  pizzaPromoSubtitle: 'Every Tuesday & Friday — auto-added to your cart!',
  subcategories: [
    'All',
    'Combos (T1–T5)',
    'Burgers & Wraps',
    'Chicken & Fries',
    'Pizza & Cake',
    'Drinks & Snacks',
  ],
};

// Strictly approved categories (NO Gaming, NO China Mall, NO Phones & Tablets, NO Computing)
export const CATEGORIES = [
  { slug: 'restaurant', name: 'Restaurant', fullName: 'Taata Owen Restaurant', icon: 'UtensilsCrossed', color: 'from-red-500 to-orange-500' },
  { slug: 'supermarket-groceries', name: 'Supermarket', fullName: 'Supermarket / Groceries', icon: 'ShoppingBasket', color: 'from-amber-500 to-orange-600' },
  { slug: 'beverages-drinks', name: 'Beverages', fullName: 'Beverages & Drinks', icon: 'CupSoda', color: 'from-sky-500 to-blue-600' },
  { slug: 'fresh-bakery', name: 'Fresh & Bakery', fullName: 'Fresh & Bakery', icon: 'Croissant', color: 'from-emerald-500 to-green-600' },
  { slug: 'electronics', name: 'Electronics', fullName: 'Electronics', icon: 'Tv', color: 'from-slate-600 to-slate-800' },
  { slug: 'appliances', name: 'Appliances', fullName: 'Appliances', icon: 'Coffee', color: 'from-orange-500 to-red-500' },
  { slug: 'home-office', name: 'Home & Office', fullName: 'Home & Office', icon: 'Home', color: 'from-teal-500 to-cyan-600' },
  { slug: 'health-beauty', name: 'Health & Beauty', fullName: 'Health & Beauty', icon: 'Sparkles', color: 'from-pink-500 to-rose-600' },
  { slug: 'fashion', name: 'Fashion', fullName: 'Fashion', icon: 'Shirt', color: 'from-violet-500 to-purple-600' },
  { slug: 'baby-products', name: 'Baby Products', fullName: 'Baby Products', icon: 'Baby', color: 'from-sky-400 to-indigo-500' },
  { slug: 'household-cleaning', name: 'Household', fullName: 'Household & Cleaning', icon: 'SprayCan', color: 'from-lime-500 to-green-600' },
  { slug: 'official-brands-wholesale', name: 'Official Brands', fullName: 'Official Brands / Wholesale', icon: 'BadgeCheck', color: 'from-orange-600 to-amber-500' },
];

export const DEFAULT_BANNERS = [
  {
    id: 'banner-1',
    eyebrow: 'FLASH SALES • JINJA & BUSOGA REGION',
    title: 'Everyday Essentials, Unbeatable UGX Prices',
    subtitle: 'Stock up on cooking oil, sugar, rice, drinks & household supplies. Pay only for products at checkout — agree delivery fee after!',
    cta: 'Shop Flash Sales',
    link: '/category/supermarket-groceries',
    gradient: 'from-[#F68B1E] via-[#ea760e] to-[#c94e0c]',
    image: '/products/017eb34c-e17d-4fe9-a75e-415baad841f2.webp',
  },
  {
    id: 'banner-2',
    eyebrow: 'COLD DRINKS & DAIRY',
    title: 'Refresh Your Home & Office Daily',
    subtitle: 'Jesa milk, Rwenzori water, sodas, juices & hot beverages delivered fast by boda rider or free in-store pickup.',
    cta: 'Shop Beverages',
    link: '/category/beverages-drinks',
    gradient: 'from-[#0f4c81] via-[#1d4ed8] to-[#0284c7]',
    image: '',
  },
  {
    id: 'banner-3',
    eyebrow: 'BULK PACKS & WHOLESALE',
    title: 'Trusted Ugandan Brands, Bigger Savings',
    subtitle: 'Cartons & family packs from Mukwano, Bidco, Movit, Nivea, Colgate, Omo & more with instant MTN/Airtel payment.',
    cta: 'Explore Wholesale',
    link: '/category/official-brands-wholesale',
    gradient: 'from-[#00875A] via-[#166534] to-[#064e3b]',
    image: '',
  },
];

export const DEFAULT_COUPONS = [
  { code: 'OWEN5', type: 'percent', value: 5, minSpend: 30000, label: '5% off orders above UGX 30,000' },
  { code: 'WELCOME2000', type: 'fixed', value: 2000, minSpend: 20000, label: 'UGX 2,000 off your first basket' },
  { code: 'JINJA10', type: 'percent', value: 10, minSpend: 80000, label: '10% off bulk orders above UGX 80,000' },
];

export function formatUGX(amount) {
  return `UGX ${Math.round(Number(amount) || 0).toLocaleString('en-UG')}`;
}

export function buildWhatsappLink(text, phone = STORE_INFO.whatsapp) {
  const digits = String(phone).replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
