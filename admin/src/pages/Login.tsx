import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { KeyRound, ReceiptText, ShieldCheck } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/PasswordInput'

const input = 'h-10 rounded-lg border border-input bg-white px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20'

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium text-[#142238]">{label}</span>
      {children}
      {hint && <span className="text-xs text-[#5F6B7E]">{hint}</span>}
    </label>
  )
}

/**
 * Sign-in and account creation for the founder admin site.
 * Only emails in FOUNDER_EMAILS get in; creating an account also needs the server's FOUNDER_SETUP_CODE.
 */
export default function Login() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [signupOn, setSignupOn] = useState<boolean | null>(null)
  const [f, setF] = useState({ name: '', email: '', password: '', setupCode: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api<{ founderSignup?: boolean }>('/config').then((c) => setSignupOn(!!c.founderSignup)).catch(() => setSignupOn(false))
  }, [])

  const switchTo = (m: 'signin' | 'signup') => { setMode(m); setError('') }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'signin') await login(f.email.trim(), f.password)
      else await register({ name: f.name.trim(), email: f.email.trim(), password: f.password, setupCode: f.setupCode.trim() })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F9F7] px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#142238] text-white"><ReceiptText className="size-5" /></span>
          <span>
            <span className="block text-lg leading-tight font-semibold tracking-tight text-[#142238]">Vouchify Admin</span>
            <span className="block text-xs text-[#5F6B7E]">Founder workspace</span>
          </span>
        </div>

        <div className="rounded-2xl border border-[#E6E8E3] bg-white p-6 shadow-sm">
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-[#F1F3EF] p-1 text-sm" role="tablist">
            {(['signin', 'signup'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchTo(m)}
                className={cn('rounded-md py-1.5 font-medium transition-colors', mode === m ? 'bg-white text-[#142238] shadow-sm' : 'text-[#5F6B7E] hover:text-[#142238]')}>
                {m === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          {mode === 'signup' && signupOn === false ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
              Creating a founder account is switched off on this server. Add <b>FOUNDER_SETUP_CODE</b> to the server settings, then come back.
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-3">
              {mode === 'signup' && (
                <Field label="Your name"><input required minLength={2} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} /></Field>
              )}
              <Field label="Email" hint={mode === 'signup' ? 'Must be one of the founder emails set on the server (FOUNDER_EMAILS).' : undefined}>
                <input type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={input} />
              </Field>
              <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters.' : undefined}>
                <PasswordInput required minLength={mode === 'signup' ? 8 : undefined} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className="h-10" />
              </Field>
              {mode === 'signup' && (
                <Field label="Setup code" hint="The secret FOUNDER_SETUP_CODE from the server settings (on Render: vouchify → Environment).">
                  <input required autoComplete="off" value={f.setupCode} onChange={(e) => setF({ ...f, setupCode: e.target.value })} className={input} />
                </Field>
              )}
              {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <Button type="submit" disabled={busy} className="mt-1 h-10 w-full bg-[#142238] hover:bg-[#1d3150]">
                {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create founder account'}
              </Button>
            </form>
          )}
        </div>

        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-[#5F6B7E]">
          {mode === 'signin' ? <KeyRound className="mt-0.5 size-3.5 shrink-0" /> : <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />}
          {mode === 'signin' ? (
            <span>Forgot your password, or always signed in with Google? Choose <button type="button" onClick={() => switchTo('signup')} className="font-medium text-[#3267D6] hover:underline">Create account</button> with the same email and the setup code to set a new password.</span>
          ) : (
            <span>Already have a Vouchify account with this email? This keeps the account and sets the new password.</span>
          )}
        </p>
      </div>
    </div>
  )
}
