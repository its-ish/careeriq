import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import ApplicationsPage from './ApplicationsPage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

const ITEM = {
  id: 1,
  job_title: 'Backend Developer',
  company_name: 'Acme Corp',
  status: 'Applied',
  location: 'Chennai',
  applied_date: null,
}

function pageOf(items, total = items.length) {
  return { items, total, limit: 10, offset: 0 }
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuth.mockReturnValue({ logout: vi.fn() })
})

describe('ApplicationsPage', () => {
  it('lists the applications returned by the API', async () => {
    apiRequest.mockResolvedValue(pageOf([ITEM]))
    render(
  <MemoryRouter>
    <ApplicationsPage />
  </MemoryRouter>,
    )

    const list = await screen.findByRole('list', { name: 'Applications' })

    expect(within(list).getByText('Backend Developer')).toBeInTheDocument()
    expect(within(list).getByText('Acme Corp')).toBeInTheDocument()
    expect(within(list).getByText('Applied')).toBeInTheDocument()
  })

  it('shows a friendly message when nothing matches', async () => {
    apiRequest.mockResolvedValue(pageOf([]))
    render(
  <MemoryRouter>
    <ApplicationsPage />
  </MemoryRouter>,
    )

    expect(await screen.findByText('No applications found.')).toBeInTheDocument()
  })

  it('shows the error when loading fails', async () => {
    apiRequest.mockRejectedValue(new Error('Cannot reach the server.'))
    render(
  <MemoryRouter>
    <ApplicationsPage />
  </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.')
  })

  it('requests the chosen status', async () => {
    apiRequest.mockResolvedValue(pageOf([ITEM]))
    render(
  <MemoryRouter>
    <ApplicationsPage />
  </MemoryRouter>,
    )
    await screen.findByRole('list', { name: 'Applications' })
    const user = userEvent.setup()

    await user.selectOptions(screen.getByLabelText('Status'), 'Interview')

    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(
        expect.stringContaining('status=Interview'),
      ),
    )
  })

  it('searches when the form is submitted', async () => {
    apiRequest.mockResolvedValue(pageOf([ITEM]))
    render(
  <MemoryRouter>
    <ApplicationsPage />
  </MemoryRouter>,
    )
    await screen.findByRole('list', { name: 'Applications' })
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Search'), 'acme')
    await user.click(screen.getByRole('button', { name: 'Search' }))

    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(expect.stringContaining('search=acme')),
    )
  })

  it('moves to the next page', async () => {
    apiRequest.mockResolvedValue(pageOf([ITEM], 25))
    render(
  <MemoryRouter>
    <ApplicationsPage />
  </MemoryRouter>,
    )
    await screen.findByRole('list', { name: 'Applications' })
    const user = userEvent.setup()

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByText('Showing 1–10 of 25')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))

    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(expect.stringContaining('offset=10')),
    )
  })
})