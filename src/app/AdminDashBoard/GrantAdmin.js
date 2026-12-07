'use client'
import { useState } from 'react'
import { useAuthContext } from '@/src/context/AuthContext'

// Lets a signed-in administrator grant admin access to another existing account.
// The /api/admin/grant route verifies the caller's ID token and admin claim.
const GrantAdmin = () => {
  const { user } = useAuthContext()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setStatus(null)
    try {
      const res = await fetch('/api/admin/grant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify({ email }),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error ?? 'Could not grant admin access.')
      setStatus({ ok: true, message: result.message })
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
