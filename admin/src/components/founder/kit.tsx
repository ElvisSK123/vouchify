/** Building blocks for the founder workspace: cards, badges, charts, tables, filters and empty states. */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Inbox, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import SelectField from '@/components/SelectField'
import { RANGES, bucketLabel, type Point, type Range } from '@/lib/founder'

export function FounderHeader({ title, description, actions, crumbs }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; crumbs?: { label: string; to?: string }[] }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-1 text-xs text-[#5F6B7E]">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3" />}
                {c.to ? <Link to={c.to} className="font-medium hover:text-[#3267D6]">{c.label}</Link> : <span>{c.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-[1.55rem] leading-tight font-semibold tracking-tight text-[#142238]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-[#5F6B7E]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, description, actions, children, className, bodyClassName }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn('rounded-xl border border-[#E6E8E3] bg-white', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EEF0EC] px-5 py-3.5">
          <div className="min-w-0">
            {title && <h2 className="text-[14px] font-semibold text-[#142238]">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-[#5F6B7E]">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={cn('p-5', bodyClassName)}>{children}</div>
    </section>
  )
}

/** A key figure with a few supporting lines underneath. */
export function StatCard({ label, value, change, lines, icon: Icon, to, loading }: {
  label: string; value: ReactNode; change?: number | null; lines?: [string, ReactNode][]; icon?: typeof Inbox; to?: string; loading?: boolean
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-[#5F6B7E]">{label}</span>
        {Icon && <Icon className="size-4 text-[#9AA3B2]" />}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-[1.6rem] leading-none font-semibold tracking-tight text-[#142238] tabular-nums">
          {loading ? <span className="inline-block h-7 w-20 animate-pulse rounded bg-[#EEF0EC]" /> : value}
        </span>
        {!loading && change !== undefined && <Change value={change} />}
      </div>
      {lines && (
        <dl className="mt-3 grid gap-1 border-t border-[#F0F1ED] pt-2.5 text-[12.5px]">
          {lines.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <dt className="text-[#5F6B7E]">{k}</dt>
              <dd className="font-medium text-[#142238] tabular-nums">{loading ? '…' : v}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
  const cls = 'block rounded-xl border border-[#E6E8E3] bg-white p-4 transition-colors'
  return to ? <Link to={to} className={cn(cls, 'hover:border-[#C9D3E3]')}>{body}</Link> : <div className={cls}>{body}</div>
}

export function Change({ value, suffix = 'vs last month' }: { value: number | null; suffix?: string }) {
  if (value === null) return <span className="text-xs font-medium text-emerald-700">New</span>
  if (value === 0) return <span className="text-xs text-[#5F6B7E]">No change</span>
  const up = value > 0
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-xs font-medium', up ? 'text-emerald-700' : 'text-red-600')} title={suffix}>
      {up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
      {up ? '+' : ''}{value}%
    </span>
  )
}

const TONES = {
  green: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  red: 'border-red-200 bg-red-50 text-red-700',
  blue: 'border-[#CFDCF6] bg-[#EEF3FC] text-[#2552B0]',
  gray: 'border-[#E3E6EA] bg-[#F4F5F7] text-[#4A5568]',
  navy: 'border-[#142238] bg-[#142238] text-white',
} as const
export type Tone = keyof typeof TONES

export function Badge({ tone = 'gray', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap', TONES[tone], className)}>{children}</span>
}

export const subTone: Record<string, Tone> = { TRIAL: 'blue', ACTIVE: 'green', PAST_DUE: 'amber', CANCELLED: 'red', EXPIRED: 'gray' }
export const subLabel: Record<string, string> = { TRIAL: 'Trial', ACTIVE: 'Active', PAST_DUE: 'Overdue', CANCELLED: 'Cancelled', EXPIRED: 'Ended' }
export const payTone: Record<string, Tone> = { PAID: 'green', PENDING: 'amber', FAILED: 'red', REFUNDED: 'gray' }
export const payLabel: Record<string, string> = { PAID: 'Received', PENDING: 'Pending', FAILED: 'Failed', REFUNDED: 'Refunded' }

export function AccountStatus({ active }: { active: boolean }) {
  return active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Suspended</Badge>
}

export function RangeSelect({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <SelectField value={value} onChange={(e) => onChange(e.target.value as Range)} className="h-9 w-40 bg-white" aria-label="Date range">
      {RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
    </SelectField>
  )
}

type Series = { label: string; color: string; data: Point[] }

/**
 * Bar chart drawn with plain elements. Several series stack on top of each other.
 * Hovering a bar shows its date and values.
 */
export function BarChart({ series, format = (n) => n.toLocaleString('en-US'), height = 180, empty = 'Nothing in this period' }: {
  series: Series[]; format?: (n: number) => string; height?: number; empty?: string
}) {
  const points = series[0]?.data ?? []
  const totals = points.map((_, i) => series.reduce((t, s) => t + (s.data[i]?.v ?? 0), 0))
  const max = Math.max(0, ...totals)
  if (!points.length || max === 0) return <ChartEmpty height={height} text={empty} />
  const labelEvery = Math.max(1, Math.ceil(points.length / 8))
  return (
    <div>
      {series.length > 1 && <Legend series={series} />}
      <div className="flex items-stretch gap-2">
        <div className="flex w-10 shrink-0 flex-col justify-between text-right text-[10.5px] text-[#8A93A3] tabular-nums" style={{ height }}>
          <span>{format(max)}</span><span>{format(max / 2)}</span><span>0</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-[#EEF0EC]" />
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#EEF0EC]" style={{ top: height / 2 }} />
          <div className="flex items-end gap-[3px] border-b border-[#E6E8E3]" style={{ height }}>
            {points.map((p, i) => (
              <div key={p.b} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
                <div className="flex w-full flex-col-reverse overflow-hidden rounded-t-[3px]" style={{ height: `${(totals[i] / max) * 100}%` }}>
                  {series.map((s) => (
                    <div key={s.label} style={{ height: totals[i] ? `${((s.data[i]?.v ?? 0) / totals[i]) * 100}%` : 0, background: s.color }} className="w-full transition-opacity group-hover:opacity-80" />
                  ))}
                </div>
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md bg-[#142238] px-2 py-1 text-[11px] whitespace-nowrap text-white shadow-lg group-hover:block">
                  <div className="font-medium">{bucketLabel(p.b)}</div>
                  {series.map((s) => <div key={s.label}>{s.label}: {format(s.data[i]?.v ?? 0)}</div>)}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-[3px] text-[10.5px] text-[#8A93A3]">
            {points.map((p, i) => <div key={p.b} className="min-w-0 flex-1 truncate text-center">{i % labelEvery === 0 ? bucketLabel(p.b) : ''}</div>)}
          </div>
        </div>
      </div>
    </div>
  )
}

function Legend({ series }: { series: { label: string; color: string }[] }) {
  return (
    <div className="mb-3 flex flex-wrap gap-4 text-xs text-[#5F6B7E]">
      {series.map((s) => <span key={s.label} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</span>)}
    </div>
  )
}

function ChartEmpty({ height, text }: { height: number; text: string }) {
  return <div className="flex items-center justify-center rounded-lg border border-dashed border-[#E3E6E0] text-sm text-[#8A93A3]" style={{ height: height + 22 }}>{text}</div>
}

/** Horizontal bars for rankings (features, plans, companies). */
export function RankBars({ items, format = (n) => n.toLocaleString('en-US'), color = '#3267D6', empty = 'No data yet' }: {
  items: { label: ReactNode; value: number; sub?: ReactNode; key?: string }[]; format?: (n: number) => string; color?: string; empty?: string
}) {
  const max = Math.max(0, ...items.map((i) => i.value))
  if (!items.length || max === 0) return <p className="py-6 text-center text-sm text-[#8A93A3]">{empty}</p>
  return (
    <ul className="grid gap-3">
      {items.map((it, i) => (
        <li key={it.key ?? i}>
          <div className="mb-1 flex items-center justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-[#142238]">{it.label}</span>
            <span className="shrink-0 font-medium text-[#142238] tabular-nums">{format(it.value)} {it.sub}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#F0F2EE]">
            <div className="h-full rounded-full" style={{ width: `${(it.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, children, action }: { icon?: typeof Inbox; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-[#F1F3EF] text-[#5F6B7E]"><Icon className="size-5" /></span>
      <h3 className="mt-3 text-[15px] font-semibold text-[#142238]">{title}</h3>
      {children && <div className="mt-1 max-w-md text-sm text-[#5F6B7E]">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Table shell with the founder styling; pass <thead>/<tbody> rows as children. */
export function DataTable({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full min-w-[720px] text-left text-[13px] [&_td]:border-t [&_td]:border-[#F0F1ED] [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-[11.5px] [&_th]:font-medium [&_th]:text-[#5F6B7E] [&_thead]:bg-[#FAFBF9] [&_tbody_tr:hover]:bg-[#FAFBF9]">
        {children}
      </table>
    </div>
  )
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#F0F1ED] px-4 py-3 text-xs text-[#5F6B7E]">
      <span>{total.toLocaleString('en-US')} {total === 1 ? 'result' : 'results'}</span>
      {pages > 1 && (
        <span className="flex items-center gap-1">
          <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="flex size-7 items-center justify-center rounded-md border border-[#E6E8E3] bg-white disabled:opacity-40" aria-label="Previous page"><ChevronLeft className="size-3.5" /></button>
          <span className="px-2 tabular-nums">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className="flex size-7 items-center justify-center rounded-md border border-[#E6E8E3] bg-white disabled:opacity-40" aria-label="Next page"><ChevronRight className="size-3.5" /></button>
        </span>
      )}
    </div>
  )
}

/** Search box used above the founder tables. */
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="h-9 w-full rounded-lg border border-[#E2E5DF] bg-white px-3 text-sm outline-none placeholder:text-[#9AA3B2] focus:border-[#3267D6] focus:ring-3 focus:ring-[#3267D6]/15 sm:w-72"
    />
  )
}

/** Small label/value grid for detail pages. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-[#5F6B7E]">{k}</dt>
          <dd className="mt-0.5 truncate font-medium text-[#142238]">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function LoadError({ error }: { error: unknown }) {
  return <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error instanceof Error ? error.message : 'Could not load this page.'}</div>
}
