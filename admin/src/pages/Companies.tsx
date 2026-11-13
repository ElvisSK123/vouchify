import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Building2 } from 'lucide-react'
import { api } from '@/lib/api'
import { ago, day, num } from '@/lib/founder'
import SelectField from '@/components/SelectField'
import { AccountStatus, Badge, DataTable, EmptyState, FounderHeader, LoadError, Panel, SearchInput, subLabel, subTone } from '@/components/founder/kit'
import { useDebounced } from './Users'

export interface CompanyRow {
  id: string; name: string; tin: string | null; email: string | null; phone: string | null; country: string; active: boolean; createdAt: string
  vouchers: number; users: number; lastActive: string | null; plan: string; planStatus: string | null
}

export default function FounderCompanies() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const q = useDebounced(search)
  const params = new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}) })
  const list = useQuery({ queryKey: ['founder', 'companies', params.toString()], queryFn: () => api<CompanyRow[]>(`/founder/companies?${params}`), placeholderData: (p) => p })

  return (
    <div>
      <FounderHeader title="Companies" description="Every company registered on Vouchify. You see usage figures, not their vouchers or files." />
      {list.error && <LoadError error={list.error} />}
      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-2 border-b border-[#EEF0EC] p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or TIN" />
          <SelectField value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 sm:w-40" aria-label="Status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </SelectField>
          {list.data && <span className="text-xs text-[#5F6B7E] sm:ml-auto">{list.data.length} {list.data.length === 1 ? 'company' : 'companies'}</span>}
        </div>
        {list.data && list.data.length === 0 ? (
          <EmptyState icon={Building2} title="No companies match">Try another search or clear the filter.</EmptyState>
        ) : (
          <DataTable>
            <thead>
              <tr><th>Company</th><th>TIN</th><th>Country</th><th>Registered</th><th className="text-right">Users</th><th>Plan</th><th className="text-right">Vouchers</th><th>Last activity</th><th>Status</th></tr>
            </thead>
            <tbody>
              {list.isLoading && Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={9}><div className="h-5 animate-pulse rounded bg-[#F3F4F1]" /></td></tr>)}
              {list.data?.map((c) => (
                <tr key={c.id} className="cursor-pointer" onClick={() => navigate(`/companies/${c.id}`)}>
                  <td>
                    <Link to={`/companies/${c.id}`} className="font-medium text-[#142238] hover:text-[#3267D6]">{c.name}</Link>
                    <div className="text-xs text-[#5F6B7E]">{c.email ?? 'No email'}</div>
                  </td>
                  <td className="tabular-nums">{c.tin ?? '—'}</td>
                  <td>{c.country}</td>
                  <td className="whitespace-nowrap">{day(c.createdAt)}</td>
                  <td className="text-right tabular-nums">{num(c.users)}</td>
                  <td>{c.plan}{c.planStatus && c.planStatus !== 'ACTIVE' && <Badge tone={subTone[c.planStatus]} className="ml-1.5">{subLabel[c.planStatus]}</Badge>}</td>
                  <td className="text-right tabular-nums">{num(c.vouchers)}</td>
                  <td className="whitespace-nowrap">{ago(c.lastActive)}</td>
                  <td><AccountStatus active={c.active} /></td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>
    </div>
  )
}
