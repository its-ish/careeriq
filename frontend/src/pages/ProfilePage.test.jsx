import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import ProfilePage from './ProfilePage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

const USER = {
  id: 1,
  full_name: 'Test User',
  email: 'owner@example.com',
  created_at: '2026-12-01T10:00:00Z',
}

function setup(api) {
  const auth = { user: USER, updateUser: vi.fn(), logout: vi.fn() }
  useAuth.mockReturnValue(auth)
  apiRequest.mockImplementation(api ?? (() => Promise.resolve(null)))
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>,
  )
  return { auth, user: userEvent.setup() }
}

async function fillPasswords(user, current, next, confirm) {
  await user.type(screen.getByLabelText('Current password'), current)
  await user.type(screen.getByLabelText('New password'), next)
  await user.type(screen.getByLabelText('Confirm new password'), confirm)
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('ProfilePage', () => {
  it('shows your name and email', () => {
    setup()

    expect(screen.getByLabelText('Full name')).toHaveValue('Test User')
    expect(screen.getByText(/owner@example.com/)).toBeInTheDocument()
  })

  it('saves a new name and updates the signed-in user', async () => {
    const updated = { ...USER, full_name: 'New Name' }
    const { auth, user } = setup((path, options) =>
      Promise.resolve(options?.method === 'PATCH' ? updated : null),
    )

    await user.clear(screen.getByLabelText('Full name'))
    await user.type(screen.getByLabelText('Full name'), 'New Name')
    await user.click(screen.getByRole('button', { name: 'Save name' }))

    expect(await screen.findByText('Name saved.')).toBeInTheDocument()
    expect(apiRequest).toHaveBeenCalledWith('/api/auth/me', {
      method: 'PATCH',
      json: { full_name: 'New Name' },
    })
    expect(auth.updateUser).toHaveBeenCalledWith(updated)
  })

  it('does not save a blank name', async () => {
    const { user } = setup()

    await user.clear(screen.getByLabelText('Full name'))
    await user.click(screen.getByRole('button', { name: 'Save name' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter your name.')
    expect(apiRequest).not.toHaveBeenCalled()
  })

  it('changes the password and clears the fields', async () => {
    const { user } = setup()
    await fillPasswords(user, 'OldPass123', 'NewPass456', 'NewPass456')

    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByText('Password changed.')).toBeInTheDocument()
    expect(apiRequest).toHaveBeenCalledWith('/api/auth/change-password', {
      method: 'POST',
      json: { current_password: 'OldPass123', new_password: 'NewPass456' },
    })
    expect(screen.getByLabelText('Current password')).toHaveValue('')
    expect(screen.getByLabelText('New password')).toHaveValue('')
  })

  it('rejects a new password that is too short without calling the server', async () => {
    const { user } = setup()
    await fillPasswords(user, 'OldPass123', 'short', 'short')

    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The new password must be at least 8 characters.',
    )
    expect(apiRequest).not.toHaveBeenCalled()
  })

  it('rejects passwords that do not match', async () => {
    const { user } = setup()
    await fillPasswords(user, 'OldPass123', 'NewPass456', 'Different789')

    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The new passwords do not match.')
    expect(apiRequest).not.toHaveBeenCalled()
  })

  it('shows the server message when the current password is wrong', async () => {
    const { auth, user } = setup(() => Promise.reject(new Error('Current password is incorrect')))
    await fillPasswords(user, 'WrongPass1', 'NewPass456', 'NewPass456')

    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect')
    expect(auth.logout).not.toHaveBeenCalled()
  })

  it('keeps the delete button disabled until the email matches', async () => {
    const { user } = setup()
    const button = screen.getByRole('button', { name: 'Delete my account' })
    await user.type(screen.getByLabelText('Password to confirm'), 'MyPass123')

    await user.type(screen.getByLabelText('Type your email to confirm'), 'wrong@example.com')
    expect(button).toBeDisabled()

    await user.clear(screen.getByLabelText('Type your email to confirm'))
    await user.type(screen.getByLabelText('Type your email to confirm'), 'owner@example.com')
    expect(button).toBeEnabled()
  })

  it('deletes the account, signs you out and returns to the home page', async () => {
    const { auth, user } = setup()
    await user.type(screen.getByLabelText('Type your email to confirm'), 'owner@example.com')
    await user.type(screen.getByLabelText('Password to confirm'), 'MyPass123')

    await user.click(screen.getByRole('button', { name: 'Delete my account' }))

    await waitFor(() => expect(auth.logout).toHaveBeenCalledTimes(1))
    expect(apiRequest).toHaveBeenCalledWith('/api/auth/delete-account', {
      method: 'POST',
      json: { password: 'MyPass123' },
    })
    expect(await screen.findByText('Home page')).toBeInTheDocument()
  })

  it('stays signed in and shows the message when deleting fails', async () => {
    const { auth, user } = setup(() => Promise.reject(new Error('Password is incorrect')))
    await user.type(screen.getByLabelText('Type your email to confirm'), 'owner@example.com')
    await user.type(screen.getByLabelText('Password to confirm'), 'WrongPass1')

    await user.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Password is incorrect')
    expect(auth.logout).not.toHaveBeenCalled()
  })
})