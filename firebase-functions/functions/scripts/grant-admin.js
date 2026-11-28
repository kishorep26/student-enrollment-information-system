#!/usr/bin/env node
// One-off bootstrap: give an existing account the `admin` custom claim.
//
// Runs with the project owner's credentials via the Firebase Admin SDK, so it
// never goes through the public addAdminRole callable. Usage:
//
//   gcloud auth application-default login      # or set GOOGLE_APPLICATION_CREDENTIALS
//   GCLOUD_PROJECT=<project-id> npm run grant-admin -- user@example.com
const admin = require('firebase-admin')

async function main() {
  const email = (process.argv[2] ?? '').trim().toLowerCase()
  if (!email) {
    console.error('Usage: npm run grant-admin -- <email>')
    process.exit(1)
  }
  admin.initializeApp()
  const user = await admin.auth().getUserByEmail(email)
  await admin.auth().setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: true })
  console.log(`Granted admin access to ${email} (uid ${user.uid}). They must sign out and back in.`)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
