'use client'
import { useState } from 'react'
import { getFunctions, httpsCallable } from 'firebase/functions'
import firebase_app from '@/src/firebase/config'

// Lets a signed-in administrator grant admin access to another existing account.
// The addAdminRole Cloud Function enforces that the caller is an admin.
const GrantAdmin = () => {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setStatus(null)
    try {
      const addAdminRole = httpsCallable(getFunctions(firebase_app), 'addAdminRole')
      const result = await addAdminRole({ email })
      setStatus({ ok: true, message: result.data.message })
      setEmail('')
    } catch (err) {
      setStatus({ ok: false, message: err.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white/70 backdrop-blur-xs rounded-2xl shadow-lg p-8 mt-8 border border-white/20">
      <h2 className="text-2xl font-bold text-gray-900 mb-2">Grant Admin Access</h2>
      <p className="text-gray-600 mb-6">Give an existing account administrator access.</p>
      <form onSubmit={submit} className="flex flex-col md:flex-row gap-4">
        <input
          type="email"
          required
          placeholder="user@example.com"
          className="input w-full focus:input-primary"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="btn btn-primary md:w-auto w-full" disabled={loading}>
          {loading ? 'Granting...' : 'Grant Admin'}
        </button>
      </form>
      {status && (
        <div className={`alert ${status.ok ? 'alert-success' : 'alert-error'} mt-4`}>
          <span>{status.message}</span>
        </div>
      )}
    </div>
  )
}

export default GrantAdmin
