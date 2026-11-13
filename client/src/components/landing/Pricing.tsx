import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CURRENCY, PLANS, YEARLY_DISCOUNT, formatRwf, pricePerMonth, yearlyTotal, type Billing, type Plan } from '@/lib/plans'
import { CONTACT } from '@/components/landing/SiteFooter'

/** Monthly / Yearly switch. */
function BillingToggle({ billing, onChange }: { billing: Billing; onChange: (b: Billing) => void }) {
  return (
    <div className="inline-flex rounded-full bg-white/10 p-1 ring-1 ring-white/15" role="radiogroup" aria-label="Billing period">
      {(['monthly', 'yearly'] as const).map((b) => (
        <button
          key={b}
          type="button"
          role="radio"
          aria-checked={billing === b}
          onClick={() => onChange(b)}
          className={cn(
            'relative flex h-9 items-center gap-2 rounded-full px-5 text-[14px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none',
            billing === b ? 'text-[#142238]' : 'text-white/80 hover:text-white',
          )}
        >
          {billing === b && <motion.span layoutId="billing-pill" className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <span className="relative">{b === 'monthly' ? 'Monthly' : 'Yearly'}</span>
          {b === 'yearly' && (
            <span className={cn('relative rounded-full px-2 py-0.5 text-[11px] font-semibold', billing === 'yearly' ? 'bg-emerald-100 text-emerald-700' : 'bg-emerald-400/20 text-emerald-200')}>
              Save {Math.round(YEARLY_DISCOUNT * 100)}%
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

function PriceBlock({ plan, billing }: { plan: Plan; billing: Billing }) {
  const price = pricePerMonth(plan, billing)
  if (price == null) {
    return (
      <div className="mt-6 min-h-[5.25rem]">
        <div className="text-[2.1rem] leading-none font-semibold tracking-[-0.03em] text-[#142238]">Custom</div>
        <p className="mt-3 text-[12.5px] text-[#5F6B7E]">Tailored to your organisation</p>
      </div>
    )
  }
  return (
    <div className="mt-6 min-h-[5.25rem]">
      <div className="flex items-baseline gap-1.5">
        {/* Keyed so a new price fades in when the billing changes; the old one is replaced immediately */}
        <motion.span
          key={price}
          initial={{ opacity: 0.2, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="text-[2.1rem] leading-none font-semibold tracking-[-0.03em] text-[#142238] tabular-nums"
        >
          {formatRwf(price)}
        </motion.span>
        <span className="text-[13px] text-[#5F6B7E]">{CURRENCY} / month</span>
      </div>
      <p className="mt-3 text-[12.5px] leading-snug text-[#5F6B7E] tabular-nums">
        {billing === 'yearly'
          ? <><s className="text-[#8A94A6]">{formatRwf(plan.monthly!)} {CURRENCY}</s> · Billed annually at {formatRwf(yearlyTotal(plan)!)} {CURRENCY}</>
          : <>Billed monthly · or {formatRwf(pricePerMonth(plan, 'yearly')!)} {CURRENCY}/month yearly</>}
      </p>
    </div>
  )
}

function PlanCard({ plan, billing }: { plan: Plan; billing: Billing }) {
  const ctaClass = cn(
    'mt-8 inline-flex h-11 w-full items-center justify-center rounded-lg text-[14px] font-semibold transition-colors focus-visible:ring-3 focus-visible:outline-none',
    plan.popular
      ? 'bg-[#3267D6] text-white shadow-[0_8px_20px_-8px_rgba(50,103,214,0.7)] hover:bg-[#2858bd] focus-visible:ring-[#3267D6]/40'
      : plan.cta.kind === 'sales'
        ? 'bg-[#142238] text-white hover:bg-[#1d3150] focus-visible:ring-[#142238]/30'
        : 'border border-[#D6DBE3] bg-white text-[#142238] hover:bg-[#F6F8FA] focus-visible:ring-[#3267D6]/25',
  )
  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className={cn(
        'relative flex h-full flex-col rounded-2xl bg-white p-6 text-left shadow-[0_1px_2px_rgba(20,34,56,0.06),0_24px_48px_-28px_rgba(0,0,0,0.45)]',
        plan.popular ? 'ring-2 ring-[#3267D6] shadow-[0_1px_2px_rgba(20,34,56,0.06),0_30px_60px_-24px_rgba(50,103,214,0.65)]' : 'ring-1 ring-black/5',
      )}
      aria-label={`${plan.name} plan`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[17px] font-semibold text-[#142238]">{plan.name}</h3>
        {plan.popular && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">Most popular</span>}
      </div>
      <p className="mt-2 min-h-[2.75rem] text-[13.5px] leading-snug text-[#5F6B7E]">{plan.description}</p>

      <PriceBlock plan={plan} billing={billing} />

      <div className="my-6 h-px bg-[#EEF0F4]" />

      <ul className="grid flex-1 content-start gap-2.5">
        {plan.features.map((f) => (
          <li key={f.text} className="flex items-start gap-2.5 text-[13.5px] leading-snug">
            {f.soon
              ? <Clock className="mt-0.5 size-4 shrink-0 text-[#8A94A6]" aria-hidden />
              : <span className={cn('mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full', plan.popular ? 'bg-[#3267D6] text-white' : 'bg-[#EEF3FC] text-[#3267D6]')}><Check className="size-2.5" strokeWidth={3.5} aria-hidden /></span>}
            <span className={cn(f.strong ? 'font-semibold text-[#142238]' : 'text-[#3b4658]', f.soon && 'text-[#8A94A6]')}>
              {f.text}
              {f.soon && <span className="ml-1.5 rounded-full bg-[#F1F3F6] px-1.5 py-px text-[10.5px] font-medium text-[#5F6B7E]">Soon</span>}
            </span>
          </li>
        ))}
      </ul>

      {plan.cta.kind === 'sales'
        ? <a href={`mailto:${CONTACT.email}?subject=${encodeURIComponent('Vouchify Enterprise plan')}`} className={ctaClass}>{plan.cta.label}</a>
        : <Link to={`/login?mode=signup&plan=${plan.id}`} className={ctaClass}>{plan.cta.label}</Link>}
    </motion.article>
  )
}

/**
 * Pricing & plans for the home page: header, Monthly/Yearly switch and four plan cards.
 * All prices and features come from lib/plans.ts.
 */
export default function Pricing() {
  const [billing, setBilling] = useState<Billing>('yearly')
  return (
    <section id="pricing" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[13px] font-medium text-sky-200">Pricing &amp; plans</p>
          <h2 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-white sm:text-5xl">
            Simple pricing. Powerful accounting workflows.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-white/75">
            Choose the right plan for your business. Automate voucher preparation, organize financial documents, and save valuable time.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <BillingToggle billing={billing} onChange={setBilling} />
            <p className="text-[12.5px] text-white/60" aria-live="polite">
              {billing === 'yearly' ? 'Yearly plans are charged once per year, upfront.' : 'Monthly plans are charged every month. Switch to yearly to save 20%.'}
            </p>
          </div>
        </div>

        <div className="mt-14 grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {PLANS.map((p) => <PlanCard key={p.id} plan={p} billing={billing} />)}
        </div>

        <p className="mx-auto mt-10 max-w-2xl text-center text-[13px] leading-relaxed text-white/60">
          All prices are in Rwandan francs (RWF). Creating your account is free; to activate a paid plan, contact us at{' '}
          <a href={`mailto:${CONTACT.email}`} className="text-white/80 underline underline-offset-4 hover:text-white">{CONTACT.email}</a>{' '}
          or <a href={`tel:${CONTACT.phone}`} className="text-white/80 underline underline-offset-4 hover:text-white">{CONTACT.phoneDisplay}</a>.
          Features marked “Soon” are on our roadmap.
        </p>
      </div>
    </section>
  )
}
