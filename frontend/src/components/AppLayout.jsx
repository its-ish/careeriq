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
  return `rounded-lg px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-indigo-100 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
  }`
}

export default function AppLayout() {
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const [openedAt, setOpenedAt] = useState(null)
  const menuOpen = openedAt === pathname

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 p-4">
          <span className="text-xl font-bold text-indigo-700">CareerIQ</span>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => setOpenedAt(menuOpen ? null : pathname)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 md:hidden"
          >
            Menu
          </button>
          <nav
            id="main-nav"
            aria-label="Main"
            className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-1 md:flex md:w-auto md:flex-row md:flex-wrap md:items-center md:gap-2`}
          >
            {LINKS.map(([to, label]) => (
              <NavLink key={to} to={to} className={linkClass}>
                {label}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Log out
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl p-6">
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<p className="text-slate-600">Loading...</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  )
}