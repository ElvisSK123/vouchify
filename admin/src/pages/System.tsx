import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { RefreshCw } from 'lucide-react'
import { api } from '@/lib/api'
import { FEATURE_LABEL, dateTime, num } from '@/lib/founder'
import { Button } from '@/components/ui/button'
import { Badge, DataTable, EmptyState, FounderHeader, LoadError, Panel } from '@/components/founder/kit'
import { cn } from '@/lib/utils'

interface SystemInfo {
  checkedAt: string
  api: { ok: boolean; startedAt: string; uptimeSeconds: number; sample: number; p50: number | null; p95: number | null; requests: number; serverErrors: number }
  backend: { node: string; memoryMb: number; platform: string; environment: string }
  database: { ok: boolean; latencyMs: number | null; sizeBytes: number | null; error?: string }
  storage: { ok: boolean; files: number; bytes: number; where: string }
  processing: { ok: boolean; failedRecent: number }
  email: { configured: boolean }
  errors: { id: string; type: string; message: string; feature: string | null; path: string | null; severity: string; resolved: boolean; resolvedAt: string | null; createdAt: string }[]
  failedJobs: { id: string; type: string; createdAt: string; company: { id: string; name: string } | null }[]
}

const mb = (b: number | null) => (b == null ? '—' : b > 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1048576).toFixed(1)} MB`)
const uptime = (s: number) => { const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min` }

function Check({ name, state, detail }: { name: string; state: 'ok' | 'warn' | 'down' | 'na'; detail: React.ReactNode }) {
  const tone = { ok: 'bg-emerald-500', warn: 'bg-amber-500', down: 'bg-red-500', na: 'bg-[#C3C9D2]' }[state]
  const label = { ok: 'Operational', warn: 'Needs attention', down: 'Down', na: 'Not available' }[state]
  return (
    <div className="rounded-xl border border-[#E6E8E3] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[#142238]">{name}</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-[#5F6B7E]"><span className={cn('size-2 rounded-full', tone)} />{label}</span>
      </div>
      <div className="mt-2 text-xs leading-relaxed text-[#5F6B7E]">{detail}</div>
    </div>
  )
}

export default function FounderSystem() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['founder', 'system'], queryFn: () => api<SystemInfo>('/founder/system'), refetchInterval: 60_000 })
  const resolve = useMutation({
    mutationFn: ({ id, resolved }: { id: string; resolved: boolean }) => api(`/founder/system/errors/${id}`, { method: 'PATCH', body: { resolved } }),
    onSuccess: () => { toast.success('Error updated'); qc.invalidateQueries({ queryKey: ['founder'] }) },
    onError: (e: Error) => toast.error(e.message),
  })
  const d = q.data

  return (
    <div>
      <FounderHeader
        title="System monitoring"
        description={d ? `Live checks from the server, last run ${dateTime(d.checkedAt)}. Response times count since the last restart.` : 'Live checks from the server.'}
        actions={<Button variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}><RefreshCw className={cn(q.isFetching && 'animate-spin')} /> Check now</Button>}
      />
      {q.error && <LoadError error={q.error} />}
      {d && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Check name="API" state="ok" detail={<>Responding. Median {d.api.p50 ?? '—'} ms, slowest 5% over {d.api.p95 ?? '—'} ms ({num(d.api.sample)} recent requests).</>} />
          <Check name="Backend server" state="ok" detail={<>Running for {uptime(d.api.uptimeSeconds)} · Node {d.backend.node} · {d.backend.memoryMb} MB memory · {d.backend.environment}</>} />
          <Check name="Database" state={d.database.ok ? 'ok' : 'down'} detail={d.database.ok ? <>Connected in {d.database.latencyMs} ms · size {mb(d.database.sizeBytes)}</> : d.database.error} />
          <Check name="File storage" state={d.storage.ok ? 'ok' : 'down'} detail={<>{num(d.storage.files)} files, {mb(d.storage.bytes)}. {d.storage.where}.</>} />
          <Check name="Excel processing" state={d.processing.ok ? 'ok' : 'warn'} detail={<>Runs inside the API. {d.processing.failedRecent ? `${d.processing.failedRecent} recent failed uploads below.` : 'No failed uploads recorded.'}</>} />
          <Check name="Background jobs" state="na" detail="Vouchify has no background job queue: emails and files are handled while the request runs." />
          <Check name="Email sending" state={d.email.configured ? 'ok' : 'na'} detail={d.email.configured ? 'Resend is configured.' : 'Not set up: add RESEND_API_KEY on Render.'} />
          <Check name="Uptime history" state="na" detail={<>No external uptime monitor is connected yet, so uptime over time is not measured. Server errors since the last restart: {num(d.api.serverErrors)}.</>} />
        </div>
      )}

      <Panel className="mt-6" title="Error log" description="Unexpected server errors (500). Resolve them once fixed." bodyClassName="p-0">
        {d && d.errors.length === 0 ? <EmptyState title="No server errors recorded">Errors appear here as soon as one happens.</EmptyState> : (
          <DataTable>
            <thead><tr><th>Error</th><th>Description</th><th>Feature</th><th>Severity</th><th>When</th><th>Status</th></tr></thead>
            <tbody>
              {d?.errors.map((e) => (
                <tr key={e.id}>
                  <td className="font-medium">{e.type}</td>
                  <td className="max-w-sm"><div className="truncate" title={e.message}>{e.message}</div><div className="truncate font-mono text-[11px] text-[#8A93A3]">{e.path}</div></td>
                  <td>{e.feature ?? '—'}</td>
                  <td><Badge tone={e.severity === 'high' ? 'red' : 'amber'}>{e.severity === 'high' ? 'High' : 'Medium'}</Badge></td>
                  <td className="whitespace-nowrap">{dateTime(e.createdAt)}</td>
                  <td>
                    <button type="button" onClick={() => resolve.mutate({ id: e.id, resolved: !e.resolved })} className="text-left" title={e.resolved ? 'Mark as open again' : 'Mark as resolved'}>
                      {e.resolved ? <Badge tone="green">Resolved</Badge> : <Badge tone="amber">Open · resolve</Badge>}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>

      <Panel className="mt-4" title="Failed processing" description="Uploads that could not be read" bodyClassName="p-0">
        {d && d.failedJobs.length === 0 ? <EmptyState title="No failed processing jobs" /> : (
          <DataTable>
            <thead><tr><th>Job</th><th>Company</th><th>When</th></tr></thead>
            <tbody>
              {d?.failedJobs.map((j) => (
                <tr key={j.id}><td>{FEATURE_LABEL[j.type] ?? j.type}</td><td>{j.company ? <Link to={`/companies/${j.company.id}`} className="hover:text-[#3267D6]">{j.company.name}</Link> : '—'}</td><td>{dateTime(j.createdAt)}</td></tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>
    </div>
  )
}
