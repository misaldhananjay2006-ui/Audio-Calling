// Firebase SDK Imports
import { initializeApp }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import { getFirestore }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


// =========================
// YOUR FIREBASE CONFIG
// =========================

const firebaseConfig = {

 apiKey: "AIzaSyB_he-Q7tujMVfmGKIOi_E1QLGufHMBpVA",
  authDomain: "audio-call-2c62e.firebaseapp.com",
  projectId: "audio-call-2c62e",
  storageBucket: "audio-call-2c62e.firebasestorage.app",
  messagingSenderId: "997767392837",
  appId: "1:997767392837:web:c4235eb53388252c893d2c",
  measurementId: "G-G7P7PSS1LC"
};


// Initialize Firebase
const app = initializeApp(firebaseConfig);


// Initialize Firestore
const db = getFirestore(app);


// Export database
export { db };