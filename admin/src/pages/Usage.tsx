import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { FEATURE_LABEL, ago, day, num, type Point, type Range } from '@/lib/founder'
import { BarChart, FounderHeader, LoadError, Panel, RangeSelect, RankBars, StatCard } from '@/components/founder/kit'

interface Usage {
  trackingSince: string | null
  totals: { uploads: number; uploadsOk: number; uploadsFailed: number; vouchers: number; pdf: number; zip: number; projects: number; activeUsers: number; signIns: number }
  features: { type: string; label: string; ok: number; failed: number }[]
  topCompanies: { id: string; name: string; events: number }[]
  quietCompanies: { id: string; name: string; last: string | null; createdAt: string }[]
  errors: { failedByCompany: { id: string; name: string; count: number }[]; serverErrorsByFeature: { feature: string; count: number }[] }
  charts: { uploadsOk: Point[]; uploadsFailed: Point[]; vouchers: Point[] }
}

export default function FounderUsage() {
  const [range, setRange] = useState<Range>('30d')
  const q = useQuery({ queryKey: ['founder', 'usage', range], queryFn: () => api<Usage>(`/founder/usage?range=${range}`) })
  const d = q.data
  const used = d?.features.filter((f) => f.ok + f.failed > 0) ?? []
  const least = [...(d?.features ?? [])].sort((a, b) => a.ok + a.failed - (b.ok + b.failed)).slice(0, 4)

  return (
    <div>
      <FounderHeader
        title="Usage analytics"
        description={<>Which features customers use and where they run into errors. Only the type of action, the company and the time are recorded{d?.trackingSince ? `, since ${day(d.trackingSince)}` : ''}.</>}
        actions={<RangeSelect value={range} onChange={setRange} />}
      />
      {q.error && <LoadError error={q.error} />}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Excel uploads" value={num(d?.totals.uploads)} loading={q.isLoading} lines={[['Imported', num(d?.totals.uploadsOk)], ['Failed', num(d?.totals.uploadsFailed)]]} />
        <StatCard label="Vouchers generated" value={num(d?.totals.vouchers)} loading={q.isLoading} lines={[['PDF downloads', num(d?.totals.pdf)], ['ZIP exports', num(d?.totals.zip)]]} />
        <StatCard label="Projects created" value={num(d?.totals.projects)} loading={q.isLoading} />
        <StatCard label="Active users" value={num(d?.totals.activeUsers)} loading={q.isLoading} lines={[['Sign-ins', num(d?.totals.signIns)]]} />
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Excel imports" description="Successful and failed uploads">
          {d && <BarChart series={[{ label: 'Imported', color: '#3267D6', data: d.charts.uploadsOk }, { label: 'Failed', color: '#D9534F', data: d.charts.uploadsFailed }]} empty="No uploads in this period" />}
        </Panel>
        <Panel title="Most-used features">
          {d && <RankBars items={used.map((f) => ({ key: f.type, label: f.label, value: f.ok + f.failed }))} empty="No feature use in this period" />}
        </Panel>
        <Panel title="Least-used features" description="Candidates to explain better or improve">
          <ul className="grid gap-2 text-[13px]">
            {least.map((f) => <li key={f.type} className="flex justify-between gap-2"><span className="text-[#3D4757]">{FEATURE_LABEL[f.type] ?? f.label}</span><span className="font-medium tabular-nums">{num(f.ok + f.failed)}</span></li>)}
          </ul>
        </Panel>
        <Panel title="Vouchers generated" className="xl:col-span-2">
          {d && <BarChart series={[{ label: 'Vouchers', color: '#142238', data: d.charts.vouchers }]} height={150} />}
        </Panel>
        <Panel title="Companies using Vouchify most" description="Actions recorded in this period">
          {d && <RankBars items={d.topCompanies.map((c) => ({ key: c.id, label: <Link to={`/companies/${c.id}`} className="hover:text-[#3267D6]">{c.name}</Link>, value: c.events }))} empty="No activity in this period" />}
        </Panel>
        <Panel title="Companies that have gone quiet" description="Active companies with no one signed in for 30 days" bodyClassName="p-0">
          {d && d.quietCompanies.length === 0 && <p className="px-5 py-6 text-sm text-[#8A93A3]">Every company has been active in the last 30 days.</p>}
          <ul>
            {d?.quietCompanies.map((c) => (
              <li key={c.id} className="border-t border-[#F0F1ED] first:border-t-0">
                <Link to={`/companies/${c.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px] hover:bg-[#FAFBF9]">
                  <span className="truncate font-medium text-[#142238]">{c.name}</span>
                  <span className="shrink-0 text-xs text-[#5F6B7E]">{c.last ? `Last seen ${ago(c.last)}` : 'Never active'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Where customers hit errors" description="Failed uploads by company">
          {d && <RankBars color="#D9534F" items={d.errors.failedByCompany.map((c) => ({ key: c.id, label: c.name, value: c.count }))} empty="No failed uploads in this period" />}
        </Panel>
        <Panel title="Server errors by feature" description="Unexpected errors in this period">
          {d && <RankBars color="#D9534F" items={d.errors.serverErrorsByFeature.map((e) => ({ key: e.feature, label: e.feature, value: e.count }))} empty="No server errors in this period" />}
        </Panel>
      </div>
    </div>
  )
}
