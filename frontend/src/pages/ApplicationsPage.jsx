import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { STATUSES, STATUS_STYLES } from '../applications/statuses'
import { useAuth } from '../auth/useAuth'
import TextField from '../components/TextField'

const PAGE_SIZE = 10

export default function ApplicationsPage() {
  const { logout } = useAuth()
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [offset, setOffset] = useState(0)
  const [page, setPage] = useState(null)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams({ limit: PAGE_SIZE, offset })
    if (query) params.set('search', query)
    if (status) params.set('status', status)

    apiRequest(`/api/applications?${params}`)
      .then((data) => {
        if (cancelled) return
        setPage(data)
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) logout()
        setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [query, status, offset, logout, refreshKey])

  function handleSearch(event) {
    event.preventDefault()
    setOffset(0)
    setQuery(searchText.trim())
  }

  function handleStatusChange(event) {
    setOffset(0)
    setStatus(event.target.value)
  }

  async function changeStatus(item, newStatus) {
    try {
      await apiRequest(`/api/applications/${item.id}`, {
        method: 'PATCH',
        json: { status: newStatus },
      })
      setRefreshKey((key) => key + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete "${item.job_title}" at ${item.company_name}?`)) return
    try {
      await apiRequest(`/api/applications/${item.id}`, { method: 'DELETE' })
      if (page.items.length === 1 && offset > 0) setOffset(offset - PAGE_SIZE)
      setRefreshKey((key) => key + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  const total = page?.total ?? 0
  const from = total === 0 ? 0 : offset + 1
  const to = Math.min(offset + PAGE_SIZE, total)

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="page-title">Applications</h2>
        <Link to="/applications/new" className="btn btn-primary">
          Add application
        </Link>
      </div>

      <form onSubmit={handleSearch} className="card mt-6 flex flex-wrap items-end gap-4 p-4">
        <div className="min-w-48 flex-1">
          <TextField
            id="search"
            label="Search"
            placeholder="Company or job title"
            maxLength={100}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="status" className="label">
            Status
          </label>
          <select
            id="status"
            value={status}
            onChange={handleStatusChange}
            className="field mt-1 w-auto"
          >
            <option value="">All statuses</option>
            {STATUSES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}

      {page === null && !error && <p className="mt-6 text-muted">Loading...</p>}

      {page !== null && page.items.length === 0 && (
        <p className="card mt-6 p-6 text-muted">No applications found.</p>
      )}

      {page !== null && page.items.length > 0 && (
        <>
          <ul aria-label="Applications" className="mt-6 space-y-3">
            {page.items.map((item) => (
              <li key={item.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{item.job_title}</p>
                    <p className="text-sm text-muted">{item.company_name}</p>
                  </div>
                  <select
                    aria-label={`Status for ${item.job_title}`}
                    value={item.status}
                    onChange={(event) => changeStatus(item, event.target.value)}
                    className={`rounded-full border-0 px-3 py-1 text-xs font-medium ${STATUS_STYLES[item.status]}`}
                  >
                    {STATUSES.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                {(item.location || item.applied_date) && (
                  <p className="mt-2 text-sm text-muted">
                    {[item.location, item.applied_date && `Applied ${item.applied_date}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                <div className="mt-4 flex items-center gap-4 text-sm">
                  <Link to={`/applications/${item.id}/edit`} className="link">
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => remove(item)}
                    className="btn btn-danger px-3 py-1 text-xs"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between text-sm text-muted">
            <p>
              Showing {from}–{to} of {total}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className="btn btn-secondary px-3 py-1 text-xs"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className="btn btn-secondary px-3 py-1 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}