let dbInstance = null;
let authInstance = null;
let isLiveFirebase = false;

/**
 * Initializes Firebase Admin from either:
 *  - FIREBASE_SERVICE_ACCOUNT_JSON (full JSON string, recommended on Render)
 *  - or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 */
export async function initFirebaseAdmin() {
  if (dbInstance) return { db: dbInstance, auth: authInstance, isLiveFirebase };

  try {
    const hasEnv =
      Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON) ||
      Boolean(
        process.env.FIREBASE_PROJECT_ID &&
          process.env.FIREBASE_CLIENT_EMAIL &&
          process.env.FIREBASE_PRIVATE_KEY
      );

    if (hasEnv) {
      const { default: admin } = await import('firebase-admin');
      let credential = null;

      if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
        if (parsed.private_key) {
          parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
        }
        credential = admin.credential.cert(parsed);
      } else {
        credential = admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        });
      }

      if (!admin.apps.length) {
        admin.initializeApp({ credential });
      }
      dbInstance = admin.firestore();
      authInstance = admin.auth();
      isLiveFirebase = true;
      console.log('[Firebase Admin] Connected to live Firestore.');
      return { db: dbInstance, auth: authInstance, isLiveFirebase };
    }
  } catch (err) {
    console.warn('[Firebase Admin] Initialization skipped:', err.message);
  }

  dbInstance = createInMemoryFirestore();
  authInstance = null;
  isLiveFirebase = false;
  console.log('[Firebase Admin] Running with in-memory store (set FIREBASE_SERVICE_ACCOUNT_JSON for live Firestore).');
  return { db: dbInstance, auth: authInstance, isLiveFirebase };
}

/**
 * Lightweight Firestore-compatible in-memory adapter for local dev & unit tests.
 * Supports: collection().doc(), get(), set(), update(), where().get(), runTransaction().
 */
export function createInMemoryFirestore() {
  const store = new Map(); // path -> cloned object

  const clone = (val) => (val === undefined ? undefined : JSON.parse(JSON.stringify(val)));
  const getPath = (col, id) => `${col}/${id}`;

  function makeDocRef(col, id) {
    const fullPath = getPath(col, id);
    return {
      id,
      path: fullPath,
      _col: col,
      async get() {
        const data = store.get(fullPath);
        return {
          id,
          exists: data !== undefined,
          data: () => clone(data),
          ref: this,
        };
      },
      async set(data, opts = {}) {
        if (opts.merge && store.has(fullPath)) {
          store.set(fullPath, { ...clone(store.get(fullPath)), ...clone(data) });
        } else {
          store.set(fullPath, clone(data));
        }
      },
      async update(patch) {
        if (!store.has(fullPath)) throw new Error(`Document not found: ${fullPath}`);
        store.set(fullPath, { ...clone(store.get(fullPath)), ...clone(patch) });
      },
      async delete() {
        store.delete(fullPath);
      },
    };
  }

  function makeQuery(col, filters = []) {
    return {
      where(field, op, value) {
        return makeQuery(col, [...filters, { field, op, value }]);
      },
      async get() {
        const prefix = `${col}/`;
        const docs = [];
        for (const [k, v] of store.entries()) {
          if (!k.startsWith(prefix)) continue;
          const id = k.slice(prefix.length);
          const pass = filters.every(({ field, op, value }) => {
            const actual = v[field];
            if (op === '==') return actual === value;
            if (op === '>=') return actual >= value;
            if (op === '<=') return actual <= value;
            if (op === '>') return actual > value;
            if (op === '<') return actual < value;
            if (op === 'in') return Array.isArray(value) && value.includes(actual);
            return false;
          });
          if (pass) {
            const ref = makeDocRef(col, id);
            docs.push({ id, exists: true, data: () => clone(v), ref });
          }
        }
        return { docs, empty: docs.length === 0, size: docs.length };
      },
    };
  }

  return {
    _store: store,
    collection(col) {
      return {
        doc(id) {
          const docId = id || `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
          return makeDocRef(col, docId);
        },
        where(field, op, value) {
          return makeQuery(col, [{ field, op, value }]);
        },
        async get() {
          return makeQuery(col).get();
        },
      };
    },
    async runTransaction(fn) {
      const tx = {
        async get(target) {
          return target.get();
        },
        set(ref, data, opts) {
          return ref.set(data, opts);
        },
        update(ref, patch) {
          return ref.update(patch);
        },
        delete(ref) {
          return ref.delete();
        },
      };
      return fn(tx);
    },
  };
}
