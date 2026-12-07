// Granting the `admin` custom claim. Framework-free so it can be tested without Firebase.

/** An error with an HTTP status, safe to show to the caller. */
export class AdminRoleError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} message message for the caller
   */
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/**
 * Grants the `admin` custom claim to the account with the given email.
 * Only callers whose verified ID token already carries `admin: true` may do this.
 *
 * @param {unknown} email requested account email
 * @param {{ uid: string, admin?: unknown } | null} caller verified ID token of the caller
 * @param {Pick<import('firebase-admin/auth').Auth, 'getUserByEmail' | 'setCustomUserClaims'>} adminAuth
 * @returns {Promise<{ message: string }>}
 */
export async function grantAdminRole(email, caller, adminAuth) {
  if (!caller) {
    throw new AdminRoleError(401, 'You must be signed in.')
  }
  if (caller.admin !== true) {
    throw new AdminRoleError(403, 'Only administrators can grant admin access.')
  }

  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (!normalized || normalized.length > 254) {
    throw new AdminRoleError(400, 'An email address is required.')
  }

  let user
  try {
    user = await adminAuth.getUserByEmail(normalized)
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      throw new AdminRoleError(404, `No account exists for ${normalized}.`)
    }
    throw err
  }

  await adminAuth.setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: true })
  return { message: `Granted admin access to ${normalized}. They must sign out and back in.` }
}
