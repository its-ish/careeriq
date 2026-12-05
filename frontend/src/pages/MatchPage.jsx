import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

function SkillGroup({ title, names, tone }) {
  return (
    <div className="mt-4">
      <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h4>
      {names.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">None</p>
      ) : (
        <ul aria-label={title} className="mt-2 flex flex-wrap gap-2">
          {names.map((name) => (
            <li key={name} className={`rounded-full px-3 py-1 text-sm ${tone}`}>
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
    <article className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-4">
          <p className="text-sm font-medium text-slate-600">Semantic similarity</p>
          <p className="mt-1 text-3xl font-bold text-indigo-700">
            {report.semantic_similarity === null
              ? 'Not available'
              : report.semantic_similarity.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            A score from the meaning of the two texts. It is not a percentage, so use it
            to compare jobs with each other.
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <p className="text-sm font-medium text-slate-600">Required skill coverage</p>
          {coverage === null ? (
            <p className="mt-1 text-sm text-slate-700">
              No required skills were found in this job description, so coverage cannot be
              calculated.
            </p>
          ) : (
            <>
              <p className="mt-1 text-3xl font-bold text-indigo-700">
                {`${Math.round(coverage * 100)}% of required skills found`}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {`${report.required_matched.length} of ${required} required skills`}
              </p>
            </>
          )}
        </div>
      </div>

      <SkillGroup
        title="Matched required skills"
        names={report.required_matched}
        tone="bg-green-50 text-green-800"
      />
      <SkillGroup
        title="Missing required skills"
        names={report.required_missing}
        tone="bg-red-50 text-red-800"
      />
      <SkillGroup
        title="Matched preferred skills"
        names={report.preferred_matched}
        tone="bg-green-50 text-green-800"
      />
      <SkillGroup
        title="Missing preferred skills"
        names={report.preferred_missing}
        tone="bg-amber-50 text-amber-800"
      />

      <h4 className="mt-6 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Most relevant parts of your resume
      </h4>
      {report.top_matches.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">None</p>
      ) : (
        <ul aria-label="Relevant experience" className="mt-2 space-y-3">
          {report.top_matches.map((item) => (
            <li key={item.job_text} className="rounded-xl bg-slate-50 p-3 text-sm">
              <p className="text-slate-500">Job asks for: {item.job_text}</p>
              <p className="mt-1 text-slate-800">Your resume: {item.resume_text}</p>
              <p className="mt-1 text-xs text-slate-500">
                Similarity {item.score.toFixed(2)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <Link
        to={`/gap/${report.id}`}
        className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        View skill gap and improvement plan
      </Link>

      <p className="mt-4 text-xs text-slate-500">{report.notice}</p>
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
      <h2 className="text-xl font-semibold text-slate-900">Match a resume to a job</h2>
      <p className="mt-1 text-sm text-slate-600">
        Compare one of your resumes with a job you are tracking. The job needs a description.
      </p>

      {missingData && (
        <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          You need at least one resume and one application with a job description.{' '}
          <Link to="/resumes" className="font-medium underline">
            Resumes
          </Link>{' '}
          ·{' '}
          <Link to="/applications" className="font-medium underline">
            Applications
          </Link>
        </p>
      )}

      <form onSubmit={handleCompare} className="mt-4 space-y-4">
        <div>
          <label htmlFor="match-resume" className="block text-sm font-medium text-slate-700">
            Resume
          </label>
          <select
            id="match-resume"
            value={resumeId}
            onChange={(event) => setResumeId(event.target.value)}
            disabled={!loaded}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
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
          <label htmlFor="match-job" className="block text-sm font-medium text-slate-700">
            Job application
          </label>
          <select
            id="match-job"
            value={applicationId}
            onChange={(event) => setApplicationId(event.target.value)}
            disabled={!loaded}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
          >
            <option value="">{loaded ? 'Choose a job application' : 'Loading...'}</option>
            {applications?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.job_title} at {item.company_name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={comparing}
          className="rounded-lg bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {comparing ? 'Comparing...' : 'Compare'}
        </button>
        {comparing && (
          <p className="text-sm text-slate-600">
            The first comparison can take a few seconds while the language model loads.
          </p>
        )}
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {report && <Report report={report} />}
    </section>
  )
}