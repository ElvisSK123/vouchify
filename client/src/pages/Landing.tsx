import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useInView, useReducedMotion } from 'framer-motion'
import { ArrowRight, ArrowUp, Check, ChevronDown, Menu, Minus, Play, ReceiptText, RotateCcw, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import LaptopDashboard from '@/components/LaptopDashboard'
import HeroDemo, { STAGES, useDemoLoop } from '@/components/landing/HeroDemo'
import {
  ColumnMappingVisual, ExportVisual, StepExport, StepReview, StepUpload, ValidationVisual, WorkspaceVisual,
} from '@/components/landing/Visuals'

/*
 * Design tokens for the landing page
 *   blue   #184f90   page background (the app's brand blue)
 *   deep   #123f77   alternate sections
 *   navy   #142238   closing section
 *   white            text; product previews are white cards
 */

const NAV = [
  ['Features', '#features'],
  ['How it works', '#how'],
  ['Why Vouchify', '#why'],
  ['FAQ', '#faq'],
] as const

/**
 * Navbar links with a plain underline highlight and no animation:
 * the link you point at is underlined, and the link you clicked stays underlined until another one is clicked.
 */
function NavLinks() {
  const [hover, setHover] = useState<number | null>(null)
  const [clicked, setClicked] = useState<number | null>(null)
  const active = hover ?? clicked
  return (
    <nav className="hidden items-center gap-8 text-[15px] md:flex" aria-label="Main" onMouseLeave={() => setHover(null)}>
      {NAV.map(([label, href], i) => (
        <a
          key={href}
          href={href}
          onClick={() => setClicked(i)}
          onMouseEnter={() => setHover(i)}
          onFocus={() => setHover(i)}
          onBlur={() => setHover(null)}
          aria-current={clicked === i ? 'location' : undefined}
          className={cn('relative py-1.5 focus-visible:outline-none', active === i ? 'text-white' : 'text-white/75')}
        >
          {label}
          {active === i && <span className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-white" />}
        </a>
      ))}
    </nav>
  )
}

const ease = [0.22, 1, 0.36, 1] as const

function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className={cn('flex size-8 items-center justify-center rounded-lg', light ? 'bg-white text-[#142238]' : 'bg-white text-[#184f90]')}>
        <ReceiptText className="size-[18px]" />
      </span>
      <span className={cn('text-[17px] tracking-tight', 'text-white')}>
        <b className="font-semibold">vouch</b><span className="font-light">ify</span>
      </span>
    </span>
  )
}

function PrimaryCta({ to, children, className }: { to: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      to={to}
      className={cn(
        'group inline-flex h-12 shrink-0 items-center whitespace-nowrap justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#184f90] shadow-[0_12px_30px_-12px_rgba(0,0,0,0.45)] transition-all hover:bg-blue-50 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none',
        className,
      )}
    >
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-medium tracking-[0.14em] text-sky-200 uppercase">{children}</p>
}

function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease }}
    >
      {children}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ Header */

