import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lazy } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuth } from '../auth/useAuth'
import AppLayout from './AppLayout'

vi.mock('../auth/useAuth')

const Slow = lazy(
  () =>
    new Promise((resolve) => {
      setTimeout(() => resolve({ default: () => <p>Loaded page</p> }), 30)
    }),
)

function Bomb() {
  throw new Error('boom')
}

let logout

function renderLayout(path = '/dashboard') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<p>Dashboard page</p>} />
          <Route path="/applications" element={<p>Applications page</p>} />
          <Route path="/slow" element={<Slow />} />
          <Route path="/boom" element={<Bomb />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  logout = vi.fn()
  useAuth.mockReturnValue({ logout })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('AppLayout', () => {
  it('has a link to every main page', () => {
    renderLayout()

    for (const name of [
      'Dashboard',
      'Applications',
      'Resumes',
      'Analyze job',
      'Match',
      'Interview',
      'Profile',
    ]) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    }
  })

  it('opens the menu on small screens and closes it after navigating', async () => {
    renderLayout()
    const user = userEvent.setup()
    const menu = screen.getByRole('button', { name: 'Menu' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')

    await user.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('link', { name: 'Applications' }))

    expect(await screen.findByText('Applications page')).toBeInTheDocument()
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('signs out from the layout', async () => {
    renderLayout()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Log out' }))

    expect(logout).toHaveBeenCalledTimes(1)
  })

  it('shows a loading message while a page is loading', async () => {
    renderLayout('/slow')

    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(await screen.findByText('Loaded page')).toBeInTheDocument()
  })

  it('keeps the menu when a page crashes and recovers when you navigate', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderLayout('/boom')

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole('link', { name: 'Dashboard' }))

    expect(await screen.findByText('Dashboard page')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('lets keyboard users skip the navigation', () => {
    renderLayout()

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#content',
    )
    expect(screen.getByRole('main')).toHaveAttribute('id', 'content')
  })

  it('has exactly one main navigation', () => {
    renderLayout()

    expect(screen.getAllByRole('navigation', { name: 'Main' })).toHaveLength(1)
  })
})