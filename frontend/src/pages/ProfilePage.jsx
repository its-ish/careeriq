import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import TextField from '../components/TextField'

function StatusMessage({ status }) {
  if (!status) return null
  if (status.type === 'error') {
    return (
      <p role="alert" className="alert alert-error">
        {status.text}
      </p>
    )
  }
  return (
    <p role="status" className="alert alert-success">
      {status.text}
    </p>
  )
}

function Card({ title, children, danger = false }) {
  const look = danger
    ? 'rounded-xl border border-danger/40 bg-danger-bg'
    : 'card'
  return (
    <section className={`mt-6 p-6 ${look}`}>
      <h3 className="section-title">{title}</h3>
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
      <p className="text-sm text-muted">
        {user.email}
        <span className="ml-2 text-xs">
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
        <button type="submit" disabled={saving} className="btn btn-primary">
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
        <p className="text-xs text-muted">
          Use at least 8 characters. Other devices stay signed in until their login expires,
          which can take up to an hour.
        </p>
        <StatusMessage status={status} />
        <button type="submit" disabled={saving} className="btn btn-primary">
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
    <Card title="Delete account" danger>
      <p className="text-sm text-ink">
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
        <button type="submit" disabled={!canDelete} className="btn btn-danger">
          {deleting ? 'Deleting...' : 'Delete my account'}
        </button>
      </form>
    </Card>
  )
}

export default function ProfilePage() {
  return (
    <section>
      <h2 className="page-title">Profile</h2>
      <NameSection />
      <PasswordSection />
      <DeleteSection />
    </section>
  )
}