function Header() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <header className={cn('sticky top-0 z-40 transition-colors duration-300', scrolled ? 'border-b border-white/10 bg-[#184f90]/85 backdrop-blur-md' : 'border-b border-transparent')}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="Vouchify home"><Wordmark /></Link>
        <NavLinks />
        <div className="hidden items-center gap-1 md:flex">
          <Link to="/login" className="rounded-full px-4 py-2 text-[14px] font-medium text-white transition-colors hover:bg-white/10">Sign In</Link>
          <Link to="/login?mode=signup" className="rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-[#184f90] transition-colors hover:bg-blue-50">Get Started</Link>
        </div>
        <button className="rounded-md p-2 text-white md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            className="overflow-hidden border-t border-white/10 bg-[#184f90] md:hidden"
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="px-4 pt-2 pb-4">
              {NAV.map(([label, href]) => (
                <a key={href} href={href} onClick={() => setOpen(false)} className="block py-2.5 text-[15px] text-white">{label}</a>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link to="/login" className="rounded-full border border-white/30 py-2.5 text-center text-sm font-medium text-white">Sign In</Link>
                <Link to="/login?mode=signup" className="rounded-full bg-white py-2.5 text-center text-sm font-semibold text-[#184f90]">Get Started</Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

/* ------------------------------------------------------------------ Hero */

function Hero() {
  const reduced = !!useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const visible = useInView(stageRef, { margin: '-10% 0px' })
  const { stage, replay, run } = useDemoLoop(reduced, visible)

  const watch = () => {
    stageRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    replay()
  }

  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)] lg:gap-10 lg:pt-20 lg:pb-28">
        <div>
          <motion.h1
            className="text-[2.6rem] leading-[1.04] font-semibold tracking-[-0.035em] text-white sm:text-6xl lg:text-[4.1rem]"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease }}
          >
            From spreadsheet to vouchers. <span className="text-sky-200">Effortlessly.</span>
          </motion.h1>
          <motion.p
            className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-white/80 sm:text-lg"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease }}
          >
            Upload your Excel or CSV file. Vouchify organizes transactions, checks balances, flags errors, and generates professional payment vouchers in seconds.
          </motion.p>
          <motion.div
            className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease }}
          >
            <PrimaryCta to="/login?mode=signup">Get Started Free</PrimaryCta>
            <button
              onClick={watch}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2.5 rounded-full px-5 whitespace-nowrap text-[15px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:ring-4 focus-visible:ring-white/30 focus-visible:outline-none"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-white text-[#184f90]"><Play className="size-3 fill-current" /></span>
              Watch How It Works
            </button>
          </motion.div>
          <motion.p
            className="mt-8 text-[13px] text-white/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.35 }}
          >
            Excel · CSV · ERP exports · Any currency
          </motion.p>
        </div>

        <motion.div
          ref={stageRef}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.15, ease }}
        >
          <LaptopDashboard label={`Vouchify demonstration: ${STAGES[stage]} stage. A spreadsheet of sample transactions becomes 12 payment vouchers, one flagged for review.`}>
            <HeroDemo stage={stage} run={run} />
          </LaptopDashboard>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <ol className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px]" aria-label="Demonstration stages">
              {STAGES.map((s, i) => (
                <li key={s} className={cn('flex items-center gap-1.5 transition-colors duration-500', i === stage ? 'text-white' : 'text-white/70')} aria-current={i === stage ? 'step' : undefined}>
                  <span className={cn('size-1.5 rounded-full transition-colors duration-500', i === stage ? 'bg-white' : 'bg-white/30')} />
                  {s}
                </li>
              ))}
            </ol>
            {!reduced && (
              <button onClick={replay} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] text-white/75 transition-colors hover:bg-white/10 hover:text-white">
                <RotateCcw className="size-3.5" /> Replay
              </button>
            )}
          </div>
          <p className="mt-2 text-center text-[11px] text-white/70">Illustration with sample data</p>
        </motion.div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ Features */

const FEATURES = [
  {
    n: '01',
    label: 'Upload without reformatting',
    title: 'Your spreadsheet. Our intelligence.',
    text: 'Vouchify reads the columns you already use, whether they are labelled in English, French or Chinese, including Chinese ERP voucher exports. If a column is guessed wrong, correct it once and read the file again.',
    points: ['Excel (.xlsx, .xls) and CSV', 'Recognises dates, references, accounts and amounts', 'Every other column kept as a voucher detail'],
    visual: <ColumnMappingVisual />,
  },
  {
    n: '02',
    label: 'Accuracy built into every voucher',
    title: 'Catch mistakes before they become paperwork.',
    text: 'Transactions are grouped into vouchers and numbered 1, 2, 3. Debits and credits are reconciled for each one, and anything that does not add up is flagged with the exact difference.',
    points: ['Automatic grouping by voucher reference', 'Debit and credit reconciliation', 'Missing dates, amounts and reused references flagged'],
    visual: <ValidationVisual />,
  },
  {
    n: '03',
    label: 'Ready to review. Ready to sign.',
    title: 'From transactions to finished documents.',
    text: 'Preview every voucher on screen with the amount written out in words, then download a single PDF or every voucher together in one ZIP, numbered in order.',
    points: ['Amount in words in any currency', 'One PDF per voucher', 'Bulk ZIP export, files already named'],
    visual: <ExportVisual />,
  },
]

