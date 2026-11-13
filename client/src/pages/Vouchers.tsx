import DateInput from '@/components/DateInput'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Download, FileDown, FileSpreadsheet, PenLine, Printer, ReceiptText, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { api, download, openPdf } from '@/lib/api'
import { dmy, statusMeta } from '@/lib/format'
import type { Paged, Project, Voucher, VoucherStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, NativeSelect, PageHeader, StatStrip } from '@/components/common'
import FileCard from '@/components/FileCard'
import GroupDialog from '@/components/GroupDialog'
import VoucherTable, { Pager } from '@/components/VoucherTable'
import BulkStatusButton from '@/components/BulkStatusButton'
import { amountsText, groupStage, isManual, type VoucherGroup } from '@/lib/uploads'

const STATUSES: VoucherStatus[] = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PAID', 'VOID']
interface DashboardData { status: Partial<Record<VoucherStatus, { count: number }>>; currencies?: string[] }

export default function VouchersPage() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const filters = {
    q: params.get('q') ?? '',
    status: params.get('status') ?? '',
    projectId: params.get('projectId') ?? '',
    currency: params.get('currency') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    page: params.get('page') ?? '1',
  }
  const hasFilters = Boolean(filters.q || filters.status || filters.projectId || filters.currency || filters.from || filters.to)
  // Two ways to look at vouchers: one card per uploaded file, or the full ledger table. Any filter means the table.
  const view: 'files' | 'all' = params.get('view') === 'all' || hasFilters ? 'all' : 'files'
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
  const exportQs = new URLSearchParams(Object.entries(filters).filter(([k, v]) => v && k !== 'page')).toString()

  const projects = useQuery({ queryKey: ['projects'], queryFn: () => api<Project[]>('/projects') })
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: () => api<DashboardData>('/dashboard') })
  const list = useQuery({
    queryKey: ['vouchers', qs],
    queryFn: () => api<Paged<Voucher>>(`/vouchers?${qs}`),
    placeholderData: keepPreviousData,
    enabled: view === 'all',
  })
  const groups = useQuery({ queryKey: ['groups'], queryFn: () => api<VoucherGroup[]>('/vouchers/groups'), enabled: view === 'files' })
  const [openGroup, setOpenGroup] = useState<VoucherGroup | null>(null)

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k) }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }
  const setFilter = (key: string, value: string) => update({ [key]: value, view: 'all' })
  const clearAll = () => { setSearch(''); setParams(new URLSearchParams({ view: 'all' })) }

  const items = list.data?.items ?? []
  const ids = useMemo(() => [...selected], [selected])
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const run = (fn: () => Promise<void>) => fn().catch((e: Error) => toast.error(e.message))
  const c = (k: VoucherStatus) => dash.data?.status[k]?.count ?? 0
  const total = Object.values(dash.data?.status ?? {}).reduce((s, x) => s + (x?.count ?? 0), 0)

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Vouchers' }]}
        title="Vouchers"
        description="Manage, review and organise your company's financial vouchers."
        actions={
          <Button variant="outline" onClick={() => run(() => download(`/vouchers/export/register.xlsx?${exportQs}`))}>
            <FileSpreadsheet /> Export {hasFilters ? 'filtered' : 'register'}
          </Button>
        }
      />

      <StatStrip
        loading={dash.isLoading}
        items={[
          { label: 'Total vouchers', value: total.toLocaleString(), onClick: () => update({ status: '', view: 'all' }), active: view === 'all' && !filters.status },
          { label: 'Drafts', value: c('DRAFT').toLocaleString(), tone: 'bg-slate-400', onClick: () => setFilter('status', 'DRAFT'), active: filters.status === 'DRAFT' },
          { label: 'Awaiting approval', value: c('SUBMITTED').toLocaleString(), tone: 'bg-amber-500', onClick: () => setFilter('status', 'SUBMITTED'), active: filters.status === 'SUBMITTED' },
          { label: 'Approved', value: c('APPROVED').toLocaleString(), tone: 'bg-[#3267D6]', onClick: () => setFilter('status', 'APPROVED'), active: filters.status === 'APPROVED' },
          { label: 'Paid', value: c('PAID').toLocaleString(), tone: 'bg-emerald-500', onClick: () => setFilter('status', 'PAID'), active: filters.status === 'PAID' },
          { label: 'Rejected', value: c('REJECTED').toLocaleString(), tone: 'bg-red-500', onClick: () => setFilter('status', 'REJECTED'), active: filters.status === 'REJECTED' },
        ]}
      />

      <Card className="gap-0 py-0">
        {/* Toolbar: view switch, search and filters */}
        <div className="flex flex-col gap-3 border-b p-3 lg:flex-row lg:items-center">
          <div className="inline-flex shrink-0 rounded-lg border bg-[#F6F7F9] p-0.5 text-sm" role="tablist" aria-label="View">
            {([['files', 'By file'], ['all', 'All vouchers']] as const).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={view === k}
                onClick={() => (k === 'files' ? (setSearch(''), setParams(new URLSearchParams())) : update({ view: 'all' }))}
                className={cn('rounded-md px-3 py-1 font-medium text-muted-foreground transition-colors', view === k && 'bg-white text-foreground shadow-[0_1px_2px_rgba(20,34,56,0.08)]')}
              >
                {label}
              </button>
            ))}
          </div>
          <form className="relative min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); setFilter('q', search.trim()) }}>
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search voucher number, description, payee, invoice…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
        </div>
        {view === 'all' && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-[#FAFBFC] px-3 py-2.5">
            <NativeSelect value={filters.status} onChange={(e) => setFilter('status', e.target.value)} className="w-auto min-w-36" aria-label="Status">
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{statusMeta[s].label}</option>)}
            </NativeSelect>
            <NativeSelect value={filters.projectId} onChange={(e) => setFilter('projectId', e.target.value)} className="w-auto max-w-56 min-w-36" aria-label="Project">
              <option value="">All projects</option>
              {(projects.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </NativeSelect>
            {(dash.data?.currencies?.length ?? 0) > 1 && (
              <NativeSelect value={filters.currency} onChange={(e) => setFilter('currency', e.target.value)} className="w-auto min-w-28" aria-label="Currency">
                <option value="">All currencies</option>
                {dash.data!.currencies!.map((cur) => <option key={cur} value={cur}>{cur}</option>)}
              </NativeSelect>
            )}
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              From <DateInput value={filters.from} onChange={(e) => setFilter('from', e.target.value)} aria-label="From date" className="w-36" />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              To <DateInput value={filters.to} onChange={(e) => setFilter('to', e.target.value)} aria-label="To date" className="w-36" />
            </label>
            {hasFilters && <Button variant="ghost" size="sm" onClick={clearAll}><X /> Clear</Button>}
          </div>
        )}

        {view === 'all' && selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-accent px-4 py-2 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <div className="flex-1" />
            <BulkStatusButton ids={ids} onDone={() => setSelected(new Set())} />
            <Button size="sm" variant="outline" onClick={() => run(() => openPdf('/vouchers/export/pdf', { body: { ids } }))}><Printer /> Print</Button>
            <Button size="sm" variant="outline" onClick={() => run(() => download('/vouchers/export/pdf', { body: { ids } }, 'vouchers.pdf'))}><FileDown /> PDF</Button>
            <Button size="sm" variant="outline" onClick={() => run(() => download('/vouchers/export/xlsx', { body: { ids } }, 'vouchers.xlsx'))}><Download /> Excel</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
          </div>
        )}

        {view === 'all' ? (
          !list.isLoading && items.length === 0 ? (
            <EmptyState icon={<ReceiptText />} title={hasFilters ? 'No vouchers match these filters' : 'No vouchers yet'}>
              {hasFilters ? 'Try changing or clearing the filters.' : 'Create a voucher, or upload an Excel file to generate accounting vouchers.'}
            </EmptyState>
          ) : (
            <>
              <VoucherTable
                items={items}
                loading={list.isLoading}
                selected={selected}
                onToggle={toggle}
                onToggleAll={(checked) => setSelected((s) => { const n = new Set(s); items.forEach((v) => (checked ? n.add(v.id) : n.delete(v.id))); return n })}
              />
              {list.data && <Pager total={list.data.total} page={list.data.page} pageSize={list.data.pageSize} onPage={(p) => update({ page: String(p) })} />}
            </>
          )
        ) : groups.isLoading ? (
          <div className="grid gap-2.5 p-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[68px] rounded-xl" />)}</div>
        ) : !groups.data?.length ? (
          <EmptyState icon={<ReceiptText />} title="No vouchers yet">Create a voucher, or upload an Excel file and save its vouchers.</EmptyState>
        ) : (
          <div className="grid gap-2.5 bg-[#FAFBFC] p-3">
            {groups.data.map((g) => {
              const n = (k: VoucherStatus) => g.statuses[k] ?? 0
              return (
                <FileCard
                  key={g.id}
                  icon={isManual(g) ? <PenLine className="size-5" /> : <FileSpreadsheet className="size-5" />}
                  title={isManual(g) ? 'Vouchers made by hand' : g.fileName}
                  subtitle={[g.projects || null, amountsText(g.amounts), g.uploadedBy ? `uploaded ${dmy(g.createdAt)} by ${g.uploadedBy}` : null].filter(Boolean).join(' · ')}
                  count={g.count}
                  badges={[
                    ...(n('DRAFT') ? [{ label: `${n('DRAFT')} draft`, tone: 'bg-slate-100 text-slate-700' }] : []),
                    ...(n('SUBMITTED') ? [{ label: `${n('SUBMITTED')} awaiting approval`, tone: 'bg-amber-50 text-amber-800' }] : []),
                    ...(n('APPROVED') ? [{ label: `${n('APPROVED')} approved`, tone: 'bg-blue-50 text-blue-700' }] : []),
                    ...(n('PAID') ? [{ label: `${n('PAID')} paid`, tone: 'bg-emerald-50 text-emerald-700' }] : []),
                  ].filter((_, __, all) => all.length > 1).slice(0, 3)}
                  stage={groupStage(g.statuses, g.count)}
                  onOpen={() => setOpenGroup(g)}
                />
              )
            })}
          </div>
        )}
      </Card>
      <GroupDialog group={openGroup} onClose={() => setOpenGroup(null)} />
    </>
  )
}
