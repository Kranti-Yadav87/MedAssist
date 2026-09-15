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

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();



auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch((error) => {
    console.warn("Could not enable persistent sign-in:", error);
});
