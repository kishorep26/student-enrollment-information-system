import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SignJWT, createLocalJWKSet, exportJWK, exportPKCS8, generateKeyPair } from 'jose'
import { fieldPath, firestore, identityToolkit, serviceAccount, verifyIdToken } from '../src/server/google.mjs'

const PROJECT = 'demo-project'
const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true })
const jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' }] })
const account = {
  project_id: PROJECT,
  client_email: 'svc@demo-project.iam.gserviceaccount.com',
  private_key: await exportPKCS8(privateKey),
  token_uri: 'https://oauth2.example/token',
}

const idToken = (claims = {}, { issuer = `https://securetoken.google.com/${PROJECT}`, audience = PROJECT } = {}) =>
  new SignJWT({ admin: true, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject('uid-1')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey)

/** fetch stub: answers the token exchange, records and answers every other call. */
function fakeFetch(handler) {
  const calls = []
  const impl = async (url, init = {}) => {
    if (url === account.token_uri) {
      return Response.json({ access_token: 'tok', expires_in: 3600 })
    }
    calls.push({ url, init })
    return Response.json(handler(url, init))
  }
  return { impl, calls }
}

test('verifyIdToken accepts a valid Firebase token and exposes uid and claims', async () => {
  const claims = await verifyIdToken(await idToken(), PROJECT, jwks)
  assert.equal(claims.uid, 'uid-1')
  assert.equal(claims.admin, true)
})

test('verifyIdToken rejects tokens for another project or issuer', async () => {
  await assert.rejects(verifyIdToken(await idToken({}, { audience: 'other' }), PROJECT, jwks))
  await assert.rejects(verifyIdToken(await idToken({}, { issuer: 'https://evil.example' }), PROJECT, jwks))
})

test('serviceAccount requires the key fields', () => {
  assert.throws(() => serviceAccount({}), /not configured/)
  assert.throws(() => serviceAccount({ FIREBASE_SERVICE_ACCOUNT: '{"project_id":"p"}' }), /client_email/)
})

test('identityToolkit looks up users and writes claims with an access token', async () => {
  const { impl, calls } = fakeFetch((url) =>
    url.endsWith(':lookup') ? { users: [{ localId: 'u9', customAttributes: '{"beta":true}' }] } : {}
  )
  const auth = identityToolkit(account, impl)
  assert.deepEqual(await auth.getUserByEmail('a@b.c'), { uid: 'u9', customClaims: { beta: true } })
  await auth.setCustomUserClaims('u9', { beta: true, admin: true })
  assert.equal(calls[1].init.headers.Authorization, 'Bearer tok')
  assert.deepEqual(JSON.parse(calls[1].init.body), { localId: 'u9', customAttributes: '{"beta":true,"admin":true}' })
})

test('identityToolkit reports unknown emails as auth/user-not-found', async () => {
  const { impl } = fakeFetch(() => ({}))
  await assert.rejects(identityToolkit(account, impl).getUserByEmail('x@y.z'), { code: 'auth/user-not-found' })
})

test('firestore pages through a collection and merges date fields', async () => {
  const { impl, calls } = fakeFetch((url, init) => {
    if (init.method === 'PATCH') return {}
    return url.includes('pageToken')
      ? { documents: [{ name: `projects/${PROJECT}/databases/(default)/documents/seis/b`, fields: {} }] }
      : { documents: [{ name: `projects/${PROJECT}/databases/(default)/documents/seis/a`, fields: { x: {}, y: {} } }], nextPageToken: 'p2' }
  })
  const db = firestore(account, impl)
  const { docs } = await db.collection('seis').get()
  assert.deepEqual(docs.map((d) => [d.id, Object.keys(d.data()).length]), [['a', 2], ['b', 0]])

  await db.doc('summaire/a').set({ '2026-12-06': 2 }, { merge: true })
  const patch = calls.at(-1)
  assert.match(patch.url, /documents\/summaire\/a\?updateMask\.fieldPaths=%602026-12-06%60$/)
  assert.deepEqual(JSON.parse(patch.init.body), { fields: { '2026-12-06': { integerValue: '2' } } })
})

test('fieldPath quotes non-identifier names', () => {
  assert.equal(fieldPath('count'), 'count')
  assert.equal(fieldPath('2026-12-06'), '`2026-12-06`')
})
