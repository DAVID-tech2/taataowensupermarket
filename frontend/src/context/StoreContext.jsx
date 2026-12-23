import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import seedProducts from '../data/products.json';
import restaurantMenu from '../data/restaurantMenu.json';
import { DEFAULT_BANNERS, DEFAULT_COUPONS, STORE_INFO } from '../lib/constants';
import { auth, db, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';

const StoreContext = createContext(null);

function loadLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }) {
  // Catalog (editable from Admin Dashboard) — merges Supermarket + Restaurant items cleanly
  const [products, setProducts] = useState(() => {
    const saved = loadLS('tos_products', seedProducts);
    const nonRest = Array.isArray(saved)
      ? saved.filter((p) => p.category !== 'restaurant' && !p.isRestaurant)
      : seedProducts;
    // Always merge latest restaurantMenu (unique real photos, isTopSelling=false) while keeping admin flag edits
    const savedRestMap = new Map(
      (Array.isArray(saved) ? saved : [])
        .filter((p) => p.category === 'restaurant' || p.isRestaurant)
        .map((p) => [p.id, p])
    );
    const mergedRest = restaurantMenu.map((item) => {
      const prev = savedRestMap.get(item.id);
      if (!prev) return item;
      return {
        ...item,
        price: prev.price ?? item.price,
        stock: prev.stock ?? item.stock,
        isFeatured: prev.isFeatured ?? item.isFeatured ?? false,
        isTopSelling: prev.isTopSelling === true && prev.photoSource === item.photoSource ? true : false,
        isNewArrival: prev.isNewArrival ?? item.isNewArrival ?? false,
      };
    });
    return [...mergedRest, ...nonRest];
  });
  // Tue/Fri Pizza Promo control: 'auto' (Tue=2, Fri=5), 'on' (force active), 'off' (force off)
  const [pizzaPromoMode, setPizzaPromoMode] = useState(() => loadLS('tos_pizza_promo_mode', 'auto'));
  const isPizzaPromoActive = useMemo(() => {
    if (pizzaPromoMode === 'on') return true;
    if (pizzaPromoMode === 'off') return false;
    const day = new Date().getDay(); // 2 = Tuesday, 5 = Friday
    return day === 2 || day === 5;
  }, [pizzaPromoMode]);
  const [banners, setBanners] = useState(() => {
    const saved = loadLS('tos_banners', DEFAULT_BANNERS);
    return Array.isArray(saved) && saved.some((b) => /kampala|mukono/i.test(b.eyebrow || ''))
      ? DEFAULT_BANNERS
      : saved;
  });
  const [coupons, setCoupons] = useState(() => {
    const saved = loadLS('tos_coupons', DEFAULT_COUPONS);
    return Array.isArray(saved) && saved.some((c) => c.code === 'MUKONO10')
      ? DEFAULT_COUPONS
      : saved;
  });
  const [settings, setSettings] = useState(() => {
    const saved = loadLS('tos_settings', STORE_INFO);
    return {
      ...STORE_INFO,
      ...saved,
      location: saved?.location && !/kampala|mukono/i.test(saved.location) ? saved.location : STORE_INFO.location,
      address: saved?.address && !/kampala|mukono/i.test(saved.address) ? saved.address : STORE_INFO.address,
      phone: saved?.phone && saved.phone !== '+256700000000' ? saved.phone : STORE_INFO.phone,
      whatsapp: saved?.whatsapp && saved.whatsapp !== '256700000000' ? saved.whatsapp : STORE_INFO.whatsapp,
      mtnMerchantCode:
        saved?.mtnMerchantCode && saved.mtnMerchantCode !== '123456'
          ? saved.mtnMerchantCode
          : STORE_INFO.mtnMerchantCode,
      airtelMerchantCode:
        saved?.airtelMerchantCode && saved.airtelMerchantCode !== '654321'
          ? saved.airtelMerchantCode
          : STORE_INFO.airtelMerchantCode,
    };
  });
  const [flashSaleEndsAt, setFlashSaleEndsAt] = useState(() => {
    const saved = loadLS('tos_flash_end', null);
    if (saved && saved > Date.now()) return saved;
    return Date.now() + 1000 * 60 * 60 * 7 + 1000 * 60 * 42; // 7h 42m default countdown
  });

  // Shopping state
  const [cart, setCart] = useState(() => loadLS('tos_cart', []));
  const [wishlist, setWishlist] = useState(() => loadLS('tos_wishlist', []));
  const [orders, setOrders] = useState(() => loadLS('tos_orders', []));
  const [reviews, setReviews] = useState(() => loadLS('tos_reviews', {}));
  const [addresses, setAddresses] = useState(() => loadLS('tos_addresses', []));
  const [cartOpen, setCartOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(() => loadLS('tos_coupon', null));
  const [toast, setToast] = useState(null);

  // Auth state — strictly Firebase Authentication
  const [user, setUser] = useState(null);

  // Persist to localStorage
  useEffect(() => localStorage.setItem('tos_products', JSON.stringify(products)), [products]);
  useEffect(() => localStorage.setItem('tos_pizza_promo_mode', JSON.stringify(pizzaPromoMode)), [pizzaPromoMode]);
  useEffect(() => localStorage.setItem('tos_banners', JSON.stringify(banners)), [banners]);
  useEffect(() => localStorage.setItem('tos_coupons', JSON.stringify(coupons)), [coupons]);
  useEffect(() => localStorage.setItem('tos_settings', JSON.stringify(settings)), [settings]);
  useEffect(() => localStorage.setItem('tos_flash_end', JSON.stringify(flashSaleEndsAt)), [flashSaleEndsAt]);
  useEffect(() => localStorage.setItem('tos_cart', JSON.stringify(cart)), [cart]);
  useEffect(() => localStorage.setItem('tos_wishlist', JSON.stringify(wishlist)), [wishlist]);
  useEffect(() => localStorage.setItem('tos_orders', JSON.stringify(orders)), [orders]);
  useEffect(() => localStorage.setItem('tos_reviews', JSON.stringify(reviews)), [reviews]);
  useEffect(() => localStorage.setItem('tos_addresses', JSON.stringify(addresses)), [addresses]);
  useEffect(() => localStorage.setItem('tos_coupon', JSON.stringify(appliedCoupon)), [appliedCoupon]);

  // Listen to Firebase Auth if configured
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        return;
      }
      let hasAdminClaim = false;
      try {
        const tokenResult = await fbUser.getIdTokenResult();
        hasAdminClaim = tokenResult.claims?.admin === true;
      } catch {}
      let role = hasAdminClaim ? 'admin' : 'customer';
      if (!hasAdminClaim) {
        try {
          const snap = await getDoc(doc(db, 'users', fbUser.uid));
          if (snap.exists() && snap.data().role === 'admin') role = 'admin';
        } catch {}
      }
      setUser({
        uid: fbUser.uid,
        email: fbUser.email,
        name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Customer',
        role,
        hasAdminClaim,
      });
    });
    return () => unsub();
  }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 2700 ? null : prev));
    }, 2800);
  };

  // Cart actions (includes Tue/Fri Large Pizza BOGO auto-add rule)
  const addToCart = (product, qty = 1, variant = null) => {
    const selectedVariant = variant || product.unit || 'Standard';
    const isLargePizza =
      Boolean(product.isPizzaLarge) ||
      (product.category === 'restaurant' && /pizza/i.test(product.name) && /large/i.test(product.name));

    setCart((prev) => {
      let next = [...prev];
      const idx = next.findIndex((i) => i.id === product.id && i.variant === selectedVariant);
      if (idx >= 0) {
        next[idx] = { ...next[idx], qty: Math.min(99, next[idx].qty + qty) };
      } else {
        next.push({
          id: product.id,
          name: product.name,
          brand: product.brand,
          price: product.price,
          oldPrice: product.oldPrice,
          image: product.localImage || product.imageUrl,
          variant: selectedVariant,
          category: product.category,
          isRestaurant: Boolean(product.isRestaurant || product.category === 'restaurant'),
          qty,
        });
      }

      // Auto-add zero-cost Free Small Pizza on Tuesday/Friday (or when forced ON in /admin)
      if (isLargePizza && isPizzaPromoActive) {
        const promoId = 'promo-free-small-pizza';
        const pIdx = next.findIndex((i) => i.id === promoId);
        if (pIdx >= 0) {
          next[pIdx] = { ...next[pIdx], qty: Math.min(99, next[pIdx].qty + qty) };
        } else {
          next.push({
            id: promoId,
            name: 'Free Small Pizza (Tue/Fri Promo)',
            brand: 'Taata Owen Restaurant',
            price: 0,
            oldPrice: 20000,
            image: '/restaurant/pizza.jpg',
            variant: 'Promo Gift',
            category: 'restaurant',
            isRestaurant: true,
            isPromoGift: true,
            qty,
          });
        }
      }
      return next;
    });
    showToast(
      isLargePizza && isPizzaPromoActive
        ? 'Large Pizza added + FREE Small Pizza (Tue/Fri Promo)!'
        : `Added "${product.name.slice(0, 28)}..." to cart`
    );
  };

  const updateCartQty = (id, variant, qty) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((i) => !(i.id === id && i.variant === variant));
      return prev.map((i) => (i.id === id && i.variant === variant ? { ...i, qty: Math.min(99, qty) } : i));
    });
  };

  const removeFromCart = (id, variant) => {
    setCart((prev) => prev.filter((i) => !(i.id === id && i.variant === variant)));
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);
  const productsSubtotal = useMemo(() => cart.reduce((s, i) => s + i.price * i.qty, 0), [cart]);

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (productsSubtotal < (appliedCoupon.minSpend || 0)) return 0;
    if (appliedCoupon.type === 'percent') return Math.round((productsSubtotal * appliedCoupon.value) / 100);
    return Math.min(productsSubtotal, Number(appliedCoupon.value) || 0);
  }, [appliedCoupon, productsSubtotal]);

  // PRODUCTS ONLY PAYABLE NOW (Delivery fee agreed with support after order!)
  const payableNowTotal = Math.max(0, productsSubtotal - discountAmount);

  const applyCoupon = (code) => {
    const clean = String(code || '').trim().toUpperCase();
    const found = coupons.find((c) => c.code.toUpperCase() === clean);
    if (!found) {
      showToast('Invalid promo code', 'error');
      return false;
    }
    if (productsSubtotal < (found.minSpend || 0)) {
      showToast(`Min spend for ${found.code} is UGX ${found.minSpend.toLocaleString()}`, 'error');
      return false;
    }
    setAppliedCoupon(found);
    showToast(`Promo code ${found.code} applied!`);
    return true;
  };

  // Wishlist
  const toggleWishlist = (productId) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      showToast(exists ? 'Removed from saved items' : 'Saved to wishlist');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  // Reviews
  const addReview = (productId, { rating, comment, author }) => {
    const entry = {
      id: `rev-${Date.now()}`,
      rating: Number(rating) || 5,
      comment: String(comment || '').trim(),
      author: author || user?.name || 'Verified Shopper',
      approved: true,
      createdAt: new Date().toISOString(),
    };
    setReviews((prev) => ({
      ...prev,
      [productId]: [entry, ...(prev[productId] || [])],
    }));
    showToast('Thank you! Review posted.');
  };

  // Orders
  const createOrder = (orderData) => {
    const orderRef = `TOS-${Math.floor(1000 + Math.random() * 9000)}`;
    const newOrder = {
      orderRef,
      userId: user?.uid || null,
      customerName: orderData.customerName,
      customerPhone: orderData.customerPhone,
      deliveryMethod: orderData.deliveryMethod, // 'delivery' | 'pickup'
      address: orderData.address || null,
      items: orderData.items,
      productsSubtotal: orderData.productsSubtotal,
      discountAmount: orderData.discountAmount || 0,
      amountPayable: orderData.amountPayable, // strictly products-only
      paymentMethod: orderData.paymentMethod,
      paymentStatus: orderData.paymentMethod === 'COD' ? 'COD_PENDING' : 'PENDING',
      transactionId: orderData.transactionId || '',
      deliveryFee: null,
      deliveryFeeAgreed: false,
      riderName: '',
      riderPhone: '',
      status: 'Order Placed',
      createdAt: new Date().toISOString(),
    };
    setOrders((prev) => [newOrder, ...prev]);
    return newOrder;
  };

  const updateOrder = (orderRef, patch) => {
    setOrders((prev) => prev.map((o) => (o.orderRef === orderRef ? { ...o, ...patch } : o)));
  };

  // Auth helpers — strictly production Firebase Authentication (no demo fallback)
  const login = async (email, password) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    await signInWithEmailAndPassword(auth, email, password);
    showToast('Signed in successfully!');
  };

  const register = async (name, email, password) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    try {
      await setDoc(doc(db, 'users', cred.user.uid), {
        name,
        email,
        role: 'customer',
        createdAt: new Date().toISOString(),
      });
    } catch {}
    showToast('Account created!');
  };

  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      throw new Error('Google Sign-In is not configured.');
    }
    await signInWithPopup(auth, googleProvider);
    showToast('Signed in with Google!');
  };

  const logout = async () => {
    if (isFirebaseConfigured && auth) await signOut(auth);
    setUser(null);
    setOrders([]);
    setAddresses([]);
    setWishlist([]);
    localStorage.removeItem('tos_orders');
    localStorage.removeItem('tos_addresses');
    localStorage.removeItem('tos_wishlist');
    showToast('Signed out');
  };

  // Live real-time sync from Cloud Firestore `products` so EVERY phone/browser sees Admin edits immediately
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const unsub = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        if (snap.empty) return;
        const remoteMap = new Map();
        snap.forEach((docSnap) => {
          remoteMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() });
        });

        setProducts((prev) => {
          const base = [...restaurantMenu, ...seedProducts];
          const byId = new Map(base.map((p) => [p.id, p]));
          // Apply any previous local state first for smooth transition
          for (const p of prev) {
            if (!byId.has(p.id)) byId.set(p.id, p);
          }
          // Firestore ALWAYS wins for every doc stored remotely
          for (const [id, remote] of remoteMap.entries()) {
            const existing = byId.get(id) || {};
            if (remote.isActive === false) {
              byId.delete(id);
            } else {
              byId.set(id, { ...existing, ...remote, id });
            }
          }
          return Array.from(byId.values());
        });
      },
      (err) => {
        console.warn('[Firestore products listener]', err.message);
      }
    );
    return () => unsub();
  }, []);

  // Live real-time sync for Hero Banners from Cloud Firestore
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const unsub = onSnapshot(
      collection(db, 'banners'),
      (snap) => {
        if (snap.empty) return;
        const remote = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((b) => b.isActive !== false)
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
        if (remote.length > 0) setBanners(remote);
      },
      (err) => console.warn('[Firestore banners listener]', err.message)
    );
    return () => unsub();
  }, []);

  const saveBanner = async (banner) => {
    const id = banner.id || `banner-${Date.now()}`;
    const clean = {
      id,
      eyebrow: String(banner.eyebrow || '').slice(0, 80),
      title: String(banner.title || 'Taata Owen Supermarket').slice(0, 150),
      subtitle: String(banner.subtitle || '').slice(0, 300),
      cta: String(banner.cta || 'Shop Now').slice(0, 60),
      link: String(banner.link || '/search').slice(0, 200),
      gradient: banner.gradient || 'from-[#F68B1E] via-[#ea760e] to-[#c94e0c]',
      image: banner.image || '',
      imageUrl: banner.image || 'https://taataowensupermarket.web.app/logo.jpg',
      order: Number(banner.order) || 1,
      isActive: true,
      updatedAt: new Date().toISOString(),
    };
    setBanners((prev) => {
      const exists = prev.some((b) => b.id === id);
      return exists ? prev.map((b) => (b.id === id ? clean : b)) : [...prev, clean];
    });
    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'banners', id), {
          id,
          title: clean.title,
          subtitle: clean.subtitle,
          imageUrl: clean.imageUrl,
          linkUrl: clean.link,
          ctaText: clean.cta,
          badge: clean.eyebrow,
          order: clean.order,
          isActive: true,
          updatedAt: clean.updatedAt,
        }, { merge: true });
        showToast('Banner saved live (all devices updated)!');
      } catch (err) {
        showToast(`Banner sync failed: ${err.message}`, 'error');
      }
    } else {
      showToast('Banner saved!');
    }
  };

  const deleteBanner = async (id) => {
    setBanners((prev) => prev.filter((b) => b.id !== id));
    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'banners', id), { isActive: false, updatedAt: new Date().toISOString() }, { merge: true });
        showToast('Banner removed globally!');
      } catch (err) {
        showToast(`Banner delete error: ${err.message}`, 'error');
      }
    }
  };

  // Admin catalog helpers — persist straight to Cloud Firestore so ALL devices update live
  const upsertProduct = async (prod) => {
    const id = prod.id || `prod-${Date.now()}`;
    const fullProd = {
      ...prod,
      id,
      name: String(prod.name || 'Unnamed Product').slice(0, 200),
      category: String(prod.category || 'supermarket-groceries'),
      price: Number(prod.price) || 0,
      oldPrice: prod.oldPrice ? Number(prod.oldPrice) : null,
      stock: Number(prod.stock) || 0,
      isActive: prod.isActive !== false,
      updatedAt: new Date().toISOString(),
    };
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === id);
      if (exists) return prev.map((p) => (p.id === id ? { ...p, ...fullProd } : p));
      return [fullProd, ...prev];
    });
    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'products', id), {
          id,
          name: fullProd.name,
          brand: fullProd.brand || 'Taata Owen',
          category: fullProd.category,
          categoryName: fullProd.categoryName || '',
          subcategory: fullProd.subcategory || '',
          price: fullProd.price,
          oldPrice: fullProd.oldPrice,
          discountPercent: fullProd.discountPercent || 0,
          stock: fullProd.stock,
          unit: fullProd.unit || 'Standard',
          isFlashSale: Boolean(fullProd.isFlashSale),
          isTopSelling: Boolean(fullProd.isTopSelling),
          isFeatured: Boolean(fullProd.isFeatured),
          isNewArrival: Boolean(fullProd.isNewArrival),
          isActive: true,
          imageUrl: fullProd.imageUrl || fullProd.localImage || '/logo.jpg',
          localImage: fullProd.localImage || fullProd.imageUrl || '/logo.jpg',
          updatedAt: fullProd.updatedAt,
        }, { merge: true });
        showToast('Product saved globally (all devices updated)!');
      } catch (err) {
        showToast(`Saved locally only — Firestore error: ${err.message}`, 'error');
      }
    } else {
      showToast('Product saved!');
    }
  };

  const deleteProduct = async (id) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'products', id), { isActive: false, updatedAt: new Date().toISOString() }, { merge: true });
        showToast('Product removed globally!');
      } catch (err) {
        showToast(`Delete sync error: ${err.message}`, 'error');
      }
    } else {
      showToast('Product deleted');
    }
  };

  const toggleProductFlag = async (id, flag) => {
    const current = products.find((p) => p.id === id);
    if (!current) return;
    const nextVal = !current[flag];
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [flag]: nextVal } : p))
    );
    if (isFirebaseConfigured && db) {
      try {
        await setDoc(
          doc(db, 'products', id),
          {
            name: String(current.name || 'Product').slice(0, 200),
            category: String(current.category || 'supermarket-groceries'),
            price: Number(current.price) || 0,
            [flag]: nextVal,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        showToast('Saved live! Every phone & browser will see this update.');
      } catch (err) {
        showToast(`Sync failed: ${err.message}`, 'error');
      }
    } else {
      showToast('Product visibility updated!');
    }
  };

  const value = {
    products,
    setProducts,
    pizzaPromoMode,
    setPizzaPromoMode,
    isPizzaPromoActive,
    banners,
    setBanners,
    saveBanner,
    deleteBanner,
    coupons,
    setCoupons,
    settings,
    setSettings,
    flashSaleEndsAt,
    setFlashSaleEndsAt,
    cart,
    cartCount,
    cartOpen,
    setCartOpen,
    productsSubtotal,
    discountAmount,
    payableNowTotal,
    appliedCoupon,
    setAppliedCoupon,
    applyCoupon,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    wishlist,
    toggleWishlist,
    orders,
    createOrder,
    updateOrder,
    reviews,
    addReview,
    addresses,
    setAddresses,
    user,
    login,
    register,
    loginWithGoogle,
    logout,
    upsertProduct,
    deleteProduct,
    toggleProductFlag,
    toast,
    showToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
