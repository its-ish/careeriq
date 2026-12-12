import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

const MAX_BYTES = 5 * 1024 * 1024

function groupByCategory(skills) {
  const groups = {}
  for (const skill of skills) {
    if (!groups[skill.category]) groups[skill.category] = []
    groups[skill.category].push(skill.name)
  }
  return Object.entries(groups)
}

function Section({ title, children }) {
  return (
    <div className="mt-6">
      <h4 className="eyebrow">{title}</h4>
      <div className="mt-2">{children}</div>
    </div>
  )
}

function ResumeDetail({ resume }) {
  const groups = groupByCategory(resume.skills)

  return (
    <article className="card mt-6 p-6">
      <h3 className="section-title">{resume.file_name}</h3>
      <p className="text-sm text-muted">
        Uploaded {new Date(resume.uploaded_at).toLocaleDateString()}
      </p>

      <Section title="Skills found">
        {groups.length === 0 ? (
          <p className="text-muted">
            No skills from our list were found. The list covers common technical skills
            and does not include everything.
          </p>
        ) : (
          groups.map(([category, names]) => (
            <div key={category} className="mb-3">
              <p className="text-sm font-medium text-ink">{category}</p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {names.map((name) => (
                  <li key={name} className="chip">
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </Section>

      <Section title="Education">
        {resume.education ? (
          <p className="whitespace-pre-line text-ink">{resume.education}</p>
        ) : (
          <p className="text-muted">
            Not detected. Resumes with unusual headings or column layouts may not be
            recognised.
          </p>
        )}
      </Section>

      <Section title="Experience">
        {resume.experience ? (
          <p className="whitespace-pre-line text-ink">{resume.experience}</p>
        ) : (
          <p className="text-muted">
            Not detected. Resumes with unusual headings or column layouts may not be
            recognised.
          </p>
        )}
      </Section>

      <details className="mt-6">
        <summary className="link cursor-pointer text-sm">Show extracted text</summary>
        <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-cream/50 p-3 text-xs text-ink">
          {resume.extracted_text}
        </pre>
      </details>
    </article>
  )
}

export default function ResumesPage() {
  const { logout } = useAuth()
  const [resumes, setResumes] = useState(null)
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/resumes')
      .then((data) => {
        if (!cancelled) setResumes(data)
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) logout()
        setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [logout, refreshKey])

  async function handleUpload(event) {
    event.preventDefault()
    const form = event.currentTarget
    const file = form.elements.file.files[0]
    setError('')

    if (!file) {
      setError('Choose a PDF file first.')
      return
    }
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only .pdf files are accepted.')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('The file is larger than 5 MB.')
      return
    }

    const data = new FormData()
    data.append('file', file)

    setUploading(true)
    try {
      const created = await apiRequest('/api/resumes', { method: 'POST', formData: data })
      setSelected(created)
      setRefreshKey((key) => key + 1)
      form.reset()
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  async function openResume(id) {
    setError('')
    try {
      setSelected(await apiRequest(`/api/resumes/${id}`))
    } catch (err) {
      setError(err.message)
    }
  }

  async function removeResume(item) {
    if (!window.confirm(`Delete "${item.file_name}"?`)) return
    setError('')
    try {
      await apiRequest(`/api/resumes/${item.id}`, { method: 'DELETE' })
      if (selected && selected.id === item.id) setSelected(null)
      setRefreshKey((key) => key + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h2 className="page-title">Resumes</h2>
      <p className="mt-2 text-sm text-muted">
        Upload a text-based PDF (up to 5 MB). Scanned or image-only PDFs are not supported yet.
      </p>

      <form onSubmit={handleUpload} className="card mt-6 flex flex-wrap items-end gap-4 p-4">
        <div>
          <label htmlFor="resume-file" className="label">
            Resume (PDF)
          </label>
          <input
            id="resume-file"
            name="file"
            type="file"
            accept=".pdf,application/pdf"
            className="mt-1 block text-sm text-ink file:mr-3 file:rounded-lg file:border file:border-field file:bg-paper file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-whisper"
          />
        </div>
        <button type="submit" disabled={uploading} className="btn btn-primary">
          {uploading ? 'Uploading...' : 'Upload'}
        </button>
      </form>

      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}

      {selected && <ResumeDetail resume={selected} />}

      <h3 className="section-title mt-10">Your resumes</h3>
      {resumes === null && !error && <p className="mt-2 text-muted">Loading...</p>}
      {resumes !== null && resumes.length === 0 && (
        <p className="mt-2 text-muted">No resumes uploaded yet.</p>
      )}
      {resumes !== null && resumes.length > 0 && (
        <ul aria-label="Uploaded resumes" className="mt-3 space-y-2">
          {resumes.map((item) => (
            <li key={item.id} className="card flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium text-ink">{item.file_name}</p>
                <p className="text-sm text-muted">
                  {new Date(item.uploaded_at).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => openResume(item.id)} className="link text-sm">
                  View
                </button>
                <button
                  type="button"
                  onClick={() => removeResume(item)}
                  className="btn btn-danger px-3 py-1 text-xs"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}