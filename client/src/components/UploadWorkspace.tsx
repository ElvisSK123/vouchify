import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Download, Eye, FileArchive, FileSpreadsheet,
  FileText, Info, Loader2, Save, Search, SlidersHorizontal, Trash2, X, XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { api, download } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { amountText, batchStatusClass, choiceValues, voucherDate, type BatchStatus, type BatchVoucher, type ChoiceValues, type ColumnUse } from '@/lib/batch'
import { CURRENCIES } from '@/lib/currencies'
import { can, dmy, voucherRef } from '@/lib/format'
import type { UploadDetail } from '@/lib/uploads'
import type { Project } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState, NativeSelect, StatStrip, StatusBadge } from '@/components/common'
import ColumnMatchDialog from '@/components/ColumnMatchDialog'
import Stepper from '@/components/Stepper'
import BatchVoucherDocument from '@/components/BatchVoucherDocument'
import FileChoices from '@/components/FileChoices'

type SaveResult = { saved: number; skipped: number; failed: number; results: { key: string; status: 'saved' | 'skipped' | 'failed'; id?: string; number?: number; reason?: string }[] }

const STATUSES: BatchStatus[] = ['Balanced', 'Unbalanced', 'Needs Review']

function StatusPill({ status }: { status: BatchStatus }) {
  return <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap', batchStatusClass[status])}>{status}</span>
}


/**
 * The overlay for one uploaded file: what was read from it, the generated vouchers, previews,
 * downloads, saving to Vouchers, column matching and currency.
 */
