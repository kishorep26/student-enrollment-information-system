// firebase-functions v6+ exports the 2nd-gen API from the package root.
// addAdminRole is an existing 1st-gen callable (Firebase cannot upgrade a
// deployed function from 1st to 2nd gen in place), so it uses the v1 API.
const functions = require('firebase-functions/v1')
const { onSchedule } = require('firebase-functions/v2/scheduler')
const admin = require('firebase-admin')
const { grantAdminRole } = require('./admin-role')

admin.initializeApp()

// Only an existing admin can grant the admin role. The first admin is created
// with scripts/grant-admin.js (see README).
exports.addAdminRole = functions.https.onCall((data, context) =>
  grantAdminRole(data, context, admin.auth())
)

// Daily enrollment summary counter
exports.summarize = onSchedule('every day 03:50', async () => {
  const db = admin.firestore()
  const snapshot = await db.collection('seis').get()
  const today = new Date().toISOString().substring(0, 10)
  await Promise.all(
    snapshot.docs
      .filter((doc) => doc.id !== 'courses')
      .map((doc) =>
        db.doc(`/summaire/${doc.id}`).update({ [today]: Object.keys(doc.data()).length })
      )
  )
})
