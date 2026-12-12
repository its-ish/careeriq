import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import CountChart from '../components/CountChart'
import InterviewScheduler from '../components/InterviewScheduler'

function percent(value) {
  return `${Math.round(value * 100)}%`
}

function describeRate(rate) {
  return `${rate.count} of ${rate.total} (${percent(rate.rate)}, range ${percent(rate.low)} to ${percent(rate.high)})`
}

function RateCard({ title, rate }) {
  return (
    <div className="card p-5">
      <p className="eyebrow">{title}</p>
      {rate.rate === null ? (
        <p className="mt-3 text-sm text-muted">No submitted applications yet.</p>
      ) : (
        <>
          <p className="mt-2 font-display text-4xl font-semibold text-blood">
            {percent(rate.rate)}
          </p>
          <p className="mt-1 text-xs text-muted">{`${rate.count} of ${rate.total} submitted`}</p>
          <p className="text-xs text-muted">
            {`Plausible range ${percent(rate.low)} to ${percent(rate.high)}`}
          </p>
        </>
      )}
    </div>
  )
}

function Heading({ children }) {
  return <h3 className="section-title mt-10">{children}</h3>
}

function DataTable({ label, headings, children }) {
  return (
    <div className="card mt-3 overflow-x-auto">
      <table aria-label={label} className="w-full min-w-max text-left text-sm">
        <thead className="bg-whisper/40 text-ink">
          <tr>
            {headings.map((heading) => (
              <th key={heading} className="px-4 py-2 font-semibold">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = useCallback(() => setRefreshKey((key) => key + 1), [])

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/analytics')
      .then((result) => {
        if (cancelled) return
        setData(result)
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
  }, [logout, refreshKey])

  return (
    <section>
      <h2 className="page-title">Welcome, {user.full_name}</h2>

      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}
      {data === null && !error && <p className="mt-4 text-muted">Loading...</p>}

      {data && data.total === 0 && (
        <div className="card mt-6 p-8">
          <p className="section-title">No applications yet.</p>
          <p className="mt-2 text-sm text-muted">
            Add your first application to see statistics here.
          </p>
          <Link to="/applications/new" className="btn btn-primary mt-5">
            Add application
          </Link>
        </div>
      )}

      {data && data.total > 0 && (
        <>
          <p className="mt-2 text-sm text-muted">
            {`${data.total} applications tracked, ${data.submitted} submitted.`}
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <RateCard title="Interview rate" rate={data.interview_rate} />
            <RateCard title="Shortlisting rate" rate={data.shortlist_rate} />
            <RateCard title="Rejection rate" rate={data.rejection_rate} />
          </div>

          <Heading>Applications by status</Heading>
          <div className="card mt-3 p-4">
            <CountChart
              data={data.by_status}
              xKey="status"
              label={`Applications by status: ${data.by_status
                .map((item) => `${item.status} ${item.count}`)
                .join(', ')}`}
            />
          </div>

          <Heading>Applications by month</Heading>
          {data.monthly.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No applications with a date yet.</p>
          ) : (
            <div className="card mt-3 p-4">
              <CountChart
                data={data.monthly}
                xKey="month"
                color="var(--color-field, #81756c)"
                label={`Applications by month: ${data.monthly
                  .map((item) => `${item.month} ${item.count}`)
                  .join(', ')}`}
              />
            </div>
          )}
          {data.without_date > 0 && (
            <p className="mt-2 text-xs text-muted">
              {`${data.without_date} application(s) have no applied date and are not shown here.`}
            </p>
          )}

          <Heading>Companies</Heading>
          <DataTable
            label="Companies"
            headings={['Company', 'Applications', 'Interviews', 'Rejections']}
          >
            {data.companies.map((company) => (
              <tr key={company.company} className="border-t border-line">
                <td className="px-4 py-2 font-medium text-ink">{company.company}</td>
                <td className="px-4 py-2">{company.applications}</td>
                <td className="px-4 py-2">{company.interviews}</td>
                <td className="px-4 py-2">{company.rejections}</td>
              </tr>
            ))}
          </DataTable>

          <Heading>Most requested skills</Heading>
          {data.top_skills.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No skills yet. Analyse a job description to see its skills here.
            </p>
          ) : (
            <ul aria-label="Most requested skills" className="mt-3 flex flex-wrap gap-2">
              {data.top_skills.map((item) => (
                <li key={item.skill} className="chip">
                  {`${item.skill} · ${item.applications}`}
                </li>
              ))}
            </ul>
          )}

          <Heading>Skills and outcomes</Heading>
          {!data.insights_available ? (
            <p className="alert alert-info mt-3">
              {`You have ${data.submitted} submitted application(s). Outcomes by skill and job type appear after ${data.min_applications} submitted applications, and only for skills that appear in at least ${data.min_per_group} of them. Before that, the numbers would be too small to mean much.`}
            </p>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted">
                Skills are listed by how many applications they appeared in, not by success. A
                skill appearing in applications that reached an interview does not mean the
                skill caused it.
              </p>
              {data.skill_outcomes.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  {`No skill appears in at least ${data.min_per_group} submitted applications yet.`}
                </p>
              ) : (
                <DataTable
                  label="Skills and outcomes"
                  headings={['Skill', 'Applications', 'Shortlisted', 'Reached interview']}
                >
                  {data.skill_outcomes.map((item) => (
                    <tr key={item.skill} className="border-t border-line">
                      <td className="px-4 py-2 font-medium text-ink">{item.skill}</td>
                      <td className="px-4 py-2">{item.applications}</td>
                      <td className="px-4 py-2">{describeRate(item.shortlisted)}</td>
                      <td className="px-4 py-2">{describeRate(item.interview)}</td>
                    </tr>
                  ))}
                </DataTable>
              )}

              <Heading>Job types</Heading>
              {data.job_type_outcomes.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  {`No job type appears in at least ${data.min_per_group} submitted applications yet. Fill in the job type when you add an application.`}
                </p>
              ) : (
                <DataTable
                  label="Job types"
                  headings={['Job type', 'Applications', 'Reached interview']}
                >
                  {data.job_type_outcomes.map((item) => (
                    <tr key={item.name} className="border-t border-line">
                      <td className="px-4 py-2 font-medium text-ink">{item.name}</td>
                      <td className="px-4 py-2">{item.applications}</td>
                      <td className="px-4 py-2">{describeRate(item.interview)}</td>
                    </tr>
                  ))}
                </DataTable>
              )}
            </>
          )}

          <Heading>Upcoming interviews</Heading>
          <InterviewScheduler upcoming={data.upcoming_interviews} onChanged={refresh} />

          <details className="mt-10 text-sm text-muted">
            <summary className="cursor-pointer font-medium text-blood">
              How these numbers are defined
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {Object.entries(data.definitions).map(([key, text]) => (
                <li key={key}>{text}</li>
              ))}
            </ul>
          </details>
          <p className="mt-4 text-xs text-muted">{data.notice}</p>
        </>
      )}
    </section>
  )
}