import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

function SkillGroup({ title, names, tone }) {
  return (
    <div className="mt-5">
      <h4 className="eyebrow">{title}</h4>
      {names.length === 0 ? (
        <p className="mt-2 text-sm text-muted">None</p>
      ) : (
        <ul aria-label={title} className="mt-2 flex flex-wrap gap-2">
          {names.map((name) => (
            <li key={name} className={`rounded-full px-3 py-1 text-sm font-medium ${tone}`}>
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Report({ report }) {
  const required = report.required_matched.length + report.required_missing.length
  const coverage = report.skill_coverage

  return (
    <article className="card mt-6 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg bg-whisper/40 p-4">
          <p className="eyebrow">Semantic similarity</p>
          <p className="mt-2 font-display text-3xl font-semibold text-blood">
            {report.semantic_similarity === null
              ? 'Not available'
              : report.semantic_similarity.toFixed(2)}
          </p>
          <p className="mt-2 text-xs text-muted">
            A score from the meaning of the two texts. It is not a percentage, so use it
            to compare jobs with each other.
          </p>
        </div>
        <div className="rounded-lg bg-whisper/40 p-4">
          <p className="eyebrow">Required skill coverage</p>
          {coverage === null ? (
            <p className="mt-2 text-sm text-ink">
              No required skills were found in this job description, so coverage cannot be
              calculated.
            </p>
          ) : (
            <>
              <p className="mt-2 font-display text-3xl font-semibold text-blood">
                {`${Math.round(coverage * 100)}% of required skills found`}
              </p>
              <p className="mt-2 text-xs text-muted">
                {`${report.required_matched.length} of ${required} required skills`}
              </p>
            </>
          )}
        </div>
      </div>

      <SkillGroup
        title="Matched required skills"
        names={report.required_matched}
        tone="bg-success-bg text-success"
      />
      <SkillGroup
        title="Missing required skills"
        names={report.required_missing}
        tone="bg-danger-bg text-danger"
      />
      <SkillGroup
        title="Matched preferred skills"
        names={report.preferred_matched}
        tone="bg-success-bg text-success"
      />
      <SkillGroup
        title="Missing preferred skills"
        names={report.preferred_missing}
        tone="bg-warning-bg text-warning"
      />

      <h4 className="eyebrow mt-8">Most relevant parts of your resume</h4>
      {report.top_matches.length === 0 ? (
        <p className="mt-2 text-sm text-muted">None</p>
      ) : (
        <ul aria-label="Relevant experience" className="mt-2 space-y-3">
          {report.top_matches.map((item) => (
            <li
              key={item.job_text}
              className="rounded-lg border border-line bg-cream/50 p-3 text-sm"
            >
              <p className="text-muted">Job asks for: {item.job_text}</p>
              <p className="mt-1 text-ink">Your resume: {item.resume_text}</p>
              <p className="mt-1 text-xs text-muted">Similarity {item.score.toFixed(2)}</p>
            </li>
          ))}
        </ul>
      )}

      <Link to={`/gap/${report.id}`} className="btn btn-primary mt-8">
        View skill gap and improvement plan
      </Link>

      <p className="mt-4 text-xs text-muted">{report.notice}</p>
    </article>
  )
}

export default function MatchPage() {
  const { logout } = useAuth()
  const [resumes, setResumes] = useState(null)
  const [applications, setApplications] = useState(null)
  const [resumeId, setResumeId] = useState('')
  const [applicationId, setApplicationId] = useState('')
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [comparing, setComparing] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      apiRequest('/api/resumes'),
      apiRequest('/api/applications?limit=100&offset=0'),
    ])
      .then(([resumeList, applicationPage]) => {
        if (cancelled) return
        setResumes(resumeList)
        setApplications(applicationPage.items)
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

  async function handleCompare(event) {
    event.preventDefault()
    setError('')
    const application = applications?.find((item) => String(item.id) === applicationId)
    if (!resumeId) {
      setError('Choose a resume first.')
      return
    }
    if (!application) {
      setError('Choose a job application first.')
      return
    }

    setComparing(true)
    setReport(null)
    try {
      const data = await apiRequest('/api/matches', {
        method: 'POST',
        json: { resume_id: Number(resumeId), job_id: application.job_id },
      })
      setReport(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setComparing(false)
    }
  }

  const loaded = resumes !== null && applications !== null
  const missingData = loaded && (resumes.length === 0 || applications.length === 0)

  return (
    <section>
      <h2 className="page-title">Match a resume to a job</h2>
      <p className="mt-2 text-sm text-muted">
        Compare one of your resumes with a job you are tracking. The job needs a description.
      </p>

      {missingData && (
        <p className="alert alert-warning mt-4">
          You need at least one resume and one application with a job description.{' '}
          <Link to="/resumes" className="link">
            Resumes
          </Link>{' '}
          ·{' '}
          <Link to="/applications" className="link">
            Applications
          </Link>
        </p>
      )}

      <form onSubmit={handleCompare} className="card mt-6 space-y-4 p-6">
        <div>
          <label htmlFor="match-resume" className="label">
            Resume
          </label>
          <select
            id="match-resume"
            value={resumeId}
            onChange={(event) => setResumeId(event.target.value)}
            disabled={!loaded}
            className="field mt-1"
          >
            <option value="">{loaded ? 'Choose a resume' : 'Loading...'}</option>
            {resumes?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.file_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="match-job" className="label">
            Job application
          </label>
          <select
            id="match-job"
            value={applicationId}
            onChange={(event) => setApplicationId(event.target.value)}
            disabled={!loaded}
            className="field mt-1"
          >
            <option value="">{loaded ? 'Choose a job application' : 'Loading...'}</option>
            {applications?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.job_title} at {item.company_name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={comparing} className="btn btn-primary">
          {comparing ? 'Comparing...' : 'Compare'}
        </button>
        {comparing && (
          <p className="text-sm text-muted">
            The first comparison can take a few seconds while the language model loads.
          </p>
        )}
      </form>

      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}

      {report && <Report report={report} />}
    </section>
  )
}