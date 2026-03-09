// src/lib/firebase.js
// ─────────────────────────────────────────────────────────────────────────────
// Firebase Client SDK Initialization
// All keys come from .env.local (NEXT_PUBLIC_ prefix = safe to expose in browser)
//
// ✅ HOW TO SET UP:
// 1. Go to https://console.firebase.google.com
// 2. Create a new project (e.g. "swift-relief")
// 3. Go to Project Settings → General → Your Apps → Add Web App
// 4. Copy the firebaseConfig values into .env.local
// 5. In Firebase console → Authentication → Enable "Email/Password" and "Google"
// 6. In Firebase console → Firestore Database → Create Database (start in test mode)
// ─────────────────────────────────────────────────────────────────────────────

import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Avoid re-initializing on hot reloads in Next.js dev mode
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
