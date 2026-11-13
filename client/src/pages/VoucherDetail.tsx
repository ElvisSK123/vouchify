import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, Ban, Banknote, Check, Copy, FileDown, FileSpreadsheet, Loader2, MoreHorizontal, Pencil, Printer, RotateCcw, Send, Trash2, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { api, download, openPdf } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can, dmy, money, voucherRef } from '@/lib/format'
import type { Voucher } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

import VoucherDocument from '@/components/VoucherDocument'
import StatusMenu from '@/components/StatusMenu'

type Action = 'submit' | 'approve' | 'reject' | 'pay' | 'void' | 'reopen'

const confirmText: Record<Action, { title: string; body: string; button: string; needsNote?: boolean; destructive?: boolean }> = {
  submit: { title: 'Submit for approval?', body: 'The voucher will be locked for editing until it is approved or rejected.', button: 'Submit' },
  approve: { title: 'Approve this voucher?', body: 'Approved vouchers can be paid and printed without the draft watermark.', button: 'Approve' },
  reject: { title: 'Reject this voucher?', body: 'The preparer will be able to edit and resubmit it.', button: 'Reject', needsNote: true, destructive: true },
  pay: { title: 'Mark as paid?', body: 'Confirms the payment has been made to the supplier.', button: 'Mark as paid' },
  reopen: { title: 'Move back to draft?', body: 'The voucher becomes editable again.', button: 'Move to draft' },
  void: { title: 'Void this voucher?', body: 'A void voucher keeps its number but is excluded from totals. This cannot be undone.', button: 'Void voucher', destructive: true },
}

const auditLabels: Record<string, string> = {
  CREATED: 'Created', UPDATED: 'Edited', SUBMITTED: 'Submitted for approval', APPROVED: 'Approved', REJECTED: 'Rejected',
  PAID: 'Marked as paid', VOID: 'Voided', DRAFT: 'Moved back to draft',
}

