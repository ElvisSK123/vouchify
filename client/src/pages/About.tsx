import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Building2, FileSpreadsheet, Phone, ReceiptText, ShieldCheck, Target, Workflow } from 'lucide-react'
import SiteFooter, { CONTACT } from '@/components/landing/SiteFooter'

/** People shown under "Our team". Add a person here and they appear in the grid. */
const TEAM = [
  { name: 'Kagaba Elvis', roles: ['Founder', 'Developer'], photo: '/team/founder.jpg' },
]

const GOALS = [
  { icon: FileSpreadsheet, title: 'From spreadsheet to vouchers', text: 'Take the Excel or CSV file a team already uses, in any layout, and turn every transaction into its own journal voucher.' },
  { icon: ShieldCheck, title: 'Correct before it is signed', text: 'Check every voucher for balanced debits and credits and explain anything unusual, without ever changing amounts silently.' },
  { icon: Workflow, title: 'One approval flow', text: 'Prepare, submit, approve and pay in one place, with a clear history of who did what and PDFs ready to print and sign.' },
  { icon: Building2, title: 'Private to each company', text: 'Give every company its own workspace, team and roles, so no company can ever see another company’s vouchers.' },
]

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-medium tracking-[0.14em] text-white/60 uppercase">{children}</p>
}

export default function AboutPage() {
  useEffect(() => { document.title = 'About us · Vouchify'; window.scrollTo(0, 0) }, [])
  return (
    <div className="min-h-screen bg-[#184f90] text-white antialiased selection:bg-white/25">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Vouchify home">
          <span className="flex size-8 items-center justify-center rounded-lg bg-white text-[#184f90]"><ReceiptText className="size-[18px]" /></span>
          <span className="text-[17px] tracking-tight"><b className="font-semibold">vouch</b><span className="font-light">ify</span></span>
        </Link>
        <div className="flex items-center gap-5 text-[14px]">
          <Link to="/" className="hidden items-center gap-1.5 text-white/75 hover:text-white sm:inline-flex"><ArrowLeft className="size-4" /> Back to home</Link>
          <Link to="/login" className="rounded-full bg-white px-4 py-1.5 font-medium text-[#184f90] hover:bg-blue-50">Sign in</Link>
        </div>
      </header>

      <main>
        {/* Intro */}
        <section className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6 lg:pt-16">
          <SectionLabel>About us</SectionLabel>
          <h1 className="mt-3 max-w-3xl text-4xl leading-[1.1] font-medium tracking-[-0.03em] sm:text-[3.25rem]">
            Less paperwork for finance teams, more clarity for everyone who signs.
          </h1>
          <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-white/80">
            Vouchify is a journal voucher and payment application built in Rwanda. Finance teams keep their transactions in Excel,
            but every payment still needs its own voucher, checked, approved and signed. Vouchify does that work from the file you already have.
          </p>
        </section>

        {/* Mission */}
        <section className="border-t border-white/10">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-20 sm:px-6 lg:grid-cols-[16rem_1fr] lg:gap-16">
            <div>
              <SectionLabel>Mission</SectionLabel>
              <h2 className="mt-3 text-3xl font-medium tracking-tight sm:text-4xl">Our mission</h2>
            </div>
            <div className="max-w-3xl">
              <p className="text-2xl leading-snug font-light tracking-tight text-white sm:text-[1.75rem]">
                To give every finance team accurate, ready-to-sign vouchers in minutes instead of days, so they can spend their time
                on decisions, not on retyping spreadsheets.
              </p>
              <p className="mt-6 text-[15px] leading-relaxed text-white/75">
                Vouchers are accounting records. They have to be correct, traceable and easy to approve. We build Vouchify so that the
                people preparing, checking and approving them can trust every figure, and see exactly where it came from.
              </p>
            </div>
          </div>
        </section>

        {/* Our goal */}
        <section className="border-t border-white/10">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="grid gap-8 lg:grid-cols-[16rem_1fr] lg:gap-16">
              <div>
                <SectionLabel>Our goal</SectionLabel>
                <h2 className="mt-3 text-3xl font-medium tracking-tight sm:text-4xl">What we set out to do</h2>
              </div>
              <p className="max-w-3xl text-[16px] leading-relaxed text-white/80">
                Our goal is simple: no company should have to build vouchers by hand again. We want Vouchify to be the place where a
                company&apos;s spreadsheets become clean, balanced, approved vouchers, for teams in Rwanda first and across the region next.
              </p>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2">
              {GOALS.map((g) => (
                <div key={g.title} className="rounded-2xl border border-white/15 bg-white/[0.06] p-6">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-white/10"><g.icon className="size-5" /></span>
                  <h3 className="mt-4 text-[17px] font-semibold">{g.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/75">{g.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Our team: centred, round photos, like the reference */}
        <section className="border-t border-white/10 bg-[#123f77]">
          <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 lg:py-24">
            <h2 className="text-4xl font-bold tracking-[-0.03em] sm:text-[3.25rem]">Our team</h2>
            <p className="mx-auto mt-5 max-w-2xl text-[16px] leading-relaxed text-white/70">
              We&apos;re passionate about building a platform that finance teams enjoy using every single day.
              If you&apos;re interested in working with us, we&apos;d love to get to know you.
            </p>
            <ul className="mt-14 flex flex-wrap justify-center gap-x-14 gap-y-12">
              {TEAM.map((m) => (
                <li key={m.name} className="flex w-52 flex-col items-center">
                  <img
                    src={m.photo}
                    alt={`Portrait of ${m.name}`}
                    width={176}
                    height={176}
                    className="size-44 rounded-full object-cover object-[50%_30%] ring-4 ring-white/15"
                  />
                  <h3 className="mt-5 text-[17px] font-semibold">{m.name}</h3>
                  {m.roles.map((r) => <p key={r} className="text-[15px] leading-snug text-white/70">{r}</p>)}
                </li>
              ))}
            </ul>
            <div className="mt-14 flex flex-wrap items-center justify-center gap-3">
              <a href={`tel:${CONTACT.phone}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-[#184f90] hover:bg-blue-50">
                <Phone className="size-4" /> Talk to us: {CONTACT.phoneDisplay}
              </a>
              <Link to="/login?mode=signup" className="group inline-flex h-10 items-center gap-2 rounded-full border border-white/30 px-5 text-[14px] font-medium hover:bg-white/10">
                <Target className="size-4" /> Try Vouchify <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
