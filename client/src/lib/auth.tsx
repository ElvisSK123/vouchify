import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'
import type { User } from './types'

export interface CompanyDetails {
  name: string
  tin?: string
  address?: string
  phone?: string
  email?: string
  country?: string
  currency?: string
}
export type RegisterInput =
  | { mode: 'company'; name: string; email: string; password: string; company: CompanyDetails }
  | { mode: 'join'; name: string; email: string; password: string; joinCode: string }

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<User>
  /** Sign in (or sign up, when `signup` is given) with a Google ID token. Unknown emails return needsSignup. */
  google: (accessToken: string, signup?: { mode: 'company'; company: CompanyDetails } | { mode: 'join'; joinCode: string }) => Promise<{ user: User } | { needsSignup: true; name: string; email: string }>
  /** Re-reads the signed-in user, e.g. after the company profile changed */
  refresh: () => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!getToken()) {
      setLoading(false)
      return
    }
    api<{ user: User }>('/auth/me')
      .then((r) => setUser(r.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('vouchify:logout', onLogout)
    return () => window.removeEventListener('vouchify:logout', onLogout)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/auth/login', { body: { email, password } })
    setToken(r.token)
    setUser(r.user)
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const r = await api<{ token: string; user: User }>('/auth/register', { body: input })
    setToken(r.token)
    setUser(r.user)
    return r.user
  }, [])

  const google = useCallback(async (accessToken: string, signup?: { mode: 'company'; company: CompanyDetails } | { mode: 'join'; joinCode: string }) => {
    const r = await api<{ token: string; user: User } | { needsSignup: true; name: string; email: string }>('/auth/google', { body: { accessToken, ...signup } })
    if ('needsSignup' in r) return r
    setToken(r.token)
    setUser(r.user)
    return { user: r.user }
  }, [])

  const refresh = useCallback(async () => {
    const r = await api<{ user: User }>('/auth/me')
    setUser(r.user)
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  return <AuthContext.Provider value={{ user, loading, login, register, google, refresh, logout }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
