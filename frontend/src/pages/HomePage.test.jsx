import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiGet } from '../api/client'
import { useAuth } from '../auth/useAuth'
import HomePage from './HomePage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

function renderPage({ user = null, loading = false, health = { status: 'ok' } } = {}) {
  useAuth.mockReturnValue({ user, loading })
  if (health instanceof Error) apiGet.mockRejectedValue(health)
  else apiGet.mockResolvedValue(health)
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('HomePage', () => {
  it('offers sign-up and log-in to visitors', async () => {
    renderPage()

    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('link', { name: 'Go to dashboard' })).not.toBeInTheDocument()
    await screen.findByText('Service status: online')
  })

  it('offers the dashboard to signed-in users instead', async () => {
    renderPage({ user: { full_name: 'Test User' } })

    expect(screen.getByRole('link', { name: 'Go to dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    )
    expect(screen.queryByRole('link', { name: 'Get started' })).not.toBeInTheDocument()
    await screen.findByText('Service status: online')
  })

  it('shows no buttons while the saved login is being checked', async () => {
    renderPage({ loading: true })

    expect(screen.queryByRole('link', { name: 'Get started' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Go to dashboard' })).not.toBeInTheDocument()
    await screen.findByText('Service status: online')
  })

  it('lists the main features', async () => {
    renderPage()

    for (const title of [
      'Track every application',
      'Understand your resume',
      'Compare with a job',
      'Know what to learn next',
      'Practise for interviews',
      'See your progress honestly',
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    }
    await screen.findByText('Service status: online')
  })

  it('explains how it works in four steps', async () => {
    renderPage()

    const steps = screen.getByRole('list', { name: 'How it works' })

    expect(within(steps).getAllByRole('listitem')).toHaveLength(4)
    await screen.findByText('Service status: online')
  })

  it('is honest about what it does not do', async () => {
    renderPage()

    expect(
      screen.getByText(/not a prediction of whether you will be hired/),
    ).toBeInTheDocument()
    expect(screen.getByText(/not from AI/)).toBeInTheDocument()
    expect(screen.getByText(/Scanned or image-only PDFs are not supported yet/)).toBeInTheDocument()
    await screen.findByText('Service status: online')
  })

  it('shows the service status as offline when the health check fails', async () => {
    renderPage({ health: new Error('Cannot reach the server.') })

    expect(await screen.findByText('Service status: offline')).toBeInTheDocument()
  })

  it('does not claim a hiring probability anywhere', async () => {
    renderPage()
    await screen.findByText('Service status: online')

    expect(document.body.textContent).not.toMatch(/chance of (getting )?hired|hiring probability/i)
  })
})