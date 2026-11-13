import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, CircleCheck, CircleX, Send, UserPlus, Wallet } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

export interface AppNotification {
  id: string
  type: string
  title: string
  body: string | null
  link: string | null
  readAt: string | null
  createdAt: string
}

const ICONS: Record<string, { icon: typeof Bell; tone: string }> = {
  voucher_submitted: { icon: Send, tone: 'bg-amber-50 text-amber-600' },
  voucher_approve: { icon: CircleCheck, tone: 'bg-blue-50 text-[#3267D6]' },
  voucher_reject: { icon: CircleX, tone: 'bg-red-50 text-red-600' },
  voucher_pay: { icon: Wallet, tone: 'bg-emerald-50 text-emerald-600' },
  voucher_void: { icon: CircleX, tone: 'bg-zinc-100 text-zinc-500' },
  member_joined: { icon: UserPlus, tone: 'bg-[#EEF3FC] text-[#3267D6]' },
}

/** "2 min ago", "3 h ago", "yesterday", or a date. */
function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 172800) return 'yesterday'
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** Bell in the top bar: unread count, the latest notifications, and "Mark all as read". Checks for new ones every minute. */
export default function NotificationBell() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<{ items: AppNotification[]; unread: number }>('/notifications'),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
  const markRead = useMutation({
    mutationFn: (ids?: string[]) => api('/notifications/read', { body: ids ? { ids } : {} }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
  const unread = q.data?.unread ?? 0
  const items = q.data?.items ?? []

  const open = (n: AppNotification) => {
    if (!n.readAt) markRead.mutate([n.id])
    if (n.link) navigate(n.link)
  }

  return (
    <DropdownMenu onOpenChange={(o) => { if (o) q.refetch() }}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell className="size-[18px]" />
          {unread > 0 && (
            <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] leading-none font-semibold text-white tabular-nums ring-2 ring-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[22rem] p-0" style={{ padding: 0 }}>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <button type="button" onClick={() => markRead.mutate(undefined)} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              <CheckCheck className="size-3.5" /> Mark all as read
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <Bell className="mx-auto size-6 text-muted-foreground/60" />
            <p className="mt-2 text-sm font-medium">You&apos;re all caught up</p>
            <p className="mt-1 text-xs text-muted-foreground">Vouchers waiting for you and decisions on yours will appear here.</p>
          </div>
        ) : (
          <ul className="max-h-[26rem] overflow-y-auto py-1">
            {items.map((n) => {
              const meta = ICONS[n.type] ?? { icon: Bell, tone: 'bg-muted text-muted-foreground' }
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className={cn('flex w-full gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F1F4F9]', !n.readAt && 'bg-[#F7F9FD]')}
                  >
                    <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', meta.tone)}><meta.icon className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-[13px] leading-snug', n.readAt ? 'text-foreground/80' : 'font-semibold text-foreground')}>{n.title}</span>
                      {n.body && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{n.body}</span>}
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">{ago(n.createdAt)}</span>
                    </span>
                    {!n.readAt && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
