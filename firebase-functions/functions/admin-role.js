const { https } = require('firebase-functions/v1')

/**
 * Grants the `admin` custom claim to the account with the given email.
 * Only callers whose ID token already carries `admin: true` may do this.
 *
 * @param {{ email?: unknown }} data callable payload
 * @param {{ auth?: { uid: string, token: Record<string, unknown> } }} context callable context
 * @param {import('firebase-admin/auth').Auth} adminAuth Firebase Admin Auth instance
 */
async function grantAdminRole(data, context, adminAuth) {
  if (!context.auth) {
    throw new https.HttpsError('unauthenticated', 'You must be signed in.')
  }
  if (context.auth.token.admin !== true) {
    throw new https.HttpsError('permission-denied', 'Only administrators can grant admin access.')
  }

  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : ''
  if (!email) {
    throw new https.HttpsError('invalid-argument', 'An email address is required.')
  }

  let user
  try {
    user = await adminAuth.getUserByEmail(email)
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      throw new https.HttpsError('not-found', `No account exists for ${email}.`)
    }
    throw err
  }

  await adminAuth.setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: true })
  return { message: `Granted admin access to ${email}. They must sign out and back in.` }
}

module.exports = { grantAdminRole }
