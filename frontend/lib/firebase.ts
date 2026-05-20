import { initializeApp, getApps } from "firebase/app"
import { getAuth } from "firebase/auth"
import { getStorage } from "firebase/storage"

const firebaseConfig = {
  apiKey: "AIzaSyCGnUFOj2SVIyY6S-N4DHwC4wUJpq0IkW8",
  authDomain: "dental-ref-writer.firebaseapp.com",
  projectId: "dental-ref-writer",
  storageBucket: "dental-ref-writer.firebasestorage.app",
  messagingSenderId: "180955045687",
  appId: "1:180955045687:web:eea156af2e20284c11c4b2",
}

// Prevent re-initialising on hot reload
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]

export const firebaseAuth = getAuth(app)
export const firebaseStorage = getStorage(app)
