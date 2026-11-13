import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CreditCard, Pencil, Plus } from 'lucide-react'
import { api } from '@/lib/api'
import { CYCLES, day, num, rwf, type Plan, type SubStatus, type Subscription } from '@/lib/founder'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import SelectField from '@/components/SelectField'
import { SubscriptionDialog } from '@/components/founder/BillingDialogs'
import { Badge, DataTable, EmptyState, FounderHeader, LoadError, Panel, StatCard, payLabel, payTone, subLabel, subTone } from '@/components/founder/kit'
import { cn } from '@/lib/utils'

type Stats = { total: number; active: number; trial: number; expired: number; cancelled: number; overdue: number; free: number }

export default function FounderSubscriptions() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'plans' ? 'plans' : 'subscriptions'
  return (
    <div>
      <FounderHeader title="Subscriptions & plans" description="Who pays for which plan, and the plans you offer." />
      <div className="mb-5 inline-flex rounded-lg border border-[#E2E5DF] bg-white p-0.5 text-sm">
        {(['subscriptions', 'plans'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setParams(t === 'plans' ? { tab: 'plans' } : {})}
            className={cn('rounded-md px-3.5 py-1.5 font-medium capitalize', tab === t ? 'bg-[#142238] text-white' : 'text-[#5F6B7E] hover:text-[#142238]')}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'plans' ? <Plans /> : <SubscriptionList />}
    </div>
  )
}

