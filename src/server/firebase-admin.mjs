// Firebase Admin SDK for server routes, initialised once from the FIREBASE_SERVICE_ACCOUNT
// environment variable (the service account key JSON, stored as a sensitive variable).
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

function app() {
  const existing = getApps()[0]
  if (existing) return existing
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured')
  }
  return initializeApp({ credential: cert(JSON.parse(raw)) })
}

export const adminAuth = () => getAuth(app())
export const adminDb = () => getFirestore(app())
