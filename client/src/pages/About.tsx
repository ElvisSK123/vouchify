import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MotionConfig, motion, useInView } from 'framer-motion'
import {
  ArrowRight, Building2, Calculator, Factory, FileSpreadsheet, FolderSearch, HardHat, Languages, Layers, ListChecks, Menu,
  ReceiptText, Repeat, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import SiteFooter from '@/components/landing/SiteFooter'

/*
 * About Vouchify — public page on the same brand blue as the home page (#184f90),
 * one continuous background with no dividing lines or bands.
 */

const ease = [0.22, 1, 0.36, 1] as const

/**
 * Fades content up once as it scrolls into view (skipped when the visitor prefers reduced motion).
 * Anything already scrolled to or past is shown too, so jumping to the bottom never leaves a section invisible.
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

/** Small label above a heading, in sentence case. */
function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[14px] font-medium text-sky-200">{children}</p>
}

function Heading({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-white sm:text-[2.6rem]', className)}>{children}</h2>
}

function IconTile({ icon: Icon }: { icon: typeof Repeat }) {
  return <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white"><Icon className="size-[18px]" /></span>
}

/* ---------------------------------------------------------------- content */

const PROBLEMS = [
  { icon: Repeat, title: 'Manual work', text: 'Preparing every voucher one by one takes hours that finance teams could spend on more valuable work.' },
  { icon: FileSpreadsheet, title: 'Spreadsheet complexity', text: 'Financial data arrives in many different Excel and CSV layouts, each with its own columns and conventions.' },
  { icon: Calculator, title: 'Human errors', text: 'Retyping figures by hand leads to missing details, unbalanced entries and calculation mistakes.' },
  { icon: FolderSearch, title: 'Disorganised records', text: 'Finding a voucher prepared months ago, and knowing who approved it, is often harder than it should be.' },
  { icon: Languages, title: 'Language barriers', text: 'Financial files can mix English, French and Chinese headings, which slows down teams working across languages.' },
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
    <header className="sticky top-0 z-40 bg-[#184f90]/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Vouchify home">
          <span className="flex size-8 items-center justify-center rounded-lg bg-white text-[#184f90]"><ReceiptText className="size-[18px]" /></span>
          <span className="text-[17px] tracking-tight text-white"><b className="font-semibold">vouch</b><span className="font-light">ify</span></span>
        </Link>
        <nav className="hidden items-center gap-7 text-[14px] md:flex" aria-label="Main">
          {links.map(([l, to]) => (
            <Link key={l} to={to} aria-current={to === '/about' ? 'page' : undefined} className={cn('text-white/75 transition-colors hover:text-white', to === '/about' && 'font-medium text-white')}>{l}</Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link to="/login" className="rounded-full px-4 py-2 text-[14px] font-medium text-white hover:bg-white/10">Sign in</Link>
          <Link to="/login?mode=signup" className="rounded-full bg-white px-4 py-2 text-[14px] font-medium text-[#184f90] hover:bg-blue-50">Get started</Link>
        </div>
        <button type="button" className="flex size-9 items-center justify-center rounded-lg text-white hover:bg-white/10 md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="bg-[#184f90] px-4 pb-4 md:hidden">
          <nav className="grid gap-1" aria-label="Mobile">
            {links.map(([l, to]) => <Link key={l} to={to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-[15px] text-white hover:bg-white/10">{l}</Link>)}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link to="/login" className="rounded-full border border-white/30 px-4 py-2.5 text-center text-[14px] font-medium text-white">Sign in</Link>
              <Link to="/login?mode=signup" className="rounded-full bg-white px-4 py-2.5 text-center text-[14px] font-medium text-[#184f90]">Get started</Link>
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
      <div className="min-h-screen bg-[#184f90] text-white antialiased selection:bg-white/25">
        <AboutHeader />

        <main>
          {/* Hero */}
          <section className="mx-auto max-w-6xl px-4 pt-16 pb-14 sm:px-6 lg:pt-24 lg:pb-20">
            <Reveal className="max-w-3xl">
              <Eyebrow>About Vouchify</Eyebrow>
              <h1 className="mt-4 text-[2.5rem] leading-[1.06] font-semibold tracking-[-0.035em] sm:text-[3.4rem] lg:text-[3.8rem]">
                Making accounting work simpler, smarter, and more reliable.
              </h1>
              <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-white/80">
                Vouchify helps businesses turn financial spreadsheets into organized, professional accounting vouchers. We simplify repetitive
                accounting tasks so finance teams can spend less time preparing documents and more time focusing on what matters.
              </p>
            </Reveal>
          </section>

          {/* Who we are */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <div className="grid gap-8 lg:grid-cols-[16rem_1fr] lg:gap-16">
              <Reveal><Heading>Who we are</Heading></Reveal>
              <Reveal delay={0.08} className="grid max-w-3xl gap-4 text-[16px] leading-relaxed text-white/80">
                <p>Vouchify is a technology platform focused on simplifying accounting voucher preparation and financial documentation.</p>
                <p>We understand that many businesses still depend on spreadsheets and manual processes to prepare, organize, and verify accounting vouchers. These processes can consume valuable time and make it difficult to maintain consistency.</p>
                <p>We are building a smarter way to handle this work. Vouchify brings spreadsheet importing, voucher generation, financial validation, and document management together in one platform.</p>
              </Reveal>
            </div>
          </section>

          {/* The problem */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <Reveal className="max-w-2xl">
              <Eyebrow>The problem we want to solve</Eyebrow>
              <Heading className="mt-3">Accounting documentation shouldn&apos;t slow businesses down.</Heading>
            </Reveal>
            <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {PROBLEMS.map((p, i) => (
                <Reveal key={p.title} delay={i * 0.05}>
                  <IconTile icon={p.icon} />
                  <h3 className="mt-4 text-[17px] font-semibold">{p.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/75">{p.text}</p>
                </Reveal>
              ))}
            </div>
          </section>

          {/* Our solution */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <Reveal className="max-w-3xl">
              <Eyebrow>Our solution</Eyebrow>
              <Heading className="mt-3">One platform. A simpler voucher workflow.</Heading>
              <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-white/80">
                Upload the spreadsheet your team already uses. Vouchify reads it, checks it and turns it into numbered, balanced vouchers,
                ready to approve, print and sign, all in one place.
              </p>
            </Reveal>
          </section>

          {/* Mission: statement on the left, heading on the right */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <div className="grid gap-6 lg:grid-cols-[1fr_16rem] lg:gap-16">
              <Reveal className="lg:order-2 lg:text-right">
                <Heading>Our mission</Heading>
              </Reveal>
              <Reveal delay={0.08} className="max-w-3xl lg:order-1">
                <p className="text-[1.55rem] leading-[1.35] font-normal tracking-[-0.015em] sm:text-[1.9rem]">
                  To simplify financial documentation through technology, making accounting processes more efficient, organized, and accessible for businesses.
                </p>
                <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-white/75">
                  We believe technology should reduce repetitive work, improve consistency, and give businesses better tools to manage their financial information.
                </p>
              </Reveal>
            </div>
          </section>

          {/* Vision */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <Reveal className="max-w-3xl">
              <Heading>Our vision</Heading>
              <p className="mt-5 text-[1.35rem] leading-[1.45] font-normal tracking-[-0.01em] text-white/90">
                To become a trusted digital platform for accounting documentation and financial workflow automation, helping businesses work smarter across Africa and beyond.
              </p>
            </Reveal>
          </section>

          {/* Who we serve */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <Reveal className="max-w-2xl">
              <Eyebrow>Who we serve</Eyebrow>
              <Heading className="mt-3">Built for businesses and finance teams.</Heading>
              <p className="mt-5 text-[16px] leading-relaxed text-white/75">Vouchify is designed for organisations like these.</p>
            </Reveal>
            <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {AUDIENCE.map((a, i) => (
                <Reveal key={a.title} delay={i * 0.04} className="flex gap-4">
                  <IconTile icon={a.icon} />
                  <div>
                    <h3 className="text-[16px] font-semibold">{a.title}</h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-white/75">{a.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          {/* Team */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <Reveal>
              <Heading>Our team</Heading>
              <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-white/75">
                We&apos;re passionate about building a platform that finance teams enjoy using every single day. If you&apos;re interested in working with us, we&apos;d love to get to know you.
              </p>
            </Reveal>
            <ul className="mt-10 flex flex-wrap gap-x-14 gap-y-10">
              {TEAM.map((m) => (
                <li key={m.name} className="flex w-52 flex-col items-start">
                  <img src={m.photo} alt={`Portrait of ${m.name}`} width={160} height={160} className="size-40 rounded-full object-cover object-[50%_30%]" />
                  <h3 className="mt-4 text-[17px] font-semibold">{m.name}</h3>
                  {m.roles.map((r) => <p key={r} className="text-[15px] leading-snug text-white/70">{r}</p>)}
                </li>
              ))}
            </ul>
          </section>

          {/* Call to action */}
          <section className="mx-auto max-w-6xl px-4 pt-14 pb-24 sm:px-6 lg:pt-20">
            <Reveal className="max-w-3xl">
              <Heading>Ready to simplify your voucher workflow?</Heading>
              <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-white/80">Spend less time preparing accounting documents and more time moving your business forward.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/login?mode=signup" className="group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-[#184f90] shadow-sm hover:bg-blue-50">
                  Get started <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link to="/" className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/35 px-6 text-[15px] font-medium text-white hover:bg-white/10">
                  Explore Vouchify
                </Link>
              </div>
            </Reveal>
          </section>
        </main>

        <SiteFooter />
      </div>
    </MotionConfig>
  )
}
