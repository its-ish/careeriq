import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { apiRequest } from '../api/client'
import ApplicationForm from '../components/ApplicationForm'

function BackLink() {
  return (
    <Link to="/applications" className="link text-sm">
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
      <h2 className="page-title mt-4">Add application</h2>
      <div className="card mt-6 p-6">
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
      <h2 className="page-title mt-4">Edit application</h2>
      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}
      {!application && !error && <p className="mt-4 text-muted">Loading...</p>}
      {application && (
        <div className="card mt-6 p-6">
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