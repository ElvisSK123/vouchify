import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { statusMeta, type VoucherStatus } from '@/lib/vouchers'
import { CYCLES, FEATURE_LABEL, METHODS, ROLE_LABEL, actionLabel, ago, dateTime, day, num, rwf, type AuditRow, type CompanyRole, type Payment, type Point, type Subscription } from '@/lib/founder'
import { Button } from '@/components/ui/button'
import ReasonDialog from '@/components/founder/ReasonDialog'
import { PaymentDialog, SubscriptionDialog } from '@/components/founder/BillingDialogs'
import { AccountStatus, Badge, BarChart, DataTable, EmptyState, Facts, FounderHeader, LoadError, Panel, payLabel, payTone, subLabel, subTone } from '@/components/founder/kit'

interface Detail {
  company: { id: string; name: string; tin: string | null; address: string | null; phone: string | null; email: string | null; country: string; currency: string; active: boolean; createdAt: string }
  users: { id: string; name: string; email: string; role: CompanyRole; active: boolean; createdAt: string; lastActiveAt: string | null }[]
  uploads: number
  projects: number
  vouchersMonthly: Point[]
  vouchersByStatus: { status: VoucherStatus; count: number }[]
  usage: { type: string; ok: boolean; count: number }[]
  subscriptions: Subscription[]
  payments: Payment[]
  history: AuditRow[]
}

