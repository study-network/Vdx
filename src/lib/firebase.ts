import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDpYqvL1f53KJ9w6E2eHFk-9ImnUC-xXfo",
    authDomain: "vidyax-c06c2.firebaseapp.com",
    projectId: "vidyax-c06c2",
    storageBucket: "vidyax-c06c2.firebasestorage.app",
    messagingSenderId: "339458117732",
    appId: "1:339458117732:web:934b06a53d23a553178f71"
};

// Initialize Firebase only if it hasn't been initialized already (important for Next.js SSR/HMR)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export default app;