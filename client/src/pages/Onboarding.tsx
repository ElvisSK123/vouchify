import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, Coins, Loader2, Pencil, ReceiptText, ShieldCheck, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth, type CompanyDetails, type Session } from '@/lib/auth'
import { CURRENCIES } from '@/lib/currencies'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/PasswordInput'
import GoogleButton from '@/components/GoogleButton'

/** A Google account that signed in but has no Vouchify company yet. */
export type GoogleIdentity = { accessToken: string; name: string; email: string }

const CURRENCY_CODES = ['RWF', 'USD', 'EUR', 'CNY', 'KES'] as const
const LANGUAGES: { value: CompanyDetails['language']; label: string; native: string }[] = [
  { value: 'en', label: 'English', native: 'English' },
  { value: 'fr', label: 'French', native: 'Français' },
  { value: 'zh', label: 'Chinese', native: '中文' },
]
const currencyName = (code: string) => CURRENCIES.find((c) => c.code === code)?.name ?? code
const languageName = (v: string) => LANGUAGES.find((l) => l.value === v)?.label ?? v

type StepId = 'account' | 'company' | 'finance' | 'review' | 'done'
type Errors = Partial<Record<string, string>>

// The draft survives a page refresh in this browser tab. Passwords and Google tokens are never stored.
const DRAFT_KEY = 'vouchify.onboarding'
const emptyCompany: CompanyDetails = { name: '', tin: '', address: '', country: 'Rwanda', currency: 'RWF', language: 'en' }
function readDraft(): { name: string; email: string; company: CompanyDetails } {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null')
    if (d && typeof d === 'object') return { name: d.name ?? '', email: d.email ?? '', company: { ...emptyCompany, ...d.company } }
  } catch { /* nothing saved */ }
  return { name: '', email: '', company: emptyCompany }
}
const clearDraft = () => { try { sessionStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ } }

const cleanTin = (v: string) => v.replace(/\s+/g, '')

function validateAccount(a: { name: string; email: string; password: string; confirm: string }): Errors {
  const e: Errors = {}
  if (a.name.trim().length < 2) e.name = 'Enter your full name'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email.trim())) e.email = 'Enter a valid email address, e.g. name@company.rw'
  if (a.password.length < 8) e.password = 'Use at least 8 characters'
  else if (a.confirm !== a.password) e.confirm = 'The two passwords do not match'
  return e
}
function validateCompany(c: CompanyDetails): Errors {
  const e: Errors = {}
  if (c.name.trim().length < 2) e.name = 'Enter the registered company name'
  const tin = cleanTin(c.tin)
  if (!tin) e.tin = 'Enter the RRA TIN'
  else if (!/^\d+$/.test(tin)) e.tin = 'The TIN has digits only'
  else if (tin.length !== 9) e.tin = `The RRA TIN has 9 digits (you entered ${tin.length})`
  if (c.address.trim().length < 3) e.address = 'Enter the company address'
  if (c.country.trim().length < 2) e.country = 'Enter the country'
  return e
}

function Field({ id, label, hint, error, children, optional }: { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode; optional?: boolean }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-medium text-[#142238]">
        {label} {optional && <span className="font-normal text-[#8A93A3]">(optional)</span>}
      </label>
      {children}
      {error ? <p id={`${id}-error`} role="alert" className="text-[12.5px] text-red-600">{error}</p> : hint ? <p className="text-[12.5px] text-[#6B7585]">{hint}</p> : null}
    </div>
  )
}

const inputCls = (error?: string) =>
  cn(
    'h-11 w-full rounded-lg border bg-white px-3.5 text-[15px] text-[#142238] outline-none transition-shadow placeholder:text-[#A3ABB8]',
    error ? 'border-red-400 focus:ring-3 focus:ring-red-500/15' : 'border-[#DDE1E6] focus:border-[#3267D6] focus:ring-3 focus:ring-[#3267D6]/15',
  )

/** A big, tappable choice (currency or language). */
function Choice({ selected, onClick, title, subtitle }: { selected: boolean; onClick: () => void; title: ReactNode; subtitle: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'relative flex items-center gap-3 rounded-xl border bg-white px-3.5 py-3 text-left transition-colors focus-visible:ring-3 focus-visible:ring-[#3267D6]/25 focus-visible:outline-none',
        selected ? 'border-[#3267D6] bg-[#F3F7FE] ring-1 ring-[#3267D6]' : 'border-[#E2E5E9] hover:border-[#C5CDD8]',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold text-[#142238]">{title}</span>
        <span className="block truncate text-[12.5px] text-[#6B7585]">{subtitle}</span>
      </span>
      <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-full border', selected ? 'border-[#3267D6] bg-[#3267D6] text-white' : 'border-[#CBD2DB]')}>
        {selected && <Check className="size-3" strokeWidth={3} />}
      </span>
    </button>
  )
}

function ReviewRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-[14px]">
      <dt className="text-[#6B7585]">{label}</dt>
      <dd className="text-right font-medium break-words text-[#142238]">{value}</dd>
    </div>
  )
}