export default function UploadWorkspace({ uploadId, onClose }: { uploadId: string | null; onClose: () => void }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const key = ['upload', uploadId]
  const detail = useQuery({ queryKey: key, queryFn: () => api<UploadDetail>(`/batch/uploads/${uploadId}`), enabled: !!uploadId })

  const [q, setQ] = useState('')
  const [mode, setMode] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [showAllIssues, setShowAllIssues] = useState(false)
  const [confirm, setConfirm] = useState<{ kind: 'file' } | { kind: 'vouchers'; keys: string[] } | null>(null)
  const [matchOpen, setMatchOpen] = useState(false)
  const [saveKeys, setSaveKeys] = useState<string[] | null>(null)
  const [saveProject, setSaveProject] = useState('')
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({})
  const canSave = can(user, 'write')
  const projectList = useQuery({ queryKey: ['projects'], queryFn: () => api<Project[]>('/projects'), enabled: canSave && !!uploadId })

  const resetView = () => {
    setSelected(new Set())
    setQ('')
    setMode('')
    setStatus('')
    setPage(1)
    setPreviewKey(null)
    setShowAllIssues(false)
  }
  useEffect(() => {
    resetView()
    setSaveErrors({})
  }, [uploadId])

  const refreshLists = () => {
    qc.invalidateQueries({ queryKey: ['uploads'] })
    qc.invalidateQueries({ queryKey: ['groups'] })
    qc.invalidateQueries({ queryKey: ['vouchers'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const reparse = useMutation({
    mutationFn: (body: { mapping?: Record<string, ColumnUse> | null; currency?: string | null; choices?: ChoiceValues }) =>
      api<UploadDetail>(`/batch/uploads/${uploadId}/reparse`, { body }),
    onSuccess: (d) => {
      qc.setQueryData(key, d)
      setMatchOpen(false)
      resetView()
      refreshLists()
      if (d.result.missingColumns.length) toast.error('Vouchify still could not find the amount columns. Check the column matching.')
      else toast.success(`${d.result.vouchers.length} vouchers created from ${d.result.transactionCount} transactions`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const remove = useMutation({
    mutationFn: (keys: string[]) => api<UploadDetail>(`/batch/uploads/${uploadId}/remove`, { body: { keys } }),
    onSuccess: (d, keys) => {
      qc.setQueryData(key, d)
      setSelected((s) => new Set([...s].filter((k) => !keys.includes(k))))
      if (previewKey && keys.includes(previewKey)) setPreviewKey(null)
      refreshLists()
      toast.success(`${keys.length} voucher${keys.length === 1 ? '' : 's'} deleted`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const removeFile = useMutation({
    mutationFn: () => api<{ keptSavedVouchers: number }>(`/batch/uploads/${uploadId}`, { method: 'DELETE' }),
    onSuccess: (r) => {
      refreshLists()
      onClose()
      toast.success(
        r.keptSavedVouchers
          ? `File removed. Its ${r.keptSavedVouchers} saved voucher${r.keptSavedVouchers === 1 ? '' : 's'} stay under Vouchers.`
          : 'File removed. You can upload the correct file now.',
      )
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const save = useMutation({
    mutationFn: (keys: string[]) => api<SaveResult>(`/batch/uploads/${uploadId}/save`, { body: { keys, projectId: saveProject || null } }),
    onSuccess: (r) => {
      const errors = { ...saveErrors }
      for (const x of r.results) {
        if (x.status === 'failed') errors[x.key] = x.reason ?? 'Could not be saved'
        else delete errors[x.key]
      }
      setSaveErrors(errors)
      setSaveKeys(null)
      qc.invalidateQueries({ queryKey: key })
      qc.invalidateQueries({ queryKey: ['projects'] })
      refreshLists()
      const parts = [
        r.saved ? `${r.saved} saved as draft voucher${r.saved === 1 ? '' : 's'}` : '',
        r.skipped ? `${r.skipped} already saved` : '',
        r.failed ? `${r.failed} could not be saved` : '',
      ].filter(Boolean)
      if (r.failed) toast.error(parts.join(' · '), { description: 'See the Saved column for the reason.' })
      else toast.success(parts.join(' · '), { description: 'Find them under Vouchers, ready to submit for approval.' })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const d = detail.data
  const result = d?.result
  const vouchers = useMemo(() => result?.vouchers ?? [], [result])
  const modes = useMemo(() => [...new Set(vouchers.map((v) => v.paymentMode).filter(Boolean))].sort(), [vouchers])
  const counts = useMemo(() => {
    const c: Record<BatchStatus, number> = { Balanced: 0, Unbalanced: 0, 'Needs Review': 0 }
    for (const v of vouchers) c[v.status]++
    return c
  }, [vouchers])
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return vouchers.filter((v) =>
      (!s || String(v.no) === s || v.ref.toLowerCase().includes(s) || v.supplier.toLowerCase().includes(s)) &&
      (!mode || v.paymentMode === mode) &&
      (!status || v.status === status))
  }, [vouchers, q, mode, status])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(page, pageCount)
  const rows = filtered.slice((current - 1) * pageSize, current * pageSize)
  const allFilteredSelected = filtered.length > 0 && filtered.every((v) => selected.has(v.key))
  const previewIndex = previewKey ? filtered.findIndex((v) => v.key === previewKey) : -1
  const preview = previewKey ? vouchers.find((v) => v.key === previewKey) ?? null : null
  const savedCount = vouchers.filter((v) => d?.saved[v.key]).length

  const toggle = (k: string, on: boolean) => setSelected((s) => { const n = new Set(s); if (on) n.add(k); else n.delete(k); return n })
  const toggleAllFiltered = (on: boolean) => setSelected((s) => { const n = new Set(s); for (const v of filtered) { if (on) n.add(v.key); else n.delete(v.key) } return n })

  async function run(id: string, label: string, fn: () => Promise<void>) {
    setBusy(id)
    const t = toast.loading(label)
    try {
      await fn()
      toast.success('Download ready', { id: t })
    } catch (e) {
      toast.error((e as Error).message, { id: t })
    } finally {
      setBusy(null)
    }
  }
  const downloadPdf = (v: BatchVoucher) => run(v.key, `Creating ${v.fileName}…`, () => download('/batch/pdf', { body: { voucher: v } }, v.fileName))
  const downloadZip = (list: BatchVoucher[], id: string) =>
    run(id, `Creating ${list.length} PDF${list.length === 1 ? '' : 's'}…`, () => download('/batch/zip', { body: { vouchers: list } }, 'Generated_Vouchers.zip'))

  const selectedList = vouchers.filter((v) => selected.has(v.key))
  const unsavedSelected = selectedList.filter((v) => !d?.saved[v.key])
  const unsaved = vouchers.filter((v) => !d?.saved[v.key])
  const issues = result?.rowIssues ?? []
  const shownIssues = showAllIssues ? issues : issues.slice(0, 10)
  const working = reparse.isPending || busy !== null

  return (
    <>
      <Dialog open={!!uploadId} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-7xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-6"><FileSpreadsheet className="size-5 shrink-0 text-emerald-600" /> <span className="truncate">{d?.fileName ?? 'Loading…'}</span></DialogTitle>
            <DialogDescription>
              {d ? `Uploaded ${dmy(d.createdAt)} by ${d.createdBy.name} · ${(d.fileSize / 1024).toFixed(0)} KB · sheet${result!.sheets.length === 1 ? '' : 's'}: ${result!.sheets.join(', ') || '—'}` : ' '}
            </DialogDescription>
          </DialogHeader>

          {detail.isLoading || !d || !result ? (
            <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground"><Loader2 className="size-5 animate-spin" /> Opening the file…</div>
          ) : (
            <div className="grid gap-4">
              <Stepper
                className="rounded-lg border bg-[#FAFBFC] px-4 py-3.5"
                steps={[
                  { title: 'Upload file', detail: `${result.transactionCount.toLocaleString()} rows read`, state: 'done' },
                  result.missingColumns.length
                    ? { title: 'Match columns', detail: 'Amount columns not found', state: 'error' }
                    : { title: 'Match columns', detail: d.mapping ? 'Your column matching' : 'Detected automatically', state: 'done' },
                  result.missingColumns.length
                    ? { title: 'Review vouchers', state: 'todo' }
                    : counts.Unbalanced
                      ? { title: 'Review vouchers', detail: `${counts.Unbalanced} unbalanced${counts['Needs Review'] ? `, ${counts['Needs Review']} to review` : ''}`, state: 'error' }
                      : counts['Needs Review']
                        ? { title: 'Review vouchers', detail: `${counts['Needs Review']} need review`, state: 'warning' }
                        : { title: 'Review vouchers', detail: 'All balanced', state: 'done' },
                  !vouchers.length
                    ? { title: 'Save & export', state: 'todo' }
                    : savedCount === vouchers.length
                      ? { title: 'Save & export', detail: 'All saved to Vouchers', state: 'done' }
                      : { title: 'Save & export', detail: savedCount ? `${savedCount} of ${vouchers.length} saved` : 'Not saved yet', state: 'current' },
                ]}
              />
              <div className="flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 text-sm">
                {reparse.isPending ? (
                  <span className="flex items-center gap-1 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Reading the file again…</span>
                ) : result.missingColumns.length ? (
                  <span className="flex items-center gap-1 text-destructive"><XCircle className="size-4" /> Could not be processed</span>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-700"><CheckCircle2 className="size-4" /> Processed</span>
                )}
                {d.mapping && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">Your column matching</span>}
                {savedCount > 0 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{savedCount} of {vouchers.length} saved to Vouchers</span>}
                <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                  Currency
                  <NativeSelect
                    aria-label="Currency of the vouchers"
                    className="h-8 w-56 text-sm"
                    value={d.currency ?? ''}
                    disabled={working}
                    onChange={(e) => reparse.mutate({ mapping: d.mapping, currency: e.target.value || null, choices: choiceValues(result.choices) })}
                  >
                    <option value="">From the file (else {result.currency?.default ?? 'RWF'})</option>
                    {CURRENCIES.map((c) => <option key={c.code} value={c.code}>All in {c.code} · {c.name}</option>)}
                  </NativeSelect>
                </label>
                <Button variant="outline" size="sm" disabled={working || !result.layouts?.length} onClick={() => setMatchOpen(true)}>
                  <SlidersHorizontal /> Column matching
                </Button>
                <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" disabled={working} onClick={() => setConfirm({ kind: 'file' })}>
                  <X /> Remove file
                </Button>
              </div>

              {result.missingColumns.length > 0 ? (
                <Card className="border-destructive/40">
                  <CardContent className="py-4 text-sm">
                    <div className="flex items-center gap-2 font-medium text-destructive"><XCircle className="size-4" /> Vouchify could not read the columns</div>
                    <p className="mt-1 text-muted-foreground">
                      Not found: <b className="text-foreground">{result.missingColumns.join(', ')}</b>. Tell Vouchify which column is which and it will read the file again.
                    </p>
                    {result.layouts?.some((l) => l.format !== 'erp') && (
                      <Button className="mt-3" onClick={() => setMatchOpen(true)}><SlidersHorizontal /> Match the columns</Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <>
                  <div className="-mb-2">
                    <StatStrip
                      items={[
                        { label: 'Transactions imported', value: result.transactionCount.toLocaleString() },
                        { label: 'Vouchers generated', value: vouchers.length.toLocaleString() },
                        { label: 'Balanced', value: counts.Balanced.toLocaleString(), tone: 'bg-emerald-500', hint: 'Debits equal credits' },
                        { label: 'Needs review', value: counts['Needs Review'].toLocaleString(), tone: 'bg-amber-500', hint: 'Balanced, details to check' },
                        { label: 'Unbalanced', value: counts.Unbalanced.toLocaleString(), tone: 'bg-red-500', hint: 'Debits and credits differ' },
                      ]}
                    />
                  </div>

                  {result.choices && (
                    <FileChoices
                      choices={result.choices}
                      value={choiceValues(result.choices)}
                      disabled={working}
                      onChange={(choices) => reparse.mutate({ mapping: d.mapping, currency: d.currency, choices })}
                    />
                  )}

                  {/* A correct file shows no explanations: optional columns that are not in the file simply stay empty,
                      and only problems the customer must act on are listed below */}
                  {result.notes?.length > 0 && (
                    <div className="flex items-start gap-2 rounded-lg border px-4 py-3 text-sm text-muted-foreground">
                      <Info className="mt-0.5 size-4 shrink-0" />
                      <div className="grid gap-1">{result.notes.map((n) => <span key={n}>{n}</span>)}</div>
                    </div>
                  )}

                  {issues.length > 0 && (
                    <details className="rounded-lg border">
                      <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-medium">
                        <AlertTriangle className="size-4 text-amber-600" /> {issues.length} row{issues.length === 1 ? '' : 's'} to check <span className="font-normal text-muted-foreground">· show</span>
                      </summary>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="pl-4">Excel row</TableHead>
                            <TableHead>Voucher ref</TableHead>
                            <TableHead>What to check</TableHead>
                            <TableHead className="pr-4">Result</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {shownIssues.map((i, n) => (
                            <TableRow key={n}>
                              <TableCell className="pl-4 tabular-nums">{result.sheets.length > 1 ? `${i.sheet}!` : ''}{i.row}</TableCell>
                              <TableCell>{i.ref || '—'}</TableCell>
                              <TableCell className="whitespace-normal">{i.problem}</TableCell>
                              <TableCell className="pr-4">{i.excluded ? <span className="text-destructive">Not included</span> : <span className="text-amber-700">Voucher marked for review</span>}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      {issues.length > 10 && (
                        <div className="border-t px-4 py-2">
                          <Button variant="link" size="sm" className="px-0" onClick={() => setShowAllIssues((s) => !s)}>
                            {showAllIssues ? 'Show fewer' : `Show all ${issues.length} rows`}
                          </Button>
                        </div>
                      )}
                    </details>
                  )}

                  <Card className="gap-0 py-0">
                    <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-64">
                          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                          <Input className="pl-8" placeholder="Search voucher number or supplier" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
                        </div>
                        <NativeSelect className="w-auto" value={mode} onChange={(e) => { setMode(e.target.value); setPage(1) }} aria-label="Filter by payment mode">
                          <option value="">All payment modes</option>
                          {modes.map((m) => <option key={m} value={m}>{m}</option>)}
                        </NativeSelect>
                        <NativeSelect className="w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} aria-label="Filter by status">
                          <option value="">All statuses</option>
                          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </NativeSelect>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          className="text-destructive hover:text-destructive"
                          disabled={!unsavedSelected.length || working || remove.isPending}
                          onClick={() => setConfirm({ kind: 'vouchers', keys: unsavedSelected.map((v) => v.key) })}
                          title="Saved vouchers are managed under Vouchers"
                        >
                          <Trash2 /> Delete selected ({unsavedSelected.length})
                        </Button>
                        <Button variant="outline" disabled={!selectedList.length || working} onClick={() => downloadZip(selectedList, 'zip-selected')}>
                          {busy === 'zip-selected' ? <Loader2 className="animate-spin" /> : <FileArchive />} Download selected ({selectedList.length})
                        </Button>
                        {canSave && (
                          <Button
                            variant="outline"
                            disabled={!(selectedList.length ? unsavedSelected : unsaved).length || working || save.isPending}
                            onClick={() => setSaveKeys((selectedList.length ? unsavedSelected : unsaved).map((v) => v.key))}
                          >
                            {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}{' '}
                            {selectedList.length ? `Save selected (${unsavedSelected.length})` : unsaved.length ? `Save ${unsaved.length === vouchers.length ? 'all' : unsaved.length} to Vouchers` : 'All saved'}
                          </Button>
                        )}
                        <Button disabled={!vouchers.length || working} onClick={() => downloadZip(vouchers, 'zip-all')}>
                          {busy === 'zip-all' ? <Loader2 className="animate-spin" /> : <Download />} Download all as ZIP
                        </Button>
                      </div>
                    </div>

                    {vouchers.length === 0 ? (
                      <EmptyState icon={<FileText />} title="All vouchers were deleted">Remove the file, or read it again with Column matching to get them back.</EmptyState>
                    ) : filtered.length === 0 ? (
                      <EmptyState icon={<FileText />} title="No vouchers match">Change the search or filters.</EmptyState>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-10 pl-4">
                              <Checkbox checked={allFilteredSelected} onCheckedChange={(c) => toggleAllFiltered(Boolean(c))} aria-label="Select all matching vouchers" />
                            </TableHead>
                            <TableHead className="w-12">No.</TableHead>
                            <TableHead>Voucher</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Supplier</TableHead>
                            <TableHead className="hidden xl:table-cell">Payment mode</TableHead>
                            <TableHead className="text-right">Total debit</TableHead>
                            <TableHead className="text-right">Total credit</TableHead>
                            <TableHead>Check</TableHead>
                            <TableHead>Saved</TableHead>
                            <TableHead className="pr-4 text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {rows.map((v) => {
                            const saved = d.saved[v.key]
                            return (
                              <TableRow key={v.key} data-state={selected.has(v.key) ? 'selected' : undefined}>
                                <TableCell className="pl-4">
                                  <Checkbox checked={selected.has(v.key)} onCheckedChange={(c) => toggle(v.key, Boolean(c))} aria-label={`Select voucher ${v.ref}`} />
                                </TableCell>
                                <TableCell className="tabular-nums text-muted-foreground">{v.no}</TableCell>
                                <TableCell className="font-medium">{v.ref}</TableCell>
                                <TableCell className="tabular-nums">{voucherDate(v)}</TableCell>
                                <TableCell className="max-w-56 truncate" title={v.supplier}>{v.supplier || <span className="text-muted-foreground">—</span>}</TableCell>
                                <TableCell className="hidden xl:table-cell">{v.paymentMode || '—'}</TableCell>
                                <TableCell className="text-right tabular-nums">{amountText(v.totalDebit)}</TableCell>
                                <TableCell className="text-right tabular-nums">{amountText(v.totalCredit)}</TableCell>
                                <TableCell title={v.issues.join('\n')}>
                                  <StatusPill status={v.status} />
                                  {v.difference !== 0 && <div className="mt-0.5 text-xs text-red-700 tabular-nums">Diff {amountText(v.difference)}</div>}
                                </TableCell>
                                <TableCell className="whitespace-nowrap">
                                  {saved ? (
                                    <div className="flex items-center gap-2">
                                      <Link to={`/vouchers/${saved.id}`} onClick={onClose} className="text-sm font-medium text-primary hover:underline">{voucherRef(saved.number)}</Link>
                                      <StatusBadge status={saved.status} />
                                    </div>
                                  ) : saveErrors[v.key] ? (
                                    <span className="text-xs text-red-700" title={saveErrors[v.key]}>Not saved: {saveErrors[v.key]}</span>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">Not yet</span>
                                  )}
                                </TableCell>
                                <TableCell className="pr-4">
                                  <div className="flex justify-end gap-1">
                                    <Button variant="ghost" size="sm" onClick={() => setPreviewKey(v.key)}><Eye /> Preview</Button>
                                    <Button variant="ghost" size="sm" disabled={working} onClick={() => downloadPdf(v)} aria-label={`Download ${v.fileName}`}>
                                      {busy === v.key ? <Loader2 className="animate-spin" /> : <Download />} PDF
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
                      <span>
                        Showing {filtered.length ? (current - 1) * pageSize + 1 : 0}–{Math.min(current * pageSize, filtered.length)} of {filtered.length} vouchers
                        {selected.size > 0 && ` · ${selected.size} selected`}
                      </span>
                      <div className="flex items-center gap-2">
                        <NativeSelect className="w-auto" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }} aria-label="Rows per page">
                          {[25, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}
                        </NativeSelect>
                        <Button variant="outline" size="icon-sm" disabled={current <= 1} onClick={() => setPage(current - 1)} aria-label="Previous page"><ChevronLeft /></Button>
                        <span className="tabular-nums">Page {current} of {pageCount}</span>
                        <Button variant="outline" size="icon-sm" disabled={current >= pageCount} onClick={() => setPage(current + 1)} aria-label="Next page"><ChevronRight /></Button>
                      </div>
                    </div>
                  </Card>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreviewKey(null)}>
        <DialogContent className={cn('max-h-[92vh] overflow-y-auto', preview?.lineColumns?.length ? 'sm:max-w-6xl' : 'sm:max-w-4xl')}>
          {preview && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">Voucher No. {preview.no} <span className="font-normal text-muted-foreground">· {preview.ref}</span> <StatusPill status={preview.status} /></DialogTitle>
                {/* Kept for screen readers only; the voucher below already shows the supplier, date and lines */}
                <DialogDescription className="sr-only">Preview of voucher {preview.ref} dated {voucherDate(preview)}</DialogDescription>
              </DialogHeader>
              {preview.issues.length > 0 && (
                <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {preview.issues.map((i) => <div key={i} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{i}</div>)}
                </div>
              )}
              <div className="rounded-lg border">
                <BatchVoucherDocument v={preview} company={user?.company?.name ?? ''} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={previewIndex <= 0} onClick={() => setPreviewKey(filtered[previewIndex - 1].key)}><ChevronLeft /> Previous</Button>
                  <Button variant="outline" size="sm" disabled={previewIndex < 0 || previewIndex >= filtered.length - 1} onClick={() => setPreviewKey(filtered[previewIndex + 1].key)}>Next <ChevronRight /></Button>
                </div>
                <Button disabled={busy !== null} onClick={() => downloadPdf(preview)}>
                  {busy === preview.key ? <Loader2 className="animate-spin" /> : <Download />} Download {preview.fileName}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(confirm)} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          {confirm && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {confirm.kind === 'file' ? 'Remove this file?' : `Delete ${confirm.keys.length} voucher${confirm.keys.length === 1 ? '' : 's'}?`}
                </DialogTitle>
                <DialogDescription>
                  {confirm.kind === 'file'
                    ? savedCount
                      ? `"${d?.fileName}" is removed from Excel to Voucher. The ${savedCount} voucher${savedCount === 1 ? '' : 's'} already saved stay under Vouchers.`
                      : `"${d?.fileName}" and its ${vouchers.length} generated vouchers are removed. You can then upload the correct file.`
                    : "They are removed from this file's list and won't be included in downloads. Your Excel file is not changed."}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
                <Button
                  variant="destructive"
                  disabled={removeFile.isPending || remove.isPending}
                  onClick={() => {
                    if (confirm.kind === 'file') removeFile.mutate()
                    else remove.mutate(confirm.keys)
                    setConfirm(null)
                  }}
                >
                  {confirm.kind === 'file' ? <><X /> Remove file</> : <><Trash2 /> Delete</>}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={saveKeys !== null} onOpenChange={(o) => !o && !save.isPending && setSaveKeys(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save {saveKeys?.length ?? 0} voucher{saveKeys?.length === 1 ? '' : 's'} to Vouchers?</DialogTitle>
            <DialogDescription>
              They become draft vouchers with your company's voucher numbers, grouped under this file. You can then submit, approve and pay them, one by one or all at once.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <label className="text-sm font-medium" htmlFor="save-project">Project</label>
            <NativeSelect id="save-project" value={saveProject} onChange={(e) => setSaveProject(e.target.value)}>
              <option value="">Use the project from the file (created if new)</option>
              {(projectList.data ?? []).filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">Vouchers without a project in the file go to a project called GENERAL.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveKeys(null)} disabled={save.isPending}>Cancel</Button>
            <Button onClick={() => saveKeys && save.mutate(saveKeys)} disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save to Vouchers
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {d && (
        <ColumnMatchDialog
          open={matchOpen}
          onOpenChange={setMatchOpen}
          layouts={d.result.layouts ?? []}
          busy={reparse.isPending}
          custom={!!d.mapping}
          onApply={(mapping) => reparse.mutate({ mapping, currency: d.currency, choices: choiceValues(result?.choices) })}
          onReset={() => reparse.mutate({ mapping: null, currency: d.currency, choices: choiceValues(result?.choices) })}
        />
      )}
    </>
  )
}
