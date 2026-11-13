import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Building2, FileSpreadsheet, Phone, ReceiptText, ShieldCheck, Workflow } from 'lucide-react'
import SiteFooter, { CONTACT } from '@/components/landing/SiteFooter'

/** Who is behind Vouchify and why it exists. Public page, same blue look as the home page. */
const FOUNDER = {
  name: 'Kagaba Elvis',
  role: 'Founder & developer',
  photo: '/team/founder.jpg',
}

const WHAT_WE_DO = [
  { icon: FileSpreadsheet, title: 'From spreadsheet to vouchers', text: 'Upload the Excel or CSV file your team already uses. Vouchify reads it in any layout and turns each transaction into its own journal voucher.' },
  { icon: ShieldCheck, title: 'Checked before it is signed', text: 'Every voucher is checked for balanced debits and credits. Anything unusual is flagged with the reason, and amounts are never changed silently.' },
  { icon: Workflow, title: 'One approval flow', text: 'Prepare, submit, approve and pay in one place, with the history of who did what, and PDFs ready to print and sign.' },
  { icon: Building2, title: 'Private to each company', text: 'Each company has its own workspace, team and roles. No company can see another company’s vouchers.' },
]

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
        <section className="mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6 lg:pt-16">
          <p className="text-[13px] font-medium tracking-[0.14em] text-white/60 uppercase">About us</p>
          <h1 className="mt-3 max-w-3xl text-4xl leading-[1.1] font-medium tracking-[-0.03em] sm:text-[3.25rem]">
            Less paperwork for finance teams, more clarity for everyone who signs.
          </h1>
          <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-white/80">
            Vouchify is a journal voucher and payment application built in Rwanda. It started from a simple problem:
            finance teams keep their transactions in Excel, but every payment still needs its own voucher, checked, approved and signed.
            Vouchify does that work from the file you already have.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="grid items-center gap-8 overflow-hidden rounded-[1.25rem] bg-white p-6 text-[#142238] shadow-[0_30px_70px_-30px_rgba(0,0,0,0.55)] sm:p-8 md:grid-cols-[minmax(0,18rem)_1fr] md:gap-10">
            <img
              src={FOUNDER.photo}
              alt={`Portrait of ${FOUNDER.name}`}
              width={723}
              height={723}
              className="aspect-square w-full max-w-72 rounded-2xl object-cover"
            />
            <div>
              <p className="text-[13px] font-medium tracking-[0.12em] text-[#3267D6] uppercase">The founder</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">{FOUNDER.name}</h2>
              <p className="mt-1 text-[15px] text-[#5F6B7E]">{FOUNDER.role}</p>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[#3b4658]">
                I design and build Vouchify, and I work directly with the companies that use it, from setting up their workspace
                to making sure their spreadsheets turn into correct vouchers. If your team prepares vouchers by hand, I would be glad to show you how Vouchify can help.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a href={`tel:${CONTACT.phone}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#184f90] px-5 text-[14px] font-medium text-white hover:bg-[#123f77]">
                  <Phone className="size-4" /> {CONTACT.phoneDisplay}
                </a>
                <Link to="/login?mode=signup" className="group inline-flex h-10 items-center gap-2 rounded-full border border-[#D1D9E0] px-5 text-[14px] font-medium hover:bg-[#F6F8FA]">
                  Try Vouchify <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">What Vouchify does</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {WHAT_WE_DO.map((w) => (
              <div key={w.title} className="rounded-2xl border border-white/15 bg-white/[0.06] p-6">
                <span className="flex size-10 items-center justify-center rounded-lg bg-white/10"><w.icon className="size-5" /></span>
                <h3 className="mt-4 text-[17px] font-semibold">{w.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-white/75">{w.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
