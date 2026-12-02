import { Navigate, Outlet } from 'react-router-dom'

import { useAuth } from './useAuth'

export function ProtectedRoute() {
  const { user, loading } = useAuth()

  if (loading) return <p className="p-6 text-slate-600">Loading...</p>
  if (!user) return <Navigate to="/login" replace />
  return <Outlet />
}