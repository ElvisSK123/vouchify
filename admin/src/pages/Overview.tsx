import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Building2, CircleAlert, CreditCard, FileSpreadsheet, Info, ReceiptText, Repeat, Users, Wallet, Activity } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { ago, num, rwf, short, type Overview, type Range } from '@/lib/founder'
import { BarChart, Badge, FounderHeader, LoadError, Panel, RangeSelect, RankBars, StatCard } from '@/components/founder/kit'
import { cn } from '@/lib/utils'

const BLUE = '#3267D6', NAVY = '#142238', GREEN = '#2F9E6E', RED = '#D9534F', SKY = '#9DB8EE'

export default function FounderOverview() {
  const { user } = useAuth()
  const [range, setRange] = useState<Range>('30d')
  const q = useQuery({ queryKey: ['founder', 'overview', range], queryFn: () => api<Overview>(`/founder/overview?range=${range}`) })
  const d = q.data
  const loading = q.isLoading
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div>
      <FounderHeader
        title="Welcome to Vouchify Admin"
        description={<>{today} · Hello {user?.name?.split(' ')[0]}, here is how the platform is doing.</>}
        actions={
          <>
            {d && (
              <Badge tone={d.status.ok ? 'green' : 'amber'} className="h-9 rounded-lg px-3 text-[12.5px]">
                <span className={cn('size-2 rounded-full', d.status.ok ? 'bg-emerald-500' : 'bg-amber-500')} />
                {d.status.ok ? 'All systems operational' : `${d.status.errors24h} error${d.status.errors24h === 1 ? '' : 's'} in the last 24 h`}
              </Badge>
            )}
            <RangeSelect value={range} onChange={setRange} />
          </>
        }
      />
      {q.error && <LoadError error={q.error} />}

      {d && d.alerts.length > 0 && (
        <div className="mb-6 grid gap-2">
          {d.alerts.map((a) => {
            const Icon = a.tone === 'red' ? CircleAlert : a.tone === 'amber' ? AlertTriangle : Info
            return (
              <Link key={a.text} to={a.to} className={cn(
                'flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] transition-colors',
                a.tone === 'red' && 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100/60',
                a.tone === 'amber' && 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100/60',
                a.tone === 'blue' && 'border-[#CFDCF6] bg-[#EEF3FC] text-[#1F4597] hover:bg-[#E3ECFB]',
              )}>
                <Icon className="size-4 shrink-0" /> {a.text}
              </Link>
            )
          })}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered users" icon={Users} to="/users" loading={loading} value={num(d?.users.total)} change={d?.users.growth}
          lines={[['New this month', num(d?.users.newThisMonth)], ['Active in period', num(d?.activity.activeUsers)]]} />
        <StatCard label="Companies" icon={Building2} to="/companies" loading={loading} value={num(d?.companies.total)}
          lines={[['Active', num(d?.companies.active)], ['Suspended', num(d?.companies.suspended)], ['New this month', num(d?.companies.newThisMonth)]]} />
        <StatCard label="Vouchers generated" icon={ReceiptText} loading={loading} value={num(d?.vouchers.total)}
          lines={[['Today', num(d?.vouchers.today)], ['This month', num(d?.vouchers.thisMonth)]]} />
        <StatCard label="Revenue received" icon={Wallet} to="/payments" loading={loading} value={rwf(d?.revenue.received)}
          lines={[['This month', rwf(d?.revenue.thisMonth)], ['This year', rwf(d?.revenue.thisYear)], ['Pending (not counted)', rwf(d?.revenue.pending)]]} />
        <StatCard label="Monthly recurring revenue (estimate)" icon={Repeat} to="/subscriptions" loading={loading} value={rwf(d?.mrr.current)} change={d?.mrr.change}
          lines={[['Last month', rwf(d?.mrr.previous)], ['Refunded (all time)', rwf(d?.revenue.refunded)]]} />
        <StatCard label="Active subscriptions" icon={CreditCard} to="/subscriptions" loading={loading}
          value={num(d ? d.subscriptions.byPlan.reduce((t, p) => t + p.count, 0) : undefined)}
          lines={[['Free (no subscription)', num(d?.subscriptions.free)], ['Trials', num(d?.subscriptions.trial)], ...(d?.subscriptions.byPlan ?? []).map((p) => [p.name, num(p.count)] as [string, string])]} />
        <StatCard label="Excel processing (period)" icon={FileSpreadsheet} to="/usage" loading={loading} value={num(d?.processing.uploads)}
          lines={[['Processed', num(d?.processing.ok)], ['Failed', num(d?.processing.failed)], ['Vouchers from stored files', num(d?.processing.vouchersFromUploads)]]} />
        <StatCard label="Platform activity (period)" icon={Activity} loading={loading} value={num(d?.activity.activeUsers)}
          lines={[['Active users', num(d?.activity.activeUsers)], ['New registrations', num(d?.activity.newUsers)], ['New companies', num(d?.activity.newCompanies)]]} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title={d?.unit === 'month' ? 'Revenue by month' : 'Daily revenue'} description="Payments confirmed as received, by the date the money arrived">
          {d ? <BarChart series={[{ label: 'Received', color: BLUE, data: d.charts.revenue }]} format={short} empty="No payments received in this period" /> : <div className="h-[200px] animate-pulse rounded-lg bg-[#F3F4F1]" />}
        </Panel>
        <Panel title="Revenue by plan" description="Received in this period">
          {d && <RankBars items={d.charts.revenueByPlan.map((p) => ({ label: p.name, value: p.v }))} format={rwf} empty="No payments received in this period" />}
        </Panel>
        <Panel className="xl:col-span-3" title="Monthly revenue, last 12 months" description="Received payments only; pending, failed and refunded payments are left out">
          {d && <BarChart series={[{ label: 'Received', color: NAVY, data: d.charts.revenueMonthly }]} format={short} height={150} empty="No payments recorded yet" />}
        </Panel>
        <Panel title="New user registrations">
          {d && <BarChart series={[{ label: 'Users', color: BLUE, data: d.charts.registrations }]} height={150} />}
        </Panel>
        <Panel title="Company registrations">
          {d && <BarChart series={[{ label: 'Companies', color: NAVY, data: d.charts.companies }]} height={150} />}
        </Panel>
        <Panel title="Vouchers generated">
          {d && <BarChart series={[{ label: 'Vouchers', color: SKY, data: d.charts.vouchers }]} height={150} />}
        </Panel>
        <Panel className="xl:col-span-2" title="Subscriptions started and cancelled" description="Plan changes count as a new start; replaced plans are not cancellations">
          {d && <BarChart series={[{ label: 'Started', color: GREEN, data: d.charts.subsNew }, { label: 'Cancelled', color: RED, data: d.charts.subsEnded }]} height={150} empty="No subscription changes in this period" />}
        </Panel>
        <Panel title="Recently active companies" bodyClassName="p-0">
          {d && d.activity.recentCompanies.length === 0 && <p className="px-5 py-6 text-sm text-[#8A93A3]">No activity recorded yet.</p>}
          <ul>
            {d?.activity.recentCompanies.map((c) => (
              <li key={c.id} className="border-t border-[#F0F1ED] first:border-t-0">
                <Link to={`/companies/${c.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px] hover:bg-[#FAFBF9]">
                  <span className="truncate font-medium text-[#142238]">{c.name}</span>
                  <span className="shrink-0 text-xs text-[#5F6B7E]">{ago(c.last)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {d && (
        <p className="mt-4 text-xs text-[#8A93A3]">
          MRR is an estimate from active subscriptions (yearly plans divided by 12, trials excluded). Revenue counts only payments you confirmed as received. "New" means there was nothing last month to compare with.
        </p>
      )}
    </div>
  )
}
