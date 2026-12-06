import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import RoadmapPage from './RoadmapPage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

const ROADMAP = {
  match_id: 5,
  completed: 0,
  total: 2,
  notice: 'Links point to free resources and pages can change.',
  items: [
    {
      order: 1,
      skill: 'AWS',
      priority: 'high',
      advice: 'Learn AWS first.',
      path: ['Learn core ideas', 'Learn basic services', 'Practise in a lab'],
      resources: [
        {
          title: 'AWS Skill Builder',
          url: 'https://aws.amazon.com/training/digital/',
          level: 'beginner',
          note: 'Many courses are free.',
        },
      ],
      has_curated_resources: true,
      progress: 'not_started',
    },
    {
      order: 2,
      skill: 'Terraform',
      priority: 'low',
      advice: 'Optional: Terraform.',
      path: [],
      resources: [],
      has_curated_resources: false,
      progress: 'not_started',
    },
  ],
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/roadmap/5']}>
      <Routes>
        <Route path="/roadmap/:matchId" element={<RoadmapPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuth.mockReturnValue({ logout: vi.fn() })
})

describe('RoadmapPage', () => {
  it('loads the roadmap for the match in the address', async () => {
    apiRequest.mockResolvedValue(ROADMAP)
    renderPage()

    await screen.findByRole('list', { name: 'Learning roadmap' })

    expect(apiRequest).toHaveBeenCalledWith('/api/matches/5/roadmap')
  })

  it('shows the steps in order with their priority', async () => {
    apiRequest.mockResolvedValue(ROADMAP)
    renderPage()

    const list = await screen.findByRole('list', { name: 'Learning roadmap' })

    expect(within(list).getByText('1. AWS')).toBeInTheDocument()
    expect(within(list).getByText('high priority')).toBeInTheDocument()
    expect(within(list).getByText('2. Terraform')).toBeInTheDocument()
  })

  it('shows the learning path and free resource links', async () => {
    apiRequest.mockResolvedValue(ROADMAP)
    renderPage()

    const path = await screen.findByRole('list', { name: 'Learning path for AWS' })
    const link = screen.getByRole('link', { name: 'AWS Skill Builder' })

    expect(within(path).getAllByRole('listitem')).toHaveLength(3)
    expect(link).toHaveAttribute('href', 'https://aws.amazon.com/training/digital/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('says so when a skill has no curated resources', async () => {
    apiRequest.mockResolvedValue(ROADMAP)
    renderPage()

    expect(await screen.findByText(/No curated resources for this skill yet/)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Learning path for Terraform' })).not.toBeInTheDocument()
  })

  it('shows how many skills are completed', async () => {
    apiRequest.mockResolvedValue({ ...ROADMAP, completed: 1 })
    renderPage()

    expect(await screen.findByText('1 of 2 skills completed')).toBeInTheDocument()
  })

  it('saves a progress change and shows the updated roadmap', async () => {
    const updated = {
      ...ROADMAP,
      completed: 1,
      items: [{ ...ROADMAP.items[0], progress: 'done' }, ROADMAP.items[1]],
    }
    apiRequest.mockImplementation((path, options) =>
      Promise.resolve(options?.method === 'PATCH' ? updated : ROADMAP),
    )
    renderPage()
    const select = await screen.findByLabelText('Progress for AWS')
    const user = userEvent.setup()

    await user.selectOptions(select, 'done')

    expect(apiRequest).toHaveBeenCalledWith('/api/matches/5/roadmap/progress', {
      method: 'PATCH',
      json: { skill: 'AWS', progress: 'done' },
    })
    await waitFor(() => expect(select).toHaveValue('done'))
    expect(await screen.findByText('1 of 2 skills completed')).toBeInTheDocument()
  })

  it('keeps the old progress and shows an error when saving fails', async () => {
    apiRequest.mockImplementation((path, options) =>
      options?.method === 'PATCH'
        ? Promise.reject(new Error('That skill is not in this plan'))
        : Promise.resolve(ROADMAP),
    )
    renderPage()
    const select = await screen.findByLabelText('Progress for AWS')
    const user = userEvent.setup()

    await user.selectOptions(select, 'done')

    expect(await screen.findByRole('alert')).toHaveTextContent('not in this plan')
    expect(select).toHaveValue('not_started')
  })

  it('says so when there is nothing to learn', async () => {
    apiRequest.mockResolvedValue({ ...ROADMAP, items: [], total: 0 })
    renderPage()

    expect(await screen.findByText(/Nothing to learn for this job/)).toBeInTheDocument()
  })

  it('shows the notice about free resources', async () => {
    apiRequest.mockResolvedValue(ROADMAP)
    renderPage()

    expect(await screen.findByText(/pages can change/)).toBeInTheDocument()
  })

  it('shows the server message when the match is not found', async () => {
    apiRequest.mockRejectedValue(new Error('Match not found'))
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Match not found')
  })
})