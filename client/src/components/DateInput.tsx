import { useEffect, useState } from 'react'
import { Popover } from 'radix-ui'
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from 'lucide-react'
import { cn } from '@/lib/utils'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

const pad = (n: number) => String(n).padStart(2, '0')
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const todayIso = () => { const t = new Date(); return toIso(t.getFullYear(), t.getMonth(), t.getDate()) }
const parse = (v: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null }
/** Shown as dd/mm/yyyy, like every date on vouchers. */
const display = (v: string) => { const p = parse(v); return p ? `${pad(p.d)}/${pad(p.m + 1)}/${p.y}` : '' }

/**
 * Date field with the Vouchify calendar instead of the browser's picker.
 * Same contract as <input type="date">: value "YYYY-MM-DD" (or ""), onChange(e) with e.target.value.
 */
export default function DateInput({
  value, onChange, required, disabled, placeholder = 'dd/mm/yyyy', className, id, 'aria-label': ariaLabel,
}: {
  value: string
  onChange: (e: { target: { value: string } }) => void
  required?: boolean
  disabled?: boolean
  placeholder?: string
  className?: string
  id?: string
  'aria-label'?: string
}) {
  const [open, setOpen] = useState(false)
  const sel = parse(value)
  const base = sel ?? parse(todayIso())!
  const [view, setView] = useState({ y: base.y, m: base.m })
  useEffect(() => { if (open) setView({ y: base.y, m: base.m }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (iso: string) => { onChange({ target: { value: iso } }); setOpen(false) }
  const shift = (months: number) => setView((v) => { const d = new Date(v.y, v.m + months, 1); return { y: d.getFullYear(), m: d.getMonth() } })

  // 6 weeks starting on the Monday on/before the 1st
  const first = new Date(view.y, view.m, 1)
  const start = new Date(view.y, view.m, 1 - ((first.getDay() + 6) % 7))
  const cells = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  const today = todayIso()

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className={cn('relative', className)}>
        <Popover.Trigger asChild disabled={disabled}>
          <button
            type="button"
            id={id}
            aria-label={ariaLabel ? `${ariaLabel}${value ? `: ${display(value)}` : ''}` : undefined}
            className={cn(
              'flex h-8 w-full items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-left text-sm tabular-nums outline-none transition-colors',
              'hover:border-[#C9D0DB] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 data-[state=open]:border-ring data-[state=open]:ring-3 data-[state=open]:ring-ring/20 disabled:opacity-60',
            )}
          >
            <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn('flex-1 truncate', !value && 'text-muted-foreground')}>{value ? display(value) : placeholder}</span>
          </button>
        </Popover.Trigger>
        {!required && value && !disabled && (
          <button type="button" onClick={() => onChange({ target: { value: '' } })} className="absolute top-1/2 right-1.5 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Clear date">
            <X className="size-3.5" />
          </button>
        )}
        {/* keeps "required" working in forms */}
        {required && <input tabIndex={-1} aria-hidden className="pointer-events-none absolute inset-0 opacity-0" value={value} required onChange={() => {}} />}
      </div>
      <Popover.Portal>
        <Popover.Content data-slot="popover-content" align="start" sideOffset={6} className="z-50 w-[17rem] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex">
              <NavBtn label="Previous year" onClick={() => shift(-12)}><ChevronsLeft /></NavBtn>
              <NavBtn label="Previous month" onClick={() => shift(-1)}><ChevronLeft /></NavBtn>
            </div>
            <div className="text-sm font-semibold">{MONTHS[view.m]} {view.y}</div>
            <div className="flex">
              <NavBtn label="Next month" onClick={() => shift(1)}><ChevronRight /></NavBtn>
              <NavBtn label="Next year" onClick={() => shift(12)}><ChevronsRight /></NavBtn>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
            {DAYS.map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-0.5" role="grid">
            {cells.map((d) => {
              const iso = toIso(d.getFullYear(), d.getMonth(), d.getDate())
              const inMonth = d.getMonth() === view.m
              const selected = iso === value
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => pick(iso)}
                  aria-label={`${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`}
                  aria-pressed={selected}
                  className={cn(
                    'flex h-8 items-center justify-center rounded-md text-[13px] tabular-nums transition-colors hover:bg-[#F1F4F9]',
                    !inMonth && 'text-muted-foreground/50',
                    iso === today && !selected && 'font-semibold text-primary ring-1 ring-primary/30 ring-inset',
                    selected && 'bg-primary font-semibold text-primary-foreground hover:bg-primary',
                  )}
                >
                  {d.getDate()}
                </button>
              )
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t pt-2">
            {!required ? <button type="button" className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => pick('')}>Clear</button> : <span />}
            <button type="button" className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-accent" onClick={() => pick(today)}>Today</button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function NavBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-[#F1F4F9] hover:text-foreground [&_svg]:size-4">
      {children}
    </button>
  )
}
