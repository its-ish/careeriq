import { useEffect, useState } from 'react'

import { apiGet } from './api/client'

const BADGE_STYLES = {
  checking: 'bg-amber-100 text-amber-800',
  online: 'bg-green-100 text-green-800',
  offline: 'bg-red-100 text-red-800',
}

function App() {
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
        <h1 className="text-3xl font-bold text-indigo-700 sm:text-5xl">
          CareerIQ
        </h1>
        <p className="mt-4 text-slate-600">
          Track applications, find skill gaps and prepare for interviews.
        </p>
        <p
          className={`mt-6 inline-block rounded-full px-4 py-1 text-sm font-medium ${BADGE_STYLES[apiStatus]}`}
        >
          API: {apiStatus}
        </p>
      </section>
    </main>
  )
}

export default App