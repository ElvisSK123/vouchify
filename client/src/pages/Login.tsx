import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Loader2, ReceiptText } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/PasswordInput'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import GoogleButton from '@/components/GoogleButton'
import Onboarding, { type GoogleIdentity } from '@/pages/Onboarding'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  )
}

/**
 * Sign in, or start a new company (the onboarding wizard at ?mode=signup).
 * There is no "join a company": administrators add their staff in Team members.
 */
export default function LoginPage() {
  const { login, google } = useAuth()
  const [params, setParams] = useSearchParams()
  const signup = params.get('mode') === 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  // "Keep me signed in": on by default; untick it on a shared computer
  const [remember, setRemember] = useState(true)
  // A Google account with no Vouchify company yet: it goes through onboarding before the dashboard
  const [googleNew, setGoogleNew] = useState<GoogleIdentity | null>(null)
  const [forgotOpen, setForgotOpen] = useState(false)
  const config = useQuery({ queryKey: ['public-config'], queryFn: () => api<{ googleClientId: string | null; passwordResetByEmail: boolean }>('/config'), staleTime: Infinity })
  const health = useQuery({ queryKey: ['auth-status'], queryFn: () => api<{ companies: number }>('/auth/status') })

  useEffect(() => {
    if (health.isError) toast.error('Cannot reach the server. Is the API running on port 4000?')
  }, [health.isError])

  const openSignup = (identity: GoogleIdentity | null = null) => {
    setGoogleNew(identity)
    setParams({ mode: 'signup' })
  }
  const openSignin = () => {
    setGoogleNew(null)
    setParams({})
  }

  async function onGoogle(accessToken: string) {
    setBusy(true)
    try {
      const r = await google(accessToken, remember)
      // Returning users go straight to the dashboard; new ones set up their company first
      if ('needsSignup' in r) openSignup({ accessToken, name: r.name, email: r.email })
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await login(email, password, remember)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (signup) return <Onboarding key={googleNew?.email ?? 'new'} googleIdentity={googleNew} onCancel={openSignin} />

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-[#05070d] text-white lg:flex">
        {/* Background photo: the Kigali Convention Centre at night */}
        <img src="/signin-kigali.jpg" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-[50%_45%]" />
        {/* Darker on the left behind the text, lighter on the right so the dome still shows */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/25" aria-hidden />
        <div className="relative flex w-full flex-col justify-between p-10">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ReceiptText className="size-5" />
            </div>
            <span className="text-lg font-semibold text-white">Vouchify</span>
          </div>
          <div className="max-w-md [text-shadow:0_2px_10px_rgba(0,0,0,0.5)]">
            <h2 className="text-3xl leading-tight font-semibold text-white">Journal vouchers and payment applications, without the spreadsheet chase.</h2>
            <ul className="mt-6 space-y-2 text-sm text-white/85">
              <li>• Each company has its own private workspace, users and vouchers</li>
              <li>• Turn one Excel file of transactions into separate PDF vouchers</li>
              <li>• Approve, pay and print PDF vouchers under your company name</li>
            </ul>
          </div>
          <div className="text-xs text-white/60">Journal Voucher &amp; Payment Application</div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center gap-4 p-6">
        <div className="flex w-full max-w-md flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
          <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to home
          </Link>
          <span className="text-muted-foreground">
            New to Vouchify?{' '}
            <button type="button" className="inline-flex items-center gap-0.5 font-medium text-foreground underline underline-offset-4 hover:text-primary" onClick={() => openSignup()}>
              Create an account <ArrowRight className="size-3.5" />
            </button>
          </span>
        </div>
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl">Sign in</CardTitle>
            <CardDescription>Welcome back. Sign in to your company workspace.</CardDescription>
          </CardHeader>
          <CardContent>
            <GoogleButton clientId={config.data?.googleClientId} label="Continue with Google" disabled={busy || config.isLoading} onToken={onGoogle} />
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />or sign in with email<span className="h-px flex-1 bg-border" />
            </div>
            <form onSubmit={submit} className="grid gap-4">
              <Field id="email" label="Email">
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </Field>
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setForgotOpen(true)}>Forgot password?</button>
                </div>
                <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              </div>
              <label className="flex items-center gap-2.5 text-sm text-foreground select-none">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 rounded accent-primary" />
                Keep me signed in
                <span className="text-xs text-muted-foreground">(untick on a shared computer)</span>
              </label>
              <Button type="submit" size="lg" disabled={busy || health.isLoading}>
                {busy && <Loader2 className="animate-spin" />} Sign in
              </Button>
              <p className="text-center text-xs leading-relaxed text-muted-foreground">
                Joining your company&apos;s workspace? Your administrator adds you and gives you your sign-in details.
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
      <ForgotPassword open={forgotOpen} onOpenChange={setForgotOpen} emailEnabled={Boolean(config.data?.passwordResetByEmail)} initialEmail={email} />
    </div>
  )
}

function ForgotPassword({ open, onOpenChange, emailEnabled, initialEmail }: { open: boolean; onOpenChange: (o: boolean) => void; emailEnabled: boolean; initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setEmail(initialEmail); setSent(false) } }, [open, initialEmail])
  async function send(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/auth/forgot-password', { body: { email } })
      setSent(true)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Forgot your password?</DialogTitle>
          <DialogDescription>
            {!emailEnabled
              ? 'Ask an administrator of your company: in Team members they can set a new password for you.'
              : sent
                ? 'If an account uses this email, a reset link is on its way. It works for 30 minutes. Check your spam folder too.'
                : 'Enter your account email and we will send you a link to choose a new password.'}
          </DialogDescription>
        </DialogHeader>
        {emailEnabled && !sent && (
          <form id="forgot" className="grid gap-2" onSubmit={send}>
            <Label htmlFor="femail">Email</Label>
            <Input id="femail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </form>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{emailEnabled && !sent ? 'Cancel' : 'Close'}</Button>
          {emailEnabled && !sent && <Button type="submit" form="forgot" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Send reset link</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
