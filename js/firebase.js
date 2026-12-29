import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCaBRsQB5BidNpL4iL_JLYtH8nJMdvVpG4',
  authDomain: 'zombie-d1718.firebaseapp.com',
  projectId: 'zombie-d1718',
  storageBucket: 'zombie-d1718.firebasestorage.app',
  messagingSenderId: '316048564464',
  appId: '1:316048564464:web:48d853e51c5ad61d9c2235',
  measurementId: 'G-4XPV8V7W3V'
};

let app = null;
let auth = null;
let db = null;
let provider = null;
let firestoreAvailable = true;

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  db = getFirestore(app);
} catch (err) {
  console.warn('Firebase init skipped:', err);
}

export function initFirebaseAuth(onUserChanged) {
  if (!auth) {
    onUserChanged(null);
    return;
  }

  getRedirectResult(auth).catch((err) => {
    if (err && err.code) console.warn('Redirect sign-in note:', err.code);
  });

  onAuthStateChanged(auth, (user) => {
    onUserChanged(user || null);
  });
}

export async function signInWithGoogle() {
  if (!auth || !provider) {
    return { user: null, error: 'Firebase Auth is unavailable offline.' };
  }
  try {
    const result = await signInWithPopup(auth, provider);
    return { user: result.user, error: null };
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try {
        await signInWithRedirect(auth, provider);
        return { user: null, error: null, redirecting: true };
      } catch (redirErr) {
        return { user: null, error: formatAuthError(redirErr) };
      }
    }
    return { user: null, error: formatAuthError(err) };
  }
}

export async function signOutGoogle() {
  if (!auth) return;
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Sign out error:', err);
  }
}

export async function loadCloudProgress(uid) {
  if (!db || !uid || !firestoreAvailable) return null;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    return snap.exists() ? snap.data() : null;
  } catch {
    firestoreAvailable = false;
    return null;
  }
}

export async function saveCloudProgress(uid, payload) {
  if (!db || !uid || !firestoreAvailable) return false;
  try {
    await setDoc(doc(db, 'players', uid), {
      ...payload,
      updatedAt: Date.now()
    }, { merge: true });
    return true;
  } catch {
    firestoreAvailable = false;
    return false;
  }
}

function formatAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in cancelled.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `Domain "${location.hostname}" is not authorized in Firebase Auth.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Enable Google provider in Firebase Console → Authentication → Sign-in method.';
  }
  return err?.message || 'Google Sign-In failed.';
}
