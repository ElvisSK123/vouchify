import { Link } from 'react-router-dom'
import { Mail, Phone, ReceiptText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { InstagramLogo, LinkedInLogo, XLogo } from '@/components/about/AboutVisuals'

/** Contact details shown on the public pages. */
export const CONTACT = {
  phone: '+250787932359',
  phoneDisplay: '+250 787 932 359',
  email: 'team@vouchify.today',
}

/** Social profiles. Each icon is always shown; it becomes a link once its address is filled in,
 * so the footer never sends visitors to a profile that is not yours.
 */
export const SOCIAL: { label: string; url: string; Icon: typeof XLogo }[] = [
  { label: 'Vouchify on X', url: '', Icon: XLogo },
  { label: 'Vouchify on Instagram', url: 'https://www.instagram.com/vouchify.rw/', Icon: InstagramLogo },
  { label: 'Vouchify on LinkedIn', url: '', Icon: LinkedInLogo },
]

type FooterLink = { label: string; to: string; anchor?: boolean }

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Explore',
    links: [
      { label: 'Features', to: '/#features', anchor: true },
      { label: 'How it works', to: '/#how', anchor: true },
      { label: 'Why Vouchify', to: '/#why', anchor: true },
      { label: 'Pricing', to: '/#pricing', anchor: true },
      { label: 'FAQ', to: '/#faq', anchor: true },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About us', to: '/about' },
      { label: 'Create an account', to: '/login?mode=signup' },
      { label: 'Sign in', to: '/login' },
    ],
  },
]

/**
 * Footer for the public pages: brand, description and social icons, link columns, and contact.
 * tone "blue" sits on the blue home page; "navy" closes the light About page.
 * On the home page the Explore links scroll to their section; elsewhere they open the home page at it.
 */
export default function SiteFooter({ onHome = false, tone = 'blue' }: { onHome?: boolean; tone?: 'blue' | 'navy' }) {
  const linkClass = 'text-[14px] text-white/70 transition-colors hover:text-white focus-visible:text-white focus-visible:outline-none'
  return (
    <footer className={cn('text-white', tone === 'navy' ? 'bg-[#142238]' : '')}>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-14 pb-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-8">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label="Vouchify home">
            <span className={cn('flex size-8 items-center justify-center rounded-lg bg-white', tone === 'navy' ? 'text-[#142238]' : 'text-[#184f90]')}><ReceiptText className="size-[18px]" /></span>
            <span className="text-[17px] tracking-tight text-white"><b className="font-semibold">vouch</b><span className="font-light">ify</span></span>
          </Link>
          <p className="mt-5 max-w-xs text-[14px] leading-relaxed text-white/70">
            Turn your company&apos;s spreadsheets into organised, balanced and ready-to-sign journal vouchers, all in one place.
          </p>
          <ul className="mt-6 flex items-center gap-5" aria-label="Social media">
            {SOCIAL.map(({ label, url, Icon }) => (
              <li key={label}>
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" aria-label={label} className="text-white/70 transition-colors hover:text-white">
                    <Icon className="size-5" />
                  </a>
                ) : (
                  // Shown but not linked until the real profile address is set in SOCIAL above
                  <span title={`${label}: coming soon`} aria-label={`${label}: coming soon`} className="block text-white/70">
                    <Icon className="size-5" />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-[14px] font-semibold text-white">{col.title}</h2>
            <ul className="mt-5 grid gap-3.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.anchor && onHome
                    ? <a href={l.to.slice(1)} className={linkClass}>{l.label}</a>
                    : <Link to={l.to} className={linkClass}>{l.label}</Link>}
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h2 className="text-[14px] font-semibold text-white">Contact</h2>
          <ul className="mt-5 grid gap-3.5">
            <li>
              <a href={`mailto:${CONTACT.email}`} className={`${linkClass} inline-flex items-center gap-2 break-all`}>
                <Mail className="size-3.5 shrink-0" /> {CONTACT.email}
              </a>
            </li>
            <li>
              <a href={`tel:${CONTACT.phone}`} className={`${linkClass} inline-flex items-center gap-2 tabular-nums`}>
                <Phone className="size-3.5 shrink-0" /> {CONTACT.phoneDisplay}
              </a>
            </li>
            <li className="text-[14px] text-white/70">Kigali, Rwanda</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        {/* Legal links on the left, copyright on the right */}
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 pb-24 text-[13.5px] sm:flex-row sm:px-6 sm:pb-6">
          <nav aria-label="Legal" className="flex items-center gap-7">
            <Link to="/privacy" className="text-white/75 transition-colors hover:text-white">Privacy Policy</Link>
            <Link to="/terms" className="text-white/75 transition-colors hover:text-white">Terms and Conditions</Link>
          </nav>
          <span className="text-white/60">© {new Date().getFullYear()} Vouchify. All rights reserved.</span>
        </div>
      </div>
    </footer>
  )
}
