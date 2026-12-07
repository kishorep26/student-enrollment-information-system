import { NextResponse } from 'next/server'
import { AdminRoleError, grantAdminRole } from '@/src/server/admin-role.mjs'
import { adminAuth } from '@/src/server/firebase-admin.mjs'

// POST { email } with `Authorization: Bearer <Firebase ID token>`.
// Only a caller whose verified token carries the admin claim can grant it to another account.
export async function POST(request) {
  try {
    const auth = adminAuth()
    const header = request.headers.get('authorization') ?? ''
    const idToken = header.startsWith('Bearer ') ? header.slice(7) : ''
    let caller = null
    if (idToken) {
      try {
        caller = await auth.verifyIdToken(idToken, true)
      } catch {
        caller = null
      }
    }
    const body = await request.json().catch(() => ({}))
    const result = await grantAdminRole(body?.email, caller, auth)
    return NextResponse.json(result)
  } catch (err) {
    if (err instanceof AdminRoleError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    console.error('grant admin failed:', err?.message)
    return NextResponse.json({ error: 'Could not grant admin access right now.' }, { status: 500 })
  }
}
