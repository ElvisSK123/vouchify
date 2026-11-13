import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, FileSpreadsheet, FolderPlus, Info, ListChecks, PenLine, Plus, ReceiptText, Upload } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can, dmy, money, statusMeta, voucherRef } from '@/lib/format'
import { amountsText, groupStage, isManual, type VoucherGroup } from '@/lib/uploads'
import type { Project, Voucher, VoucherStatus } from '@/lib/types'
import FileCard from '@/components/FileCard'
import StatusMenu from '@/components/StatusMenu'
import GroupDialog from '@/components/GroupDialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState, PageHeader, SectionTitle, StatStrip, amountsLine } from '@/components/common'
import { cn } from '@/lib/utils'

interface DashboardData {
  status: Partial<Record<VoucherStatus, { count: number; amount: number; amounts?: Record<string, number> }>>
  thisMonth: { count: number; amount: number }
  projectCount: number
  recent: Voucher[]
}

const PIPELINE: { key: VoucherStatus; bar: string }[] = [
  { key: 'DRAFT', bar: 'bg-slate-300' },
  { key: 'SUBMITTED', bar: 'bg-amber-400' },
  { key: 'APPROVED', bar: 'bg-[#3267D6]' },
  { key: 'PAID', bar: 'bg-emerald-500' },
  { key: 'REJECTED', bar: 'bg-red-400' },
]


