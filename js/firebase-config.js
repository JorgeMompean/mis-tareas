/**
 * Configuración de Firebase.
 *
 * Para sincronizar de forma permanente en localhost y GitHub Pages:
 * 1. Crea un proyecto en https://console.firebase.google.com/
 * 2. Añade una Web App y copia aquí tu objeto `firebaseConfig`.
 * 3. Activa Authentication -> Google y Firestore Database.
 * 4. En Authentication -> Settings -> Authorized domains, añade tu dominio de GitHub Pages
 *    (ej. `jorgemompean.github.io`; `localhost` suele venir autorizado por defecto).
 *
 * También puedes pegar tu configuración temporalmente desde el botón "Modo Local" de la app.
 */

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCraSO93TiWPRYNZWJX5NIuDWzyDbQZpQ4",
  authDomain: "mis-tareas-abd2a.firebaseapp.com",
  projectId: "mis-tareas-abd2a",
  storageBucket: "mis-tareas-abd2a.firebasestorage.app",
  messagingSenderId: "492096399956",
  appId: "1:492096399956:web:383784d086fd5abead9bc1",
  measurementId: "G-KXV0W6P9GV"
};

const OVERRIDE_STORAGE_KEY = 'mis_tareas_firebase_config_override';

export function isFirebaseConfigValid(cfg) {
  if (!cfg || typeof cfg !== 'object') return false;
  if (!cfg.apiKey || String(cfg.apiKey).startsWith('TU_')) return false;
  if (!cfg.projectId || String(cfg.projectId).startsWith('TU_')) return false;
  if (!cfg.authDomain) return false;
  return true;
}

export function getEffectiveFirebaseConfig() {
  if (isFirebaseConfigValid(FIREBASE_CONFIG)) {
    return FIREBASE_CONFIG;
  }
  try {
    const raw = localStorage.getItem(OVERRIDE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isFirebaseConfigValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveFirebaseConfigOverride(cfg) {
  localStorage.setItem(OVERRIDE_STORAGE_KEY, JSON.stringify(cfg));
}

export function clearFirebaseConfigOverride() {
  localStorage.removeItem(OVERRIDE_STORAGE_KEY);
}
