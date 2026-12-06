import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import GapPage from './GapPage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

function item(name, extra) {
  return {
    name,
    category: 'Category',
    is_required: true,
    status: 'matched',
    priority: null,
    related_skills_you_have: [],
    other_jobs_requesting: 0,
    ...extra,
  }
}

const GAP = {
  match_id: 5,
  matched: [item('Python')],
  partial: [
    item('Kubernetes', {
      is_required: false,
      status: 'partial',
      priority: 'low',
      related_skills_you_have: ['Docker'],
    }),
  ],
  missing: [item('AWS', { status: 'missing', priority: 'high', other_jobs_requesting: 2 })],
  plan: [
    { order: 1, skill: 'AWS', priority: 'high', advice: 'Learn AWS first.' },
    { order: 2, skill: 'Kubernetes', priority: 'low', advice: 'Optional: Kubernetes.' },
  ],
  notice: 'Relations come from simple rules and a fixed skills list.',
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/gap/5']}>
      <Routes>
        <Route path="/gap/:matchId" element={<GapPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuth.mockReturnValue({ logout: vi.fn() })
})

describe('GapPage', () => {
  it('loads the gap for the match in the address', async () => {
    apiRequest.mockResolvedValue(GAP)
    renderPage()

    await screen.findByRole('list', { name: 'Improvement plan' })

    expect(apiRequest).toHaveBeenCalledWith('/api/matches/5/gap')
  })


  it('links to the learning roadmap', async () => {
    apiRequest.mockResolvedValue(GAP)
    renderPage()

    const link = await screen.findByRole('link', { name: 'View learning roadmap' })

    expect(link).toHaveAttribute('href', '/roadmap/5')
  })

  
  it('shows the plan in order with priorities', async () => {
    apiRequest.mockResolvedValue(GAP)
    renderPage()

    const plan = await screen.findByRole('list', { name: 'Improvement plan' })
    const steps = within(plan).getAllByRole('listitem')

    expect(steps).toHaveLength(2)
    expect(steps[0]).toHaveTextContent('1. AWS')
    expect(steps[0]).toHaveTextContent('high priority')
    expect(steps[1]).toHaveTextContent('2. Kubernetes')
  })

  it('groups skills into matched, partial and missing', async () => {
    apiRequest.mockResolvedValue(GAP)
    renderPage()

    const matched = await screen.findByRole('list', { name: 'Matched skills' })
    const partial = screen.getByRole('list', { name: 'Partially matched skills' })
    const missing = screen.getByRole('list', { name: 'Missing skills' })

    expect(within(matched).getByText('Python')).toBeInTheDocument()
    expect(within(partial).getByText('Kubernetes')).toBeInTheDocument()
    expect(within(missing).getByText('AWS')).toBeInTheDocument()
  })

  it('shows the related skills you already have for a partial match', async () => {
    apiRequest.mockResolvedValue(GAP)
    renderPage()

    const partial = await screen.findByRole('list', { name: 'Partially matched skills' })

    expect(within(partial).getByText('You have: Docker')).toBeInTheDocument()
  })

  it('shows how many other jobs want a missing skill', async () => {
    apiRequest.mockResolvedValue(GAP)
    renderPage()

    const missing = await screen.findByRole('list', { name: 'Missing skills' })

    expect(within(missing).getByText(/2 other job\(s\)/)).toBeInTheDocument()
  })

  it('says so when there is nothing to improve', async () => {
    apiRequest.mockResolvedValue({ ...GAP, partial: [], missing: [], plan: [] })
    renderPage()

    expect(await screen.findByText(/No gaps found/)).toBeInTheDocument()
  })

  it('shows the notice about the rules behind the plan', async () => {
    apiRequest.mockResolvedValue(GAP)
    renderPage()

    expect(await screen.findByText(/simple rules and a fixed skills list/)).toBeInTheDocument()
  })

  it('shows the server error when the match is not found', async () => {
    apiRequest.mockRejectedValue(new Error('Match not found'))
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Match not found')
  })
})