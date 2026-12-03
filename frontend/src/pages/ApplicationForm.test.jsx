import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import ApplicationForm from '../components/ApplicationForm'

describe('ApplicationForm', () => {
  it('sends trimmed values and turns blank fields into null', async () => {
    const onSubmit = vi.fn().mockResolvedValue()
    render(<ApplicationForm submitLabel="Save" onSubmit={onSubmit} />)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Company'), '  Acme Corp ')
    await user.type(screen.getByLabelText('Job title'), 'Developer')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const payload = onSubmit.mock.calls[0][0]
    expect(payload.company_name).toBe('Acme Corp')
    expect(payload.job_title).toBe('Developer')
    expect(payload.status).toBe('Wishlist')
    expect(payload.location).toBeNull()
    expect(payload.notes).toBeNull()
  })

  it('shows the error from the server', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('URL must start with http'))
    render(<ApplicationForm submitLabel="Save" onSubmit={onSubmit} />)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Company'), 'Acme')
    await user.type(screen.getByLabelText('Job title'), 'Developer')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('URL must start with http')
  })

  it('starts with the values of an existing application', () => {
    render(
      <ApplicationForm
        initial={{ company_name: 'Zoho', job_title: 'Tester', status: 'Interview' }}
        submitLabel="Save"
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('Company')).toHaveValue('Zoho')
    expect(screen.getByLabelText('Status')).toHaveValue('Interview')
  })
})