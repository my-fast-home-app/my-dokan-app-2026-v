import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";
import 'firebase/compat/messaging';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const isFirebaseConfigured = firebaseConfig.apiKey && !firebaseConfig.apiKey.includes('your-api-key');

const app = isFirebaseConfigured ? (firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig)) : null;
const db = app ? firebase.firestore() : null;
const auth = app ? firebase.auth() : null;

export { app, db, auth, firebase };
