import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export type StepState = 'done' | 'current' | 'todo' | 'warning' | 'error'
export interface Step { title: string; detail?: string; state: StepState }

const dot: Record<StepState, string> = {
  done: 'border-emerald-600 bg-emerald-600 text-white',
  current: 'border-primary bg-white text-primary ring-4 ring-primary/10',
  todo: 'border-border bg-white text-muted-foreground',
  warning: 'border-amber-500 bg-amber-50 text-amber-700',
  error: 'border-red-500 bg-red-50 text-red-700',
}
const detailTone: Record<StepState, string> = {
  done: 'text-muted-foreground', current: 'text-primary', todo: 'text-muted-foreground', warning: 'text-amber-700', error: 'text-red-700',
}

/** Numbered steps (01, 02 …) joined by a line; each shows where that step really stands. */
export default function Stepper({ steps, className }: { steps: Step[]; className?: string }) {
  return (
    <ol className={cn('grid gap-3 sm:grid-cols-[repeat(var(--n),minmax(0,1fr))] sm:gap-0', className)} style={{ ['--n' as string]: steps.length }}>
      {steps.map((s, i) => (
        <li key={s.title} className="relative flex items-start gap-3 sm:flex-col sm:gap-2 sm:pr-4">
          {i < steps.length - 1 && <span className={cn('absolute top-3.5 left-8 hidden h-px w-[calc(100%-2.5rem)] sm:block', s.state === 'done' ? 'bg-emerald-600/50' : 'bg-border')} aria-hidden />}
          <span className={cn('relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums', dot[s.state])}>
            {s.state === 'done' ? <Check className="size-3.5" /> : String(i + 1).padStart(2, '0')}
          </span>
          <span className="min-w-0">
            <span className={cn('block text-sm font-medium', s.state === 'todo' && 'text-muted-foreground')}>{s.title}</span>
            {s.detail && <span className={cn('block text-xs', detailTone[s.state])}>{s.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}
