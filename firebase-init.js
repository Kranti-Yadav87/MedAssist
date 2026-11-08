// Firebase project initialization for the browser client.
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

const authPersistenceReady = auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
  .then(() => true)
  .catch((error) => {
    console.warn("Could not enable persistent sign-in:", error);
  return false;
});
