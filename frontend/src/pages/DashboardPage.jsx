import { Link } from 'react-router-dom'

import { useAuth } from '../auth/useAuth'

export default function DashboardPage() {
  const { user } = useAuth()

  return (
    <section>
      <h2 className="text-xl font-semibold text-slate-900">
        Welcome, {user.full_name}
      </h2>
      <p className="mt-2 text-slate-600">Charts and statistics will appear here later.</p>
      <Link
        to="/applications"
        className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700"
      >
        View applications
      </Link>
    </section>
  )
}