/**
 * Company onboarding: account (unless Google already identified the person) → company details →
 * financial preferences → review → done. Nothing is created until the review is confirmed,
 * and the session only opens when the person clicks "Go to Dashboard".
 */
export default function Onboarding({ googleIdentity, onCancel }: { googleIdentity: GoogleIdentity | null; onCancel: () => void }) {
  const { google, createCompanyAccount, startSession } = useAuth()
  const reduced = !!useReducedMotion()
  const draft = useMemo(readDraft, [])
  const [googleId, setGoogleId] = useState<GoogleIdentity | null>(googleIdentity)
  const [account, setAccount] = useState({ name: draft.name, email: draft.email, password: '', confirm: '' })
  const [company, setCompany] = useState<CompanyDetails>(draft.company)
  const [step, setStep] = useState<StepId>(googleIdentity ? 'company' : 'account')
  const [dir, setDir] = useState(1)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<Session | null>(null)
  const config = useQuery({ queryKey: ['public-config'], queryFn: () => api<{ googleClientId: string | null }>('/config'), staleTime: Infinity })

  // Keep the draft (never the password) so a refresh does not lose what was typed
  useEffect(() => {
    if (created) return
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name: account.name, email: account.email, company })) } catch { /* private mode */ }
  }, [account.name, account.email, company, created])

  const steps: { id: StepId; label: string; icon: typeof Building2 }[] = [
    ...(googleId ? [] : [{ id: 'account' as const, label: 'Account', icon: UserRound }]),
    { id: 'company', label: 'Company', icon: Building2 },
    { id: 'finance', label: 'Finances', icon: Coins },
    { id: 'review', label: 'Review', icon: ShieldCheck },
    { id: 'done', label: 'Done', icon: CheckCircle2 },
  ]
  const index = Math.max(0, steps.findIndex((s) => s.id === step))
  const go = (to: StepId) => {
    const next = steps.findIndex((s) => s.id === to)
    setDir(next >= index ? 1 : -1)
    setErrors({})
    setStep(to)
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }
  const setC = <K extends keyof CompanyDetails>(k: K, v: CompanyDetails[K]) => {
    setCompany((c) => ({ ...c, [k]: v }))
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }))
  }
  const setA = (k: keyof typeof account, v: string) => {
    setAccount((a) => ({ ...a, [k]: v }))
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }))
  }

  async function onGoogle(accessToken: string) {
    setBusy(true)
    try {
      const r = await google(accessToken)
      if ('needsSignup' in r) {
        setGoogleId({ accessToken, name: r.name, email: r.email })
        toast.message(`Welcome, ${r.name.split(' ')[0]}. Now tell us about your company.`)
        setDir(1); setErrors({}); setStep('company')
      } else {
        clearDraft() // already has a company: straight to the dashboard
      }
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function next() {
    if (step === 'account') {
      const e = validateAccount(account)
      if (Object.keys(e).length) return setErrors(e)
      go('company')
    } else if (step === 'company') {
      const e = validateCompany(company)
      if (Object.keys(e).length) return setErrors(e)
      go('finance')
    } else if (step === 'finance') go('review')
  }
  const back = () => { if (index > 0) go(steps[index - 1].id) }

  async function submit() {
    // Re-check everything in case a step was edited from the review
    const a = googleId ? {} : validateAccount(account)
    if (Object.keys(a).length) { go('account'); setErrors(a); return }
    const c = validateCompany(company)
    if (Object.keys(c).length) { go('company'); setErrors(c); return }
    setBusy(true)
    const details = { ...company, name: company.name.trim(), tin: cleanTin(company.tin), address: company.address.trim(), country: company.country.trim() }
    try {
      const session = googleId
        ? await createCompanyAccount({ via: 'google', accessToken: googleId.accessToken, company: details })
        : await createCompanyAccount({ via: 'password', name: account.name.trim(), email: account.email.trim(), password: account.password, company: details })
      clearDraft()
      setCreated(session)
      go('done')
    } catch (err) {
      const msg = (err as Error).message
      // Send the person to the step that needs fixing
      if (/TIN/i.test(msg)) { go('company'); setErrors({ tin: msg }) }
      else if (/email/i.test(msg) && !googleId) { go('account'); setErrors({ email: msg }) }
      else if (/google/i.test(msg)) { setGoogleId(null); go('account'); toast.error('Your Google sign-in expired. Continue with Google again; your answers are kept.') }
      else toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  const titles: Record<StepId, { title: string; subtitle: string }> = {
    account: { title: 'Create your account', subtitle: 'You will be the administrator of your company workspace.' },
    company: { title: 'Tell us about your company', subtitle: 'These details appear on every voucher you print.' },
    finance: { title: 'Set up your financial preferences', subtitle: 'You can change these later in Settings.' },
    review: { title: 'Review your information', subtitle: 'Check everything before we create your workspace.' },
    done: { title: 'Your company workspace is ready!', subtitle: '' },
  }
  const progress = step === 'done' ? 100 : (index / (steps.length - 1)) * 100

  return (
    <div className="min-h-screen bg-[#F8F9F7]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Vouchify home">
          <span className="flex size-8 items-center justify-center rounded-lg bg-[#142238] text-white"><ReceiptText className="size-4" /></span>
          <span className="text-[16px] tracking-tight text-[#142238]"><b className="font-semibold">vouch</b><span className="font-light">ify</span></span>
        </Link>
        {step !== 'done' && (
          <span className="text-[13.5px] text-[#6B7585]">
            Already have an account?{' '}
            <button type="button" onClick={() => { clearDraft(); onCancel() }} className="font-medium text-[#142238] underline underline-offset-4 hover:text-[#3267D6]">Sign in</button>
          </span>
        )}
      </header>

      <main className="mx-auto max-w-xl px-5 pt-4 pb-16 sm:px-8 sm:pt-8">
        {/* Progress */}
        <nav aria-label="Onboarding progress" className="mb-8">
          <ol className="flex items-center gap-2">
            {steps.map((s, i) => {
              const state = i < index || step === 'done' ? 'done' : i === index ? 'current' : 'todo'
              return (
                <li key={s.id} className={cn('flex min-w-0 items-center gap-2', i < steps.length - 1 && 'flex-1')} aria-current={state === 'current' ? 'step' : undefined}>
                  <span className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-colors',
                    state === 'done' && 'bg-[#142238] text-white',
                    state === 'current' && 'bg-[#3267D6] text-white ring-4 ring-[#3267D6]/15',
                    state === 'todo' && 'border border-[#D5DAE1] bg-white text-[#8A93A3]',
                  )}>
                    {state === 'done' ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className={cn('hidden shrink-0 text-[13px] font-medium whitespace-nowrap sm:block', state === 'todo' ? 'text-[#8A93A3]' : 'text-[#142238]')}>{s.label}</span>
                  {i < steps.length - 1 && <span className={cn('h-px min-w-3 flex-1', i < index || step === 'done' ? 'bg-[#142238]' : 'bg-[#DDE1E6]')} aria-hidden />}
                </li>
              )
            })}
          </ol>
          {step !== 'done' && <p className="mt-3 text-[12.5px] text-[#6B7585] sm:hidden">Step {index + 1} of {steps.length - 1}: {steps[index]?.label}</p>}
          <div className="sr-only" aria-live="polite">Step {index + 1} of {steps.length}, {steps[index]?.label}. {Math.round(progress)}% done.</div>
        </nav>

        <div className="overflow-hidden rounded-2xl border border-[#E6E8E3] bg-white shadow-[0_1px_2px_rgba(20,34,56,0.04),0_8px_24px_-12px_rgba(20,34,56,0.12)]">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.section
              key={step}
              custom={dir}
              initial={reduced ? { opacity: 0 } : { opacity: 0, x: dir * 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: dir * -28 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="p-6 sm:p-9"
              aria-labelledby="step-title"
            >
              {step === 'done' ? (
                <div className="py-4 text-center">
                  <motion.span
                    initial={reduced ? false : { scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                    className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"
                  >
                    <CheckCircle2 className="size-8" />
                  </motion.span>
                  <h1 id="step-title" className="mt-5 text-[1.6rem] leading-tight font-semibold tracking-tight text-[#142238]">Your company workspace is ready!</h1>
                  <p className="mx-auto mt-2 max-w-sm text-[15px] text-[#5F6B7E]">
                    <b className="font-semibold text-[#142238]">{company.name}</b> is set up and you are its administrator. Add your team any time in Team members.
                  </p>
                  <Button size="lg" className="mt-7 h-11 w-full bg-[#142238] text-[15px] hover:bg-[#1d3150] sm:w-auto sm:px-8" onClick={() => created && startSession(created)}>
                    Go to Dashboard <ArrowRight />
                  </Button>
                </div>
              ) : (
                <>
                  <p className="text-[12.5px] font-medium text-[#3267D6]">Step {index + 1} of {steps.length - 1}</p>
                  <h1 id="step-title" className="mt-1 text-[1.45rem] leading-tight font-semibold tracking-tight text-[#142238]">{titles[step].title}</h1>
                  <p className="mt-1.5 text-[14.5px] text-[#5F6B7E]">{titles[step].subtitle}</p>

                  <form className="mt-7 grid gap-5" noValidate onSubmit={(e) => { e.preventDefault(); if (step === 'review') submit(); else next() }}>
                    {step === 'account' && (
                      <>
                        <GoogleButton clientId={config.data?.googleClientId} label="Continue with Google" disabled={busy || config.isLoading} onToken={onGoogle} />
                        <div className="flex items-center gap-3 text-[12.5px] text-[#8A93A3]"><span className="h-px flex-1 bg-[#E6E8EC]" />or use your email<span className="h-px flex-1 bg-[#E6E8EC]" /></div>
                        <Field id="ob-name" label="Your full name" error={errors.name}>
                          <input id="ob-name" className={inputCls(errors.name)} value={account.name} onChange={(e) => setA('name', e.target.value)} autoComplete="name" placeholder="e.g. Jean Bosco Uwimana" aria-invalid={!!errors.name} aria-describedby={errors.name ? 'ob-name-error' : undefined} />
                        </Field>
                        <Field id="ob-email" label="Work email" error={errors.email}>
                          <input id="ob-email" type="email" className={inputCls(errors.email)} value={account.email} onChange={(e) => setA('email', e.target.value)} autoComplete="email" placeholder="name@company.rw" aria-invalid={!!errors.email} />
                        </Field>
                        <div className="grid gap-5 sm:grid-cols-2">
                          <Field id="ob-password" label="Password" hint="At least 8 characters" error={errors.password}>
                            <PasswordInput id="ob-password" className={cn('h-11', errors.password && 'border-red-400')} value={account.password} onChange={(e) => setA('password', e.target.value)} autoComplete="new-password" aria-invalid={!!errors.password} />
                          </Field>
                          <Field id="ob-confirm" label="Confirm password" error={errors.confirm}>
                            <PasswordInput id="ob-confirm" className={cn('h-11', errors.confirm && 'border-red-400')} value={account.confirm} onChange={(e) => setA('confirm', e.target.value)} autoComplete="new-password" aria-invalid={!!errors.confirm} />
                          </Field>
                        </div>
                      </>
                    )}

                    {step === 'company' && (
                      <>
                        {googleId && (
                          <div className="flex items-center gap-3 rounded-xl border border-[#E6E8EC] bg-[#FAFBFC] px-3.5 py-2.5 text-[13.5px]">
                            <span className="flex size-8 items-center justify-center rounded-full bg-[#142238] text-[12px] font-semibold text-white">{googleId.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()}</span>
                            <span className="min-w-0"><span className="block font-medium text-[#142238]">{googleId.name}</span><span className="block truncate text-[12.5px] text-[#6B7585]">{googleId.email} · signed in with Google</span></span>
                          </div>
                        )}
                        <Field id="ob-cname" label="Company name" error={errors.name} hint="As registered with RDB">
                          <input id="ob-cname" className={inputCls(errors.name)} value={company.name} onChange={(e) => setC('name', e.target.value)} placeholder="e.g. China Road Construction Rwanda Ltd" autoComplete="organization" aria-invalid={!!errors.name} />
                        </Field>
                        <Field id="ob-tin" label="RRA Tax Identification Number (TIN)" error={errors.tin} hint="9 digits, as on your RRA certificate">
                          <input id="ob-tin" className={cn(inputCls(errors.tin), 'tracking-wider tabular-nums')} value={company.tin} onChange={(e) => setC('tin', e.target.value.replace(/[^\d\s]/g, '').slice(0, 11))} inputMode="numeric" placeholder="e.g. 102345678" aria-invalid={!!errors.tin} />
                        </Field>
                        <Field id="ob-address" label="Company address" error={errors.address}>
                          <input id="ob-address" className={inputCls(errors.address)} value={company.address} onChange={(e) => setC('address', e.target.value)} placeholder="e.g. KG 7 Ave, Kigali" autoComplete="street-address" aria-invalid={!!errors.address} />
                        </Field>
                        <Field id="ob-country" label="Country" error={errors.country}>
                          <input id="ob-country" className={inputCls(errors.country)} value={company.country} onChange={(e) => setC('country', e.target.value)} autoComplete="country-name" aria-invalid={!!errors.country} />
                        </Field>
                      </>
                    )}

                    {step === 'finance' && (
                      <>
                        <fieldset className="grid gap-2.5">
                          <legend className="mb-2.5 text-[13.5px] font-medium text-[#142238]">Default currency</legend>
                          <div role="radiogroup" aria-label="Default currency" className="grid gap-2.5 sm:grid-cols-2">
                            {CURRENCY_CODES.map((code) => (
                              <Choice key={code} selected={company.currency === code} onClick={() => setC('currency', code)} title={code} subtitle={currencyName(code)} />
                            ))}
                          </div>
                          <p className="text-[12.5px] text-[#6B7585]">Used for new vouchers. Each voucher can still use another currency.</p>
                        </fieldset>
                        <fieldset className="grid gap-2.5">
                          <legend className="mb-2.5 text-[13.5px] font-medium text-[#142238]">Preferred language</legend>
                          <div role="radiogroup" aria-label="Preferred language" className="grid gap-2.5 sm:grid-cols-3">
                            {LANGUAGES.map((l) => (
                              <Choice key={l.value} selected={company.language === l.value} onClick={() => setC('language', l.value)} title={l.native} subtitle={l.label} />
                            ))}
                          </div>
                        </fieldset>
                      </>
                    )}

                    {step === 'review' && (
                      <>
                        {[
                          ...(googleId
                            ? [{ id: 'account' as StepId, title: 'Administrator', editable: false, rows: [['Name', googleId.name], ['Email', googleId.email], ['Sign-in', 'Google']] as [string, string][] }]
                            : [{ id: 'account' as StepId, title: 'Administrator', editable: true, rows: [['Name', account.name], ['Email', account.email], ['Sign-in', 'Email and password']] as [string, string][] }]),
                          { id: 'company' as StepId, title: 'Company', editable: true, rows: [['Company name', company.name], ['RRA TIN', cleanTin(company.tin)], ['Address', company.address], ['Country', company.country]] as [string, string][] },
                          { id: 'finance' as StepId, title: 'Financial preferences', editable: true, rows: [['Default currency', `${company.currency} · ${currencyName(company.currency)}`], ['Language', languageName(company.language)]] as [string, string][] },
                        ].map((sec) => (
                          <section key={sec.title} className="rounded-xl border border-[#E6E8EC] px-4 py-1.5">
                            <div className="flex items-center justify-between border-b border-[#F0F2F4] py-2.5">
                              <h2 className="text-[13px] font-semibold tracking-wide text-[#142238]">{sec.title}</h2>
                              {sec.editable && (
                                <button type="button" onClick={() => go(sec.id)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-[#3267D6] hover:bg-[#F3F7FE]">
                                  <Pencil className="size-3" /> Edit
                                </button>
                              )}
                            </div>
                            <dl className="divide-y divide-[#F3F4F6]">{sec.rows.map(([k, v]) => <ReviewRow key={k} label={k} value={v} />)}</dl>
                          </section>
                        ))}
                        <p className="text-[12.5px] leading-relaxed text-[#6B7585]">
                          By creating your workspace, you agree to the{' '}
                          <Link to="/terms" target="_blank" className="font-medium text-[#142238] underline underline-offset-4">Terms and Conditions</Link> and{' '}
                          <Link to="/privacy" target="_blank" className="font-medium text-[#142238] underline underline-offset-4">Privacy Policy</Link>.
                        </p>
                      </>
                    )}

                    <div className="mt-2 flex flex-col-reverse gap-3 border-t border-[#F0F2F4] pt-6 sm:flex-row sm:items-center sm:justify-between">
                      {index > 0 && !(googleId && step === 'company') ? (
                        <Button type="button" variant="ghost" className="h-11 text-[#5F6B7E]" onClick={back} disabled={busy}><ArrowLeft /> Back</Button>
                      ) : (
                        <span />
                      )}
                      <Button type="submit" className="h-11 bg-[#142238] px-6 text-[15px] hover:bg-[#1d3150]" disabled={busy}>
                        {busy && <Loader2 className="animate-spin" />}
                        {step === 'review' ? 'Create workspace' : 'Continue'} {!busy && step !== 'review' && <ArrowRight />}
                      </Button>
                    </div>
                  </form>
                </>
              )}
            </motion.section>
          </AnimatePresence>
        </div>
        {step !== 'done' && (
          <p className="mt-5 flex items-center justify-center gap-1.5 text-[12.5px] text-[#8A93A3]">
            <ShieldCheck className="size-3.5" /> Your company data stays private to your workspace.
          </p>
        )}
      </main>
    </div>
  )
}
