/**
 * MyLife Finance — Firebase Modular SDK v10 (Authentication + Realtime Database)
 * 100% Compatible with Firebase Spark (Free) Plan & GitHub Pages Static Hosting.
 *
 * SETUP: Replace the placeholder values below with your Firebase Web App config
 * (make sure to include `databaseURL` from Firebase Console -> Realtime Database).
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getDatabase } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

export const firebaseConfig = {
  apiKey: "AIzaSyDr8CLfhbNlLFaTUUBtQ4qHfPNM_Wy3mgk",
  authDomain: "mylife-finance-a95bf.firebaseapp.com",
  databaseURL: "https://mylife-finance-a95bf-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "mylife-finance-a95bf",
  storageBucket: "mylife-finance-a95bf.firebasestorage.app",
  messagingSenderId: "366048657531",
  appId: "1:366048657531:web:ec9a0a7e9300148d4f62de"
};

/**
 * Returns true only when the user has replaced the placeholder Firebase keys & databaseURL.
 */
export function isFirebaseConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith('YOUR_') &&
    firebaseConfig.databaseURL &&
    !firebaseConfig.databaseURL.includes('YOUR_PROJECT_ID') &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.startsWith('YOUR_')
  );
}

let app = null;
let auth = null;
let rtdb = null;
let googleProvider = null;

if (isFirebaseConfigured()) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {});

  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });

  rtdb = getDatabase(app);
}

export { app, auth, rtdb, googleProvider };
