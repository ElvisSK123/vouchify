import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ChevronLeft, ChevronRight, Download, Loader2, Search, Send, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { api, download } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can, dmy, money, voucherRef } from '@/lib/format'
import { amountsText, isManual, type VoucherGroup } from '@/lib/uploads'
import type { Voucher, VoucherStatus } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState, NativeSelect } from '@/components/common'
import StatusMenu from '@/components/StatusMenu'

type Page = { items: Voucher[]; total: number; page: number; pageSize: number }
type BulkResult = { done: number; failed: number; examples: { number: number; reason: string }[] }

const STATUS_OPTIONS: [VoucherStatus, string][] = [
  ['DRAFT', 'Draft'], ['SUBMITTED', 'Awaiting approval'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['PAID', 'Paid'], ['VOID', 'Void'],
]

/**
 * The overlay for one group of saved vouchers (an uploaded file, or the ones made by hand): search, filter,
 * open any voucher, and move the whole group a step forward at once.
 */
export default function GroupDialog({ group, onClose }: { group: VoucherGroup | null; onClose: () => void }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [zipping, setZipping] = useState(false)
  useEffect(() => {
    setQ('')
    setStatus('')
    setPage(1)
  }, [group?.id])

  const params = new URLSearchParams({ group: group?.id ?? '', page: String(page), pageSize: '25', ...(q ? { q } : {}), ...(status ? { status } : {}) })
  const list = useQuery({
    queryKey: ['vouchers', 'group', group?.id, q, status, page],
    queryFn: () => api<Page>(`/vouchers?${params}`),
    enabled: !!group,
    placeholderData: keepPreviousData,
  })

  const bulk = useMutation({
    mutationFn: (action: 'submit' | 'approve' | 'pay') => api<BulkResult>(`/vouchers/groups/${group!.id}/status`, { body: { action } }),
    onSuccess: (r, action) => {
      const verb = { submit: 'submitted for approval', approve: 'approved', pay: 'marked as paid' }[action]
      if (r.done) toast.success(`${r.done} voucher${r.done === 1 ? '' : 's'} ${verb}`)
      if (r.failed) toast.error(`${r.failed} could not be ${verb}`, { description: r.examples.map((e) => `${voucherRef(e.number)}: ${e.reason}`).join('\n') })
      if (!r.done && !r.failed) toast.info('Nothing to do: no vouchers are at that step')
      qc.invalidateQueries({ queryKey: ['vouchers'] })
      qc.invalidateQueries({ queryKey: ['groups'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['uploads'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const zip = async () => {
    if (!group) return
    setZipping(true)
    const t = toast.loading(`Creating ${group.count} PDF${group.count === 1 ? '' : 's'}…`)
    try {
      await download(`/vouchers/groups/${group.id}/zip`, { body: {} }, 'Vouchers.zip')
      toast.success('Download ready', { id: t })
    } catch (e) {
      toast.error((e as Error).message, { id: t })
    } finally {
      setZipping(false)
    }
  }

  const s = (k: VoucherStatus) => group?.statuses[k] ?? 0
  const pageCount = Math.max(1, Math.ceil((list.data?.total ?? 0) / 25))

  return (
    <Dialog open={!!group} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-4 sm:max-w-5xl">
        {group && (
          <>
            <DialogHeader>
              <DialogTitle className="pr-6">{isManual(group) ? 'Vouchers made by hand' : group.fileName}</DialogTitle>
              <DialogDescription>
                {group.count} voucher{group.count === 1 ? '' : 's'} · {amountsText(group.amounts)}
                {group.uploadedBy ? ` · uploaded ${dmy(group.createdAt)} by ${group.uploadedBy}` : ''}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-wrap gap-2 text-xs">
              {STATUS_OPTIONS.filter(([k]) => s(k)).map(([k, label]) => (
                <span key={k} className="rounded-full border bg-muted/50 px-2.5 py-1"><b className="tabular-nums">{s(k)}</b> {label.toLowerCase()}</span>
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="pl-8" placeholder="Search number, supplier or narration" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
              </div>
              <NativeSelect className="sm:w-52" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} aria-label="Filter by status">
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </NativeSelect>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border">
              {list.isLoading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading vouchers…</div>
              ) : !list.data?.items.length ? (
                <EmptyState icon={<Search />} title="No vouchers match">Change the search or the status filter.</EmptyState>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Voucher</TableHead>
                      <TableHead>Payee</TableHead>
                      <TableHead className="hidden md:table-cell">Project</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="pr-4">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {list.data.items.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="pl-4">
                          <Link to={`/vouchers/${v.id}`} className="font-medium text-primary hover:underline" onClick={onClose}>{voucherRef(v.number)}</Link>
                          <div className="text-xs text-muted-foreground">{dmy(v.date)}</div>
                        </TableCell>
                        <TableCell className="max-w-64 truncate">{v.companyName ?? '—'}</TableCell>
                        <TableCell className="hidden max-w-48 truncate md:table-cell">{v.project.name}</TableCell>
                        <TableCell className="text-right tabular-nums">{money(v.amount)} <span className="text-xs text-muted-foreground">{v.currency}</span></TableCell>
                        <TableCell className="pr-4"><StatusMenu id={v.id} number={v.number} status={v.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Button variant="outline" size="icon-sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft /></Button>
                <span className="tabular-nums">Page {Math.min(page, pageCount)} of {pageCount}</span>
                <Button variant="outline" size="icon-sm" disabled={page >= pageCount} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight /></Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {can(user, 'write') && s('DRAFT') > 0 && (
                  <Button variant="outline" disabled={bulk.isPending} onClick={() => bulk.mutate('submit')}>
                    {bulk.isPending && bulk.variables === 'submit' ? <Loader2 className="animate-spin" /> : <Send />} Submit {s('DRAFT')} draft{s('DRAFT') === 1 ? '' : 's'}
                  </Button>
                )}
                {can(user, 'approve') && s('SUBMITTED') > 0 && (
                  <Button variant="outline" disabled={bulk.isPending} onClick={() => bulk.mutate('approve')}>
                    {bulk.isPending && bulk.variables === 'approve' ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Approve {s('SUBMITTED')}
                  </Button>
                )}
                {can(user, 'write') && s('APPROVED') > 0 && (
                  <Button variant="outline" disabled={bulk.isPending} onClick={() => bulk.mutate('pay')}>
                    {bulk.isPending && bulk.variables === 'pay' ? <Loader2 className="animate-spin" /> : <Wallet />} Mark {s('APPROVED')} as paid
                  </Button>
                )}
                <Button disabled={zipping} onClick={zip}>
                  {zipping ? <Loader2 className="animate-spin" /> : <Download />} Download ZIP
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
