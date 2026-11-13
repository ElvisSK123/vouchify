import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import { api } from '@/lib/api'
import { actionLabel, dateTime, type AuditRow } from '@/lib/founder'
import SelectField from '@/components/SelectField'
import { Badge, DataTable, EmptyState, FounderHeader, LoadError, Pager, Panel, SearchInput, type Tone } from '@/components/founder/kit'
import { useDebounced } from './Users'

const GROUPS = [
  { value: '', label: 'All activity' },
  { value: 'company.', label: 'Companies' },
  { value: 'user.', label: 'Users' },
  { value: 'subscription.', label: 'Subscriptions' },
  { value: 'payment', label: 'Payments' },
  { value: 'plan.', label: 'Plans' },
  { value: 'error.', label: 'System errors' },
]

const toneOf = (a: string): Tone => (a.includes('suspended') || a.includes('deleted') || a.includes('removed') ? 'red' : a.startsWith('payment') ? 'green' : a.startsWith('subscription') || a.startsWith('plan') ? 'blue' : 'gray')

export default function FounderAudit() {
  const [search, setSearch] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search)
  useEffect(() => setPage(1), [q, action])
  const params = new URLSearchParams({ page: String(page), ...(q ? { q } : {}), ...(action ? { action } : {}) })
  const list = useQuery({ queryKey: ['founder', 'audit', params.toString()], queryFn: () => api<{ total: number; page: number; pageSize: number; rows: AuditRow[] }>(`/founder/audit?${params}`), placeholderData: (p) => p })

  return (
    <div>
      <FounderHeader title="Audit logs" description="A permanent record of important platform activity. Entries cannot be edited or deleted from the app." />
      {list.error && <LoadError error={list.error} />}
      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-2 border-b border-[#EEF0EC] p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search person, company or details" />
          <SelectField value={action} onChange={(e) => setAction(e.target.value)} className="h-9 sm:w-48" aria-label="Activity type">
            {GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </SelectField>
        </div>
        {list.data && list.data.rows.length === 0 ? (
          <EmptyState icon={ScrollText} title="No activity recorded">New sign-ups, suspensions, plan and payment changes will appear here.</EmptyState>
        ) : (
          <DataTable>
            <thead><tr><th>Activity</th><th>Done by</th><th>Company or account</th><th>Details</th><th>Date and time</th></tr></thead>
            <tbody>
              {list.data?.rows.map((r) => (
                <tr key={r.id}>
                  <td><Badge tone={toneOf(r.action)}>{actionLabel(r.action)}</Badge></td>
                  <td>{r.actorName ?? 'System'}</td>
                  <td>
                    {r.companyId && r.companyName ? <Link to={`/companies/${r.companyId}`} className="hover:text-[#3267D6]">{r.companyName}</Link> : r.companyName ?? '—'}
                    {r.targetName && r.targetName !== r.companyName && <div className="text-xs text-[#5F6B7E]">{r.targetName}</div>}
                  </td>
                  <td className="max-w-md"><div className="truncate" title={r.details ?? ''}>{r.details ?? '—'}</div></td>
                  <td className="whitespace-nowrap">{dateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        {list.data && <Pager page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} />}
      </Panel>
    </div>
  )
}
