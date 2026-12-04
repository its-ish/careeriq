import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import AnalyzeJobPage from './AnalyzeJobPage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

const APPLICATIONS = {
  items: [
    {
      id: 1,
      job_id: 7,
      job_title: 'Developer',
      company_name: 'Acme',
      job_description: 'We use Python.',
    },
  ],
  total: 1,
  limit: 100,
  offset: 0,
}

const ANALYSIS = {
  job_id: 7,
  years_of_experience: 3,
  skills: [
    { name: 'Python', category: 'Programming Languages', is_required: true },
    { name: 'Docker', category: 'Cloud and DevOps', is_required: false },
  ],
}

function mockApi({ analysis = ANALYSIS } = {}) {
  apiRequest.mockImplementation((path, options) => {
    if (options?.method === 'POST') {
      return analysis instanceof Error ? Promise.reject(analysis) : Promise.resolve(analysis)
    }
    return Promise.resolve(APPLICATIONS)
  })
}

async function renderPage() {
  render(<AnalyzeJobPage />)
  await screen.findByRole('option', { name: 'Developer at Acme' })
  return userEvent.setup()
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuth.mockReturnValue({ logout: vi.fn() })
})

describe('AnalyzeJobPage', () => {
  it('fills the description when an application is chosen', async () => {
    mockApi()
    const user = await renderPage()

    await user.selectOptions(screen.getByLabelText('Application'), '1')

    expect(screen.getByLabelText('Job description')).toHaveValue('We use Python.')
  })

  it('shows required and preferred skills', async () => {
    mockApi()
    const user = await renderPage()
    await user.selectOptions(screen.getByLabelText('Application'), '1')

    await user.click(screen.getByRole('button', { name: 'Analyze' }))

    const required = await screen.findByRole('list', { name: 'Required skills' })
    const preferred = screen.getByRole('list', { name: 'Preferred skills' })
    expect(within(required).getByText('Python')).toBeInTheDocument()
    expect(within(preferred).getByText('Docker')).toBeInTheDocument()
    expect(screen.getByText('Experience mentioned: 3 years')).toBeInTheDocument()
    expect(apiRequest).toHaveBeenCalledWith('/api/jobs/analyze', {
      method: 'POST',
      json: { job_id: 7, description: 'We use Python.' },
    })
  })

  it('asks for an application before analysing', async () => {
    mockApi()
    const user = await renderPage()

    await user.click(screen.getByRole('button', { name: 'Analyze' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose an application first.')
  })

  it('asks for a description before analysing', async () => {
    mockApi()
    const user = await renderPage()
    await user.selectOptions(screen.getByLabelText('Application'), '1')
    await user.clear(screen.getByLabelText('Job description'))

    await user.click(screen.getByRole('button', { name: 'Analyze' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Paste a job description first.')
  })

  it('says so when no skills are found', async () => {
    mockApi({ analysis: { job_id: 7, years_of_experience: null, skills: [] } })
    const user = await renderPage()
    await user.selectOptions(screen.getByLabelText('Application'), '1')

    await user.click(screen.getByRole('button', { name: 'Analyze' }))

    expect(await screen.findByText(/No skills from our list were found/)).toBeInTheDocument()
  })

  it('shows the error returned by the server', async () => {
    mockApi({ analysis: new Error('Job not found') })
    const user = await renderPage()
    await user.selectOptions(screen.getByLabelText('Application'), '1')

    await user.click(screen.getByRole('button', { name: 'Analyze' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Job not found')
  })
})