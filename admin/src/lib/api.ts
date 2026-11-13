/**
 * Talks to the Vouchify API. In development "/api" is proxied to the local server;
 * on Render the admin site is a separate address, so VITE_API_URL points at the API.
 */
const API = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')
/** The customer app (company workspace), for "back to Vouchify" links. */
export const APP_URL = (import.meta.env.VITE_APP_URL ?? 'http://localhost:5173').replace(/\/$/, '')

// Separate from the customer app's key: signing in here does not sign you in there, and the reverse
const TOKEN_KEY = 'vouchify.admin.token'

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}
export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch { /* storage unavailable */ }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Options = { method?: string; body?: unknown }

async function request(path: string, opts: Options = {}) {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let body: BodyInit | undefined
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }
  const res = await fetch(`${API}${path}`, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data?.error) message = data.error
    } catch { /* not JSON */ }
    // Expired session, or the account lost founder access: back to the sign-in page
    if ((res.status === 401 || res.status === 403) && token && path !== '/auth/login') {
      setToken(null)
      window.dispatchEvent(new Event('vouchify-admin:logout'))
    }
    throw new ApiError(res.status, message)
  }
  return res
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const res = await request(path, opts)
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

/** Fetches a file with the auth header and saves it. */
export async function download(path: string, opts: Options = {}, fallbackName = 'download') {
  const res = await request(path, opts)
  const blob = await res.blob()
  const cd = res.headers.get('Content-Disposition') ?? ''
  const name = cd.match(/filename="?([^";]+)"?/)?.[1] ?? fallbackName
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
