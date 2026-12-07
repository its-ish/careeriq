import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import InterviewScheduler from './InterviewScheduler'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

const APPLICATIONS = {
  items: [{ id: 3, job_id: 7, job_title: 'Developer', company_name: 'Acme' }],
  total: 1,
  limit: 100,
  offset: 0,
}

const UPCOMING = [
  {
    id: 4,
    application_id: 3,
    job_title: 'Developer',
    company_name: 'Acme',
    scheduled_at: '2099-01-01T10:00:00Z',
    round_name: 'HR round',
    notes: null,
  },
]

function mockApi({ post } = {}) {
  apiRequest.mockImplementation((path, options) => {
    if (options?.method === 'POST') {
      return post instanceof Error ? Promise.reject(post) : Promise.resolve({ id: 5 })
    }
    if (options?.method === 'DELETE') return Promise.resolve(null)
    return Promise.resolve(APPLICATIONS)
  })
}

async function renderScheduler({ upcoming = [], post } = {}) {
  mockApi({ post })
  const onChanged = vi.fn()
  render(<InterviewScheduler upcoming={upcoming} onChanged={onChanged} />)
  await screen.findByRole('option', { name: 'Developer at Acme' })
  return { user: userEvent.setup(), onChanged }
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuth.mockReturnValue({ logout: vi.fn() })
})

describe('InterviewScheduler', () => {
  it('asks for an application before saving', async () => {
    const { user } = await renderScheduler()

    await user.click(screen.getByRole('button', { name: 'Add interview' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose an application first.')
  })

  it('asks for a date and time', async () => {
    const { user } = await renderScheduler()
    await user.selectOptions(screen.getByLabelText('Application'), '3')
    await user.type(screen.getByLabelText('Round name'), 'Technical round')

    await user.click(screen.getByRole('button', { name: 'Add interview' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a date and time.')
  })

  it('sends the time as a timestamp with a timezone', async () => {
    const { user, onChanged } = await renderScheduler()
    await user.selectOptions(screen.getByLabelText('Application'), '3')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2099-01-01T10:00' },
    })
    await user.type(screen.getByLabelText('Round name'), 'Technical round')

    await user.click(screen.getByRole('button', { name: 'Add interview' }))

    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith('/api/applications/3/interviews', {
        method: 'POST',
        json: {
          scheduled_at: new Date('2099-01-01T10:00').toISOString(),
          round_name: 'Technical round',
          notes: null,
        },
      }),
    )
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1))
  })

  it('shows the server message when saving fails', async () => {
    const { user } = await renderScheduler({ post: new Error('Application not found') })
    await user.selectOptions(screen.getByLabelText('Application'), '3')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2099-01-01T10:00' },
    })
    await user.type(screen.getByLabelText('Round name'), 'Technical round')

    await user.click(screen.getByRole('button', { name: 'Add interview' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Application not found')
  })

  it('removes an interview after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { user, onChanged } = await renderScheduler({ upcoming: UPCOMING })

    await user.click(screen.getByRole('button', { name: 'Remove interview: HR round' }))

    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith('/api/interviews/4', { method: 'DELETE' }),
    )
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1))
  })
})