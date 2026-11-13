import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MotionConfig, motion, useInView } from 'framer-motion'
import {
  ArrowRight, Building2, Calculator, CheckCheck, CircleCheck, Factory, FileDown, FileSearch, FileSpreadsheet, FolderSearch, HardHat,
  Hash, HeartHandshake, Languages, Layers, Lightbulb, ListChecks, Menu, ReceiptText, Repeat, ShieldCheck, Sparkles, Target, TextCursorInput,
  TrendingUp, Upload, Users, Workflow, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import SiteFooter from '@/components/landing/SiteFooter'
import { ProductSnapshot, SpreadsheetToVoucher } from '@/components/about/AboutVisuals'

/*
 * About Vouchify — public page.
 * Palette: canvas #F8F9F7, navy #142238, blue #3267D6, white, hairline #E6E9EF.
 * Only features that exist in the app are described.
 */

const NAVY = '#142238'
const ease = [0.22, 1, 0.36, 1] as const

/**
 * Fades content up once as it scrolls into view (skipped when the visitor prefers reduced motion).
 * Anything the visitor has already scrolled to or past is shown too, so jumping straight to the
 * bottom (End key, fast fling) never leaves a section invisible.
 */
function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  const [reached, setReached] = useState(false)
  useEffect(() => {
    if (reached) return
    const check = () => { if (ref.current && ref.current.getBoundingClientRect().top < window.innerHeight) setReached(true) }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check) }
  }, [reached])
  const show = inView || reached
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 18 }}
      animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
      transition={{ duration: 0.6, delay: show && !inView ? 0 : delay, ease }}
    >
      {children}
    </motion.div>
  )
}

function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <p className={cn('text-[12px] font-semibold tracking-[0.16em] uppercase', light ? 'text-white/60' : 'text-[#3267D6]')}>{children}</p>
}

