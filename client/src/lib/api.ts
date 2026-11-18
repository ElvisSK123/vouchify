const TOKEN_KEY = 'vouchify.token'

/**
 * "Keep me signed in" sessions live in localStorage and survive closing the browser.
 * Other sessions live in sessionStorage and end when the browser (or tab) is closed.
 */
export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

/** remember: true = keep after closing, false = this browser session only, undefined = keep where it already is (token renewal). */
export function setToken(token: string | null, remember?: boolean) {
  try {
    if (!token) {
      localStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem(TOKEN_KEY)
      return
    }
    const keep = remember ?? localStorage.getItem(TOKEN_KEY) !== null
    ;(keep ? localStorage : sessionStorage).setItem(TOKEN_KEY, token)
    ;(keep ? sessionStorage : localStorage).removeItem(TOKEN_KEY)
  } catch {
    /* storage unavailable */
  }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Options = { method?: string; body?: unknown; form?: FormData }

async function request(path: string, opts: Options = {}) {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let body: BodyInit | undefined
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }
  const res = await fetch(`/api${path}`, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data?.error) message = data.error
    } catch {
      /* not JSON */
    }
    if (res.status === 401 && token) {
      setToken(null)
      window.dispatchEvent(new Event('vouchify:logout'))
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

/** Fetches a file with the auth header and saves it via a temporary link. */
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

/** Opens a PDF in a new tab (for printing) using the auth header. */
export async function openPdf(path: string, opts: Options = {}) {
  const win = window.open('', '_blank')
  const res = await request(path, opts)
  const url = URL.createObjectURL(await res.blob())
  if (win) win.location.href = url
  else window.location.href = url
}
