// Firebase Configuration and Initialization
const firebaseConfig = {
  apiKey: "AIzaSyAyffofGDbuiZA5Al_OiWJ434QF5dkV77A",
  authDomain: "food-app-1b963.firebaseapp.com",
  projectId: "food-app-1b963",
  storageBucket: "food-app-1b963.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef123456"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Firebase Services
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();
const messaging = firebase.messaging();

// Enable offline persistence
db.enablePersistence()
  .catch((err) => {
    if (err.code == 'failed-precondition') {
      console.log('Persistence failed');
    } else if (err.code == 'unimplemented') {
      console.log('Persistence not available');
    }
  });

// Firestore Collections Reference
const collections = {
  users: db.collection('users'),
  restaurants: db.collection('restaurants'),
  menuItems: db.collection('menuItems'),
  orders: db.collection('orders'),
  riders: db.collection('riders'),
  analytics: db.collection('analytics'),
  settings: db.collection('settings')
};

// Export for use in other files
window.firebaseConfig = firebaseConfig;
window.auth = auth;
window.db = db;
window.storage = storage;
window.collections = collections;