export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => api<DashboardData>('/dashboard') })
  const groups = useQuery({ queryKey: ['groups'], queryFn: () => api<VoucherGroup[]>('/vouchers/groups') })
  const projects = useQuery({ queryKey: ['projects'], queryFn: () => api<Project[]>('/projects') })
  const [openGroup, setOpenGroup] = useState<VoucherGroup | null>(null)

  const n = (k: VoucherStatus) => data?.status[k]?.count ?? 0
  const amt = (k: VoucherStatus) => amountsLine(data?.status[k]?.amounts, (x) => money(x))
  const total = Object.values(data?.status ?? {}).reduce((s, x) => s + (x?.count ?? 0), 0)
  const write = can(user, 'write')
  const approve = can(user, 'approve')

  // What this person can act on now, by role
  const attention = [
    write && n('DRAFT') > 0 && { label: `${n('DRAFT')} draft${n('DRAFT') === 1 ? '' : 's'} to check and submit`, to: '/vouchers?view=all&status=DRAFT', dot: 'bg-slate-400' },
    write && n('REJECTED') > 0 && { label: `${n('REJECTED')} rejected voucher${n('REJECTED') === 1 ? '' : 's'} to correct`, to: '/vouchers?view=all&status=REJECTED', dot: 'bg-red-500' },
    approve && n('SUBMITTED') > 0 && { label: `${n('SUBMITTED')} voucher${n('SUBMITTED') === 1 ? '' : 's'} waiting for your approval`, to: '/vouchers?view=all&status=SUBMITTED', dot: 'bg-amber-500' },
    write && n('APPROVED') > 0 && { label: `${n('APPROVED')} approved voucher${n('APPROVED') === 1 ? '' : 's'} to pay`, to: '/vouchers?view=all&status=APPROVED', dot: 'bg-[#3267D6]' },
  ].filter(Boolean) as { label: string; to: string; dot: string }[]

  const recentProjects = [...(projects.data ?? [])]
    .filter((p) => p.stats?.lastVoucherAt)
    .sort((a, b) => (b.stats!.lastVoucherAt! > a.stats!.lastVoucherAt! ? 1 : -1))
    .slice(0, 5)

  return (
    <>
      <PageHeader
        title={<>Welcome back, {user?.name.split(' ')[0]} <span role="img" aria-label="waving hand" className="wave-hand">👋</span></>}
        description="Here's an overview of your company's financial voucher activity."
        actions={write && <Button onClick={() => navigate('/vouchers/new')}><Plus /> Create new voucher</Button>}
      />

      {user?.role === 'VIEWER' && (
        <div className="mb-5 flex items-start gap-3 rounded-lg border border-primary/20 bg-accent px-4 py-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>You have read-only access. Ask an administrator for the Accountant or Approver role to create or approve vouchers.</span>
        </div>
      )}

      <StatStrip
        loading={isLoading}
        items={[
          { label: 'Total vouchers', value: total.toLocaleString(), hint: `${(data?.thisMonth.count ?? 0).toLocaleString()} dated this month`, to: '/vouchers?view=all' },
          { label: 'Drafts', value: n('DRAFT').toLocaleString(), hint: amt('DRAFT'), to: '/vouchers?view=all&status=DRAFT', tone: 'bg-slate-400' },
          { label: 'Awaiting approval', value: n('SUBMITTED').toLocaleString(), hint: amt('SUBMITTED'), to: '/vouchers?view=all&status=SUBMITTED', tone: 'bg-amber-500' },
          { label: 'Approved, not paid', value: n('APPROVED').toLocaleString(), hint: amt('APPROVED'), to: '/vouchers?view=all&status=APPROVED', tone: 'bg-[#3267D6]' },
          { label: 'Projects', value: (data?.projectCount ?? 0).toLocaleString(), hint: 'Organising your vouchers', to: '/projects' },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3 [&>*]:min-w-0">
        {/* Processing overview */}
        <Card className="gap-0 p-5 xl:col-span-2">
          <SectionTitle action={<span className="text-xs text-muted-foreground tabular-nums">{total.toLocaleString()} vouchers</span>}>Processing overview</SectionTitle>
          {isLoading ? <Skeleton className="h-2 w-full" /> : (
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label="Vouchers by status">
              {total > 0 && PIPELINE.map((p) => n(p.key) > 0 && <div key={p.key} className={p.bar} style={{ width: `${(n(p.key) / total) * 100}%` }} title={`${statusMeta[p.key].label}: ${n(p.key)}`} />)}
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
            {PIPELINE.map((p) => (
              <Link key={p.key} to={`/vouchers?view=all&status=${p.key}`} className="group min-w-0">
                <div className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground"><span className={cn('size-2 shrink-0 rounded-full', p.bar)} />{statusMeta[p.key].label}</div>
                <div className="mt-0.5 text-lg font-semibold tabular-nums group-hover:text-primary">{n(p.key).toLocaleString()}</div>
              </Link>
            ))}
          </div>
          <div className="mt-5 border-t pt-4">
            <div className="mb-2 text-xs font-medium text-muted-foreground">Needs attention</div>
            {attention.length === 0 ? (
              <p className="text-sm text-muted-foreground">{isLoading ? 'Loading…' : 'Nothing is waiting on you right now.'}</p>
            ) : (
              <ul className="grid gap-1">
                {attention.map((a) => (
                  <li key={a.to}>
                    <Link to={a.to} className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 -mx-2 text-sm hover:bg-[#FAFBFC]">
                      <span className={cn('size-1.5 rounded-full', a.dot)} />
                      <span className="flex-1">{a.label}</span>
                      <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        {/* Quick actions */}
        <Card className="gap-0 p-5">
          <SectionTitle>Quick actions</SectionTitle>
          <div className="grid gap-1.5">
            {[
              { label: 'Create a voucher', hint: 'Fill in a journal voucher by hand', icon: PenLine, to: '/vouchers/new', show: write },
              { label: 'Upload an Excel file', hint: 'Turn a spreadsheet into vouchers', icon: Upload, to: '/excel-to-voucher', show: true },
              { label: 'View all vouchers', hint: 'Search, filter and export', icon: ListChecks, to: '/vouchers?view=all', show: true },
              { label: 'Create a project', hint: 'Organise vouchers by project', icon: FolderPlus, to: '/projects?new=1', show: write },
            ].filter((a) => a.show).map((a) => (
              <Link key={a.label} to={a.to} className="group flex items-center gap-3 rounded-lg border border-transparent px-2.5 py-2 -mx-2.5 hover:border-border hover:bg-[#FAFBFC]">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-white text-primary"><a.icon className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{a.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{a.hint}</span>
                </span>
                <ArrowRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            ))}
          </div>
        </Card>

        {/* Recent vouchers */}
        <div className="xl:col-span-2">
          <SectionTitle action={<Button asChild variant="link" size="sm" className="h-auto px-0"><Link to="/vouchers?view=all">View all</Link></Button>}>Recent voucher activity</SectionTitle>
          <Card className="gap-0 py-0">
            {isLoading ? (
              <div className="space-y-2 p-4">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
            ) : !data?.recent.length ? (
              <EmptyState icon={<ReceiptText />} title="No vouchers yet" action={write && <Button asChild variant="outline" size="sm"><Link to="/excel-to-voucher"><Upload /> Upload your first Excel file</Link></Button>}>
                Create a voucher, or upload an Excel file to generate accounting vouchers.
              </EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Voucher</TableHead>
                    <TableHead className="hidden md:table-cell">Description</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="hidden text-right sm:table-cell">Credit</TableHead>
                    <TableHead className="pr-4">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recent.slice(0, 6).map((v) => (
                    <TableRow key={v.id} className="cursor-pointer" onClick={() => navigate(`/vouchers/${v.id}`)}>
                      <TableCell className="pl-4">
                        <Link to={`/vouchers/${v.id}`} className="font-medium text-primary hover:underline" onClick={(e) => e.stopPropagation()}>{voucherRef(v.number)}</Link>
                        <div className="text-xs text-muted-foreground tabular-nums">{dmy(v.date)}</div>
                      </TableCell>
                      <TableCell className="hidden max-w-0 w-full md:table-cell">
                        <div className="truncate">{v.invoiceDetails || v.companyName || '—'}</div>
                        <div className="truncate text-xs text-muted-foreground">{v.project.name}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{money(v.totals.debit)}<div className="text-[11px] text-muted-foreground">{v.currency}</div></TableCell>
                      <TableCell className="hidden text-right tabular-nums sm:table-cell">{money(v.totals.credit)}</TableCell>
                      <TableCell className="pr-4" onClick={(e) => e.stopPropagation()}><StatusMenu id={v.id} number={v.number} status={v.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>

        {/* Recent projects */}
        <div>
          <SectionTitle action={<Button asChild variant="link" size="sm" className="h-auto px-0"><Link to="/projects">All projects</Link></Button>}>Recent projects</SectionTitle>
          <Card className="gap-0 py-0">
            {projects.isLoading ? (
              <div className="space-y-2 p-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : recentProjects.length === 0 ? (
              <EmptyState icon={<FolderPlus />} title="No project activity yet">Create your first project to start organising financial transactions.</EmptyState>
            ) : (
              <ul className="divide-y">
                {recentProjects.map((p) => (
                  <li key={p.id}>
                    <Link to={`/projects/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-[#FAFBFC]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[p.code, `${p._count?.vouchers ?? 0} vouchers`].filter(Boolean).join(' · ')}</span>
                      </span>
                      <span className="max-w-36 truncate text-right text-xs font-medium tabular-nums">{amountsLine(p.stats?.amounts, (x) => Math.round(x).toLocaleString('en-US'))}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* Uploaded files */}
      <div className="mt-6">
        <SectionTitle action={(groups.data?.length ?? 0) > 4 && <Button asChild variant="link" size="sm" className="h-auto px-0"><Link to="/vouchers">See all {groups.data!.length}</Link></Button>}>Recent files</SectionTitle>
        {groups.isLoading ? (
          <div className="grid gap-3">{[0, 1].map((i) => <Skeleton key={i} className="h-[68px] rounded-xl" />)}</div>
        ) : !groups.data?.length ? (
          <Card className="gap-0 py-0">
            <EmptyState icon={<FileSpreadsheet />} title="No files yet">Upload your first Excel file to generate accounting vouchers.</EmptyState>
          </Card>
        ) : (
          <div className="grid gap-2.5">
            {groups.data.slice(0, 4).map((g) => (
              <FileCard
                key={g.id}
                icon={isManual(g) ? <PenLine className="size-5" /> : <FileSpreadsheet className="size-5" />}
                title={isManual(g) ? 'Vouchers made by hand' : g.fileName}
                subtitle={[amountsText(g.amounts), g.uploadedBy ? `uploaded ${dmy(g.createdAt)} by ${g.uploadedBy}` : null].filter(Boolean).join(' · ')}
                count={g.count}
                stage={groupStage(g.statuses, g.count)}
                onOpen={() => setOpenGroup(g)}
              />
            ))}
          </div>
        )}
      </div>
      <GroupDialog group={openGroup} onClose={() => setOpenGroup(null)} />
    </>
  )
}
