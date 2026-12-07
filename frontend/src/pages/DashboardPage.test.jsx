import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import DashboardPage from './DashboardPage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')
vi.mock('recharts', async () => {
  const { createElement } = await import('react')
  const Box = ({ children }) => createElement('div', null, children)
  const Nothing = () => null
  return {
    ResponsiveContainer: Box,
    BarChart: Box,
    Bar: Nothing,
    CartesianGrid: Nothing,
    Tooltip: Nothing,
    XAxis: Nothing,
    YAxis: Nothing,
  }
})

const NO_RATE = { count: 0, total: 0, rate: null, low: null, high: null }

const ANALYTICS = {
  total: 6,
  submitted: 5,
  by_status: [
    { status: 'Wishlist', count: 1 },
    { status: 'Applied', count: 3 },
    { status: 'Assessment', count: 0 },
    { status: 'Shortlisted', count: 0 },
    { status: 'Interview', count: 2 },
    { status: 'Offer Received', count: 0 },
    { status: 'Rejected', count: 0 },
  ],
  interview_rate: { count: 2, total: 5, rate: 0.4, low: 0.118, high: 0.769 },
  shortlist_rate: { count: 1, total: 5, rate: 0.2, low: 0.036, high: 0.624 },
  rejection_rate: { count: 0, total: 5, rate: 0, low: 0, high: 0.434 },
  monthly: [
    { month: '2026-10', count: 2 },
    { month: '2026-11', count: 3 },
  ],
  without_date: 1,
  companies: [
    { company: 'Acme', applications: 4, interviews: 1, rejections: 0 },
    { company: 'Beta', applications: 2, interviews: 1, rejections: 0 },
  ],
  top_skills: [
    { skill: 'Python', applications: 3 },
    { skill: 'Docker', applications: 1 },
  ],
  insights_available: false,
  min_applications: 15,
  min_per_group: 4,
  skill_outcomes: [],
  job_type_outcomes: [],
  upcoming_interviews: [
    {
      id: 4,
      application_id: 3,
      job_title: 'Developer',
      company_name: 'Acme',
      scheduled_at: '2099-01-01T10:00:00Z',
      round_name: 'Technical round',
      notes: 'Bring a laptop',
    },
  ],
  definitions: {
    submitted: 'A submitted application is one that has left Wishlist.',
    interview: 'A submitted application that ever reached Interview or Offer Received.',
  },
  notice: 'These figures describe your own applications only.',
}

const EMPTY = {
  ...ANALYTICS,
  total: 0,
  submitted: 0,
  monthly: [],
  companies: [],
  top_skills: [],
  upcoming_interviews: [],
  without_date: 0,
}

const APPLICATIONS = {
  items: [{ id: 3, job_id: 7, job_title: 'Developer', company_name: 'Acme' }],
  total: 1,
  limit: 100,
  offset: 0,
}

function mockApi(analytics = ANALYTICS) {
  apiRequest.mockImplementation((path) => {
    if (path === '/api/analytics') {
      return analytics instanceof Error ? Promise.reject(analytics) : Promise.resolve(analytics)
    }
    if (path.startsWith('/api/applications')) return Promise.resolve(APPLICATIONS)
    return Promise.reject(new Error(`Unexpected request: ${path}`))
  })
}

function renderPage(analytics) {
  mockApi(analytics)
  render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuth.mockReturnValue({ user: { full_name: 'Test User' }, logout: vi.fn() })
})

describe('DashboardPage', () => {
  it('loads the analytics for the signed-in user', async () => {
    renderPage()

    expect(await screen.findByText('Welcome, Test User')).toBeInTheDocument()
    await screen.findByText('Interview rate')
    expect(apiRequest).toHaveBeenCalledWith('/api/analytics')
  })

  it('shows each rate with its counts and a plausible range', async () => {
    renderPage()

    expect(await screen.findByText('40%')).toBeInTheDocument()
    expect(screen.getByText('2 of 5 submitted')).toBeInTheDocument()
    expect(screen.getByText('Plausible range 12% to 77%')).toBeInTheDocument()
  })

  it('says so when there are no submitted applications yet', async () => {
    renderPage({
      ...ANALYTICS,
      total: 2,
      submitted: 0,
      interview_rate: NO_RATE,
      shortlist_rate: NO_RATE,
      rejection_rate: NO_RATE,
    })

    const messages = await screen.findAllByText('No submitted applications yet.')

    expect(messages).toHaveLength(3)
  })

  it('describes the charts in text', async () => {
    renderPage()

    expect(
      await screen.findByRole('img', { name: /Applications by status: .*Applied 3/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /Applications by month: .*2026-11 3/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('1 application(s) have no applied date and are not shown here.'),
    ).toBeInTheDocument()
  })

  it('explains that insights wait for enough applications', async () => {
    renderPage()

    expect(await screen.findByText(/appear after 15 submitted applications/)).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Skills and outcomes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Job types' })).not.toBeInTheDocument()
  })

  it('shows skill and job type outcomes with counts once there is enough data', async () => {
    renderPage({
      ...ANALYTICS,
      submitted: 16,
      insights_available: true,
      skill_outcomes: [
        {
          skill: 'Python',
          applications: 8,
          shortlisted: { count: 2, total: 8, rate: 0.25, low: 0.07, high: 0.59 },
          interview: { count: 3, total: 8, rate: 0.375, low: 0.14, high: 0.69 },
        },
      ],
      job_type_outcomes: [
        {
          name: 'Internship',
          applications: 6,
          interview: { count: 1, total: 6, rate: 0.1667, low: 0.03, high: 0.56 },
        },
      ],
    })

    const skills = await screen.findByRole('table', { name: 'Skills and outcomes' })
    const jobTypes = screen.getByRole('table', { name: 'Job types' })

    expect(within(skills).getByText('Python')).toBeInTheDocument()
    expect(within(skills).getByText('3 of 8 (38%, range 14% to 69%)')).toBeInTheDocument()
    expect(within(jobTypes).getByText('1 of 6 (17%, range 3% to 56%)')).toBeInTheDocument()
    expect(screen.getByText(/does not mean the skill caused it/)).toBeInTheDocument()
  })

  it('lists upcoming interviews', async () => {
    renderPage()

    const list = await screen.findByRole('list', { name: 'Upcoming interviews' })

    expect(within(list).getByText('Technical round')).toBeInTheDocument()
    expect(within(list).getByText('Developer at Acme')).toBeInTheDocument()
    expect(within(list).getByText('Bring a laptop')).toBeInTheDocument()
  })

  it('shows the notice and how the numbers are defined', async () => {
    renderPage()

    expect(
      await screen.findByText('These figures describe your own applications only.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('A submitted application that ever reached Interview or Offer Received.'),
    ).toBeInTheDocument()
  })

  it('shows an empty state when there are no applications', async () => {
    renderPage(EMPTY)

    expect(await screen.findByText('No applications yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add application' })).toHaveAttribute(
      'href',
      '/applications/new',
    )
    expect(screen.queryByText('Interview rate')).not.toBeInTheDocument()
  })

  it('shows the server message when loading fails', async () => {
    renderPage(new Error('Cannot reach the server.'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.')
  })
})