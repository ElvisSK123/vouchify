import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import PublicHeader from '@/components/landing/PublicHeader'
import SiteFooter from '@/components/landing/SiteFooter'

export interface LegalSection {
  id: string
  title: string
  body: ReactNode
}

/** Shared layout for the Privacy Policy and Terms pages: title, contents list, numbered sections. */
export default function LegalPage({ path, title, intro, updated, sections }: {
  path: string
  title: string
  intro: ReactNode
  updated: string
  sections: LegalSection[]
}) {
  useEffect(() => { document.title = `${title} · Vouchify`; window.scrollTo(0, 0) }, [title])
  return (
    <div className="min-h-screen bg-[#184f90] text-white antialiased selection:bg-white/25">
      <PublicHeader current={path} />
      <main className="mx-auto max-w-6xl px-4 pt-14 pb-24 sm:px-6 lg:pt-20">
        <div className="max-w-3xl">
          <p className="text-[14px] font-medium text-sky-200">Legal</p>
          <h1 className="mt-3 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] sm:text-5xl">{title}</h1>
          <p className="mt-4 text-[14px] text-white/60">Last updated: {updated}</p>
          <div className="mt-6 text-[16px] leading-relaxed text-white/80">{intro}</div>
        </div>

        <div className="mt-12 grid gap-12 lg:grid-cols-[15rem_1fr] lg:gap-16">
          <nav aria-label="Contents" className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-[13px] font-semibold text-white">Contents</p>
            <ol className="mt-3 grid gap-2 text-[14px]">
              {sections.map((s, i) => (
                <li key={s.id}><a href={`#${s.id}`} className="text-white/65 hover:text-white">{i + 1}. {s.title}</a></li>
              ))}
            </ol>
            <p className="mt-6 text-[13px] text-white/60">
              See also: {path === '/privacy' ? <Link to="/terms" className="underline underline-offset-4 hover:text-white">Terms and Conditions</Link> : <Link to="/privacy" className="underline underline-offset-4 hover:text-white">Privacy Policy</Link>}
            </p>
          </nav>

          <div className="grid max-w-3xl gap-10">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24">
                <h2 className="text-[1.35rem] font-semibold tracking-tight">{i + 1}. {s.title}</h2>
                <div className="mt-3 grid gap-3 text-[15.5px] leading-relaxed text-white/80 [&_a]:text-white [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-semibold [&_strong]:text-white [&_ul]:grid [&_ul]:gap-1.5">
                  {s.body}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