export default function FounderCompanyDetail() {
  const { id = '' } = useParams()
  const { user: me } = useAuth()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['founder', 'company', id], queryFn: () => api<Detail>(`/founder/companies/${id}`) })
  const [confirm, setConfirm] = useState(false)
  const [subOpen, setSubOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const toggle = useMutation({
    mutationFn: (body: { active: boolean; reason?: string }) => api(`/founder/companies/${id}`, { method: 'PATCH', body }),
    onSuccess: () => { toast.success('Company updated'); setConfirm(false); qc.invalidateQueries({ queryKey: ['founder'] }) },
    onError: (e: Error) => toast.error(e.message),
  })

  if (q.error) return <LoadError error={q.error} />
  const d = q.data
  if (!d) return <div className="h-64 animate-pulse rounded-xl bg-[#EFF1EC]" />
  const c = d.company
  const totalVouchers = d.vouchersByStatus.reduce((t, s) => t + s.count, 0)
  const own = c.id === me?.companyId
  const usage = new Map<string, { ok: number; failed: number }>()
  for (const u of d.usage) {
    const e = usage.get(u.type) ?? { ok: 0, failed: 0 }
    if (u.ok) e.ok += u.count; else e.failed += u.count
    usage.set(u.type, e)
  }

  return (
    <div>
      <FounderHeader
        crumbs={[{ label: 'Companies', to: '/companies' }, { label: c.name }]}
        title={<span className="flex flex-wrap items-center gap-2">{c.name} <AccountStatus active={c.active} /></span>}
        description={`Registered ${day(c.createdAt)} · ${c.country}`}
        actions={!own && (c.active
          ? <Button variant="outline" className="border-red-200 text-red-700 hover:bg-red-50" onClick={() => setConfirm(true)}>Suspend company</Button>
          : <Button onClick={() => setConfirm(true)}>Reactivate company</Button>)}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Company details" className="lg:col-span-2">
          <Facts items={[
            ['TIN', c.tin], ['Email', c.email], ['Phone', c.phone], ['Address', c.address], ['Country', c.country], ['Currency', c.currency],
            ['Team members', num(d.users.length)], ['Projects', num(d.projects)],
          ]} />
        </Panel>
        <Panel title="Voucher usage" description={`${num(totalVouchers)} vouchers · ${num(d.uploads)} stored files`}>
          <ul className="grid gap-1.5 text-[13px]">
            {d.vouchersByStatus.length === 0 && <li className="text-[#8A93A3]">No vouchers yet</li>}
            {d.vouchersByStatus.map((s) => (
              <li key={s.status} className="flex justify-between"><span className="text-[#5F6B7E]">{statusMeta[s.status].label}</span><span className="font-medium tabular-nums">{num(s.count)}</span></li>
            ))}
          </ul>
        </Panel>
        <Panel title="Vouchers per month" className="lg:col-span-2"><BarChart series={[{ label: 'Vouchers', color: '#3267D6', data: d.vouchersMonthly }]} height={140} empty="No vouchers in the last 6 months" /></Panel>
        <Panel title="Features used" description="Since tracking began">
          {usage.size === 0 ? <p className="text-sm text-[#8A93A3]">Nothing recorded yet</p> : (
            <ul className="grid gap-1.5 text-[13px]">
              {[...usage].sort((a, b) => b[1].ok - a[1].ok).map(([t, v]) => (
                <li key={t} className="flex justify-between gap-2"><span className="text-[#5F6B7E]">{FEATURE_LABEL[t] ?? t}</span><span className="font-medium tabular-nums">{num(v.ok)}{v.failed > 0 && <span className="ml-1 text-red-600">({v.failed} failed)</span>}</span></li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Users" className="lg:col-span-3" bodyClassName="p-0">
          <DataTable>
            <thead><tr><th>Name</th><th>Role</th><th>Joined</th><th>Last active</th><th>Status</th></tr></thead>
            <tbody>
              {d.users.map((u) => (
                <tr key={u.id}>
                  <td><Link to={`/users/${u.id}`} className="font-medium text-[#142238] hover:text-[#3267D6]">{u.name}</Link><div className="text-xs text-[#5F6B7E]">{u.email}</div></td>
                  <td>{ROLE_LABEL[u.role]}</td><td>{day(u.createdAt)}</td><td>{ago(u.lastActiveAt)}</td><td><AccountStatus active={u.active} /></td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </Panel>

        <Panel title="Subscriptions" className="lg:col-span-3" bodyClassName="p-0" actions={<Button size="sm" onClick={() => setSubOpen(true)}><Plus /> Start subscription</Button>}>
          {d.subscriptions.length === 0 ? <EmptyState title="Free: no subscription yet">Start one when the company signs up for a paid plan.</EmptyState> : (
            <DataTable>
              <thead><tr><th>Plan</th><th>Billing</th><th className="text-right">Amount</th><th>Started</th><th>Renews</th><th>Status</th></tr></thead>
              <tbody>
                {d.subscriptions.map((s) => (
                  <tr key={s.id}><td className="font-medium">{s.planName}</td><td>{CYCLES[s.billingCycle]}</td><td className="text-right tabular-nums">{rwf(s.amount)}</td><td>{day(s.startDate)}</td><td>{day(s.renewalDate)}</td><td><Badge tone={subTone[s.status]}>{subLabel[s.status]}</Badge></td></tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </Panel>

        <Panel title="Payments" className="lg:col-span-3" bodyClassName="p-0" actions={<Button size="sm" variant="outline" onClick={() => setPayOpen(true)}><Plus /> Record payment</Button>}>
          {d.payments.length === 0 ? <EmptyState title="No payments recorded" /> : (
            <DataTable>
              <thead><tr><th>Reference</th><th>Method</th><th className="text-right">Amount</th><th>Received</th><th>Status</th></tr></thead>
              <tbody>
                {d.payments.map((p) => (
                  <tr key={p.id}><td className="font-medium">{p.reference}</td><td>{METHODS[p.method]}</td><td className="text-right tabular-nums">{rwf(p.amount)}</td><td>{day(p.paidAt)}</td><td><Badge tone={payTone[p.status]}>{payLabel[p.status]}</Badge></td></tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </Panel>

        <Panel title="Account history" className="lg:col-span-3" bodyClassName="p-0">
          {d.history.length === 0 ? <EmptyState title="No history recorded yet" /> : (
            <DataTable>
              <thead><tr><th>Event</th><th>By</th><th>Details</th><th>When</th></tr></thead>
              <tbody>
                {d.history.map((h) => <tr key={h.id}><td className="font-medium">{actionLabel(h.action)}</td><td>{h.actorName ?? 'System'}</td><td className="max-w-md truncate">{h.details}</td><td className="whitespace-nowrap">{dateTime(h.createdAt)}</td></tr>)}
              </tbody>
            </DataTable>
          )}
        </Panel>
      </div>

      <ReasonDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={c.active ? `Suspend ${c.name}?` : `Reactivate ${c.name}?`}
        description={c.active ? 'Everyone in this company is signed out and cannot sign in until you reactivate it. No data is deleted.' : 'Its members will be able to sign in again.'}
        confirmLabel={c.active ? 'Suspend company' : 'Reactivate'}
        destructive={c.active}
        busy={toggle.isPending}
        onConfirm={(reason) => toggle.mutate({ active: !c.active, reason: reason || undefined })}
      />
      <SubscriptionDialog open={subOpen} onOpenChange={setSubOpen} companyId={c.id} />
      <PaymentDialog open={payOpen} onOpenChange={setPayOpen} companyId={c.id} />
    </div>
  )
}
