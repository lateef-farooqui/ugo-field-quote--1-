import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";
import "firebase/compat/storage";
import "firebase/compat/functions";
import { FIREBASE_API_KEY } from "./constants";

// Default config (Replace these with YOUR PROJECT keys if not using .env file)
// To use your own project, either edit these values directly OR create a .env file
const defaultDetails = {
  apiKey: "AIzaSyBkA7wNCAoZHaY5KFoX5Cjxug5yW3G6gB0",
  authDomain: "ugo-inspect.firebaseapp.com",
  projectId: "ugo-inspect",
  storageBucket: "ugo-inspect.firebasestorage.app",
  messagingSenderId: "1067198204810",
  appId: "1:1067198204810:web:fb48a61be4b7e0ee325673"
};

// Load from Environment Variables (Vite Standard)
const env = (import.meta as any).env || {};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || defaultDetails.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || defaultDetails.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || defaultDetails.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || defaultDetails.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultDetails.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || defaultDetails.appId
};

// Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

export const auth = firebase.auth();
export const db = firebase.firestore();

// Initialize Firestore with Offline Persistence
db.enablePersistence({ synchronizeTabs: true }).catch((err) => {
  if (err.code == 'failed-precondition') {
      // Multiple tabs open, persistence can only be enabled in one tab at a a time.
      console.warn('Persistence failed: Multiple tabs open');
  } else if (err.code == 'unimplemented') {
      // The current browser does not support all of the features required to enable persistence
      console.warn('Persistence failed: Browser not supported');
  }
});

export const storage = firebase.storage();
// Set max upload retry time to 10 minutes (600000ms) to handle slow field networks gracefully.
storage.setMaxUploadRetryTime(600000);

export const functions = firebase.functions();