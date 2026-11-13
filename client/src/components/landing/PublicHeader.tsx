import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, ReceiptText, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Header for the public pages (About, Privacy, Terms): logo, links, Sign in / Get started, phone menu. */
export default function PublicHeader({ current }: { current?: string }) {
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
            <Link key={l} to={to} aria-current={to === current ? 'page' : undefined} className={cn('text-white/75 transition-colors hover:text-white', to === current && 'font-medium text-white')}>{l}</Link>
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
