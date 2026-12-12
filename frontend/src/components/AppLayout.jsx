import { Suspense, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

import { useAuth } from '../auth/useAuth'
import ErrorBoundary from './ErrorBoundary'

const LINKS = [
  ['/dashboard', 'Dashboard'],
  ['/applications', 'Applications'],
  ['/resumes', 'Resumes'],
  ['/analyze', 'Analyze job'],
  ['/match', 'Match'],
  ['/interview', 'Interview'],
  ['/profile', 'Profile'],
]

function linkClass({ isActive }) {
  return `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-blood text-paper' : 'text-ink hover:bg-whisper'
  }`
}

export default function AppLayout() {
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const [openedAt, setOpenedAt] = useState(null)
  const menuOpen = openedAt === pathname

  return (
    <div className="min-h-screen bg-cream lg:flex">
      <a
        href="#content"
        className="sr-only rounded-lg bg-paper px-4 py-2 text-sm font-medium text-ink focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to main content
      </a>

      <aside className="border-b border-line bg-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-4 lg:px-6 lg:py-8">
          <span className="font-display text-2xl font-bold text-blood">CareerIQ</span>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => setOpenedAt(menuOpen ? null : pathname)}
            className="rounded-lg border border-field px-3 py-2 text-sm font-medium text-ink hover:bg-whisper lg:hidden"
          >
            Menu
          </button>
        </div>

        <nav
          id="main-nav"
          aria-label="Main"
          className={`${menuOpen ? 'flex' : 'hidden'} flex-col gap-1 px-4 pb-4 lg:flex lg:flex-1 lg:pb-6`}
        >
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} className={linkClass}>
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={logout}
            className="mt-2 rounded-lg border border-field px-3 py-2 text-left text-sm font-medium text-ink hover:bg-whisper lg:mt-auto"
          >
            Log out
          </button>
        </nav>
      </aside>

      <main
        id="content"
        tabIndex={-1}
        className="min-w-0 flex-1 px-4 py-6 focus:outline-none sm:px-8 lg:px-10 lg:py-10"
      >
        <div className="mx-auto max-w-5xl">
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<p className="text-muted">Loading...</p>}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
    </div>
  )
}