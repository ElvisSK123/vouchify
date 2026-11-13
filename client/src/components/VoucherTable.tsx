import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Eye, FileDown, MoreHorizontal, Pencil, Printer, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, download, openPdf } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can, dmy, money, voucherRef } from '@/lib/format'
import type { Voucher } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import StatusMenu from '@/components/StatusMenu'

/**
 * The voucher ledger table used on Vouchers and on a project's page.
 * Debit and credit come from the voucher's own lines; nothing is recalculated here.
 */
export default function VoucherTable({
  items, loading, selected, onToggle, onToggleAll, showProject = true,
}: {
  items: Voucher[]
  loading?: boolean
  selected?: Set<string>
  onToggle?: (id: string) => void
  onToggleAll?: (checked: boolean) => void
  showProject?: boolean
}) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const qc = useQueryClient()
  const write = can(user, 'write')
  const [toDelete, setToDelete] = useState<Voucher | null>(null)
  const selectable = Boolean(selected && onToggle)
  const allOnPage = items.length > 0 && items.every((v) => selected?.has(v.id))
  const run = (fn: () => Promise<void>) => fn().catch((e: Error) => toast.error(e.message))

  const remove = useMutation({
    mutationFn: (v: Voucher) => api(`/vouchers/${v.id}`, { method: 'DELETE' }),
    onSuccess: (_d, v) => {
      toast.success(`${voucherRef(v.number)} deleted`)
      setToDelete(null)
      for (const k of ['vouchers', 'dashboard', 'groups', 'projects', 'project']) qc.invalidateQueries({ queryKey: [k] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (loading) return <div className="space-y-2 p-4">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {selectable && (
              <TableHead className="w-10 pl-4">
                <Checkbox checked={allOnPage} onCheckedChange={(c) => onToggleAll?.(Boolean(c))} aria-label="Select all on this page" />
              </TableHead>
            )}
            <TableHead className={selectable ? '' : 'pl-4'}>Voucher</TableHead>
            <TableHead className="hidden md:table-cell">Description</TableHead>
            {showProject && <TableHead className="hidden lg:table-cell">Project</TableHead>}
            <TableHead className="text-right">Debit</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Credit</TableHead>
            <TableHead className="hidden xl:table-cell">Currency</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden 2xl:table-cell">Created by</TableHead>
            <TableHead className="w-12 pr-4"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((v) => {
            const ref = voucherRef(v.number)
            const editable = write && ['DRAFT', 'REJECTED'].includes(v.status)
            return (
              <TableRow key={v.id} className="cursor-pointer" onClick={() => navigate(`/vouchers/${v.id}`)} data-state={selected?.has(v.id) ? 'selected' : undefined}>
                {selectable && (
                  <TableCell className="pl-4" onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={selected!.has(v.id)} onCheckedChange={() => onToggle!(v.id)} aria-label={`Select ${ref}`} />
                  </TableCell>
                )}
                <TableCell className={selectable ? '' : 'pl-4'}>
                  <Link to={`/vouchers/${v.id}`} className="font-medium text-primary hover:underline" onClick={(e) => e.stopPropagation()}>{ref}</Link>
                  <div className="text-xs text-muted-foreground tabular-nums">{dmy(v.date)}</div>
                </TableCell>
                <TableCell className="hidden max-w-64 md:table-cell">
                  <div className="truncate">{v.invoiceDetails || v.lines[0]?.narration || '—'}</div>
                  <div className="truncate text-xs text-muted-foreground">{[v.companyName, v.invoiceNumber].filter(Boolean).join(' · ')}</div>
                </TableCell>
                {showProject && <TableCell className="hidden max-w-44 truncate lg:table-cell">{v.project.name}</TableCell>}
                <TableCell className="text-right tabular-nums">{money(v.totals.debit)}</TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">
                  <span className={v.totals.balanced ? '' : 'text-red-700'} title={v.totals.balanced ? undefined : `Not balanced: difference ${money(v.totals.difference)}`}>{money(v.totals.credit)}</span>
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">{v.currency}</TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}><StatusMenu id={v.id} number={v.number} status={v.status} /></TableCell>
                <TableCell className="hidden max-w-32 truncate text-muted-foreground 2xl:table-cell">{v.createdBy.name}</TableCell>
                <TableCell className="pr-4" onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${ref}`}><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem onSelect={() => navigate(`/vouchers/${v.id}`)}><Eye /> View voucher</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => run(() => openPdf(`/vouchers/${v.id}/pdf`))}><Printer /> Preview PDF</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => run(() => download(`/vouchers/${v.id}/pdf`, {}, `${ref}.pdf`))}><FileDown /> Download PDF</DropdownMenuItem>
                      {editable && <DropdownMenuItem onSelect={() => navigate(`/vouchers/${v.id}/edit`)}><Pencil /> Edit voucher</DropdownMenuItem>}
                      {write && v.status === 'DRAFT' && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(v)}><Trash2 /> Delete draft</DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <Dialog open={Boolean(toDelete)} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {toDelete && voucherRef(toDelete.number)}?</DialogTitle>
            <DialogDescription>This draft will be permanently deleted. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => toDelete && remove.mutate(toDelete)}>Delete draft</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Page controls under a table. */
export function Pager({ total, page, pageSize, onPage, noun = 'voucher' }: { total: number; page: number; pageSize: number; onPage: (p: number) => void; noun?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (!total) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground">
      <span className="tabular-nums">{from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()} {noun}{total === 1 ? '' : 's'}</span>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="sm" className="h-7" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span className="px-1 tabular-nums">{page} / {pages}</span>
        <Button variant="outline" size="sm" className="h-7" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  )
}
