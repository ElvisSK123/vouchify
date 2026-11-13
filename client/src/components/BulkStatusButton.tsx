import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ChevronDown, Loader2, Workflow } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { voucherRef } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { STATUS_ACTIONS, StatusConfirm, actionsFor, useInvalidateVouchers, type StatusAction } from '@/components/StatusMenu'

type Result = { done: number; failed: number; examples: { number: number; reason: string }[] }

/** "Change status" for the selected vouchers. Vouchers not in the right status are skipped and reported. */
export default function BulkStatusButton({ ids, onDone }: { ids: string[]; onDone?: () => void }) {
  const { user } = useAuth()
  const refresh = useInvalidateVouchers()
  const [confirm, setConfirm] = useState<StatusAction | null>(null)
  const actions = actionsFor(user)

  const run = useMutation({
    mutationFn: ({ action, note }: { action: StatusAction; note?: string }) => api<Result>('/vouchers/status', { body: { ids, action, note } }),
    onSuccess: (r, { action }) => {
      setConfirm(null)
      refresh()
      const to = STATUS_ACTIONS[action].to.toLowerCase()
      if (r.done && !r.failed) toast.success(`${r.done} voucher${r.done === 1 ? '' : 's'} now ${to}`)
      else if (r.done) toast.warning(`${r.done} now ${to}; ${r.failed} skipped (e.g. ${voucherRef(r.examples[0].number)}: ${r.examples[0].reason})`)
      else toast.error(`None changed. ${r.examples[0] ? `${voucherRef(r.examples[0].number)}: ${r.examples[0].reason}` : ''}`)
      if (r.done) onDone?.()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!actions.length) return null
  const pick = (a: StatusAction) => (a === 'reject' || a === 'void' ? setConfirm(a) : run.mutate({ action: a }))
  const main = actions.filter((a) => !STATUS_ACTIONS[a].danger)
  const danger = actions.filter((a) => STATUS_ACTIONS[a].danger)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" disabled={run.isPending}>
            {run.isPending ? <Loader2 className="animate-spin" /> : <Workflow />} Change status <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Apply to {ids.length} selected · ones in another status are skipped</DropdownMenuLabel>
          {main.map((a) => { const A = STATUS_ACTIONS[a]; return <DropdownMenuItem key={a} onSelect={() => pick(a)}><A.icon /> {A.label}</DropdownMenuItem> })}
          {danger.length > 0 && <DropdownMenuSeparator />}
          {danger.map((a) => { const A = STATUS_ACTIONS[a]; return <DropdownMenuItem key={a} variant="destructive" onSelect={() => pick(a)}><A.icon /> {A.label}</DropdownMenuItem> })}
        </DropdownMenuContent>
      </DropdownMenu>
      <StatusConfirm action={confirm} count={ids.length} label={`${ids.length} voucher${ids.length === 1 ? '' : 's'}`} pending={run.isPending} onCancel={() => setConfirm(null)} onConfirm={(note) => confirm && run.mutate({ action: confirm, note })} />
    </>
  )
}
