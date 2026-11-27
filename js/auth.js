/**
 * MyLife Finance — Firebase Authentication + Realtime Database Profile
 * Supports Google Sign-In, Email/Password Login & Registration,
 * Password Strength Meter, Password Reset, Profile Init, and Account Deletion.
 */
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  updatePassword,
  deleteUser,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  ref,
  get,
  set,
  update,
  remove,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import { auth, rtdb, googleProvider, isFirebaseConfigured } from './firebase.js';
import { showToast } from './utils.js';

export function evaluatePasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score; // 0..4
}

export function mapAuthError(err, lang = 'fr') {
  const code = err?.code || '';
  const fr = {
    'auth/invalid-email': 'Adresse email invalide.',
    'auth/user-disabled': 'Ce compte a été désactivé.',
    'auth/user-not-found': 'Aucun compte trouvé avec cet email.',
    'auth/wrong-password': 'Mot de passe incorrect.',
    'auth/invalid-credential': 'Email ou mot de passe incorrect.',
    'auth/email-already-in-use': 'Cet email est déjà utilisé.',
    'auth/weak-password': 'Le mot de passe est trop faible (min. 6 caractères).',
    'auth/popup-closed-by-user': 'Fenêtre Google fermée avant la fin de la connexion.',
    'auth/popup-blocked': 'Popup bloquée par le navigateur. Autorisez les popups.',
    'auth/unauthorized-domain': 'Domaine GitHub Pages non autorisé : ajoutez votre domaine dans Firebase Auth → Settings → Authorized domains.',
    'auth/too-many-requests': 'Trop de tentatives. Veuillez réessayer plus tard.',
    'auth/requires-recent-login': 'Action sensible : déconnectez-vous puis reconnectez-vous avant de réessayer.'
  };
  const en = {
    'auth/invalid-email': 'Invalid email address.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Incorrect password.',
    'auth/invalid-credential': 'Invalid email or password.',
    'auth/email-already-in-use': 'This email is already registered.',
    'auth/weak-password': 'Password is too weak (min. 6 characters).',
    'auth/popup-closed-by-user': 'Google sign-in popup was closed.',
    'auth/popup-blocked': 'Popup was blocked by your browser.',
    'auth/unauthorized-domain': 'Domain not authorized: add your GitHub Pages domain in Firebase Auth → Settings → Authorized domains.',
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/requires-recent-login': 'Security check: please sign out and sign back in before retrying.'
  };
  const map = lang === 'fr' ? fr : en;
  return map[code] || err?.message || (lang === 'fr' ? 'Erreur d'authentification.' : 'Authentication error.');
}

/**
 * Ensures users/{uid}/profile exists in Firebase Realtime Database (never stores passwords).
 */
export async function ensureUserProfile(user, defaults = {}) {
  if (!rtdb || !user) return null;
  const profileRef = ref(rtdb, `users/${user.uid}/profile`);
  const snap = await get(profileRef);
  if (!snap.exists()) {
    const profile = {
      uid: user.uid,
      displayName: user.displayName || defaults.displayName || user.email?.split('@')[0] || 'Student',
      email: user.email || '',
      photoURL: user.photoURL || '',
      preferredCurrency: defaults.currency || 'TND',
      preferredLanguage: defaults.language || 'fr',
      themePreference: defaults.theme || 'dark',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await set(profileRef, profile);
    return profile;
  } else {
    const existing = snap.val() || {};
    await update(profileRef, {
      email: user.email || '',
      photoURL: user.photoURL || existing.photoURL || '',
      updatedAt: serverTimestamp()
    });
    return existing;
  }
}

export function subscribeAuthState(callback) {
  if (!isFirebaseConfigured() || !auth) {
    setTimeout(() => callback(null), 200);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function loginWithGoogle() {
  if (!isFirebaseConfigured() || !auth) throw new Error('Firebase is not configured.');
  const result = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(result.user);
  return result.user;
}

export async function loginWithEmail(email, password) {
  if (!isFirebaseConfigured() || !auth) throw new Error('Firebase is not configured.');
  const result = await signInWithEmailAndPassword(auth, email, password);
  await ensureUserProfile(result.user);
  return result.user;
}

export async function registerWithEmail(fullName, email, password) {
  if (!isFirebaseConfigured() || !auth) throw new Error('Firebase is not configured.');
  const result = await createUserWithEmailAndPassword(auth, email, password);
  if (fullName) {
    await updateProfile(result.user, { displayName: fullName });
  }
  await ensureUserProfile(result.user, { displayName: fullName });
  return result.user;
}

export async function requestPasswordReset(email) {
  if (!isFirebaseConfigured() || !auth) throw new Error('Firebase is not configured.');
  await sendPasswordResetEmail(auth, email);
}

export async function changeUserPassword(newPassword) {
  if (!auth?.currentUser) throw new Error('No authenticated user.');
  await updatePassword(auth.currentUser, newPassword);
}

export async function logoutUser() {
  if (auth && isFirebaseConfigured()) {
    await signOut(auth);
  }
}

export async function deleteAccountCompletely(dataService) {
  if (!auth?.currentUser) throw new Error('No authenticated user.');
  const user = auth.currentUser;
  // 1. Delete entire users/{uid} branch in Realtime Database while authenticated
  await remove(ref(rtdb, `users/${user.uid}`));
  await dataService.clearLocalCacheForUser(user.uid);
  // 2. Delete Firebase Auth account
  await deleteUser(user);
  showToast('Compte supprimé définitivement.', 'info');
}
