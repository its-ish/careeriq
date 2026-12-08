import { useCallback, useEffect, useMemo, useState } from 'react'

import { ApiError, apiRequest, clearToken, getToken, setToken } from '../api/client'
import { AuthContext } from './context'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => getToken() !== null)

  useEffect(() => {
    if (getToken() === null) return undefined
    let cancelled = false
    apiRequest('/api/auth/me')
      .then((profile) => {
        if (!cancelled) setUser(profile)
      })
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) clearToken()
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      form: { username: email, password },
    })
    setToken(data.access_token)
    setUser(await apiRequest('/api/auth/me'))
  }, [])

  const register = useCallback(
    async (fullName, email, password) => {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        json: { full_name: fullName, email, password },
      })
      await login(email, password)
    },
    [login],
  )

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
  }, [])

  const updateUser = useCallback((profile) => setUser(profile), [])

  const value = useMemo(
    () => ({ user, loading, login, register, logout, updateUser }),
    [user, loading, login, register, logout, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}