import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import TextField from '../components/TextField'

function StatusMessage({ status }) {
  if (!status) return null
  if (status.type === 'error') {
    return (
      <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        {status.text}
      </p>
    )
  }
  return (
    <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
      {status.text}
    </p>
  )
}

function Card({ title, children, tone = 'bg-white' }) {
  return (
    <section className={`mt-6 rounded-2xl p-6 shadow-sm ${tone}`}>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

function NameSection() {
  const { user, updateUser, logout } = useAuth()
  const [name, setName] = useState(user.full_name)
  const [status, setStatus] = useState(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setStatus(null)
    if (!name.trim()) {
      setStatus({ type: 'error', text: 'Enter your name.' })
      return
    }
    setSaving(true)
    try {
      const profile = await apiRequest('/api/auth/me', {
        method: 'PATCH',
        json: { full_name: name.trim() },
      })
      updateUser(profile)
      setName(profile.full_name)
      setStatus({ type: 'success', text: 'Name saved.' })
    } catch (err) {
      if (err.status === 401) logout()
      setStatus({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title="Your details">
      <p className="text-sm text-slate-600">
        {user.email}
        <span className="ml-2 text-xs text-slate-500">
          {`Member since ${new Date(user.created_at).toLocaleDateString()}`}
        </span>
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          id="profile-name"
          label="Full name"
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <StatusMessage status={status} />
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save name'}
        </button>
      </form>
    </Card>
  )
}

function PasswordSection() {
  const { logout } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [status, setStatus] = useState(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setStatus(null)
    if (next.length < 8) {
      setStatus({ type: 'error', text: 'The new password must be at least 8 characters.' })
      return
    }
    if (next !== confirm) {
      setStatus({ type: 'error', text: 'The new passwords do not match.' })
      return
    }
    setSaving(true)
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        json: { current_password: current, new_password: next },
      })
      setCurrent('')
      setNext('')
      setConfirm('')
      setStatus({ type: 'success', text: 'Password changed.' })
    } catch (err) {
      if (err.status === 401) logout()
      setStatus({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title="Change password">
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          id="current-password"
          label="Current password"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
        <TextField
          id="new-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          value={next}
          onChange={(event) => setNext(event.target.value)}
        />
        <TextField
          id="confirm-password"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
        <p className="text-xs text-slate-500">
          Use at least 8 characters. Other devices stay signed in until their login expires,
          which can take up to an hour.
        </p>
        <StatusMessage status={status} />
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Change password'}
        </button>
      </form>
    </Card>
  )
}

function DeleteSection() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const emailMatches = email.trim().toLowerCase() === user.email.toLowerCase()
  const canDelete = emailMatches && password.length > 0 && !deleting

  async function handleSubmit(event) {
    event.preventDefault()
    if (!canDelete) return
    setStatus(null)
    setDeleting(true)
    try {
      await apiRequest('/api/auth/delete-account', {
        method: 'POST',
        json: { password },
      })
      logout()
      navigate('/')
    } catch (err) {
      setStatus({ type: 'error', text: err.message })
      setDeleting(false)
    }
  }

  return (
    <Card title="Delete account" tone="bg-red-50">
      <p className="text-sm text-red-900">
        This permanently deletes your account and everything in it: applications, resumes,
        matches, roadmap progress, saved questions and interviews. It cannot be undone.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          id="delete-email"
          label="Type your email to confirm"
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          id="delete-password"
          label="Password to confirm"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <StatusMessage status={status} />
        <button
          type="submit"
          disabled={!canDelete}
          className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50"
        >
          {deleting ? 'Deleting...' : 'Delete my account'}
        </button>
      </form>
    </Card>
  )
}

export default function ProfilePage() {
  return (
    <section>
      <h2 className="text-xl font-semibold text-slate-900">Profile</h2>
      <NameSection />
      <PasswordSection />
      <DeleteSection />
    </section>
  )
}