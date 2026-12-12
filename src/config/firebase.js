import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAFaHBa6Iw2kqtcJGTDl7b_d1sPhw9m61A",
  authDomain: "chatz-9e762.firebaseapp.com",
  projectId: "chatz-9e762",
  storageBucket: "chatz-9e762.firebasestorage.app",
  messagingSenderId: "919756360324",
  appId: "1:919756360324:web:1a4dd9dcf8d3fb1e7750d1",
  measurementId: "G-6GZ8XQYXX4"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export let analytics = null;

if (typeof window !== "undefined") {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {});
}

export default app;
