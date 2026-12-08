import { NavLink, Outlet } from 'react-router-dom'

import { useAuth } from '../auth/useAuth'

function linkClass({ isActive }) {
  return `rounded-lg px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-indigo-100 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
  }`
}

export default function AppLayout() {
  const { logout } = useAuth()

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 p-4">
          <span className="text-xl font-bold text-indigo-700">CareerIQ</span>
          <nav className="flex flex-wrap items-center gap-2">
            <NavLink to="/dashboard" className={linkClass}>
              Dashboard
            </NavLink>
            <NavLink to="/applications" className={linkClass}>
              Applications
            </NavLink>
            <NavLink to="/resumes" className={linkClass}>
              Resumes
            </NavLink>
            <NavLink to="/analyze" className={linkClass}>
              Analyze job
            </NavLink>
            <NavLink to="/match" className={linkClass}>
              Match
            </NavLink>
            <NavLink to="/interview" className={linkClass}>
              Interview
            </NavLink>
            <NavLink to="/profile" className={linkClass}>
              Profile
            </NavLink>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Log out
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl p-6">
        <Outlet />
      </main>
    </div>
  )
}