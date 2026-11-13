import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Eye, FolderKanban, MoreHorizontal, Pencil, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can, dmy } from '@/lib/format'
import type { Project } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState, PageHeader, StatStrip, amountsLine } from '@/components/common'
import ProjectDialog from '@/components/ProjectDialog'

const whole = (n: number) => Math.round(n).toLocaleString('en-US')

export function ProjectStatus({ active }: { active: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium', active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-zinc-200 bg-zinc-50 text-zinc-500')}>
      <span className={cn('size-1.5 rounded-full', active ? 'bg-emerald-500' : 'bg-zinc-400')} />{active ? 'Active' : 'Archived'}
    </span>
  )
}

export default function ProjectsPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState<Project | 'new' | null>(null)
  const [q, setQ] = useState('')
  const [show, setShow] = useState<'active' | 'archived' | 'all'>('active')
  const list = useQuery({ queryKey: ['projects'], queryFn: () => api<Project[]>('/projects') })
  const editable = can(user, 'write')

  // Dashboard "Create a project" links here with ?new=1
  useEffect(() => {
    if (params.get('new') && editable) { setEditing('new'); setParams(new URLSearchParams(), { replace: true }) }
  }, [params, editable, setParams])

  const archive = useMutation({
    mutationFn: (p: Project) => api(`/projects/${p.id}`, { method: 'PATCH', body: { active: !p.active } }),
    onSuccess: (_d, p) => { toast.success(p.active ? `${p.name} archived` : `${p.name} restored`); qc.invalidateQueries({ queryKey: ['projects'] }) },
    onError: (e: Error) => toast.error(e.message),
  })

  const all = list.data ?? []
  const active = all.filter((p) => p.active)
  const s = q.trim().toLowerCase()
  const rows = all
    .filter((p) => (show === 'all' ? true : show === 'active' ? p.active : !p.active))
    .filter((p) => !s || p.name.toLowerCase().includes(s) || (p.code ?? '').toLowerCase().includes(s))
  const totalVouchers = all.reduce((n, p) => n + (p._count?.vouchers ?? 0), 0)
  const awaiting = all.reduce((n, p) => n + (p.stats?.statuses.SUBMITTED ?? 0), 0)

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Projects' }]}
        title="Projects"
        description="Organise and monitor financial vouchers across your company's projects."
        actions={editable && <Button onClick={() => setEditing('new')}><Plus /> Create new project</Button>}
      />

      <StatStrip
        loading={list.isLoading}
        items={[
          { label: 'Total projects', value: all.length.toLocaleString() },
          { label: 'Active', value: active.length.toLocaleString(), tone: 'bg-emerald-500' },
          { label: 'Archived', value: (all.length - active.length).toLocaleString(), tone: 'bg-zinc-400' },
          { label: 'Project vouchers', value: totalVouchers.toLocaleString() },
          { label: 'Awaiting approval', value: awaiting.toLocaleString(), tone: 'bg-amber-500', to: '/vouchers?view=all&status=SUBMITTED' },
        ]}
      />

      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-3 border-b p-3 sm:flex-row sm:items-center">
          <div className="inline-flex shrink-0 rounded-lg border bg-[#F6F7F9] p-0.5 text-sm" role="tablist" aria-label="Show">
            {([['active', 'Active'], ['archived', 'Archived'], ['all', 'All']] as const).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={show === k} onClick={() => setShow(k)}
                className={cn('rounded-md px-3 py-1 font-medium text-muted-foreground', show === k && 'bg-white text-foreground shadow-[0_1px_2px_rgba(20,34,56,0.08)]')}>
                {label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search name or code" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        {list.isLoading ? (
          <div className="space-y-2 p-4">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : all.length === 0 ? (
          <EmptyState icon={<FolderKanban />} title="No projects yet" action={editable && <Button size="sm" onClick={() => setEditing('new')}><Plus /> Create project</Button>}>
            Create your first project to start organising financial transactions.
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState icon={<Search />} title="No projects match">Change the search or the filter.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Project</TableHead>
                <TableHead className="hidden lg:table-cell">Cash / bank account</TableHead>
                <TableHead className="text-right">Vouchers</TableHead>
                <TableHead className="hidden text-right md:table-cell">Total amount</TableHead>
                <TableHead className="hidden xl:table-cell">Awaiting approval</TableHead>
                <TableHead className="hidden sm:table-cell">Last voucher</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12 pr-4"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => navigate(`/projects/${p.id}`)}>
                  <TableCell className="pl-4">
                    <Link to={`/projects/${p.id}`} className="font-medium hover:text-primary" onClick={(e) => e.stopPropagation()}>{p.name}</Link>
                    <div className="text-xs text-muted-foreground">{p.code ?? 'No code'}</div>
                  </TableCell>
                  <TableCell className="hidden max-w-60 truncate text-muted-foreground lg:table-cell">{[p.cashAccountCode, p.cashAccountName].filter(Boolean).join(' · ') || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{(p._count?.vouchers ?? 0).toLocaleString()}</TableCell>
                  <TableCell className="hidden max-w-56 truncate text-right tabular-nums md:table-cell">{amountsLine(p.stats?.amounts, whole)}</TableCell>
                  <TableCell className="hidden tabular-nums xl:table-cell">{p.stats?.statuses.SUBMITTED ? <span className="text-amber-700">{p.stats.statuses.SUBMITTED}</span> : <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell">{p.stats?.lastVoucherAt ? dmy(p.stats.lastVoucherAt) : '—'}</TableCell>
                  <TableCell><ProjectStatus active={p.active} /></TableCell>
                  <TableCell className="pr-4" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem onSelect={() => navigate(`/projects/${p.id}`)}><Eye /> View project</DropdownMenuItem>
                        {editable && <DropdownMenuItem onSelect={() => setEditing(p)}><Pencil /> Edit project</DropdownMenuItem>}
                        {editable && (
                          <DropdownMenuItem onSelect={() => archive.mutate(p)}>
                            {p.active ? <><Archive /> Archive</> : <><ArchiveRestore /> Restore</>}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">Archived projects keep their vouchers but are hidden when creating new vouchers.</p>

      <ProjectDialog project={editing} onClose={() => setEditing(null)} />
    </>
  )
}
