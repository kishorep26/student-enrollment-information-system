import { NextResponse } from 'next/server'
import { AdminRoleError, grantAdminRole } from '@/src/server/admin-role.mjs'
import { identityToolkit, serviceAccount, verifyIdToken } from '@/src/server/google.mjs'

// POST { email } with `Authorization: Bearer <Firebase ID token>`.
// Only a caller whose verified token carries the admin claim can grant it to another account.
export async function POST(request) {
  try {
    const header = request.headers.get('authorization') ?? ''
    const idToken = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!idToken) {
      throw new AdminRoleError(401, 'You must be signed in.')
    }
    const account = serviceAccount()
    const caller = await verifyIdToken(idToken, account.project_id).catch(() => null)
    const body = await request.json().catch(() => ({}))
    const result = await grantAdminRole(body?.email, caller, identityToolkit(account))
    return NextResponse.json(result)
  } catch (err) {
    if (err instanceof AdminRoleError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    console.error('grant admin failed:', err?.message)
    return NextResponse.json({ error: 'Could not grant admin access right now.' }, { status: 500 })
  }
}
