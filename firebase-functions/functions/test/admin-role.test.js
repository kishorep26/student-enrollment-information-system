const { test } = require('node:test')
const assert = require('node:assert/strict')
const { grantAdminRole } = require('../admin-role')

function fakeAuth(users = {}) {
  const claims = {}
  return {
    claims,
    async getUserByEmail(email) {
      const user = users[email]
      if (!user) throw Object.assign(new Error('not found'), { code: 'auth/user-not-found' })
      return user
    },
    async setCustomUserClaims(uid, value) {
      claims[uid] = value
    },
  }
}

const adminCaller = { auth: { uid: 'a1', token: { admin: true } } }

test('rejects unauthenticated callers', async () => {
  await assert.rejects(grantAdminRole({ email: 'x@y.z' }, {}, fakeAuth()), { code: 'unauthenticated' })
})

test('rejects signed-in non-admins (no self-promotion)', async () => {
  const auth = fakeAuth({ 'me@y.z': { uid: 'u1' } })
  const ctx = { auth: { uid: 'u1', token: { email: 'me@y.z' } } }
  await assert.rejects(grantAdminRole({ email: 'me@y.z' }, ctx, auth), { code: 'permission-denied' })
  assert.deepEqual(auth.claims, {})
})

test('rejects a missing email', async () => {
  await assert.rejects(grantAdminRole({}, adminCaller, fakeAuth()), { code: 'invalid-argument' })
})

test('reports unknown accounts as not-found', async () => {
  await assert.rejects(grantAdminRole({ email: 'nobody@y.z' }, adminCaller, fakeAuth()), { code: 'not-found' })
})

test('admins can grant the role, keeping existing claims', async () => {
  const auth = fakeAuth({ 'new@y.z': { uid: 'u2', customClaims: { beta: true } } })
  const res = await grantAdminRole({ email: ' New@Y.z ' }, adminCaller, auth)
  assert.deepEqual(auth.claims.u2, { beta: true, admin: true })
  assert.match(res.message, /new@y\.z/)
})
