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
        <p className="mt-2 text-sm text-slate-600">No upcoming interviews.</p>
      ) : (
        <ul aria-label="Upcoming interviews" className="mt-2 space-y-2">
          {upcoming.map((item) => (
            <li key={item.id} className="rounded-xl bg-white p-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-slate-900">{item.round_name}</p>
                <button
                  type="button"
                  aria-label={`Remove interview: ${item.round_name}`}
                  onClick={() => remove(item)}
                  className="text-sm font-medium text-red-700"
                >
                  Remove
                </button>
              </div>
              <p className="text-sm text-slate-600">
                {item.job_title}
                {item.company_name ? ` at ${item.company_name}` : ''}
              </p>
              <p className="text-sm text-slate-500">
                {new Date(item.scheduled_at).toLocaleString()}
              </p>
              {item.notes && <p className="mt-1 text-sm text-slate-600">{item.notes}</p>}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h4 className="text-sm font-semibold text-slate-700">Schedule an interview</h4>
        <div>
          <label htmlFor="interview-application" className="block text-sm font-medium text-slate-700">
            Application
          </label>
          <select
            id="interview-application"
            value={applicationId}
            onChange={(event) => setApplicationId(event.target.value)}
            disabled={applications === null}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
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
        <div className="grid gap-3 sm:grid-cols-2">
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
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Add interview'}
        </button>
      </form>
    </div>
  )
}   