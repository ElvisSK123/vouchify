import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { statusMeta } from '@/lib/format'
import type { VoucherStatus } from '@/lib/types'

const statusDot: Record<VoucherStatus, string> = {
  DRAFT: 'bg-slate-400',
  SUBMITTED: 'bg-amber-500',
  APPROVED: 'bg-[#3267D6]',
  REJECTED: 'bg-red-500',
  PAID: 'bg-emerald-500',
  VOID: 'bg-zinc-300',
}

export function StatusBadge({ status, className }: { status: VoucherStatus; className?: string }) {
  const m = statusMeta[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap', m.className, className)}>
      <span className={cn('size-1.5 rounded-full', statusDot[status])} aria-hidden />
      {m.label}
    </span>
  )
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
      {items.map((c, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="size-3" />}
          {c.to ? <Link to={c.to} className="font-medium hover:text-primary">{c.label}</Link> : <span className="text-foreground/80">{c.label}</span>}
        </span>
      ))}
    </nav>
  )
}

export function PageHeader({
  title, description, actions, crumbs,
}: { title: ReactNode; description?: ReactNode; actions?: ReactNode; crumbs?: { label: string; to?: string }[] }) {
  return (
    <div className="no-print mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {crumbs && <Breadcrumbs items={crumbs} />}
        <h1 className="text-[1.6rem] leading-tight font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/**
 * A row of understated figures in one bordered strip (Stripe/Mercury style), instead of separate coloured cards.
 * Each item can link somewhere (e.g. a filtered list).
 */
export function StatStrip({ items, loading }: {
  items: { label: string; value: ReactNode; hint?: ReactNode; to?: string; tone?: string; onClick?: () => void; active?: boolean }[]
  loading?: boolean
}) {
  return (
    <div className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl border bg-card shadow-[var(--shadow-hairline)] sm:grid-cols-3 lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ ['--n' as string]: items.length }}>
      {items.map((s) => {
        const body = (
          <>
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              {s.tone && <span className={cn('size-1.5 rounded-full', s.tone)} aria-hidden />}
              {s.label}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">
              {loading ? <span className="inline-block h-7 w-12 animate-pulse rounded bg-muted align-middle" /> : s.value}
            </div>
            {s.hint && <div className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">{s.hint}</div>}
          </>
        )
        const cls = cn(
          '-mt-px -ml-px block min-w-0 border-t border-l px-4 py-3.5 text-left transition-colors sm:px-5',
          (s.to || s.onClick) && 'hover:bg-[#FAFBFC]',
          s.active && 'bg-accent',
        )
        if (s.to) return <Link key={s.label} to={s.to} className={cls}>{body}</Link>
        if (s.onClick) return <button key={s.label} type="button" onClick={s.onClick} className={cls} aria-pressed={s.active}>{body}</button>
        return <div key={s.label} className={cls}>{body}</div>
      })}
    </div>
  )
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="mb-1 flex size-11 items-center justify-center rounded-xl border bg-[#FAFBFC] text-muted-foreground [&_svg]:size-5">{icon}</div>
      <div className="font-medium">{title}</div>
      {children && <div className="max-w-sm text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/** Small heading for a section inside a page. */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold">{children}</h2>
      {action}
    </div>
  )
}

/** Every dropdown list in the app: same props as a native <select>, rendered as the Vouchify menu. */
export { default as NativeSelect } from '@/components/SelectField'

/** Amounts per currency as "1,200 RWF · 30 USD". */
export function amountsLine(amounts: Record<string, number> | undefined, fmt: (n: number) => string) {
  const e = Object.entries(amounts ?? {}).filter(([, n]) => n)
  return e.length ? e.map(([c, n]) => `${fmt(n)} ${c}`).join(' · ') : '—'
}
