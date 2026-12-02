import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { apiGet } from '../api/client'

const BADGE_STYLES = {
  checking: 'bg-amber-100 text-amber-800',
  online: 'bg-green-100 text-green-800',
  offline: 'bg-red-100 text-red-800',
}

export default function HomePage() {
  const [apiStatus, setApiStatus] = useState('checking')

  useEffect(() => {
    let cancelled = false
    apiGet('/api/health')
      .then(() => {
        if (!cancelled) setApiStatus('online')
      })
      .catch(() => {
        if (!cancelled) setApiStatus('offline')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <section className="max-w-xl text-center">
        <h1 className="text-3xl font-bold text-indigo-700 sm:text-5xl">CareerIQ</h1>
        <p className="mt-4 text-slate-600">
          Track applications, find skill gaps and prepare for interviews.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            to="/register"
            className="rounded-lg bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-700"
          >
            Get started
          </Link>
          <Link
            to="/login"
            className="rounded-lg border border-slate-300 px-5 py-2 font-medium text-slate-700 hover:bg-white"
          >
            Log in
          </Link>
        </div>
        <p
          className={`mt-6 inline-block rounded-full px-4 py-1 text-sm font-medium ${BADGE_STYLES[apiStatus]}`}
        >
          API: {apiStatus}
        </p>
      </section>
    </main>
  )
}