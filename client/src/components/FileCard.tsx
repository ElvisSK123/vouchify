import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface FileCardBadge {
  label: string
  tone: string
}

/**
 * One file (or group of vouchers) shown as a single row-card: icon, name and details on the left,
 * the number of vouchers, a few status badges and an arrow. The whole card opens its overlay.
 */
export default function FileCard({
  icon, title, subtitle, count, countLabel = 'vouchers', badges = [], stage, onOpen,
}: {
  icon: ReactNode
  title: string
  subtitle: ReactNode
  count: number
  countLabel?: string
  badges?: FileCardBadge[]
  stage?: FileCardBadge
  onOpen: () => void
}) {
  // Sizes follow the card's own width (container queries), not the window, because the sidebar takes room
  return (
    <div className="@container min-w-0">
      <button
        type="button"
        onClick={onOpen}
        className="group flex w-full min-w-0 items-center gap-3 rounded-xl border bg-card px-4 py-3.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none @lg:gap-4 @lg:px-5"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>
          <span className="block truncate text-sm text-muted-foreground">{subtitle}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums @md:hidden">{count.toLocaleString()} {countLabel}</span>
          {stage && <span className={cn('mt-1.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium @2xl:hidden', stage.tone)}>{stage.label}</span>}
        </span>
        <span className="hidden shrink-0 text-right @md:block">
          <span className="block text-xl font-semibold tabular-nums">{count.toLocaleString()}</span>
          <span className="block text-xs text-muted-foreground">{countLabel}</span>
        </span>
        {badges.length > 0 && (
          <span className="hidden shrink-0 flex-col items-end gap-1 @3xl:flex">
            {badges.map((b) => (
              <span key={b.label} className={cn('rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', b.tone)}>{b.label}</span>
            ))}
          </span>
        )}
        {stage && <span className={cn('hidden shrink-0 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap @2xl:inline-block', stage.tone)}>{stage.label}</span>}
        <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>
  )
}
