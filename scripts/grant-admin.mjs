#!/usr/bin/env node
// One-off bootstrap: give an existing account the `admin` custom claim, so it can then grant
// admin access to others from the dashboard. Uses the same service account as the app:
//
//   FIREBASE_SERVICE_ACCOUNT="$(cat service-account.json)" npm run grant-admin -- user@example.com
import { identityToolkit, serviceAccount } from '../src/server/google.mjs'

const email = (process.argv[2] ?? '').trim().toLowerCase()
if (!email) {
  console.error('Usage: npm run grant-admin -- <email>')
  process.exit(1)
}
try {
  const auth = identityToolkit(serviceAccount())
  const user = await auth.getUserByEmail(email)
  await auth.setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: true })
  console.log(`Granted admin access to ${email} (uid ${user.uid}). They must sign out and back in.`)
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
