/**
 * VCL — Bootstrap the FIRST ADMIN user.
 *
 * SAFETY:
 *  - Non-destructive: only creates/merges ONE document (users/{uid}) and one
 *    audit-log entry. Never deletes or overwrites collections or other data.
 *  - Run once. Afterwards manage roles from the app's User Management page.
 *
 * Prerequisites (manual console actions, they need your authorization):
 *  1. Firebase Console -> chatz-9e762 -> Project settings -> Service accounts
 *     -> "Generate new private key" -> save as vcl-admin-key.json OUTSIDE the
 *     repo (git-ignored; never commit it).
 *  2. Firebase Console -> Authentication -> Sign-in method -> enable Email/Password.
 *  3. Firebase Console -> Authentication -> Users -> Add your admin user (email + password).
 *
 * Run (from the repo root):
 *   cd server && npm install
 *   GOOGLE_APPLICATION_CREDENTIALS=../vcl-admin-key.json \
 *     node scripts/seedFirstAdmin.js admin@yourdomain.com
 */
import admin from "firebase-admin";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const email = process.argv[2];
if (!email || !email.includes("@")) {
  console.error("Usage: node scripts/seedFirstAdmin.js <admin-email>");
  process.exit(1);
}

try {
  admin.initializeApp({ credential: admin.credential.applicationDefault() });
} catch {
  console.error("Firebase Admin init failed. Set GOOGLE_APPLICATION_CREDENTIALS to your service-account key file.");
  process.exit(1);
}

const db = getFirestore();
const auth = admin.auth();

const list = await auth.listUsers(1000);
const found = list.users.find((u) => u.email === email);
if (!found) {
  console.error(`No Firebase Auth user with email ${email}. Create it in the console first (prerequisite step 3).`);
  process.exit(1);
}

const ref = db.collection("users").doc(found.uid);
const snap = await ref.get();

if (snap.exists() && snap.data().role === "ADMIN") {
  console.log(`users/${found.uid} is already ADMIN — nothing to do.`);
} else {
  await ref.set(
    {
      email: found.email,
      role: "ADMIN",
      seededAt: FieldValue.serverTimestamp(),
    },
    { merge: true } // merge: preserves any existing fields on the document
  );
  await db.collection("activity_logs").add({
    actorUid: found.uid,
    actorEmail: found.email,
    action: "FIRST_ADMIN_SEEDED",
    createdAt: FieldValue.serverTimestamp(),
  });
  console.log(`ADMIN role set for ${found.email} (users/${found.uid}).`);
}

console.log("Done. Sign in at /admin/login — you now hold ADMIN.");
process.exit(0);
