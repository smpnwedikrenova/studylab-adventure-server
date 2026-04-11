import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC_vfjB_2Z5W7oZ1ifdpX0mbe4AMmODvoI",
  authDomain: "adventure-server.firebaseapp.com",
  projectId: "adventure-server",
  storageBucket: "adventure-server.firebasestorage.app",
  messagingSenderId: "243726350615",
  appId: "1:243726350615:web:5cee7405af0d86a8679f52",
  measurementId: "G-KY8H7GBE06"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

export { app, auth, db, googleProvider };
