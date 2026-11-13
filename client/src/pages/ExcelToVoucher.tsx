import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileSpreadsheet, Loader2, Search, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { dmy } from '@/lib/format'
import { groupStage, type UploadDetail, type UploadSummary } from '@/lib/uploads'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, PageHeader } from '@/components/common'
import FileCard from '@/components/FileCard'
import UploadWorkspace from '@/components/UploadWorkspace'
import Stepper from '@/components/Stepper'

/**
 * Excel to Voucher: upload a file, then every uploaded file is one card.
 * Clicking a card opens the file in an overlay with all its generated vouchers.
 */
export default function ExcelToVoucherPage() {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<{ name: string; size: number } | null>(null)

  const uploads = useQuery({ queryKey: ['uploads'], queryFn: () => api<UploadSummary[]>('/batch/uploads') })

  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return api<UploadDetail>('/batch/uploads', { form })
    },
    onSuccess: (d) => {
      qc.setQueryData(['upload', d.id], d)
      qc.invalidateQueries({ queryKey: ['uploads'] })
      setOpenId(d.id)
      if (d.result.missingColumns.length) toast.error('Vouchify could not find the amount columns. Match the columns to continue.')
      else toast.success(`${d.result.vouchers.length} vouchers created from ${d.result.transactionCount} transactions`)
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setPicked(null),
  })

  const pick = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    if (!/\.(xlsx|xlsm|xls|csv)$/i.test(file.name)) return void toast.error('Choose an .xlsx, .xls or .csv file')
    setPicked({ name: file.name, size: file.size })
    upload.mutate(file)
  }

  const list = uploads.data ?? []
  const s = q.trim().toLowerCase()
  const shown = s ? list.filter((u) => u.fileName.toLowerCase().includes(s) || u.projects.toLowerCase().includes(s)) : list
  const hasUploads = list.length > 0

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Excel to Voucher' }]}
        title="Excel to Voucher"
        description="Transform your financial spreadsheets into organised, verified and professional accounting vouchers."
      />

      <Card className="mb-5 gap-0 px-5 py-4">
        <Stepper
          steps={[
            { title: 'Upload file', detail: 'Excel or CSV, any layout', state: upload.isPending ? 'current' : 'todo' },
            { title: 'Match columns', detail: 'Detected automatically; correct if needed', state: 'todo' },
            { title: 'Review vouchers', detail: 'Balanced, needs review or unbalanced', state: 'todo' },
            { title: 'Save & export', detail: 'Save to Vouchers, PDFs or ZIP', state: 'todo' },
          ]}
        />
      </Card>

      <input ref={inputRef} type="file" accept=".xlsx,.xlsm,.xls,.csv" className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = '' }} />

      <Card
        className={cn('mb-6 border-2 border-dashed transition-colors', dragging && 'border-primary bg-primary/5')}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files) }}
      >
        <CardContent className={cn('flex items-center gap-4', hasUploads ? 'flex-col py-6 sm:flex-row' : 'flex-col py-12 text-center')}>
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            {upload.isPending ? <Loader2 className="size-6 animate-spin" /> : <Upload className="size-6" />}
          </div>
          <div className={cn(hasUploads && 'flex-1 text-center sm:text-left')}>
            <div className="font-medium">{upload.isPending && picked ? <>Reading <span className="break-all">{picked.name}</span> <span className="font-normal text-muted-foreground">({(picked.size / 1024).toFixed(0)} KB)</span>…</> : 'Drop an Excel or CSV file here, or browse'}</div>
            <div className="mt-1 text-sm text-muted-foreground">
              Journals, payment lists, bank statements and ERP exports. It needs at least an amount column.
            </div>
            <div className={cn('mt-2.5 flex flex-wrap gap-1.5', !hasUploads && 'justify-center')}>
              {['.xlsx', '.xls', '.csv'].map((x) => <span key={x} className="rounded-md border bg-white px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{x}</span>)}
              <span className="mx-1 text-border">|</span>
              {['English', 'French', 'Chinese'].map((x) => <span key={x} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{x} headings</span>)}
            </div>
          </div>
          <Button onClick={() => inputRef.current?.click()} disabled={upload.isPending}>{upload.isPending ? 'Reading…' : 'Choose file'}</Button>
        </CardContent>
      </Card>

      {uploads.isLoading ? (
        <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[72px] rounded-xl" />)}</div>
      ) : !hasUploads ? (
        <EmptyState icon={<FileSpreadsheet />} title="No files uploaded yet">Upload your first Excel file to generate accounting vouchers. Each file becomes one card you can open again at any time.</EmptyState>
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-medium text-muted-foreground">Uploaded files <span className="tabular-nums">({list.length})</span></h2>
            {list.length > 5 && (
              <div className="relative sm:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="pl-8" placeholder="Search file or project" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
            )}
          </div>
          <div className="grid gap-3">
            {shown.map((u) => {
              const stage = groupStage(u.statuses, u.saved)
              return (
                <FileCard
                  key={u.id}
                  icon={<FileSpreadsheet className="size-5" />}
                  title={u.fileName}
                  subtitle={[u.projects || null, `uploaded ${dmy(u.createdAt)} by ${u.createdBy.name}`, `${u.rowCount.toLocaleString()} rows`].filter(Boolean).join(' · ')}
                  count={u.voucherCount}
                  badges={[
                    ...(u.balanced ? [{ label: `${u.balanced} balanced`, tone: 'bg-emerald-50 text-emerald-700' }] : []),
                    ...(u.needsReview ? [{ label: `${u.needsReview} need review`, tone: 'bg-amber-50 text-amber-800' }] : []),
                    ...(u.unbalanced ? [{ label: `${u.unbalanced} unbalanced`, tone: 'bg-red-50 text-red-700' }] : []),
                    ...(!u.voucherCount ? [{ label: 'Needs column matching', tone: 'bg-red-50 text-red-700' }] : []),
                  ]}
                  stage={u.saved ? { label: `${u.saved === u.voucherCount ? 'Saved' : `${u.saved} saved`} · ${stage.label}`, tone: stage.tone } : { label: 'Not saved', tone: 'bg-muted text-muted-foreground' }}
                  onOpen={() => setOpenId(u.id)}
                />
              )
            })}
            {shown.length === 0 && <EmptyState icon={<Search />} title="No files match">Change the search.</EmptyState>}
          </div>
        </>
      )}

      <UploadWorkspace uploadId={openId} onClose={() => setOpenId(null)} />
    </>
  )
}
