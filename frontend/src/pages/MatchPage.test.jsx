import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import MatchPage from './MatchPage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

const RESUMES = [{ id: 1, file_name: 'jane.pdf', uploaded_at: '2026-12-05T09:00:00Z' }]
const APPLICATIONS = {
  items: [{ id: 3, job_id: 7, job_title: 'Developer', company_name: 'Acme' }],
  total: 1,
  limit: 100,
  offset: 0,
}
const REPORT = {
  id: 1,
  resume_id: 1,
  job_id: 7,
  created_at: '2026-12-05T09:30:00Z',
  semantic_similarity: 0.512,
  skill_coverage: 2 / 3,
  required_matched: ['FastAPI', 'Python'],
  required_missing: ['AWS'],
  preferred_matched: ['Docker'],
  preferred_missing: [],
  top_matches: [
    { job_text: 'Python FastAPI', resume_text: 'Built FastAPI services', score: 0.71 },
  ],
  notice: 'Similarity is not a hiring probability.',
}

function mockApi({ resumes = RESUMES, applications = APPLICATIONS, report = REPORT } = {}) {
  apiRequest.mockImplementation((path, options) => {
    if (options?.method === 'POST') {
      return report instanceof Error ? Promise.reject(report) : Promise.resolve(report)
    }
    if (path.startsWith('/api/resumes')) return Promise.resolve(resumes)
    return Promise.resolve(applications)
  })
}

async function renderPage() {
  render(
    <MemoryRouter>
      <MatchPage />
    </MemoryRouter>,
  )
  await screen.findByRole('option', { name: 'jane.pdf' })
  return userEvent.setup()
}

async function chooseBoth(user) {
  await user.selectOptions(screen.getByLabelText('Resume'), '1')
  await user.selectOptions(screen.getByLabelText('Job application'), '3')
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuth.mockReturnValue({ logout: vi.fn() })
})

describe('MatchPage', () => {
  it('sends the chosen resume and the job id of the chosen application', async () => {
    mockApi()
    const user = await renderPage()
    await chooseBoth(user)

    await user.click(screen.getByRole('button', { name: 'Compare' }))

    await screen.findByText('Semantic similarity')
    expect(apiRequest).toHaveBeenCalledWith('/api/matches', {
      method: 'POST',
      json: { resume_id: 1, job_id: 7 },
    })
  })


  it('links the report to its skill gap page', async () => {
    mockApi()
    const user = await renderPage()
    await chooseBoth(user)

    await user.click(screen.getByRole('button', { name: 'Compare' }))

    const link = await screen.findByRole('link', {
      name: 'View skill gap and improvement plan',
    })
    expect(link).toHaveAttribute('href', '/gap/1')
  })


  
  it('shows similarity and coverage as separate measures', async () => {
    mockApi()
    const user = await renderPage()
    await chooseBoth(user)

    await user.click(screen.getByRole('button', { name: 'Compare' }))

    expect(await screen.findByText('0.51')).toBeInTheDocument()
    expect(screen.getByText('67% of required skills found')).toBeInTheDocument()
    expect(screen.getByText('2 of 3 required skills')).toBeInTheDocument()
    expect(screen.getByText('Similarity is not a hiring probability.')).toBeInTheDocument()
  })

  it('lists matched and missing skills', async () => {
    mockApi()
    const user = await renderPage()
    await chooseBoth(user)

    await user.click(screen.getByRole('button', { name: 'Compare' }))

    const matched = await screen.findByRole('list', { name: 'Matched required skills' })
    const missing = screen.getByRole('list', { name: 'Missing required skills' })
    expect(within(matched).getByText('Python')).toBeInTheDocument()
    expect(within(missing).getByText('AWS')).toBeInTheDocument()
    expect(
      within(screen.getByRole('list', { name: 'Matched preferred skills' })).getByText('Docker'),
    ).toBeInTheDocument()
  })

  it('shows the most relevant resume text', async () => {
    mockApi()
    const user = await renderPage()
    await chooseBoth(user)

    await user.click(screen.getByRole('button', { name: 'Compare' }))

    expect(await screen.findByText(/Built FastAPI services/)).toBeInTheDocument()
  })

  it('explains when coverage cannot be calculated', async () => {
    mockApi({ report: { ...REPORT, skill_coverage: null, required_matched: [], required_missing: [] } })
    const user = await renderPage()
    await chooseBoth(user)

    await user.click(screen.getByRole('button', { name: 'Compare' }))

    expect(await screen.findByText(/coverage cannot be calculated/)).toBeInTheDocument()
  })

  it('asks for a resume and a job before comparing', async () => {
    mockApi()
    const user = await renderPage()

    await user.click(screen.getByRole('button', { name: 'Compare' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a resume first.')

    await user.selectOptions(screen.getByLabelText('Resume'), '1')
    await user.click(screen.getByRole('button', { name: 'Compare' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a job application first.')
  })

  it('shows the server message, such as a missing job description', async () => {
    mockApi({ report: new Error('Add a job description to this job first.') })
    const user = await renderPage()
    await chooseBoth(user)

    await user.click(screen.getByRole('button', { name: 'Compare' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Add a job description')
  })

  it('tells you what is missing when there are no resumes', async () => {
    mockApi({ resumes: [] })
    render(
      <MemoryRouter>
        <MatchPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/You need at least one resume/)).toBeInTheDocument()
  })
})