function Heading({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-[#142238] sm:text-[2.6rem]', className)}>{children}</h2>
}

function IconTile({ icon: Icon, tone = 'blue' }: { icon: typeof Upload; tone?: 'blue' | 'amber' | 'red' | 'green' | 'navy' }) {
  const tones = {
    blue: 'bg-[#EEF3FC] text-[#3267D6]',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-emerald-50 text-emerald-600',
    navy: 'bg-[#142238]/[0.06] text-[#142238]',
  }
  return <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', tones[tone])}><Icon className="size-[18px]" /></span>
}

/* ---------------------------------------------------------------- content */

const PROBLEMS = [
  { icon: Repeat, tone: 'amber' as const, title: 'Manual work', text: 'Preparing every voucher one by one takes hours that finance teams could spend on more valuable work.' },
  { icon: FileSpreadsheet, tone: 'blue' as const, title: 'Spreadsheet complexity', text: 'Financial data arrives in many different Excel and CSV layouts, each with its own columns and conventions.' },
  { icon: Calculator, tone: 'red' as const, title: 'Human errors', text: 'Retyping figures by hand leads to missing details, unbalanced entries and calculation mistakes.' },
  { icon: FolderSearch, tone: 'navy' as const, title: 'Disorganised records', text: 'Finding a voucher prepared months ago, and knowing who approved it, is often harder than it should be.' },
  { icon: Languages, tone: 'green' as const, title: 'Language barriers', text: 'Financial files can mix English, French and Chinese headings, which slows down teams working across languages.' },
]

/** Features that exist in the application today. */
const SOLUTION = [
  { icon: Upload, text: 'Import financial data from Excel (.xlsx, .xls) and CSV files, in any column layout' },
  { icon: Layers, text: 'Organise transactions into separate accounting vouchers' },
  { icon: Hash, text: 'Number generated vouchers automatically (JV-1001, JV-1002…)' },
  { icon: CheckCheck, text: 'Check that debits and credits balance on every voucher' },
  { icon: FileSearch, text: 'Flag missing or possibly incorrect information, with the reason' },
  { icon: TextCursorInput, text: 'Write the amount in words for each voucher' },
  { icon: ReceiptText, text: 'Generate professional PDF vouchers, ready to print and sign' },
  { icon: FileDown, text: 'Download one voucher or many together as a ZIP file' },
]

const WORKFLOW = [
  { icon: Upload, title: 'Upload spreadsheet', text: 'Excel or CSV file' },
  { icon: Workflow, title: 'Process data', text: 'Columns read and matched' },
  { icon: ShieldCheck, title: 'Validate transactions', text: 'Balances and details checked' },
  { icon: ReceiptText, title: 'Generate vouchers', text: 'Numbered and organised' },
  { icon: FileDown, title: 'Download PDFs', text: 'One by one or as a ZIP' },
]

const VALUES = [
  { icon: Sparkles, title: 'Simplicity', text: 'We make complicated and repetitive processes easier to understand and manage.' },
  { icon: CircleCheck, title: 'Accuracy', text: 'We build tools that help identify errors and improve the reliability of financial documentation.' },
  { icon: Lightbulb, title: 'Innovation', text: 'We use technology to create better ways of handling everyday business challenges.' },
  { icon: ShieldCheck, title: 'Trust', text: 'We value the privacy, security and reliability of the information businesses place in our platform.' },
  { icon: TrendingUp, title: 'Continuous improvement', text: 'We keep learning, listening and improving to serve businesses better.' },
]

const AUDIENCE = [
  { icon: Building2, title: 'Small and medium-sized businesses', text: 'Teams that need reliable vouchers without a large accounting department.' },
  { icon: Calculator, title: 'Accounting and finance departments', text: 'Finance teams preparing and approving vouchers every week.' },
  { icon: HardHat, title: 'Construction and engineering companies', text: 'Project-based companies with many payments across sites.' },
  { icon: Factory, title: 'Manufacturing businesses', text: 'Businesses with steady volumes of supplier and operating payments.' },
  { icon: ListChecks, title: 'Accounting and auditing firms', text: 'Firms that prepare or review documentation for several clients.' },
  { icon: Layers, title: 'High-volume organisations', text: 'Any organisation managing large volumes of financial documents.' },
]

const TEAM = [{ name: 'Kagaba Elvis', roles: ['Founder', 'Developer'], photo: '/team/founder.jpg' }]

/* ---------------------------------------------------------------- header */

function AboutHeader() {
  const [open, setOpen] = useState(false)
  const links: [string, string][] = [['Features', '/#features'], ['How it works', '/#how'], ['FAQ', '/#faq'], ['About', '/about']]
  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E9EF]/80 bg-[#F8F9F7]/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Vouchify home">
          <span className="flex size-8 items-center justify-center rounded-lg bg-[#142238] text-white"><ReceiptText className="size-[18px]" /></span>
          <span className="text-[17px] tracking-tight text-[#142238]"><b className="font-semibold">vouch</b><span className="font-light">ify</span></span>
        </Link>
        <nav className="hidden items-center gap-7 text-[14px] md:flex" aria-label="Main">
          {links.map(([l, to]) => (
            <Link key={l} to={to} aria-current={to === '/about' ? 'page' : undefined} className={cn('text-[#5F6B7E] transition-colors hover:text-[#142238]', to === '/about' && 'font-medium text-[#142238]')}>{l}</Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link to="/login" className="rounded-full px-4 py-2 text-[14px] font-medium text-[#142238] hover:bg-[#142238]/5">Sign in</Link>
          <Link to="/login?mode=signup" className="rounded-full bg-[#142238] px-4 py-2 text-[14px] font-medium text-white hover:bg-[#1d3150]">Get started</Link>
        </div>
        <button type="button" className="flex size-9 items-center justify-center rounded-lg text-[#142238] hover:bg-[#142238]/5 md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-[#E6E9EF] bg-[#F8F9F7] px-4 py-3 md:hidden">
          <nav className="grid gap-1" aria-label="Mobile">
            {links.map(([l, to]) => <Link key={l} to={to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-[15px] text-[#142238] hover:bg-[#142238]/5">{l}</Link>)}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link to="/login" className="rounded-full border border-[#D6DBE3] px-4 py-2.5 text-center text-[14px] font-medium text-[#142238]">Sign in</Link>
              <Link to="/login?mode=signup" className="rounded-full bg-[#142238] px-4 py-2.5 text-center text-[14px] font-medium text-white">Get started</Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}

/* ---------------------------------------------------------------- page */

export default function AboutPage() {
  useEffect(() => { document.title = 'About us · Vouchify'; window.scrollTo(0, 0) }, [])

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8F9F7] text-[#142238] antialiased selection:bg-[#3267D6]/20">
        <AboutHeader />

        <main>
          {/* 1. Hero */}
          <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-24 lg:pb-28">
            <Reveal>
              <Eyebrow>About Vouchify</Eyebrow>
              <h1 className="mt-4 text-[2.5rem] leading-[1.06] font-semibold tracking-[-0.035em] sm:text-[3.4rem] lg:text-[3.6rem]">
                Making accounting work simpler, smarter, and more reliable.
              </h1>
              <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-[#5F6B7E]">
                Vouchify helps businesses turn financial spreadsheets into organized, professional accounting vouchers. We simplify repetitive
                accounting tasks so finance teams can spend less time preparing documents and more time focusing on what matters.
              </p>
            </Reveal>
            <SpreadsheetToVoucher />
          </section>

          {/* 2. Who we are */}
          <section className="border-y border-[#E6E9EF] bg-white">
            <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-28">
              <Reveal>
                <Eyebrow>Who we are</Eyebrow>
                <Heading className="mt-3">Who We Are</Heading>
                <div className="mt-6 grid gap-4 text-[16px] leading-relaxed text-[#5F6B7E]">
                  <p>Vouchify is a technology platform focused on simplifying accounting voucher preparation and financial documentation.</p>
                  <p>We understand that many businesses still depend on spreadsheets and manual processes to prepare, organize, and verify accounting vouchers. These processes can consume valuable time and make it difficult to maintain consistency.</p>
                  <p>We are building a smarter way to handle this work. Vouchify brings spreadsheet importing, voucher generation, financial validation, and document management together in one platform.</p>
                </div>
              </Reveal>
              <Reveal delay={0.1}><ProductSnapshot /></Reveal>
            </div>
          </section>

          {/* 3. The problem */}
          <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
            <Reveal className="max-w-2xl">
              <Eyebrow>The problem we want to solve</Eyebrow>
              <Heading className="mt-3">Accounting documentation shouldn&apos;t slow businesses down.</Heading>
            </Reveal>
            <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {PROBLEMS.map((p, i) => (
                <Reveal key={p.title} delay={i * 0.05}>
                  <IconTile icon={p.icon} tone={p.tone} />
                  <h3 className="mt-4 text-[17px] font-semibold">{p.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#5F6B7E]">{p.text}</p>
                </Reveal>
              ))}
            </div>
          </section>

          {/* 4. Our solution */}
          <section className="border-y border-[#E6E9EF] bg-white">
            <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
              <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
                <Reveal>
                  <Eyebrow>Our solution</Eyebrow>
                  <Heading className="mt-3">One platform. A simpler voucher workflow.</Heading>
                  <p className="mt-6 max-w-md text-[16px] leading-relaxed text-[#5F6B7E]">
                    Everything below works in Vouchify today, from the first upload to the signed PDF.
                  </p>
                </Reveal>
                <Reveal delay={0.1}>
                  <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    {SOLUTION.map((s) => (
                      <li key={s.text} className="flex gap-3 text-[15px] leading-snug text-[#3b4658]">
                        <s.icon className="mt-0.5 size-[18px] shrink-0 text-[#3267D6]" />
                        <span>{s.text}</span>
                      </li>
                    ))}
                  </ul>
                </Reveal>
              </div>

              {/* Workflow: horizontal on desktop, vertical on mobile */}
              <Reveal delay={0.1} className="mt-16">
                <ol className="relative grid gap-0 lg:grid-cols-5">
                  {WORKFLOW.map((w, i) => (
                    <li key={w.title} className="relative flex gap-4 pb-8 last:pb-0 lg:flex-col lg:items-center lg:gap-3 lg:pb-0 lg:text-center">
                      {/* connector line */}
                      {i < WORKFLOW.length - 1 && (
                        <>
                          <span className="absolute top-11 bottom-0 left-[21px] w-px bg-[#D6DEEC] lg:hidden" aria-hidden />
                          <span className="absolute top-[21px] left-[calc(50%+28px)] hidden h-px w-[calc(100%-56px)] bg-[#D6DEEC] lg:block" aria-hidden />
                        </>
                      )}
                      <span className="relative z-10 flex size-11 shrink-0 items-center justify-center rounded-full border border-[#D6DEEC] bg-white text-[#3267D6] shadow-[0_1px_2px_rgba(20,34,56,0.06)]">
                        <w.icon className="size-[18px]" />
                      </span>
                      <span className="pt-1.5 lg:pt-0">
                        <span className="block text-[12px] font-semibold tabular-nums text-[#8A94A6]">{String(i + 1).padStart(2, '0')}</span>
                        <span className="block text-[15px] font-semibold">{w.title}</span>
                        <span className="block text-[13px] text-[#5F6B7E]">{w.text}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </Reveal>
            </div>
          </section>

          {/* 5. Mission */}
          <section className="px-4 py-20 sm:px-6 lg:py-24">
            <Reveal className="mx-auto max-w-6xl">
              <div className="relative overflow-hidden rounded-[1.5rem] px-6 py-16 text-white sm:px-12 lg:px-16 lg:py-20" style={{ background: NAVY }}>
                <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-[#3267D6]/30 blur-3xl" aria-hidden />
                <div className="relative max-w-3xl">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-white/10"><Target className="size-5" /></span>
                  <h2 className="mt-6 text-[13px] font-semibold tracking-[0.16em] text-white/60 uppercase">Our Mission</h2>
                  <p className="mt-4 text-[1.65rem] leading-[1.3] font-medium tracking-[-0.02em] sm:text-[2.1rem]">
                    To simplify financial documentation through technology, making accounting processes more efficient, organized, and accessible for businesses.
                  </p>
                  <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-white/70">
                    We believe technology should reduce repetitive work, improve consistency, and give businesses better tools to manage their financial information.
                  </p>
                </div>
              </div>
            </Reveal>
          </section>

          {/* 6. Vision */}
          <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:pb-28">
            <div className="grid items-center gap-12 lg:grid-cols-[1fr_1fr] lg:gap-16">
              <Reveal>
                <Eyebrow>Our Vision</Eyebrow>
                <Heading className="mt-3">Our Vision</Heading>
                <p className="mt-6 text-[1.3rem] leading-[1.45] font-medium tracking-[-0.01em] text-[#142238]">
                  To become a trusted digital platform for accounting documentation and financial workflow automation, helping businesses work smarter across Africa and beyond.
                </p>
              </Reveal>
              {/* Growth: three widening rings from Rwanda outwards */}
              <Reveal delay={0.1}>
                <div className="relative mx-auto flex aspect-square w-full max-w-[22rem] items-center justify-center" aria-hidden>
                  {[100, 74, 48].map((size, i) => (
                    <span key={size} className="absolute rounded-full border border-[#3267D6]/20" style={{ width: `${size}%`, height: `${size}%`, background: `rgba(50,103,214,${0.03 + i * 0.03})` }} />
                  ))}
                  <span className="relative flex size-16 items-center justify-center rounded-2xl bg-[#3267D6] text-white shadow-[0_12px_28px_-10px_rgba(50,103,214,0.7)]"><ReceiptText className="size-7" /></span>
                  {[['Rwanda', 'top-[30%] left-[10%]'], ['Africa', 'top-[12%] right-[6%]'], ['Beyond', 'bottom-[8%] left-[38%]']].map(([label, pos]) => (
                    <span key={label} className={cn('absolute rounded-full border border-[#E6E9EF] bg-white px-3 py-1 text-[12px] font-medium text-[#142238] shadow-[0_1px_2px_rgba(20,34,56,0.06)]', pos)}>{label}</span>
                  ))}
                </div>
              </Reveal>
            </div>
          </section>

          {/* 7. Values */}
          <section className="border-y border-[#E6E9EF] bg-white">
            <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
              <Reveal className="max-w-2xl">
                <Eyebrow>Our core values</Eyebrow>
                <Heading className="mt-3">What Guides Us</Heading>
              </Reveal>
              <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-[#E6E9EF] bg-[#E6E9EF] sm:grid-cols-2 lg:grid-cols-5">
                {VALUES.map((v, i) => (
                  <Reveal key={v.title} delay={i * 0.05} className="bg-white p-6">
                    <v.icon className="size-5 text-[#3267D6]" />
                    <h3 className="mt-4 text-[16px] font-semibold">{v.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[#5F6B7E]">{v.text}</p>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* 8. Who we serve */}
          <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
            <Reveal className="max-w-2xl">
              <Eyebrow>Who we serve</Eyebrow>
              <Heading className="mt-3">Built for businesses and finance teams.</Heading>
              <p className="mt-5 text-[16px] leading-relaxed text-[#5F6B7E]">Vouchify is designed for organisations like these.</p>
            </Reveal>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {AUDIENCE.map((a, i) => (
                <Reveal key={a.title} delay={i * 0.04} className="flex gap-4 rounded-2xl border border-[#E6E9EF] bg-white p-5 transition-shadow hover:shadow-[0_8px_24px_-14px_rgba(20,34,56,0.25)]">
                  <IconTile icon={a.icon} />
                  <div>
                    <h3 className="text-[15px] font-semibold">{a.title}</h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-[#5F6B7E]">{a.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          {/* 9. Commitment */}
          <section className="border-y border-[#E6E9EF] bg-white">
            <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:gap-16 lg:py-28">
              <Reveal>
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#EEF3FC] text-[#3267D6]"><HeartHandshake className="size-5" /></span>
                <Eyebrow><span className="mt-5 block">Our commitment</span></Eyebrow>
                <Heading className="mt-3">Technology that works for real business needs.</Heading>
              </Reveal>
              <Reveal delay={0.1} className="grid content-center gap-4 text-[16px] leading-relaxed text-[#5F6B7E]">
                <p>Vouchify is being built with a practical understanding of the everyday challenges faced by finance and accounting teams. Our focus is to create useful, dependable tools that reduce manual work and make financial documentation easier to manage.</p>
                <p>We are committed to improving the platform through feedback, responsible innovation, and a strong focus on user experience.</p>
              </Reveal>
            </div>
          </section>

          {/* Team */}
          <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
            <Reveal>
              <Eyebrow>Our team</Eyebrow>
              <Heading className="mt-3">The people behind Vouchify</Heading>
              <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-[#5F6B7E]">
                We&apos;re passionate about building a platform that finance teams enjoy using every single day. If you&apos;re interested in working with us, we&apos;d love to get to know you.
              </p>
            </Reveal>
            <ul className="mt-10 flex flex-wrap gap-x-14 gap-y-10">
              {TEAM.map((m) => (
                <li key={m.name} className="flex w-52 flex-col items-start">
                  <img src={m.photo} alt={`Portrait of ${m.name}`} width={160} height={160} className="size-40 rounded-full object-cover object-[50%_30%]" />
                  <h3 className="mt-4 text-[17px] font-semibold">{m.name}</h3>
                  {m.roles.map((r) => <p key={r} className="text-[15px] leading-snug text-[#5F6B7E]">{r}</p>)}
                </li>
              ))}
            </ul>
          </section>

          {/* 10. Call to action */}
          <section className="px-4 pb-24 sm:px-6">
            <Reveal className="mx-auto max-w-6xl">
              <div className="relative overflow-hidden rounded-[1.5rem] bg-[#3267D6] px-6 py-16 text-center text-white sm:px-12 lg:py-20">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_100%_0%,rgba(255,255,255,0.18),transparent_60%)]" aria-hidden />
                <div className="relative">
                  <Users className="mx-auto size-6 text-white/70" aria-hidden />
                  <h2 className="mx-auto mt-4 max-w-2xl text-3xl leading-[1.12] font-semibold tracking-[-0.025em] sm:text-[2.6rem]">Ready to simplify your voucher workflow?</h2>
                  <p className="mx-auto mt-4 max-w-lg text-[16px] leading-relaxed text-white/80">Spend less time preparing accounting documents and more time moving your business forward.</p>
                  <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                    <Link to="/login?mode=signup" className="group inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-[#142238] shadow-sm hover:bg-blue-50">
                      Get Started <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                    <Link to="/" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/35 px-6 text-[15px] font-medium text-white hover:bg-white/10">
                      Explore Vouchify
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </section>
        </main>

        <SiteFooter tone="navy" />
      </div>
    </MotionConfig>
  )
}
