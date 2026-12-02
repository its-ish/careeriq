import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { useAuth } from '../auth/useAuth'
import LoginPage from './LoginPage'

vi.mock('../auth/useAuth')

function renderLogin(auth) {
  useAuth.mockReturnValue(auth)
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<p>Dashboard page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LoginPage', () => {
  it('sends the typed credentials and opens the dashboard', async () => {
    const login = vi.fn().mockResolvedValue()
    renderLogin({ user: null, login })
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'a@example.com')
    await user.type(screen.getByLabelText('Password'), 'StrongPass123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(login).toHaveBeenCalledWith('a@example.com', 'StrongPass123')
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument()
  })

  it('shows the error returned by the server', async () => {
    const login = vi.fn().mockRejectedValue(new Error('Incorrect email or password'))
    renderLogin({ user: null, login })
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'a@example.com')
    await user.type(screen.getByLabelText('Password'), 'WrongPass123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Incorrect email or password',
    )
  })

  it('skips the form for users who are already logged in', () => {
    renderLogin({ user: { full_name: 'Test User' }, login: vi.fn() })

    expect(screen.getByText('Dashboard page')).toBeInTheDocument()
  })
})