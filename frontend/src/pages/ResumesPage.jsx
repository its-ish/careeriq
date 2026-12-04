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
    <div className="mt-5">
      <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h4>
      <div className="mt-2">{children}</div>
    </div>
  )
}

function ResumeDetail({ resume }) {
  const groups = groupByCategory(resume.skills)

  return (
    <article className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
      <h3 className="text-lg font-semibold text-slate-900">{resume.file_name}</h3>
      <p className="text-sm text-slate-500">
        Uploaded {new Date(resume.uploaded_at).toLocaleDateString()}
      </p>

      <Section title="Skills found">
        {groups.length === 0 ? (
          <p className="text-slate-600">
            No skills from our list were found. The list covers common technical skills
            and does not include everything.
          </p>
        ) : (
          groups.map(([category, names]) => (
            <div key={category} className="mb-3">
              <p className="text-sm font-medium text-slate-700">{category}</p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {names.map((name) => (
                  <li
                    key={name}
                    className="rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700"
                  >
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
          <p className="whitespace-pre-line text-slate-700">{resume.education}</p>
        ) : (
          <p className="text-slate-600">
            Not detected. Resumes with unusual headings or column layouts may not be
            recognised.
          </p>
        )}
      </Section>

      <Section title="Experience">
        {resume.experience ? (
          <p className="whitespace-pre-line text-slate-700">{resume.experience}</p>
        ) : (
          <p className="text-slate-600">
            Not detected. Resumes with unusual headings or column layouts may not be
            recognised.
          </p>
        )}
      </Section>

      <details className="mt-5">
        <summary className="cursor-pointer text-sm font-medium text-indigo-700">
          Show extracted text
        </summary>
        <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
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
      <h2 className="text-xl font-semibold text-slate-900">Resumes</h2>
      <p className="mt-1 text-sm text-slate-600">
        Upload a text-based PDF (up to 5 MB). Scanned or image-only PDFs are not supported yet.
      </p>

      <form onSubmit={handleUpload} className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="resume-file" className="block text-sm font-medium text-slate-700">
            Resume (PDF)
          </label>
          <input
            id="resume-file"
            name="file"
            type="file"
            accept=".pdf,application/pdf"
            className="mt-1 block text-sm text-slate-700"
          />
        </div>
        <button
          type="submit"
          disabled={uploading}
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {uploading ? 'Uploading...' : 'Upload'}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {selected && <ResumeDetail resume={selected} />}

      <h3 className="mt-8 text-lg font-semibold text-slate-900">Your resumes</h3>
      {resumes === null && !error && <p className="mt-2 text-slate-600">Loading...</p>}
      {resumes !== null && resumes.length === 0 && (
        <p className="mt-2 text-slate-600">No resumes uploaded yet.</p>
      )}
      {resumes !== null && resumes.length > 0 && (
        <ul aria-label="Uploaded resumes" className="mt-3 space-y-2">
          {resumes.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between rounded-xl bg-white p-3 shadow-sm"
            >
              <div>
                <p className="font-medium text-slate-900">{item.file_name}</p>
                <p className="text-sm text-slate-500">
                  {new Date(item.uploaded_at).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => openResume(item.id)}
                  className="text-sm font-medium text-indigo-700"
                >
                  View
                </button>
                <button
                  type="button"
                  onClick={() => removeResume(item)}
                  className="text-sm font-medium text-red-700"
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