import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db, auth } from "../config/firebase.js";

/**
 * Appends an entry to the audit trail (activity_logs).
 * Fail-soft: permission-denied is expected until firestore.rules are deployed,
 * so we swallow errors by default — an admin can opt to surface them.
 */
export async function logActivity(action, meta = {}, { surfaceError = false } = {}) {
  if (!db || !auth?.currentUser) return;
  try {
    await addDoc(collection(db, "activity_logs"), {
      actorUid: auth.currentUser.uid,
      actorEmail: auth.currentUser.email || "unknown",
      action,
      ...meta,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (surfaceError) throw err;
    // else: silently skipped until Phase 2 rules are deployed
  }
}
