import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";

const firebaseConfig = {
  apiKey: "AIzaSyCXSck6NX8JfScUJy9ktIlhATB-XMZLHYI",
  authDomain: "coma-bien-operaciones.firebaseapp.com",
  projectId: "coma-bien-operaciones",
  storageBucket: "coma-bien-operaciones.firebasestorage.app",
  messagingSenderId: "249154452831",
  appId: "1:249154452831:web:e0c86ef1c8e43a1ee7caea"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, "us-central1");
