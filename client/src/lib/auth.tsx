import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'
import type { User } from './types'

/** Company details collected by the onboarding wizard. */
export interface CompanyDetails {
  name: string
  tin: string
  address: string
  country: string
  currency: string
  language: 'en' | 'fr' | 'zh'
}

/** How the new administrator signs in: with a password, or with the Google account they just used. */
export type NewAccount =
  | { via: 'password'; name: string; email: string; password: string; company: CompanyDetails }
  | { via: 'google'; accessToken: string; company: CompanyDetails }

export interface Session { token: string; user: User }

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  /** Signs in with Google. A new email returns needsSignup and nothing is created until onboarding finishes. */
  google: (accessToken: string) => Promise<{ user: User } | { needsSignup: true; name: string; email: string }>
  /** Creates the company and its administrator. Returns the session without opening it, so a success screen can show first. */
  createCompanyAccount: (input: NewAccount) => Promise<Session>
  /** Opens a session returned by createCompanyAccount (the app then shows the dashboard). */
  startSession: (s: Session) => void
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

  const startSession = useCallback((s: Session) => {
    setToken(s.token)
    setUser(s.user)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    startSession(await api<Session>('/auth/login', { body: { email, password } }))
  }, [startSession])

  const google = useCallback(async (accessToken: string) => {
    const r = await api<Session | { needsSignup: true; name: string; email: string }>('/auth/google', { body: { accessToken } })
    if ('needsSignup' in r) return r
    startSession(r)
    return { user: r.user }
  }, [startSession])

  const createCompanyAccount = useCallback(async (input: NewAccount) => {
    if (input.via === 'google') return api<Session>('/auth/google', { body: { accessToken: input.accessToken, company: input.company } })
    return api<Session>('/auth/register', { body: { name: input.name, email: input.email, password: input.password, company: input.company } })
  }, [])

  const refresh = useCallback(async () => {
    const r = await api<{ user: User }>('/auth/me')
    setUser(r.user)
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  return <AuthContext.Provider value={{ user, loading, login, google, createCompanyAccount, startSession, refresh, logout }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
