import DateInput from '@/components/DateInput'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, Loader2, Pencil, ReceiptText, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { api, download } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can, dmy, statusMeta } from '@/lib/format'
import type { Paged, Project, Voucher, VoucherStatus } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { EmptyState, NativeSelect, PageHeader, StatStrip, amountsLine } from '@/components/common'
import VoucherTable, { Pager } from '@/components/VoucherTable'
import ProjectDialog from '@/components/ProjectDialog'
import { ProjectStatus } from '@/pages/Projects'

const STATUSES: VoucherStatus[] = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PAID', 'VOID']
const whole = (n: number) => Math.round(n).toLocaleString('en-US')

/** One project's workspace: its figures and all its vouchers. */
export default function ProjectDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [editing, setEditing] = useState<Project | null>(null)
  const [search, setSearch] = useState('')
  const [f, setF] = useState({ q: '', status: '', from: '', to: '', page: 1 })
  const project = useQuery({ queryKey: ['project', id], queryFn: () => api<Project>(`/projects/${id}`) })
  const qs = new URLSearchParams(Object.entries({ ...f, projectId: id ?? '', page: String(f.page) }).filter(([, v]) => v)).toString()
  const list = useQuery({ queryKey: ['vouchers', qs], queryFn: () => api<Paged<Voucher>>(`/vouchers?${qs}`), placeholderData: keepPreviousData, enabled: Boolean(id) })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v, page: 1 }))
  const hasFilters = Boolean(f.q || f.status || f.from || f.to)

  if (project.isLoading) return <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</div>
  if (project.isError || !project.data) return <div className="text-destructive">{(project.error as Error)?.message ?? 'Project not found'}</div>
  const p = project.data
  const st = (k: VoucherStatus) => p.stats?.statuses[k] ?? 0

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Projects', to: '/projects' }, { label: p.name }]}
        title={<span className="flex flex-wrap items-center gap-3">{p.name} <ProjectStatus active={p.active} /></span>}
        description={[p.code && `Code ${p.code}`, (p.cashAccountCode || p.cashAccountName) && `Cash account ${[p.cashAccountCode, p.cashAccountName].filter(Boolean).join(' · ')}`, p.stats?.lastVoucherAt && `last voucher ${dmy(p.stats.lastVoucherAt)}`].filter(Boolean).join(' · ') || undefined}
        actions={
          <>
            <Button variant="outline" onClick={() => download(`/vouchers/export/register.xlsx?${new URLSearchParams(Object.entries({ projectId: id ?? '', q: f.q, status: f.status, from: f.from, to: f.to }).filter(([, v]) => v))}`).catch((e: Error) => toast.error(e.message))}>
              <FileSpreadsheet /> Export register
            </Button>
            {can(user, 'write') && <Button variant="outline" onClick={() => setEditing(p)}><Pencil /> Edit project</Button>}
          </>
        }
      />

      <StatStrip
        items={[
          { label: 'Vouchers', value: (p._count?.vouchers ?? 0).toLocaleString() },
          { label: 'Total amount', value: <span className="text-lg">{amountsLine(p.stats?.amounts, whole)}</span>, hint: 'Void vouchers excluded' },
          { label: 'Drafts', value: st('DRAFT').toLocaleString(), tone: 'bg-slate-400', onClick: () => set('status', 'DRAFT'), active: f.status === 'DRAFT' },
          { label: 'Awaiting approval', value: st('SUBMITTED').toLocaleString(), tone: 'bg-amber-500', onClick: () => set('status', 'SUBMITTED'), active: f.status === 'SUBMITTED' },
          { label: 'Paid', value: st('PAID').toLocaleString(), tone: 'bg-emerald-500', onClick: () => set('status', 'PAID'), active: f.status === 'PAID' },
        ]}
      />

      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <form className="relative min-w-52 flex-1" onSubmit={(e) => { e.preventDefault(); set('q', search.trim()) }}>
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search this project's vouchers" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <NativeSelect value={f.status} onChange={(e) => set('status', e.target.value)} className="w-auto min-w-36" aria-label="Status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{statusMeta[s].label}</option>)}
          </NativeSelect>
          <DateInput value={f.from} onChange={(e) => set('from', e.target.value)} aria-label="From date" className="w-36" />
          <DateInput value={f.to} onChange={(e) => set('to', e.target.value)} aria-label="To date" className="w-36" />
          {hasFilters && <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setF({ q: '', status: '', from: '', to: '', page: 1 }) }}><X /> Clear</Button>}
        </div>
        {!list.isLoading && !list.data?.items.length ? (
          <EmptyState icon={<ReceiptText />} title={hasFilters ? 'No vouchers match these filters' : 'No vouchers in this project yet'}>
            {hasFilters ? 'Try changing or clearing the filters.' : 'Vouchers you create or save from Excel for this project appear here.'}
          </EmptyState>
        ) : (
          <>
            <VoucherTable items={list.data?.items ?? []} loading={list.isLoading} showProject={false} />
            {list.data && <Pager total={list.data.total} page={list.data.page} pageSize={list.data.pageSize} onPage={(n) => setF((x) => ({ ...x, page: n }))} />}
          </>
        )}
      </Card>

      <ProjectDialog project={editing} onClose={() => setEditing(null)} />
    </>
  )
}