export default function VoucherDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [pending, setPending] = useState<Action | null>(null)
  const [note, setNote] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const q = useQuery({ queryKey: ['voucher', id], queryFn: () => api<Voucher>(`/vouchers/${id}`) })
  const v = q.data

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['voucher', id] })
    qc.invalidateQueries({ queryKey: ['vouchers'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const act = useMutation({
    mutationFn: ({ action, note }: { action: Action; note?: string }) => api<Voucher>(`/vouchers/${id}/status`, { body: { action, note } }),
    onSuccess: () => {
      toast.success('Voucher updated')
      setPending(null)
      setNote('')
      refresh()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const duplicate = useMutation({
    mutationFn: () => api<Voucher>(`/vouchers/${id}/duplicate`, { method: 'POST' }),
    onSuccess: (copy) => {
      toast.success(`Created ${voucherRef(copy.number)} as a copy`)
      refresh()
      navigate(`/vouchers/${copy.id}/edit`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const remove = useMutation({
    mutationFn: () => api(`/vouchers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Draft deleted')
      refresh()
      navigate('/vouchers')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (q.isLoading) return <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</div>
  if (q.isError || !v) return <div className="text-destructive">{(q.error as Error)?.message ?? 'Voucher not found'}</div>

  const write = can(user, 'write')
  const approve = can(user, 'approve')
  const isAdmin = user?.role === 'ADMIN'
  const ref = voucherRef(v.number)
  const run = (fn: () => Promise<void>) => fn().catch((e: Error) => toast.error(e.message))

  const primary: { action: Action; label: string; icon: React.ReactNode; show: boolean; variant?: 'default' | 'outline' | 'destructive' }[] = [
    { action: 'submit', label: 'Submit', icon: <Send />, show: write && v.status === 'DRAFT' },
    { action: 'approve', label: 'Approve', icon: <Check />, show: approve && v.status === 'SUBMITTED' },
    { action: 'reject', label: 'Reject', icon: <X />, show: approve && v.status === 'SUBMITTED', variant: 'destructive' },
    { action: 'pay', label: 'Mark as paid', icon: <Banknote />, show: write && v.status === 'APPROVED' },
  ]
  const c = pending ? confirmText[pending] : null

  return (
    <>
      <div className="no-print mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-foreground"><ArrowLeft className="size-3.5" /> Dashboard</Link>
            <span>/</span>
            <Link to="/vouchers" className="hover:text-foreground">Vouchers</Link>
            <span>/</span>
            <Link to={`/projects/${v.projectId}`} className="hover:text-foreground">{v.project.name}</Link>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{ref}</h1>
            <StatusMenu id={v.id} number={v.number} status={v.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {v.project.name} · {dmy(v.date)} · {money(v.amount, v.currency)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {['DRAFT', 'REJECTED'].includes(v.status) && write && (
            <Button variant="outline" asChild><Link to={`/vouchers/${v.id}/edit`}><Pencil /> Edit</Link></Button>
          )}
          {primary.filter((p) => p.show).map((p) => (
            <Button key={p.action} variant={p.variant ?? 'default'} onClick={() => setPending(p.action)}>{p.icon} {p.label}</Button>
          ))}
          <Button variant="outline" onClick={() => run(() => openPdf(`/vouchers/${v.id}/pdf`))}><Printer /> Print</Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onSelect={() => run(() => download(`/vouchers/${v.id}/pdf`, {}, `${ref}.pdf`))}><FileDown /> Download PDF</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => run(() => download(`/vouchers/${v.id}/xlsx`, {}, `${ref}.xlsx`))}><FileSpreadsheet /> Download Excel</DropdownMenuItem>
              {write && <DropdownMenuItem onSelect={() => duplicate.mutate()}><Copy /> Duplicate</DropdownMenuItem>}
              {write && ['SUBMITTED', 'REJECTED'].includes(v.status) && (
                <DropdownMenuItem onSelect={() => setPending('reopen')}><RotateCcw /> Move back to draft</DropdownMenuItem>
              )}
              {(isAdmin && !['PAID', 'VOID'].includes(v.status)) || (write && v.status === 'DRAFT') ? <DropdownMenuSeparator /> : null}
              {isAdmin && !['PAID', 'VOID'].includes(v.status) && (
                <DropdownMenuItem variant="destructive" onSelect={() => setPending('void')}><Ban /> Void voucher</DropdownMenuItem>
              )}
              {write && v.status === 'DRAFT' && (
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}><Trash2 /> Delete draft</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {v.status === 'REJECTED' && v.audit?.find((a) => a.action === 'REJECTED')?.note && (
        <div className="no-print mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <b>Rejected:</b> {v.audit.find((a) => a.action === 'REJECTED')!.note}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <VoucherDocument v={v} company={user?.company?.name ?? ''} />
        <div className="no-print space-y-6">
          <Card>
            <CardHeader><CardTitle>Amount summary</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row k="Total debit" val={money(v.totals.debit, v.currency)} />
              <Row k="Total credit" val={money(v.totals.credit, v.currency)} />
              <div className={`flex justify-between gap-3 border-t pt-2 ${v.totals.balanced ? 'text-emerald-700' : 'text-red-700'}`}>
                <span>Difference</span>
                <span className="text-right font-semibold tabular-nums">{v.totals.balanced ? 'Balanced' : money(v.totals.difference, v.currency)}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Information</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row k="Project" val={v.project.name} />
              <Row k="Currency" val={v.currency} />
              {v.invoiceNumber && <Row k="Reference" val={v.invoiceNumber} />}
              <Row k="Prepared by" val={v.createdBy.name} />
              <Row k="Created" val={new Date(v.createdAt).toLocaleString('en-GB')} />
              <Row k="Source" val={v.source ?? 'manual'} />
              {v.notes && <Row k="Notes" val={v.notes} />}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>History</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-l pl-4">
                {(v.audit ?? []).map((a) => (
                  <li key={a.id} className="text-sm">
                    <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full border-2 border-background bg-primary" />
                    <div className="font-medium">{auditLabels[a.action] ?? a.action}</div>
                    <div className="text-xs text-muted-foreground">{a.user?.name ?? 'System'} · {new Date(a.createdAt).toLocaleString('en-GB')}</div>
                    {a.note && <div className="mt-1 rounded bg-muted px-2 py-1 text-xs">{a.note}</div>}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={Boolean(pending)} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent>
          {c && (
            <>
              <DialogHeader>
                <DialogTitle>{c.title}</DialogTitle>
                <DialogDescription>{c.body}</DialogDescription>
              </DialogHeader>
              {(c.needsNote || pending === 'approve') && (
                <Textarea placeholder={c.needsNote ? 'Reason (required)' : 'Comment (optional)'} value={note} onChange={(e) => setNote(e.target.value)} />
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setPending(null)}>Cancel</Button>
                <Button
                  variant={c.destructive ? 'destructive' : 'default'}
                  disabled={act.isPending || (c.needsNote && !note.trim())}
                  onClick={() => act.mutate({ action: pending!, note: note.trim() || undefined })}
                >
                  {act.isPending && <Loader2 className="animate-spin" />} {c.button}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {ref}?</DialogTitle>
            <DialogDescription>This draft will be permanently deleted. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>Delete draft</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Row({ k, val }: { k: string; val: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-medium break-all">{val}</span>
    </div>
  )
}
