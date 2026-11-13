import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void }
type GoogleGsi = {
  accounts: { oauth2: {
    initTokenClient: (o: {
      client_id: string
      scope: string
      callback: (r: { access_token?: string; error?: string }) => void
      error_callback?: (e: { type: string }) => void
    }) => TokenClient
  } }
}
declare global { interface Window { google?: GoogleGsi } }

let loading: Promise<void> | null = null
/** Loads Google Identity Services (free) the first time it is needed. */
function loadGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { loading = null; reject(new Error('Could not reach Google. Check your internet connection.')) }
    document.head.appendChild(s)
  })
  return loading
}

/** Google's four-colour "G" mark. */
export function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  )
}

/**
 * Full-width "Continue with Google" button (GitHub style). Opens Google's sign-in popup and gives back
 * an access token; the server checks it with Google before signing anyone in.
 */
export default function GoogleButton({ clientId, label = 'Continue with Google', disabled, onToken, className }: {
  clientId: string | null | undefined
  label?: string
  disabled?: boolean
  onToken: (accessToken: string) => void
  className?: string
}) {
  const [busy, setBusy] = useState(false)

  async function start() {
    if (!clientId) {
      toast.message('Google sign-in is not switched on yet', { description: 'Use your email and password for now. (Administrator: add GOOGLE_CLIENT_ID, see DEPLOY.md step 5.)' })
      return
    }
    setBusy(true)
    try {
      await loadGoogle()
      const client = window.google!.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        callback: (r) => {
          setBusy(false)
          if (r.access_token) onToken(r.access_token)
          else if (r.error && r.error !== 'access_denied') toast.error('Google sign-in failed. Please try again.')
        },
        error_callback: (e) => {
          setBusy(false)
          if (e.type === 'popup_failed_to_open') toast.error('Your browser blocked the Google window. Allow pop-ups for this site and try again.')
        },
      })
      client.requestAccessToken({ prompt: 'select_account' })
    } catch (err) {
      setBusy(false)
      toast.error((err as Error).message)
    }
  }

  return (
    <button
      type="button"
      onClick={start}
      disabled={disabled || busy}
      className={cn(
        'flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-[#D1D9E0] bg-[#F6F8FA] px-4 text-sm font-medium text-[#1F2328] transition-colors',
        'hover:border-[#C2CBD4] hover:bg-[#EFF2F5] focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
    >
      {busy ? <Loader2 className="size-[18px] animate-spin text-muted-foreground" /> : <GoogleLogo className="size-[18px]" />}
      {label}
    </button>
  )
}
