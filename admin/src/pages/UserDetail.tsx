import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { CYCLES, FEATURE_LABEL, ROLE_LABEL, actionLabel, ago, dateTime, day, num, rwf, type AuditRow, type CompanyRole, type Subscription } from '@/lib/founder'
import { Button } from '@/components/ui/button'
import SelectField from '@/components/SelectField'
import ReasonDialog from '@/components/founder/ReasonDialog'
import { AccountStatus, Badge, DataTable, EmptyState, Facts, FounderHeader, LoadError, Panel, RankBars, subLabel, subTone } from '@/components/founder/kit'

interface Detail {
  user: {
    id: string; name: string; email: string; role: CompanyRole; active: boolean; emailNotifications: boolean; createdAt: string; lastActiveAt: string | null; isFounder: boolean
    company: { id: string; name: string; active: boolean; country: string; createdAt: string }
    _count: { vouchersCreated: number; uploads: number }
  }
  events: { id: string; type: string; ok: boolean; createdAt: string }[]
  usage: { type: string; count: number }[]
  history: AuditRow[]
  subscription: Subscription | null
}

export default function FounderUserDetail() {
  const { id = '' } = useParams()
  const { user: me } = useAuth()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['founder', 'user', id], queryFn: () => api<Detail>(`/founder/users/${id}`) })
  const [confirm, setConfirm] = useState<null | 'suspend' | 'reactivate'>(null)
  const [role, setRole] = useState<CompanyRole | null>(null)

  const update = useMutation({
    mutationFn: (body: { active?: boolean; role?: CompanyRole; reason?: string }) => api(`/founder/users/${id}`, { method: 'PATCH', body }),
    onSuccess: () => {
      toast.success('Account updated')
      setConfirm(null); setRole(null)
      qc.invalidateQueries({ queryKey: ['founder'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (q.error) return <LoadError error={q.error} />
  const d = q.data
  if (!d) return <div className="h-64 animate-pulse rounded-xl bg-[#EFF1EC]" />
  const u = d.user
  const self = u.id === me?.id

  return (
    <div>
      <FounderHeader
        crumbs={[{ label: 'Users', to: '/users' }, { label: u.name }]}
        title={<span className="flex flex-wrap items-center gap-2">{u.name} <AccountStatus active={u.active} />{u.isFounder && <Badge tone="navy">Founder</Badge>}</span>}
        description={u.email}
        actions={
          !self && !u.isFounder && (u.active
            ? <Button variant="outline" className="border-red-200 text-red-700 hover:bg-red-50" onClick={() => setConfirm('suspend')}>Suspend account</Button>
            : <Button onClick={() => setConfirm('reactivate')}>Reactivate account</Button>)
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Account" className="lg:col-span-2">
          <Facts items={[
            ['Name', u.name], ['Email', u.email],
            ['Company', <Link to={`/companies/${u.company.id}`} className="text-[#3267D6] hover:underline">{u.company.name}</Link>],
            ['Company status', <AccountStatus active={u.company.active} />],
            ['Role in company', ROLE_LABEL[u.role]], ['Registered', day(u.createdAt)],
            ['Last active', ago(u.lastActiveAt)], ['Email notifications', u.emailNotifications ? 'On' : 'Off'],
            ['Vouchers prepared', num(u._count.vouchersCreated)], ['Files uploaded (stored)', num(u._count.uploads)],
          ]} />
        </Panel>
        <div className="grid content-start gap-4">
          <Panel title="Role in company" description="Changes what this person can do inside their company">
            <div className="flex gap-2">
              <SelectField value={role ?? u.role} onChange={(e) => setRole(e.target.value as CompanyRole)} aria-label="Role" className="h-9">
                {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </SelectField>
              <Button disabled={!role || role === u.role || update.isPending} onClick={() => role && update.mutate({ role })}>Save</Button>
            </div>
          </Panel>
          <Panel title="Subscription">
            {d.subscription ? (
              <Facts items={[
                ['Plan', d.subscription.planName], ['Status', <Badge tone={subTone[d.subscription.status]}>{subLabel[d.subscription.status]}</Badge>],
                ['Amount', `${rwf(d.subscription.amount)} · ${CYCLES[d.subscription.billingCycle]}`], ['Renews', day(d.subscription.renewalDate)],
              ]} />
            ) : <p className="text-sm text-[#5F6B7E]">Free: the company has no subscription.</p>}
          </Panel>
        </div>
        <Panel title="Usage" description="Features this person has used since tracking began">
          <RankBars items={d.usage.sort((a, b) => b.count - a.count).map((x) => ({ key: x.type, label: FEATURE_LABEL[x.type] ?? x.type, value: x.count }))} empty="No feature use recorded yet" />
        </Panel>
        <Panel title="Recent activity" className="lg:col-span-2" bodyClassName="p-0">
          {d.events.length === 0 ? <EmptyState title="No activity recorded yet" /> : (
            <DataTable>
              <thead><tr><th>Activity</th><th>Result</th><th>When</th></tr></thead>
              <tbody>
                {d.events.map((e) => (
                  <tr key={e.id}><td>{FEATURE_LABEL[e.type] ?? e.type}</td><td>{e.ok ? <Badge tone="green">Done</Badge> : <Badge tone="red">Failed</Badge>}</td><td className="whitespace-nowrap">{dateTime(e.createdAt)}</td></tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </Panel>
        <Panel title="Account history" className="lg:col-span-3" bodyClassName="p-0">
          {d.history.length === 0 ? <EmptyState title="No account changes recorded" /> : (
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
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === 'suspend' ? `Suspend ${u.name}?` : `Reactivate ${u.name}?`}
        description={confirm === 'suspend' ? 'They are signed out at once and cannot sign in until you reactivate them. Their vouchers stay in the company.' : 'They will be able to sign in again.'}
        confirmLabel={confirm === 'suspend' ? 'Suspend account' : 'Reactivate'}
        destructive={confirm === 'suspend'}
        busy={update.isPending}
        onConfirm={(reason) => update.mutate({ active: confirm === 'reactivate', reason: reason || undefined })}
      />
    </div>
  )
}
