import { useAuth } from '../auth/useAuth'

export default function DashboardPage() {
  const { user, logout } = useAuth()

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <header className="mx-auto flex max-w-4xl items-center justify-between">
        <h1 className="text-2xl font-bold text-indigo-700">CareerIQ</h1>
        <button
          type="button"
          onClick={logout}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-white"
        >
          Log out
        </button>
      </header>
      <section className="mx-auto mt-10 max-w-4xl">
        <h2 className="text-xl font-semibold text-slate-900">
          Welcome, {user.full_name}
        </h2>
        <p className="mt-2 text-slate-600">Your applications will appear here soon.</p>
      </section>
    </main>
  )
}