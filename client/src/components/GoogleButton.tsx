import { useEffect, useRef, useState } from 'react'

type GoogleId = {
  accounts: { id: {
    initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: 'popup'; auto_select?: boolean }) => void
    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void
  } }
}
declare global { interface Window { google?: GoogleId } }

let loading: Promise<void> | null = null
/** Loads Google's sign-in script once (Google Identity Services, free). */
function loadGoogle() {
  if (window.google?.accounts) return Promise.resolve()
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { loading = null; reject(new Error('Could not load Google sign-in')) }
    document.head.appendChild(s)
  })
  return loading
}

/** Google's own "Sign in with Google" button. Gives back an ID token that the server checks with Google. */
export default function GoogleButton({ clientId, text = 'continue_with', onCredential }: {
  clientId: string
  text?: 'signin_with' | 'signup_with' | 'continue_with'
  onCredential: (credential: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const cb = useRef(onCredential)
  cb.current = onCredential
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadGoogle()
      .then(() => {
        if (cancelled || !ref.current || !window.google) return
        window.google.accounts.id.initialize({ client_id: clientId, ux_mode: 'popup', callback: (r) => cb.current(r.credential) })
        window.google.accounts.id.renderButton(ref.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular', text, logo_alignment: 'center',
          width: Math.min(400, ref.current.offsetWidth || 360),
        })
      })
      .catch(() => setFailed(true))
    return () => { cancelled = true }
  }, [clientId, text])

  if (failed) return <p className="text-center text-xs text-muted-foreground">Google sign-in could not load. Check your internet connection.</p>
  return <div ref={ref} className="flex h-10 w-full justify-center" />
}
