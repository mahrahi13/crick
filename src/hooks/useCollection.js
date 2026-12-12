import { useEffect, useState } from "react";
import { onSnapshot, collection, query, orderBy, limit } from "firebase/firestore";
import { db } from "../config/firebase.js";

/**
 * Subscribes to a Firestore collection and keeps documents + connection
 * status. Fails soft: if the read is denied (rules not deployed yet) or
 * offline, status becomes "error" and data stays [] — the UI shows an
 * informative empty state instead of crashing.
 */
export function useCollection(collectionPath, { orderField = null, max = 50 } = {}) {
  const [docs, setDocs] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ok | error

  useEffect(() => {
    if (!db) {
      setStatus("error");
      return;
    }
    const col = collection(db, collectionPath);
    const q = orderField
      ? query(col, orderBy(orderField, "desc"), limit(max))
      : query(col, limit(max));

    const unsub = onSnapshot(
      q,
      (snap) => {
        setDocs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setStatus("ok");
      },
      () => {
        setStatus("error");
        setDocs([]);
      }
    );
    return unsub;
  }, [collectionPath, orderField, max]);

  return { docs, status };
}
