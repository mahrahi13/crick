import { useCallback, useState } from "react";
import {
  addDoc, updateDoc, deleteDoc, doc, collection, serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage, auth } from "../config/firebase.js";
import { logActivity } from "./logActivity.js";

/**
 * CRUD operations for a Firestore collection with audit logging.
 * Errors are surfaced to the caller (no silent failures).
 */
export function useCrud(collectionName) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(async (fn) => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setBusy(false);
    }
  }, []);

  const create = useCallback(
    (data) =>
      run(async () => {
        if (!auth?.currentUser) throw new Error("Not signed in");
        const ref = await addDoc(collection(db, collectionName), {
          ...data,
          createdBy: auth.currentUser.uid,
          createdAt: serverTimestamp(),
        });
        await logActivity(`${collectionName.toUpperCase()}_CREATED`, {
          target: data.name || data.title || ref.id,
          docId: ref.id,
        });
        return ref.id;
      }),
    [collectionName, run]
  );

  const update = useCallback(
    (id, data) =>
      run(async () => {
        if (!auth?.currentUser) throw new Error("Not signed in");
        await updateDoc(doc(db, collectionName, id), {
          ...data,
          updatedAt: serverTimestamp(),
        });
        await logActivity(`${collectionName.toUpperCase()}_UPDATED`, {
          target: data.name || data.title || id,
          docId: id,
        });
      }),
    [collectionName, run]
  );

  const remove = useCallback(
    (id, label) =>
      run(async () => {
        if (!auth?.currentUser) throw new Error("Not signed in");
        await deleteDoc(doc(db, collectionName, id));
        await logActivity(`${collectionName.toUpperCase()}_DELETED`, {
          target: label || id,
          docId: id,
        });
      }),
    [collectionName, run]
  );

  /** Upload an image to Firebase Storage and return its download URL. */
  const uploadImage = useCallback(
    (file, path) =>
      run(async () => {
        if (!file?.type?.startsWith("image/")) throw new Error("Only image files are allowed");
        if (file.size > 2 * 1024 * 1024) throw new Error("Image must be under 2MB");
        const r = ref(storage, `${collectionName}/${path}`);
        await uploadBytes(r, file);
        return getDownloadURL(r);
      }),
    [collectionName, run]
  );

  return { create, update, remove, uploadImage, busy, error, setError };
}
