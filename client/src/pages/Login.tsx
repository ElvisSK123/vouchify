import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Loader2, ReceiptText, UserPlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth, type CompanyDetails } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/PasswordInput'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/common'
import { CURRENCIES } from '@/lib/currencies'
import GoogleButton from '@/components/GoogleButton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type Mode = 'signin' | 'company' | 'join'
const cleanCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '')

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  )
}

export default function LoginPage() {
  const { login, register, google } = useAuth()
  const [params] = useSearchParams()
  const invite = cleanCode(params.get('code') ?? '')
  const [mode, setMode] = useState<Mode>(invite ? 'join' : params.get('mode') === 'signup' ? 'company' : 'signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [joinCode, setJoinCode] = useState(invite)
  const [company, setCompany] = useState<CompanyDetails>({ name: '', tin: '', address: '', phone: '', email: '', country: 'Rwanda', currency: 'RWF' })
  const [busy, setBusy] = useState(false)
  const signup = mode !== 'signin'
  // Set when a new person used "Continue with Google": they only choose a company, no name or password
  const [googleNew, setGoogleNew] = useState<{ accessToken: string; name: string; email: string } | null>(null)
  const [forgotOpen, setForgotOpen] = useState(false)
  const config = useQuery({ queryKey: ['public-config'], queryFn: () => api<{ googleClientId: string | null; passwordResetByEmail: boolean }>('/config'), staleTime: Infinity })

  async function onGoogle(accessToken: string) {
    setBusy(true)
    try {
      const r = await google(accessToken)
      if ('needsSignup' in r) {
        setGoogleNew({ accessToken, name: r.name, email: r.email })
        if (mode === 'signin') setMode(invite ? 'join' : 'company')
        toast.message(`Welcome, ${r.name}. Register your company or join one to finish.`)
      }
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const health = useQuery({ queryKey: ['auth-status'], queryFn: () => api<{ companies: number }>('/auth/status') })
  const code = cleanCode(joinCode)
  const joinInfo = useQuery({
    queryKey: ['join', code],
    queryFn: () => api<{ companyName: string; adminSlotsLeft: number }>(`/auth/join/${code}`),
    enabled: mode === 'join' && code.length >= 6,
    retry: false,
  })

  useEffect(() => {
    if (health.isError) toast.error('Cannot reach the server. Is the API running on port 4000?')
  }, [health.isError])

  const setC = (k: keyof CompanyDetails, v: string) => setCompany((c) => ({ ...c, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (signup && !googleNew && password !== confirm) {
      toast.error('The two passwords do not match')
      return
    }
    if (mode === 'join' && !joinInfo.data) {
      toast.error('Enter a valid join code from your company administrator')
      return
    }
    setBusy(true)
    try {
      if (googleNew && mode !== 'signin') {
        const r = await google(googleNew.accessToken, mode === 'company' ? { mode, company } : { mode: 'join', joinCode: code })
        if ('user' in r) toast.success(mode === 'company' ? `${company.name} is registered. You are its administrator.` : `You joined ${joinInfo.data?.companyName}.`)
      } else if (mode === 'company') {
        await register({ mode, name, email, password, company })
        toast.success(`${company.name} is registered. You are its administrator.`)
      } else if (mode === 'join') {
        const user = await register({ mode, name, email, password, joinCode: code })
        toast.success(
          user.role === 'ADMIN'
            ? `Welcome to ${joinInfo.data?.companyName}! Your account is an administrator.`
            : `You joined ${joinInfo.data?.companyName}. You have read-only access until an administrator gives you a role.`,
        )
      } else await login(email, password)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const switchTo = (m: Mode) => {
    setMode(m)
    setPassword('')
    setConfirm('')
  }

  const title = mode === 'signin' ? 'Sign in' : mode === 'company' ? 'Register your company' : 'Join your company'
  const description =
    mode === 'signin'
      ? 'Sign in with your email and password.'
      : mode === 'company'
        ? 'Create a private workspace for your company. You become its administrator and can invite your team.'
        : 'Use the join code or invite link from your company administrator.'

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
            {signup ? 'Already have an account? ' : 'New to Vouchify? '}
            <button
              type="button"
              className="inline-flex items-center gap-0.5 font-medium text-foreground underline underline-offset-4 hover:text-primary"
              onClick={() => { setGoogleNew(null); switchTo(signup ? 'signin' : 'company') }}
            >
              {signup ? 'Sign in' : 'Create an account'} <ArrowRight className="size-3.5" />
            </button>
          </span>
        </div>
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>
            {!googleNew && (
              <>
                <GoogleButton
                  clientId={config.data?.googleClientId}
                  label={signup ? 'Sign up with Google' : 'Continue with Google'}
                  disabled={busy || config.isLoading}
                  onToken={onGoogle}
                />
                <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />or {signup ? 'sign up' : 'sign in'} with email<span className="h-px flex-1 bg-border" />
                </div>
              </>
            )}
            {signup && (
              <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-muted p-1" role="tablist">
                {([
                  ['company', 'New company', Building2],
                  ['join', 'Join a company', UserPlus],
                ] as const).map(([m, label, Icon]) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => switchTo(m)}
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors',
                      mode === m && 'bg-background text-foreground shadow-sm',
                    )}
                  >
                    <Icon className="size-4" /> {label}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={submit} className="grid gap-4">
              {mode === 'company' && (
                <fieldset className="grid gap-4 rounded-lg border p-4">
                  <legend className="px-1 text-sm font-medium">Company details</legend>
                  <Field id="cname" label="Company name">
                    <Input id="cname" value={company.name} onChange={(e) => setC('name', e.target.value)} required minLength={2} placeholder="e.g. China Road Construction Rwanda Ltd" />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="tin" label="TIN (optional)" hint="RRA tax number">
                      <Input id="tin" value={company.tin} onChange={(e) => setC('tin', e.target.value)} inputMode="numeric" maxLength={30} />
                    </Field>
                    <Field id="cphone" label="Phone (optional)">
                      <Input id="cphone" value={company.phone} onChange={(e) => setC('phone', e.target.value)} type="tel" autoComplete="tel" />
                    </Field>
                  </div>
                  <Field id="caddress" label="Address (optional)">
                    <Input id="caddress" value={company.address} onChange={(e) => setC('address', e.target.value)} placeholder="e.g. KG 7 Ave, Kigali" />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
                    <Field id="ccountry" label="Country">
                      <Input id="ccountry" value={company.country} onChange={(e) => setC('country', e.target.value)} required />
                    </Field>
                    <Field id="ccurrency" label="Currency">
                      <NativeSelect id="ccurrency" value={company.currency} onChange={(e) => setC('currency', e.target.value)}>
                        {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}
                      </NativeSelect>
                    </Field>
                  </div>
                </fieldset>
              )}

              {mode === 'join' && (
                <Field id="code" label="Join code" hint="8 letters and numbers, e.g. K7PQ-M2XD">
                  <Input id="code" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} required autoComplete="off" className="font-mono uppercase tracking-widest" />
                  {joinInfo.data && (
                    <div className="flex items-start gap-2 rounded-md bg-emerald-50 p-2 text-sm text-emerald-800">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                      <span>
                        You are joining <b>{joinInfo.data.companyName}</b>.{' '}
                        {joinInfo.data.adminSlotsLeft > 0 ? 'Your account will be an administrator.' : 'Your account starts as read-only until an administrator gives you a role.'}
                      </span>
                    </div>
                  )}
                  {joinInfo.isError && <div className="text-sm text-destructive">{(joinInfo.error as Error).message}</div>}
                </Field>
              )}

              {googleNew && signup && (
                <div className="flex items-center justify-between gap-3 rounded-lg border bg-[#FAFBFC] px-3 py-2.5 text-sm">
                  <span className="min-w-0"><span className="block font-medium">{googleNew.name}</span><span className="block truncate text-xs text-muted-foreground">{googleNew.email} · signing up with Google</span></span>
                  <button type="button" className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => setGoogleNew(null)} aria-label="Use email and password instead"><X className="size-4" /></button>
                </div>
              )}
              {signup && !googleNew && (
                <Field id="name" label={mode === 'company' ? 'Your full name (administrator)' : 'Full name'}>
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" />
                </Field>
              )}
              {!(googleNew && signup) && (
                <>
                  <Field id="email" label="Email">
                    <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                  </Field>
                  <div className="grid gap-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      {!signup && <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setForgotOpen(true)}>Forgot password?</button>}
                    </div>
                    <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={signup ? 8 : 1} autoComplete={signup ? 'new-password' : 'current-password'} />
                    {signup && <span className="text-xs text-muted-foreground">At least 8 characters.</span>}
                  </div>
                </>
              )}
              {signup && !googleNew && (
                <Field id="confirm" label="Confirm password">
                  <PasswordInput id="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
                </Field>
              )}
              <Button type="submit" size="lg" disabled={busy || health.isLoading}>
                {busy && <Loader2 className="animate-spin" />}
                {mode === 'signin' ? 'Sign in' : mode === 'company' ? 'Register company' : 'Join company'}
              </Button>
              {signup && (
                <p className="text-center text-xs leading-relaxed text-muted-foreground">
                  By creating an account, you agree to the{' '}
                  <Link to="/terms" target="_blank" className="font-medium text-foreground underline underline-offset-4">Terms and Conditions</Link> and{' '}
                  <Link to="/privacy" target="_blank" className="font-medium text-foreground underline underline-offset-4">Privacy Policy</Link>.
                </p>
              )}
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
