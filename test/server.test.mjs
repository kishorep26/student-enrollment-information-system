import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AdminRoleError, grantAdminRole } from '../src/server/admin-role.mjs'
import { summarize } from '../src/server/summary.mjs'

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

const admin = { uid: 'a1', admin: true }
const rejectsWith = (promise, status) =>
  assert.rejects(promise, (err) => err instanceof AdminRoleError && err.status === status)

test('rejects unauthenticated callers', async () => {
  await rejectsWith(grantAdminRole('x@y.z', null, fakeAuth()), 401)
})

test('rejects signed-in non-admins (no self-promotion)', async () => {
  const auth = fakeAuth({ 'me@y.z': { uid: 'u1' } })
  await rejectsWith(grantAdminRole('me@y.z', { uid: 'u1', email: 'me@y.z' }, auth), 403)
  assert.deepEqual(auth.claims, {})
})

test('rejects a missing email', async () => {
  await rejectsWith(grantAdminRole(undefined, admin, fakeAuth()), 400)
  await rejectsWith(grantAdminRole('   ', admin, fakeAuth()), 400)
})

test('reports unknown accounts as not found', async () => {
  await rejectsWith(grantAdminRole('nobody@y.z', admin, fakeAuth()), 404)
})

test('admins can grant the role, keeping existing claims', async () => {
  const auth = fakeAuth({ 'new@y.z': { uid: 'u2', customClaims: { beta: true } } })
  const res = await grantAdminRole(' New@Y.z ', admin, auth)
  assert.deepEqual(auth.claims.u2, { beta: true, admin: true })
  assert.match(res.message, /new@y\.z/)
})

test('summary records the entry count of every enrollment document except courses', async () => {
  const writes = {}
  const db = {
    collection: () => ({
      get: async () => ({
        docs: [
          { id: 'cs101', data: () => ({ a: 1, b: 2 }) },
          { id: 'courses', data: () => ({ x: 1 }) },
          { id: 'ee201', data: () => ({}) },
        ],
      }),
    }),
    doc: (path) => ({
      set: async (value, options) => {
        writes[path] = { value, options }
      },
    }),
  }
  const res = await summarize(db, new Date('2026-12-06T12:00:00Z'))
  assert.deepEqual(res, { date: '2026-12-06', updated: 2 })
  assert.deepEqual(writes['summaire/cs101'], { value: { '2026-12-06': 2 }, options: { merge: true } })
  assert.deepEqual(writes['summaire/ee201'].value, { '2026-12-06': 0 })
  assert.equal(writes['summaire/courses'], undefined)
})
