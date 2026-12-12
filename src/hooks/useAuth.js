import { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signOut,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../config/firebase.js";

export const ROLES = { ADMIN: "ADMIN", SCORER: "SCORER", VIEWER: "VIEWER" };

/**
 * Auth state + Firestore-backed role for the signed-in user.
 * roleDocStatus: "loading" | "found" | "missing" | "denied"
 *  - "missing": no users/{uid} document yet (bootstrap needed via seed script)
 *  - "denied":  rules deployed but read not permitted
 */
export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);
  const [roleDocStatus, setRoleDocStatus] = useState("loading");

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    let unsubRole = () => {};
    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        unsubRole();
        setUser(u);
        setLoading(false);
        if (!u) {
          setRole(null);
          setRoleDocStatus("loading");
          return;
        }
        if (!db) {
          setRoleDocStatus("denied");
          return;
        }
        unsubRole = onSnapshot(
          doc(db, "users", u.uid),
          (snap) => {
            if (snap.exists()) {
              setRole(snap.data().role || null);
              setRoleDocStatus("found");
            } else {
              setRole(null);
              setRoleDocStatus("missing");
            }
          },
          () => {
            setRole(null);
            setRoleDocStatus("denied");
          }
        );
      },
      () => setLoading(false)
    );
    return () => {
      unsub();
      unsubRole();
    };
  }, []);

  const login = (email, password) =>
    signInWithEmailAndPassword(auth, email.trim(), password);
  const logout = () => signOut(auth);

  return { user, loading, role, roleDocStatus, login, logout };
}

export function hasRole(role, allowed) {
  return allowed.includes(role);
}
