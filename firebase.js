// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAj11hRjrFag03Q8tL_JAC7dyGwz8IFogw",
  authDomain: "rec-medassist.firebaseapp.com",
  projectId: "rec-medassist",
  storageBucket: "rec-medassist.firebasestorage.app",
  messagingSenderId: "665349703945",
  appId: "1:665349703945:web:fb3159ee992bc794b36bd8",
  measurementId: "G-WJ8B1QPY7P"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);