function SubscriptionList() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const q = useQuery({ queryKey: ['founder', 'subscriptions'], queryFn: () => api<{ rows: Subscription[]; stats: Stats }>('/founder/subscriptions') })
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SubStatus }) => api(`/founder/subscriptions/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => { toast.success('Subscription updated'); qc.invalidateQueries({ queryKey: ['founder'] }) },
    onError: (e: Error) => toast.error(e.message),
  })
  const s = q.data?.stats
  const rows = (q.data?.rows ?? []).filter((r) => !filter || (filter === 'OVERDUE' ? r.overdue : r.status === filter))

  return (
    <>
      {q.error && <LoadError error={q.error} />}
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {([['Total', s?.total], ['Active', s?.active], ['Free accounts', s?.free], ['Trials', s?.trial], ['Overdue', s?.overdue], ['Ended', s?.expired], ['Cancelled', s?.cancelled]] as const).map(([k, v]) => (
          <StatCard key={k} label={k} value={num(v)} loading={q.isLoading} />
        ))}
      </div>
      <Panel
        bodyClassName="p-0"
        title="All subscriptions"
        actions={
          <div className="flex gap-2">
            <SelectField value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8 w-36" aria-label="Filter">
              <option value="">All</option><option value="ACTIVE">Active</option><option value="TRIAL">Trial</option><option value="OVERDUE">Overdue</option>
              <option value="CANCELLED">Cancelled</option><option value="EXPIRED">Ended</option>
            </SelectField>
            <Button size="sm" onClick={() => setOpen(true)}><Plus /> Start subscription</Button>
          </div>
        }
      >
        {q.data && rows.length === 0 ? (
          <EmptyState icon={CreditCard} title={q.data.rows.length ? 'No subscriptions match' : 'No subscriptions yet'} action={!q.data.rows.length && <Button onClick={() => setOpen(true)}><Plus /> Start the first subscription</Button>}>
            {!q.data.rows.length && 'When a company signs up for a paid plan, start its subscription here. Every company without one counts as Free.'}
          </EmptyState>
        ) : (
          <DataTable>
            <thead><tr><th>Company</th><th>Plan</th><th>Billing</th><th>Started</th><th>Renews</th><th className="text-right">Amount</th><th>Last payment</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-medium">{r.companyId ? <Link to={`/companies/${r.companyId}`} className="hover:text-[#3267D6]">{r.companyName}</Link> : <span>{r.companyName} <span className="text-xs text-[#8A93A3]">(deleted)</span></span>}</td>
                  <td>{r.planName}</td>
                  <td>{CYCLES[r.billingCycle]}</td>
                  <td className="whitespace-nowrap">{day(r.startDate)}</td>
                  <td className={cn('whitespace-nowrap', r.overdue && 'font-medium text-amber-700')}>{day(r.renewalDate)}</td>
                  <td className="text-right tabular-nums">{rwf(r.amount)}</td>
                  <td>{r.lastPayment ? <Badge tone={payTone[r.lastPayment]}>{payLabel[r.lastPayment]}</Badge> : <span className="text-xs text-[#8A93A3]">None</span>}</td>
                  <td>
                    {r.status === 'EXPIRED' || r.status === 'CANCELLED' ? <Badge tone={subTone[r.status]}>{subLabel[r.status]}</Badge> : (
                      <SelectField value={r.status} onChange={(e) => update.mutate({ id: r.id, status: e.target.value as SubStatus })} className="h-8 w-32" aria-label="Subscription status">
                        <option value="TRIAL">Trial</option><option value="ACTIVE">Active</option><option value="PAST_DUE">Overdue</option>
                        <option value="CANCELLED">Cancel</option><option value="EXPIRED">End</option>
                      </SelectField>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>
      <SubscriptionDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

function Plans() {
  const q = useQuery({ queryKey: ['founder', 'plans'], queryFn: () => api<Plan[]>('/founder/plans') })
  const [editing, setEditing] = useState<Plan | 'new' | null>(null)
  return (
    <>
      {q.error && <LoadError error={q.error} />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-[#5F6B7E]">Changing a plan&apos;s price only applies to subscriptions you start afterwards. Existing subscriptions keep the amount they were started with. Limits are recorded here; the app does not block anyone at the limit yet.</p>
        <Button onClick={() => setEditing('new')}><Plus /> New plan</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {q.data?.map((p) => (
          <div key={p.id} className={cn('flex flex-col rounded-xl border bg-white p-5', p.active ? 'border-[#E6E8E3]' : 'border-dashed border-[#D5D9D2] opacity-75')}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[#142238]">{p.name}</h3>
                <p className="mt-0.5 text-xs text-[#5F6B7E]">{p.description}</p>
              </div>
              {p.active ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Inactive</Badge>}
            </div>
            <div className="mt-4 text-xl font-semibold tracking-tight text-[#142238] tabular-nums">{p.monthlyPrice == null ? 'Custom price' : `${num(p.monthlyPrice)} RWF`}<span className="text-sm font-normal text-[#5F6B7E]">{p.monthlyPrice != null && ' / month'}</span></div>
            <div className="text-xs text-[#5F6B7E]">{p.annualPrice == null ? 'Yearly: custom' : `Yearly: ${num(p.annualPrice)} RWF`}</div>
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-[#F0F1ED] pt-3 text-xs">
              <div><dt className="text-[#5F6B7E]">Users</dt><dd className="font-medium">{p.userLimit ?? 'Unlimited'}</dd></div>
              <div><dt className="text-[#5F6B7E]">Vouchers / mo</dt><dd className="font-medium">{p.voucherLimit == null ? 'Unlimited' : num(p.voucherLimit)}</dd></div>
              <div><dt className="text-[#5F6B7E]">Subscribers</dt><dd className="font-medium">{num(p.subscribers ?? 0)}</dd></div>
            </dl>
            <ul className="mt-3 grid gap-1 text-[12.5px] text-[#3D4757]">{p.features.slice(0, 5).map((f) => <li key={f}>· {f}</li>)}{p.features.length > 5 && <li className="text-[#8A93A3]">+ {p.features.length - 5} more</li>}</ul>
            <Button variant="outline" size="sm" className="mt-4 self-start" onClick={() => setEditing(p)}><Pencil /> Edit plan</Button>
          </div>
        ))}
      </div>
      {editing && <PlanDialog plan={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid gap-1.5 text-sm"><span className="font-medium">{label}</span>{children}</label>
}

function PlanDialog({ plan, onClose }: { plan: Plan | null; onClose: () => void }) {
  const qc = useQueryClient()
  const toText = (n: number | null | undefined) => (n == null ? '' : String(n))
  const [f, setF] = useState({
    name: plan?.name ?? '', description: plan?.description ?? '', monthlyPrice: toText(plan?.monthlyPrice), annualPrice: toText(plan?.annualPrice),
    voucherLimit: toText(plan?.voucherLimit), userLimit: toText(plan?.userLimit), features: (plan?.features ?? []).join('\n'), active: plan?.active ?? true,
  })
  const toNum = (s: string) => { const v = s.replace(/[^\d]/g, ''); return v === '' ? null : Number(v) }
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: f.name.trim(), description: f.description.trim() || null, monthlyPrice: toNum(f.monthlyPrice), annualPrice: toNum(f.annualPrice),
        voucherLimit: toNum(f.voucherLimit), userLimit: toNum(f.userLimit), features: f.features.split('\n').map((x) => x.trim()).filter(Boolean), active: f.active,
      }
      return plan ? api(`/founder/plans/${plan.id}`, { method: 'PATCH', body }) : api('/founder/plans', { body })
    },
    onSuccess: () => { toast.success(plan ? 'Plan updated' : 'Plan created'); qc.invalidateQueries({ queryKey: ['founder'] }); onClose() },
    onError: (e: Error) => toast.error(e.message),
  })
  const input = 'h-9 w-full rounded-lg border border-input bg-white px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20'
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{plan ? `Edit ${plan.name}` : 'New plan'}</DialogTitle>
          <DialogDescription>Leave a price empty for a custom price, and a limit empty for unlimited.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <L label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} /></L>
          <L label="Description"><input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className={input} /></L>
          <div className="grid gap-3 sm:grid-cols-2">
            <L label="Monthly price (RWF)"><input inputMode="numeric" value={f.monthlyPrice} onChange={(e) => setF({ ...f, monthlyPrice: e.target.value })} className={input} /></L>
            <L label="Yearly price (RWF)"><input inputMode="numeric" value={f.annualPrice} onChange={(e) => setF({ ...f, annualPrice: e.target.value })} className={input} /></L>
            <L label="Vouchers per month"><input inputMode="numeric" value={f.voucherLimit} onChange={(e) => setF({ ...f, voucherLimit: e.target.value })} className={input} placeholder="Unlimited" /></L>
            <L label="Team members"><input inputMode="numeric" value={f.userLimit} onChange={(e) => setF({ ...f, userLimit: e.target.value })} className={input} placeholder="Unlimited" /></L>
          </div>
          <L label="Features (one per line)"><textarea value={f.features} onChange={(e) => setF({ ...f, features: e.target.value })} rows={5} className="rounded-lg border border-input px-3 py-2 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20" /></L>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="size-4 accent-[#3267D6]" /> Active (can be chosen for new subscriptions)</label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={f.name.trim().length < 2 || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save plan'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
