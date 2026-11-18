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
  /** remember = "Keep me signed in" (stays signed in after closing the app, for 30 days of inactivity) */
  login: (email: string, password: string, remember?: boolean) => Promise<void>
  /** Signs in with Google. A new email returns needsSignup and nothing is created until onboarding finishes. */
  google: (accessToken: string, remember?: boolean) => Promise<{ user: User } | { needsSignup: true; name: string; email: string }>
  /** Creates the company and its administrator. Returns the session without opening it, so a success screen can show first. */
  createCompanyAccount: (input: NewAccount) => Promise<Session>
  /** Opens a session returned by createCompanyAccount (the app then shows the dashboard). */
  startSession: (s: Session, remember?: boolean) => void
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
    api<{ user: User; token?: string }>('/auth/me')
      .then((r) => {
        // A remembered session comes back with a fresh 30-day token, so regular users never get logged out
        if (r.token) setToken(r.token)
        setUser(r.user)
      })
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('vouchify:logout', onLogout)
    return () => window.removeEventListener('vouchify:logout', onLogout)
  }, [])

  const startSession = useCallback((s: Session, remember = true) => {
    setToken(s.token, remember)
    setUser(s.user)
  }, [])

  const login = useCallback(async (email: string, password: string, remember = true) => {
    startSession(await api<Session>('/auth/login', { body: { email, password, remember } }), remember)
  }, [startSession])

  const google = useCallback(async (accessToken: string, remember = true) => {
    const r = await api<Session | { needsSignup: true; name: string; email: string }>('/auth/google', { body: { accessToken, remember } })
    if ('needsSignup' in r) return r
    startSession(r, remember)
    return { user: r.user }
  }, [startSession])

  const createCompanyAccount = useCallback(async (input: NewAccount) => {
    // New administrators stay signed in after onboarding
    if (input.via === 'google') return api<Session>('/auth/google', { body: { accessToken: input.accessToken, company: input.company, remember: true } })
    return api<Session>('/auth/register', { body: { name: input.name, email: input.email, password: input.password, company: input.company, remember: true } })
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
