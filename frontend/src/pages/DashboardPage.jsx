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
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-sm font-medium text-slate-600">{title}</p>
      {rate.rate === null ? (
        <p className="mt-2 text-sm text-slate-600">No submitted applications yet.</p>
      ) : (
        <>
          <p className="mt-1 text-3xl font-bold text-indigo-700">{percent(rate.rate)}</p>
          <p className="mt-1 text-xs text-slate-500">{`${rate.count} of ${rate.total} submitted`}</p>
          <p className="text-xs text-slate-500">
            {`Plausible range ${percent(rate.low)} to ${percent(rate.high)}`}
          </p>
        </>
      )}
    </div>
  )
}

function Heading({ children }) {
  return <h3 className="mt-8 text-lg font-semibold text-slate-900">{children}</h3>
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
      <h2 className="text-xl font-semibold text-slate-900">Welcome, {user.full_name}</h2>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {data === null && !error && <p className="mt-4 text-slate-600">Loading...</p>}

      {data && data.total === 0 && (
        <div className="mt-4 rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-slate-700">No applications yet.</p>
          <p className="mt-1 text-sm text-slate-600">
            Add your first application to see statistics here.
          </p>
          <Link
            to="/applications/new"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Add application
          </Link>
        </div>
      )}

      {data && data.total > 0 && (
        <>
          <p className="mt-1 text-sm text-slate-600">
            {`${data.total} applications tracked, ${data.submitted} submitted.`}
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <RateCard title="Interview rate" rate={data.interview_rate} />
            <RateCard title="Shortlisting rate" rate={data.shortlist_rate} />
            <RateCard title="Rejection rate" rate={data.rejection_rate} />
          </div>

          <Heading>Applications by status</Heading>
          <div className="mt-2 rounded-2xl bg-white p-4 shadow-sm">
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
            <p className="mt-2 text-sm text-slate-600">No applications with a date yet.</p>
          ) : (
            <div className="mt-2 rounded-2xl bg-white p-4 shadow-sm">
              <CountChart
                data={data.monthly}
                xKey="month"
                label={`Applications by month: ${data.monthly
                  .map((item) => `${item.month} ${item.count}`)
                  .join(', ')}`}
              />
            </div>
          )}
          {data.without_date > 0 && (
            <p className="mt-2 text-xs text-slate-500">
              {`${data.without_date} application(s) have no applied date and are not shown here.`}
            </p>
          )}

          <Heading>Companies</Heading>
          <table aria-label="Companies" className="mt-2 w-full overflow-hidden rounded-2xl bg-white text-left text-sm shadow-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2">Company</th>
                <th className="px-4 py-2">Applications</th>
                <th className="px-4 py-2">Interviews</th>
                <th className="px-4 py-2">Rejections</th>
              </tr>
            </thead>
            <tbody>
              {data.companies.map((company) => (
                <tr key={company.company} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium text-slate-900">{company.company}</td>
                  <td className="px-4 py-2">{company.applications}</td>
                  <td className="px-4 py-2">{company.interviews}</td>
                  <td className="px-4 py-2">{company.rejections}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <Heading>Most requested skills</Heading>
          {data.top_skills.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">
              No skills yet. Analyse a job description to see its skills here.
            </p>
          ) : (
            <ul aria-label="Most requested skills" className="mt-2 flex flex-wrap gap-2">
              {data.top_skills.map((item) => (
                <li key={item.skill} className="rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700">
                  {`${item.skill} · ${item.applications}`}
                </li>
              ))}
            </ul>
          )}

          <Heading>Skills and outcomes</Heading>
          {!data.insights_available ? (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {`You have ${data.submitted} submitted application(s). Outcomes by skill and job type appear after ${data.min_applications} submitted applications, and only for skills that appear in at least ${data.min_per_group} of them. Before that, the numbers would be too small to mean much.`}
            </p>
          ) : (
            <>
              <p className="mt-2 text-sm text-slate-600">
                Skills are listed by how many applications they appeared in, not by success. A
                skill appearing in applications that reached an interview does not mean the
                skill caused it.
              </p>
              {data.skill_outcomes.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">
                  {`No skill appears in at least ${data.min_per_group} submitted applications yet.`}
                </p>
              ) : (
                <table aria-label="Skills and outcomes" className="mt-2 w-full overflow-hidden rounded-2xl bg-white text-left text-sm shadow-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-2">Skill</th>
                      <th className="px-4 py-2">Applications</th>
                      <th className="px-4 py-2">Shortlisted</th>
                      <th className="px-4 py-2">Reached interview</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.skill_outcomes.map((item) => (
                      <tr key={item.skill} className="border-t border-slate-100">
                        <td className="px-4 py-2 font-medium text-slate-900">{item.skill}</td>
                        <td className="px-4 py-2">{item.applications}</td>
                        <td className="px-4 py-2">{describeRate(item.shortlisted)}</td>
                        <td className="px-4 py-2">{describeRate(item.interview)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <Heading>Job types</Heading>
              {data.job_type_outcomes.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">
                  {`No job type appears in at least ${data.min_per_group} submitted applications yet. Fill in the job type when you add an application.`}
                </p>
              ) : (
                <table aria-label="Job types" className="mt-2 w-full overflow-hidden rounded-2xl bg-white text-left text-sm shadow-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-2">Job type</th>
                      <th className="px-4 py-2">Applications</th>
                      <th className="px-4 py-2">Reached interview</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.job_type_outcomes.map((item) => (
                      <tr key={item.name} className="border-t border-slate-100">
                        <td className="px-4 py-2 font-medium text-slate-900">{item.name}</td>
                        <td className="px-4 py-2">{item.applications}</td>
                        <td className="px-4 py-2">{describeRate(item.interview)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

          <Heading>Upcoming interviews</Heading>
          <InterviewScheduler upcoming={data.upcoming_interviews} onChanged={refresh} />

          <details className="mt-8 text-sm text-slate-600">
            <summary className="cursor-pointer font-medium text-indigo-700">
              How these numbers are defined
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {Object.entries(data.definitions).map(([key, text]) => (
                <li key={key}>{text}</li>
              ))}
            </ul>
          </details>
          <p className="mt-4 text-xs text-slate-500">{data.notice}</p>
        </>
      )}
    </section>
  )
}