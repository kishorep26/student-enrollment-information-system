// Minimal Google APIs client for the server routes: Firebase ID token verification, the
// Identity Toolkit (Firebase Auth) admin calls, and Firestore, all over REST. Credentials
// come from FIREBASE_SERVICE_ACCOUNT (the service account key JSON, a sensitive variable).
import { SignJWT, createRemoteJWKSet, importPKCS8, jwtVerify } from 'jose'

const SCOPE = 'https://www.googleapis.com/auth/cloud-platform'
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
)

/** @returns {{ project_id: string, client_email: string, private_key: string, token_uri?: string }} */
export function serviceAccount(env = process.env) {
  const raw = env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured')
  const account = JSON.parse(raw)
  for (const key of ['project_id', 'client_email', 'private_key']) {
    if (!account[key]) throw new Error(`FIREBASE_SERVICE_ACCOUNT is missing ${key}`)
  }
  return account
}

let cachedToken = null

/** OAuth access token for the service account (JWT bearer grant), cached until shortly before expiry. */
export async function accessToken(account, fetchImpl = fetch) {
  const now = Math.floor(Date.now() / 1000)
  if (cachedToken && cachedToken.email === account.client_email && cachedToken.expires > now + 60) {
    return cachedToken.value
  }
  const tokenUri = account.token_uri ?? 'https://oauth2.googleapis.com/token'
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(account.client_email)
    .setAudience(tokenUri)
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(await importPKCS8(account.private_key, 'RS256'))
  const res = await fetchImpl(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  })
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`)
  const body = await res.json()
  cachedToken = { email: account.client_email, value: body.access_token, expires: now + (body.expires_in ?? 3600) }
  return cachedToken.value
}

/**
 * Verifies a Firebase Auth ID token (signature, issuer, audience, expiry, subject).
 * @returns {Promise<import('jose').JWTPayload & { uid: string }>} the token claims, plus `uid`
 */
export async function verifyIdToken(idToken, projectId, keys = FIREBASE_JWKS) {
  const { payload } = await jwtVerify(idToken, keys, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
    algorithms: ['RS256'],
  })
  if (typeof payload.sub !== 'string' || !payload.sub) throw new Error('ID token has no subject')
  if (typeof payload.auth_time === 'number' && payload.auth_time > Math.floor(Date.now() / 1000) + 60) {
    throw new Error('ID token auth_time is in the future')
  }
  return { ...payload, uid: payload.sub }
}

async function googleFetch(account, url, init = {}, fetchImpl = fetch) {
  const res = await fetchImpl(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${await accessToken(account, fetchImpl)}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${new URL(url).pathname} failed (${res.status})`)
  return res.json()
}

/** The two Firebase Auth admin operations the app needs, with firebase-admin's method shapes. */
export function identityToolkit(account, fetchImpl = fetch) {
  const base = `https://identitytoolkit.googleapis.com/v1/projects/${account.project_id}`
  return {
    async getUserByEmail(email) {
      const body = await googleFetch(
        account, `${base}/accounts:lookup`, { method: 'POST', body: JSON.stringify({ email: [email] }) }, fetchImpl
      )
      const user = body.users?.[0]
      if (!user) throw Object.assign(new Error(`No user for ${email}`), { code: 'auth/user-not-found' })
      return { uid: user.localId, customClaims: user.customAttributes ? JSON.parse(user.customAttributes) : undefined }
    },
    async setCustomUserClaims(uid, claims) {
      await googleFetch(
        account,
        `${base}/accounts:update`,
        { method: 'POST', body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify(claims ?? {}) }) },
        fetchImpl
      )
    },
  }
}

/** Firestore value for a JavaScript number (whole numbers as integers). */
const toValue = (n) => (Number.isInteger(n) ? { integerValue: String(n) } : { doubleValue: n })

/** Field path segment, quoted with backticks when it is not a simple identifier (e.g. a date). */
export const fieldPath = (name) =>
  /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : '`' + name.replace(/[`\\]/g, (c) => '\\' + c) + '`'

/** The Firestore calls summary.mjs needs, with firebase-admin's method shapes. */
export function firestore(account, fetchImpl = fetch) {
  const base = `https://firestore.googleapis.com/v1/projects/${account.project_id}/databases/(default)/documents`
  return {
    collection(name) {
      return {
        async get() {
          const docs = []
          let pageToken = ''
          do {
            const url = `${base}/${encodeURIComponent(name)}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`
            const body = await googleFetch(account, url, {}, fetchImpl)
            for (const doc of body.documents ?? []) {
              const fields = doc.fields ?? {}
              docs.push({ id: doc.name.split('/').pop(), data: () => fields })
            }
            pageToken = body.nextPageToken ?? ''
          } while (pageToken)
          return { docs }
        },
      }
    },
    doc(path) {
      return {
        // Only `{ merge: true }` writes are needed: update the given fields, creating the document if missing.
        async set(values) {
          const params = Object.keys(values).map((k) => `updateMask.fieldPaths=${encodeURIComponent(fieldPath(k))}`)
          const fields = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, toValue(v)]))
          const url = `${base}/${path.split('/').map(encodeURIComponent).join('/')}?${params.join('&')}`
          await googleFetch(account, url, { method: 'PATCH', body: JSON.stringify({ fields }) }, fetchImpl)
        },
      }
    },
  }
}
