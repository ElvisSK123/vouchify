import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Ban, Banknote, Check, ChevronDown, Loader2, RotateCcw, Send, X } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { voucherRef } from '@/lib/format'
import type { User, VoucherStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { StatusBadge } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

export type StatusAction = 'submit' | 'approve' | 'reject' | 'pay' | 'reopen' | 'void'

/** Same rules as the server: which status each action moves from, and who may do it (administrators may do all). */
export const STATUS_ACTIONS: Record<StatusAction, { label: string; from: VoucherStatus[]; role: 'write' | 'approve' | 'admin'; icon: typeof Send; danger?: boolean; to: string }> = {
  submit: { label: 'Submit for approval', from: ['DRAFT'], role: 'write', icon: Send, to: 'Awaiting approval' },
  approve: { label: 'Approve', from: ['SUBMITTED'], role: 'approve', icon: Check, to: 'Approved' },
  reject: { label: 'Reject…', from: ['SUBMITTED'], role: 'approve', icon: X, danger: true, to: 'Rejected' },
  pay: { label: 'Mark as paid', from: ['APPROVED'], role: 'write', icon: Banknote, to: 'Paid' },
  reopen: { label: 'Move back to draft', from: ['SUBMITTED', 'REJECTED'], role: 'write', icon: RotateCcw, to: 'Draft' },
  void: { label: 'Void voucher…', from: ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED'], role: 'admin', icon: Ban, danger: true, to: 'Void' },
}
const ORDER: StatusAction[] = ['submit', 'approve', 'pay', 'reject', 'reopen', 'void']

const allowedRole = (user: User | null, role: 'write' | 'approve' | 'admin') =>
  !!user && (user.role === 'ADMIN' || (role === 'write' && user.role === 'ACCOUNTANT') || (role === 'approve' && user.role === 'APPROVER'))

/** Actions this person can take on a voucher in this status. */
export function actionsFor(user: User | null, status?: VoucherStatus) {
  return ORDER.filter((a) => allowedRole(user, STATUS_ACTIONS[a].role) && (!status || STATUS_ACTIONS[a].from.includes(status)))
}

export function useInvalidateVouchers() {
  const qc = useQueryClient()
  return () => { for (const k of ['vouchers', 'voucher', 'dashboard', 'groups', 'projects', 'project', 'uploads', 'upload']) qc.invalidateQueries({ queryKey: [k] }) }
}

/** Asks for a reason (reject) or confirmation (void) before running the action. */
export function StatusConfirm({ action, count, label, pending, onCancel, onConfirm }: {
  action: StatusAction | null; count: number; label: string; pending?: boolean; onCancel: () => void; onConfirm: (note?: string) => void
}) {
  const [note, setNote] = useState('')
  const reject = action === 'reject'
  return (
    <Dialog open={action === 'reject' || action === 'void'} onOpenChange={(o) => { if (!o) { setNote(''); onCancel() } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{reject ? `Reject ${label}?` : `Void ${label}?`}</DialogTitle>
          <DialogDescription>
            {reject
              ? `The preparer will see your reason and can correct and resubmit ${count === 1 ? 'it' : 'them'}.`
              : `A void voucher keeps its number but is excluded from totals. This cannot be undone.`}
          </DialogDescription>
        </DialogHeader>
        {reject && <Textarea autoFocus placeholder="Reason (required)" value={note} onChange={(e) => setNote(e.target.value)} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => { setNote(''); onCancel() }}>Cancel</Button>
          <Button variant="destructive" disabled={pending || (reject && !note.trim())} onClick={() => { onConfirm(note.trim() || undefined); setNote('') }}>
            {pending && <Loader2 className="animate-spin" />} {reject ? 'Reject' : 'Void'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * A voucher's status badge you can click to change the status.
 * Only the moves allowed for this status and your role are offered; with none, it is a plain badge.
 */
export default function StatusMenu({ id, number, status, className }: { id: string; number: number; status: VoucherStatus; className?: string }) {
  const { user } = useAuth()
  const refresh = useInvalidateVouchers()
  const [confirm, setConfirm] = useState<StatusAction | null>(null)
  const actions = actionsFor(user, status)
  const ref = voucherRef(number)

  const run = useMutation({
    mutationFn: ({ action, note }: { action: StatusAction; note?: string }) => api(`/vouchers/${id}/status`, { body: { action, note } }),
    onSuccess: (_d, { action }) => { toast.success(`${ref} is now ${STATUS_ACTIONS[action].to.toLowerCase()}`); setConfirm(null); refresh() },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!actions.length) return <StatusBadge status={status} className={className} />

  const pick = (a: StatusAction) => (a === 'reject' || a === 'void' ? setConfirm(a) : run.mutate({ action: a }))
  const main = actions.filter((a) => !STATUS_ACTIONS[a].danger)
  const danger = actions.filter((a) => STATUS_ACTIONS[a].danger)

  // Clicks inside the menu or dialog must not reach a clickable table row behind it
  return (
    <span className="contents" onClick={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            aria-label={`Change status of ${ref}`}
            className={cn('group inline-flex items-center gap-0.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/40', className)}
            disabled={run.isPending}
          >
            <StatusBadge status={status} className="pr-1 transition-shadow group-hover:shadow-[0_0_0_3px_rgba(50,103,214,0.12)]" />
            {run.isPending ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" /> : <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Change status of {ref}</DropdownMenuLabel>
          {main.map((a) => { const A = STATUS_ACTIONS[a]; return <DropdownMenuItem key={a} onSelect={() => pick(a)}><A.icon /> {A.label}</DropdownMenuItem> })}
          {danger.length > 0 && main.length > 0 && <DropdownMenuSeparator />}
          {danger.map((a) => { const A = STATUS_ACTIONS[a]; return <DropdownMenuItem key={a} variant="destructive" onSelect={() => pick(a)}><A.icon /> {A.label}</DropdownMenuItem> })}
        </DropdownMenuContent>
      </DropdownMenu>
      <StatusConfirm action={confirm} count={1} label={ref} pending={run.isPending} onCancel={() => setConfirm(null)} onConfirm={(note) => confirm && run.mutate({ action: confirm, note })} />
    </span>
  )
}
