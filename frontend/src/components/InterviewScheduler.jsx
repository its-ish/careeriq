import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import TextField from './TextField'

export default function InterviewScheduler({ upcoming, onChanged }) {
  const { logout } = useAuth()
  const [applications, setApplications] = useState(null)
  const [applicationId, setApplicationId] = useState('')
  const [when, setWhen] = useState('')
  const [roundName, setRoundName] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/applications?limit=100&offset=0')
      .then((page) => {
        if (!cancelled) setApplications(page.items)
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) logout()
        setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [logout])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!applicationId) {
      setError('Choose an application first.')
      return
    }
    const date = new Date(when)
    if (!when || Number.isNaN(date.getTime())) {
      setError('Choose a date and time.')
      return
    }
    if (!roundName.trim()) {
      setError('Enter a round name.')
      return
    }

    setSaving(true)
    try {
      await apiRequest(`/api/applications/${applicationId}/interviews`, {
        method: 'POST',
        json: {
          scheduled_at: date.toISOString(),
          round_name: roundName.trim(),
          notes: notes.trim() || null,
        },
      })
      setWhen('')
      setRoundName('')
      setNotes('')
      onChanged()
    } catch (err) {
      if (err.status === 401) logout()
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(item) {
    if (!window.confirm(`Remove the "${item.round_name}" interview?`)) return
    setError('')
    try {
      await apiRequest(`/api/interviews/${item.id}`, { method: 'DELETE' })
      onChanged()
    } catch (err) {
      if (err.status === 401) logout()
      setError(err.message)
    }
  }

  return (
    <div>
      {upcoming.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No upcoming interviews.</p>
      ) : (
        <ul aria-label="Upcoming interviews" className="mt-3 space-y-3">
          {upcoming.map((item) => (
            <li key={item.id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-ink">{item.round_name}</p>
                <button
                  type="button"
                  aria-label={`Remove interview: ${item.round_name}`}
                  onClick={() => remove(item)}
                  className="btn btn-danger px-3 py-1 text-xs"
                >
                  Remove
                </button>
              </div>
              <p className="mt-1 text-sm text-ink">
                {item.job_title}
                {item.company_name ? ` at ${item.company_name}` : ''}
              </p>
              <p className="text-sm text-muted">
                {new Date(item.scheduled_at).toLocaleString()}
              </p>
              {item.notes && <p className="mt-1 text-sm text-muted">{item.notes}</p>}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="card mt-4 space-y-4 p-5">
        <h4 className="text-sm font-semibold text-ink">Schedule an interview</h4>
        <div>
          <label htmlFor="interview-application" className="label">
            Application
          </label>
          <select
            id="interview-application"
            value={applicationId}
            onChange={(event) => setApplicationId(event.target.value)}
            disabled={applications === null}
            className="field mt-1"
          >
            <option value="">
              {applications === null ? 'Loading...' : 'Choose an application'}
            </option>
            {applications?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.job_title} at {item.company_name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="interview-when"
            label="Date and time"
            type="datetime-local"
            value={when}
            onChange={(event) => setWhen(event.target.value)}
          />
          <TextField
            id="interview-round"
            label="Round name"
            placeholder="Technical round"
            maxLength={100}
            value={roundName}
            onChange={(event) => setRoundName(event.target.value)}
          />
        </div>
        <TextField
          id="interview-notes"
          label="Notes (optional)"
          maxLength={2000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
        {error && (
          <p role="alert" className="alert alert-error">
            {error}
          </p>
        )}
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? 'Saving...' : 'Add interview'}
        </button>
      </form>
    </div>
  )
}