function Features() {
  return (
    <section id="features" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
        <Reveal className="max-w-2xl">
          <Eyebrow>Features</Eyebrow>
          <h2 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-white sm:text-5xl">The whole voucher workflow, in one upload.</h2>
        </Reveal>

        <div className="mt-20 space-y-24 lg:space-y-32">
          {FEATURES.map((f, i) => (
            <div key={f.n} className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
              <Reveal className={cn(i % 2 === 1 && 'lg:order-2')}>
                <div className="flex items-center gap-3 text-[13px] text-white/65">
                  <span className="font-mono text-sky-200">{f.n}</span>
                  <span className="h-px w-8 bg-white/25" />
                  <span>{f.label}</span>
                </div>
                <h3 className="mt-5 text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-white sm:text-[2.4rem]">{f.title}</h3>
                <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-white/80">{f.text}</p>
                <ul className="mt-7 space-y-2.5">
                  {f.points.map((p) => (
                    <li key={p} className="flex items-center gap-3 text-[15px] text-white/90">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white/15 text-white"><Check className="size-3" /></span>
                      {p}
                    </li>
                  ))}
                </ul>
              </Reveal>
              <Reveal delay={0.1} className={cn(i % 2 === 1 && 'lg:order-1')}>
                {f.visual}
              </Reveal>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ How it works */

const STEPS = [
  { n: '01', title: 'Upload', text: 'Upload an Excel or CSV file, including supported ERP exports.', preview: <StepUpload /> },
  { n: '02', title: 'Review', text: 'Vouchify organizes transactions into numbered vouchers, checks balances, and identifies issues that need attention.', preview: <StepReview /> },
  { n: '03', title: 'Export', text: 'Preview your vouchers and download individual PDFs or a complete ZIP archive.', preview: <StepExport /> },
]

function StepBlock({ i, active, onActive }: { i: number; active: boolean; onActive: (i: number) => void }) {
  const ref = useRef<HTMLLIElement>(null)
  const seen = useInView(ref, { margin: '-45% 0px -45% 0px' })
  useEffect(() => {
    if (seen) onActive(i)
  }, [seen, i, onActive])
  const s = STEPS[i]
  return (
    <li ref={ref} className="relative pl-14 lg:min-h-[46vh] lg:pt-[8vh]">
      <span
        className={cn(
          'absolute top-0 left-0 flex size-10 items-center justify-center rounded-full border font-mono text-[13px] transition-all duration-500 lg:top-[8vh]',
          active ? 'border-white bg-white text-[#184f90] shadow-[0_0_0_6px_rgba(255,255,255,0.15)]' : 'border-white/30 bg-[#184f90] text-white/70',
        )}
      >
        {s.n}
      </span>
      <h3 className={cn('text-2xl font-semibold tracking-tight transition-colors duration-500 sm:text-3xl', active ? 'text-white' : 'text-white/70')}>{s.title}</h3>
      <p className={cn('mt-3 max-w-md text-[16px] leading-relaxed transition-colors duration-500', active ? 'text-white/80' : 'text-white/70')}>{s.text}</p>
      <div className="mt-6 lg:hidden">{s.preview}</div>
    </li>
  )
}

function HowItWorks() {
  const [active, setActive] = useState(0)
  return (
    <section id="how" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
        <Reveal className="max-w-2xl">
          <Eyebrow>How It Works</Eyebrow>
          <h2 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-white sm:text-5xl">Three simple steps.</h2>
        </Reveal>
        <div className="mt-16 grid gap-16 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20">
          <ol className="relative space-y-14 lg:space-y-0">
            <span className="absolute top-2 bottom-2 left-5 w-px bg-[#e6e8e3]" aria-hidden />
            {STEPS.map((_, i) => <StepBlock key={i} i={i} active={active === i} onActive={setActive} />)}
          </ol>
          <div className="hidden lg:block">
            <div className="sticky top-28">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.4, ease }}
                >
                  {STEPS[active].preview}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ Before / after */

const BEFORE = ['Manual data entry', 'Repetitive voucher formatting', 'Calculator-based balance checks', 'Individually saved documents', 'Time-consuming corrections']
const AFTER = ['Upload once', 'Automatically group transactions', 'Instantly identify discrepancies', 'Generate consistent documents', 'Export everything together']

function BeforeAfter() {
  return (
    <section id="why" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
        <Reveal className="max-w-2xl">
          <Eyebrow>Before and after</Eyebrow>
          <h2 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-white sm:text-5xl">A calmer month-end.</h2>
        </Reveal>
        <div className="mt-14 grid border-t border-white/15 md:grid-cols-2">
          <Reveal className="border-b border-white/15 py-10 md:border-r md:border-b-0 md:pr-12">
            <div className="text-[13px] font-medium tracking-[0.14em] text-white/70 uppercase">Before Vouchify</div>
            <ul className="mt-7 space-y-5">
              {BEFORE.map((t) => (
                <li key={t} className="flex items-center gap-4 text-lg text-white/70">
                  <Minus className="size-4 shrink-0 text-white/70" />{t}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.1} className="py-10 md:pl-12">
            <div className="text-[13px] font-medium tracking-[0.14em] text-sky-200 uppercase">With Vouchify</div>
            <ul className="mt-7 space-y-5">
              {AFTER.map((t) => (
                <li key={t} className="flex items-center gap-4 text-lg text-white">
                  <Check className="size-4 shrink-0 text-emerald-300" />{t}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ Teams */

const TEAM_POINTS = [
  ['Private company workspaces', 'Each company sees only its own users, projects and vouchers.'],
  ['Invite staff with a join code', 'Share your company code or invite link. Staff create their own account.'],
  ['Team-based access', 'Administrators, accountants, approvers and viewers each see what their role allows.'],
  ['Centralized voucher management', 'Draft, submit, approve and pay vouchers in one place.'],
  ['Multilingual spreadsheets', 'Reads files in English, French and Chinese. Vouchers are produced in English.'],
] as const

function Teams() {
  return (
    <section>
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-24 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:py-32">
        <Reveal>
          <Eyebrow>Built for teams</Eyebrow>
          <h2 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-white sm:text-5xl">One workspace for your finance team.</h2>
          <dl className="mt-10 space-y-6">
            {TEAM_POINTS.map(([t, d]) => (
              <div key={t} className="grid grid-cols-[1.25rem_1fr] gap-x-3">
                <Check className="mt-1 size-4 text-sky-200" />
                <dt className="font-medium text-white">{t}</dt>
                <dd className="col-start-2 mt-0.5 text-[15px] leading-relaxed text-white/75">{d}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
        <Reveal delay={0.1}>
          <WorkspaceVisual />
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ FAQ */

const FAQ: [string, string][] = [
  ['Which spreadsheet formats does Vouchify support?', 'Excel files (.xlsx, .xls) and CSV files. Headings can be in English, French or Chinese, and the file can contain journals, payment lists or bank statements. It needs at least one amount column: Debit and Credit, or a single Amount.'],
  ['Can Vouchify read an ERP export?', 'Yes. Chinese ERP voucher-detail exports are recognised automatically and translated into English. Other ERP exports are read from their column headings, and you can correct the matching if needed.'],
  ['What happens if debits and credits do not balance?', 'The voucher is marked Unbalanced or Needs Review and the exact difference is shown, so you can see the problem before you download anything. Fix the file and upload it again.'],
  ['Can I correct an incorrectly mapped column?', 'Yes. Open Column matching, choose what each column means, and Vouchify reads the file again with your choices.'],
  ['Can I download all vouchers at once?', 'Yes. Download a single PDF, or every voucher as separate PDFs in one ZIP. Files are numbered so they stay in order.'],
  ['How does my company invite staff?', "An administrator shares the company join code or invite link in Settings → Company. Staff create their own account and join your workspace. Administrators decide each person's role."],
  ["Who can access my company's information?", 'Only people who have joined your company. Each company works in its own workspace, and roles decide who can create, approve or only view vouchers.'],
]

function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="scroll-mt-20">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20 lg:py-32">
        <Reveal>
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-white sm:text-5xl">Questions, answered.</h2>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="border-t border-white/15">
            {FAQ.map(([q, a], i) => {
              const isOpen = open === i
              const id = `faq-${i}`
              return (
                <div key={q} className="border-b border-white/15">
                  <h3>
                    <button
                      className="flex w-full items-center justify-between gap-6 py-5 text-left text-[16px] font-medium text-white focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none"
                      onClick={() => setOpen(isOpen ? null : i)}
                      aria-expanded={isOpen}
                      aria-controls={id}
                    >
                      {q}
                      <ChevronDown className={cn('size-5 shrink-0 text-white/70 transition-transform duration-300', isOpen && 'rotate-180')} />
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={id}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-xl pb-6 text-[15px] leading-relaxed text-white/75">{a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ Final CTA + footer */

function FinalCta() {
  return (
    <section className="text-white">
      <div className="px-4 pt-8 pb-10 sm:px-6 lg:pt-10">
        <Reveal className="mx-auto max-w-6xl">
          {/* Call-to-action card: royal blue, a bright glow in the top-right, deeper blue towards the bottom */}
          <div
            className="relative overflow-hidden rounded-[1.25rem] px-6 py-20 text-center text-white shadow-[0_30px_70px_-30px_rgba(0,0,0,0.55)] ring-1 ring-white/15 sm:px-12 lg:py-24"
            style={{
              background:
                'radial-gradient(ellipse 55% 60% at 82% 0%, rgba(14,140,255,0.95), rgba(14,140,255,0) 70%), linear-gradient(170deg, #0b55dc 0%, #0a46c8 45%, #0732a0 100%)',
            }}
          >
            <h2 className="mx-auto max-w-[36rem] text-4xl leading-[1.08] font-medium tracking-[-0.03em] sm:text-[3.6rem]">Less paperwork. More clarity.</h2>
            <p className="mx-auto mt-5 max-w-md text-[15px] leading-relaxed text-white/80">Turn your everyday spreadsheets into organized, accurate, ready-to-sign vouchers.</p>
            <div className="mt-9 flex justify-center">
              <Link
                to="/login?mode=signup"
                className="group inline-flex h-9 items-center gap-2 rounded-full bg-white px-5 text-[13px] font-medium text-[#0b4fd0] shadow-sm transition-colors hover:bg-blue-50 focus-visible:ring-4 focus-visible:ring-white/50 focus-visible:outline-none"
              >
                Start with Vouchify
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
      <footer>
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 pt-4 pb-28 text-[13px] text-white/75 sm:flex-row sm:px-6">
          <span className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white text-[#184f90]"><ReceiptText className="size-[18px]" /></span>
            <span className="text-[17px] tracking-tight text-white"><b className="font-semibold">vouch</b><span className="font-light">ify</span></span>
          </span>
          <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2" aria-label="Footer">
            {NAV.map(([label, href]) => <a key={href} href={href} className="hover:text-white">{label}</a>)}
            <Link to="/login" className="hover:text-white">Sign In</Link>
          </nav>
          <span>© {new Date().getFullYear()} Vouchify</span>
        </div>
      </footer>
    </section>
  )
}

/** Round arrow button in the bottom-right corner; appears after scrolling down and returns to the top. */
function BackToTop() {
  const reduced = useReducedMotion()
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })}
          aria-label="Back to top"
          title="Back to top"
          className="fixed right-5 bottom-5 z-50 flex size-12 items-center justify-center rounded-full bg-[#2f6fe4] text-white shadow-[0_12px_30px_-8px_rgba(0,0,0,0.55)] ring-2 ring-white/70 transition-colors hover:bg-[#2560cf] focus-visible:ring-4 focus-visible:ring-white focus-visible:outline-none sm:right-8 sm:bottom-8"
          initial={{ opacity: 0, y: 12, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.9 }}
          transition={{ duration: 0.2 }}
        >
          <ArrowUp className="size-5" />
        </motion.button>
      )}
    </AnimatePresence>
  )
}

export default function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#184f90] text-white antialiased selection:bg-white/25">
        <Header />
        <main>
          <Hero />
          <Features />
          <HowItWorks />
          <BeforeAfter />
          <Teams />
          <Faq />
        </main>
        <FinalCta />
        <BackToTop />
      </div>
    </MotionConfig>
  )
}
