import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { apiRequest } from '../api/client'
import ApplicationForm from '../components/ApplicationForm'

function BackLink() {
  return (
    <Link to="/applications" className="text-sm font-medium text-indigo-700">
      ← Back to applications
    </Link>
  )
}

export function AddApplicationPage() {
  const navigate = useNavigate()

  async function handleSubmit(payload) {
    await apiRequest('/api/applications', { method: 'POST', json: payload })
    navigate('/applications')
  }

  return (
    <section>
      <BackLink />
      <h2 className="mt-3 text-xl font-semibold text-slate-900">Add application</h2>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
        <ApplicationForm submitLabel="Save application" onSubmit={handleSubmit} />
      </div>
    </section>
  )
}

export function EditApplicationPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [application, setApplication] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiRequest(`/api/applications/${id}`)
      .then((data) => {
        if (!cancelled) setApplication(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleSubmit(payload) {
    await apiRequest(`/api/applications/${id}`, { method: 'PATCH', json: payload })
    navigate('/applications')
  }

  return (
    <section>
      <BackLink />
      <h2 className="mt-3 text-xl font-semibold text-slate-900">Edit application</h2>
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {!application && !error && <p className="mt-4 text-slate-600">Loading...</p>}
      {application && (
        <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
          <ApplicationForm
            initial={{
              company_name: application.company_name ?? '',
              job_title: application.job_title,
              location: application.location ?? '',
              job_type: application.job_type ?? '',
              posting_url: application.posting_url ?? '',
              status: application.status,
              applied_date: application.applied_date ?? '',
              job_description: application.job_description ?? '',
              notes: application.notes ?? '',
            }}
            submitLabel="Save changes"
            onSubmit={handleSubmit}
          />
        </div>
      )}
    </section>
  )
}