import dotenv from 'dotenv';
import { initFirebaseAdmin } from '../lib/firebaseAdmin.js';

dotenv.config();

async function main() {
  const email = process.argv[2] || 'admin@taataowen.com';
  const { auth, db, isLiveFirebase } = await initFirebaseAdmin();
  if (!isLiveFirebase || !auth) {
    console.error('ERROR: Live Firebase Admin credentials not loaded from backend/.env');
    process.exit(1);
  }
  const user = await auth.getUserByEmail(email);
  await auth.setCustomUserClaims(user.uid, { admin: true });
  await db.collection('users').doc(user.uid).set(
    { uid: user.uid, email: user.email, role: 'admin', updatedAt: new Date().toISOString() },
    { merge: true }
  );
  const refreshed = await auth.getUser(user.uid);
  console.log('SUCCESS! Admin claim set for:', refreshed.email, '| UID:', refreshed.uid, '| claims:', refreshed.customClaims);
}

main().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
