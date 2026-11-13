import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Users as UsersIcon } from 'lucide-react'
import { api } from '@/lib/api'
import { ROLE_LABEL, ago, day, num, type FounderUserRow } from '@/lib/founder'
import SelectField from '@/components/SelectField'
import { AccountStatus, Badge, DataTable, EmptyState, FounderHeader, LoadError, Pager, Panel, SearchInput } from '@/components/founder/kit'

/** Waits until typing pauses before searching. */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

export default function FounderUsers() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search)
  useEffect(() => setPage(1), [q, status, role])
  const params = new URLSearchParams({ page: String(page), ...(q ? { q } : {}), ...(status ? { status } : {}), ...(role ? { role } : {}) })
  const list = useQuery({
    queryKey: ['founder', 'users', params.toString()],
    queryFn: () => api<{ total: number; page: number; pageSize: number; rows: FounderUserRow[] }>(`/founder/users?${params}`),
    placeholderData: (prev) => prev,
  })

  return (
    <div>
      <FounderHeader title="Users" description="Everyone with a Vouchify account, across all companies. Passwords and sign-in secrets are never shown." />
      {list.error && <LoadError error={list.error} />}
      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-2 border-b border-[#EEF0EC] p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or company" />
          <SelectField value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 sm:w-40" aria-label="Status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </SelectField>
          <SelectField value={role} onChange={(e) => setRole(e.target.value)} className="h-9 sm:w-44" aria-label="Role">
            <option value="">All roles</option>
            {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </SelectField>
        </div>
        {list.data && list.data.rows.length === 0 ? (
          <EmptyState icon={UsersIcon} title="No users match">Try another search or clear the filters.</EmptyState>
        ) : (
          <DataTable>
            <thead>
              <tr><th>User</th><th>Company</th><th>Role</th><th>Registered</th><th>Last active</th><th>Plan</th><th>Status</th><th className="text-right">Vouchers</th><th /></tr>
            </thead>
            <tbody>
              {list.isLoading && Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={9}><div className="h-5 animate-pulse rounded bg-[#F3F4F1]" /></td></tr>)}
              {list.data?.rows.map((u) => (
                <tr key={u.id} className="cursor-pointer" onClick={() => navigate(`/users/${u.id}`)}>
                  <td>
                    <div className="flex items-center gap-2 font-medium text-[#142238]">{u.name}{u.isFounder && <Badge tone="navy">Founder</Badge>}</div>
                    <div className="text-xs text-[#5F6B7E]">{u.email}</div>
                  </td>
                  <td><Link to={`/companies/${u.company.id}`} onClick={(e) => e.stopPropagation()} className="hover:text-[#3267D6] hover:underline">{u.company.name}</Link></td>
                  <td>{ROLE_LABEL[u.role]}</td>
                  <td className="whitespace-nowrap">{day(u.createdAt)}</td>
                  <td className="whitespace-nowrap">{ago(u.lastActiveAt)}</td>
                  <td>{u.plan}</td>
                  <td><AccountStatus active={u.active && u.company.active} /></td>
                  <td className="text-right tabular-nums">{num(u.vouchers)}</td>
                  <td className="text-right"><Link to={`/users/${u.id}`} onClick={(e) => e.stopPropagation()} className="text-xs font-medium text-[#3267D6] hover:underline">View</Link></td>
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
