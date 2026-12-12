import { useState } from 'react'

import { STATUSES } from '../applications/statuses'
import TextField from './TextField'

const EMPTY = {
  company_name: '',
  job_title: '',
  location: '',
  job_type: '',
  posting_url: '',
  status: 'Wishlist',
  applied_date: '',
  job_description: '',
  notes: '',
}

function toPayload(values) {
  const payload = {}
  for (const [key, value] of Object.entries(values)) {
    const trimmed = typeof value === 'string' ? value.trim() : value
    payload[key] = trimmed === '' ? null : trimmed
  }
  payload.company_name = values.company_name.trim()
  payload.job_title = values.job_title.trim()
  payload.status = values.status
  return payload
}

export default function ApplicationForm({ initial, submitLabel, onSubmit }) {
  const [values, setValues] = useState({ ...EMPTY, ...initial })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function change(field) {
    return (event) => setValues({ ...values, [field]: event.target.value })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await onSubmit(toPayload(values))
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <TextField
        id="company"
        label="Company"
        required
        maxLength={150}
        value={values.company_name}
        onChange={change('company_name')}
      />
      <TextField
        id="title"
        label="Job title"
        required
        maxLength={150}
        value={values.job_title}
        onChange={change('job_title')}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="location"
          label="Location"
          maxLength={150}
          value={values.location}
          onChange={change('location')}
        />
        <TextField
          id="job-type"
          label="Job type"
          placeholder="Full-time, Internship..."
          maxLength={50}
          value={values.job_type}
          onChange={change('job_type')}
        />
      </div>
      <TextField
        id="url"
        label="Job posting URL"
        type="url"
        maxLength={500}
        value={values.posting_url}
        onChange={change('posting_url')}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="form-status" className="label">
            Status
          </label>
          <select
            id="form-status"
            value={values.status}
            onChange={change('status')}
            className="field mt-1"
          >
            {STATUSES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <TextField
          id="applied-date"
          label="Applied date"
          type="date"
          value={values.applied_date}
          onChange={change('applied_date')}
        />
      </div>
      <div>
        <label htmlFor="description" className="label">
          Job description
        </label>
        <textarea
          id="description"
          rows={5}
          maxLength={20000}
          value={values.job_description}
          onChange={change('job_description')}
          className="field mt-1"
        />
      </div>
      <div>
        <label htmlFor="notes" className="label">
          Notes
        </label>
        <textarea
          id="notes"
          rows={3}
          maxLength={5000}
          value={values.notes}
          onChange={change('notes')}
          className="field mt-1"
        />
      </div>
      {error && (
        <p role="alert" className="alert alert-error">
          {error}
        </p>
      )}
      <button type="submit" disabled={submitting} className="btn btn-primary px-5">
        {submitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  )
}