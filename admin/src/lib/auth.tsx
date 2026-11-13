import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'

export interface FounderUser {
  id: string
  name: string
  email: string
  emailNotifications?: boolean
  isFounder?: boolean
  companyId?: string
  company?: { id: string; name: string }
}

interface AuthState {
  user: FounderUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  /** Creates the founder account (or sets a new password on an existing one) with the server's setup code. */
  register: (input: { name: string; email: string; password: string; setupCode: string }) => Promise<void>
  refresh: () => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)
const NOT_FOUNDER = 'This account does not have founder access.'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FounderUser | null>(null)
  const [loading, setLoading] = useState(true)

  /** Keeps the session only for founder accounts. */
  const accept = useCallback((token: string, u: FounderUser) => {
    if (!u.isFounder) {
      setToken(null)
      throw new Error(NOT_FOUNDER)
    }
    setToken(token)
    setUser(u)
  }, [])

  useEffect(() => {
    if (!getToken()) { setLoading(false); return }
    api<{ user: FounderUser }>('/auth/me')
      .then((r) => { if (r.user.isFounder) setUser(r.user); else setToken(null) })
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('vouchify-admin:logout', onLogout)
    return () => window.removeEventListener('vouchify-admin:logout', onLogout)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const r = await api<{ token: string; user: FounderUser }>('/auth/login', { body: { email, password } })
    accept(r.token, r.user)
  }, [accept])

  const register = useCallback(async (input: { name: string; email: string; password: string; setupCode: string }) => {
    const r = await api<{ token: string; user: FounderUser }>('/auth/founder-register', { body: input })
    accept(r.token, r.user)
  }, [accept])

  const refresh = useCallback(async () => {
    const r = await api<{ user: FounderUser }>('/auth/me')
    setUser(r.user)
  }, [])

  const logout = useCallback(() => { setToken(null); setUser(null) }, [])

  return <AuthContext.Provider value={{ user, loading, login, register, refresh, logout }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
