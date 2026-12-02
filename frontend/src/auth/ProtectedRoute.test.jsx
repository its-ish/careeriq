import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { ProtectedRoute } from './ProtectedRoute'
import { useAuth } from './useAuth'

vi.mock('./useAuth')

function renderPrivatePage(auth) {
  useAuth.mockReturnValue(auth)
  render(
    <MemoryRouter initialEntries={['/private']}>
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/private" element={<p>Secret page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  it('shows a loading message while the session is checked', () => {
    renderPrivatePage({ user: null, loading: true })

    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('redirects visitors who are not logged in', () => {
    renderPrivatePage({ user: null, loading: false })

    expect(screen.getByText('Login page')).toBeInTheDocument()
    expect(screen.queryByText('Secret page')).not.toBeInTheDocument()
  })

  it('shows the page to logged-in users', () => {
    renderPrivatePage({ user: { full_name: 'Test User' }, loading: false })

    expect(screen.getByText('Secret page')).toBeInTheDocument()
  })
})