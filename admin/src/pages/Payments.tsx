import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Download, Plus, Wallet } from 'lucide-react'
import { api, download } from '@/lib/api'
import { METHODS, day, num, rwf, type PayStatus, type Payment } from '@/lib/founder'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import SelectField from '@/components/SelectField'
import DateInput from '@/components/DateInput'
import { PaymentDialog } from '@/components/founder/BillingDialogs'
import { Badge, DataTable, EmptyState, Facts, FounderHeader, LoadError, Panel, SearchInput, StatCard, payLabel, payTone } from '@/components/founder/kit'
import { useDebounced } from './Users'

type Stats = { received: number; receivedMonth: number; receivedYear: number; count: number; pending: number; pendingCount: number; failed: number; failedCount: number; refunded: number; refundedCount: number }

export default function FounderPayments() {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Payment | null>(null)
  const q = useDebounced(search)
  const params = new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}) })
  const list = useQuery({ queryKey: ['founder', 'payments', params.toString()], queryFn: () => api<{ rows: Payment[]; stats: Stats }>(`/founder/payments?${params}`), placeholderData: (p) => p })
  const s = list.data?.stats

  return (
    <div>
      <FounderHeader
        title="Payments & revenue"
        description="Revenue counts only payments marked as received after you confirmed them. No payment provider is connected yet, so payments are recorded by hand."
        actions={
          <>
            <Button variant="outline" onClick={() => download('/founder/payments?format=csv', {}, 'vouchify-payments.csv').catch((e: Error) => toast.error(e.message))}><Download /> Export CSV</Button>
            <Button onClick={() => setOpen(true)}><Plus /> Record payment</Button>
          </>
        }
      />
      {list.error && <LoadError error={list.error} />}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total revenue received" value={rwf(s?.received)} loading={list.isLoading} lines={[['This month', rwf(s?.receivedMonth)], ['This year', rwf(s?.receivedYear)]]} />
        <StatCard label="Pending payments" value={rwf(s?.pending)} loading={list.isLoading} lines={[['Payments waiting', num(s?.pendingCount)], ['Counted as revenue', 'No']]} />
        <StatCard label="Failed and refunded" value={num(s ? s.failedCount + s.refundedCount : undefined)} loading={list.isLoading} lines={[['Failed', `${num(s?.failedCount)} · ${rwf(s?.failed)}`], ['Refunded', `${num(s?.refundedCount)} · ${rwf(s?.refunded)}`]]} />
        <StatCard label="Transactions recorded" value={num(s?.count)} loading={list.isLoading} lines={[['Methods', 'Bank, MTN MoMo, Airtel, card, cash']]} />
      </div>
      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-2 border-b border-[#EEF0EC] p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search company or reference" />
          <SelectField value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 sm:w-44" aria-label="Payment status">
            <option value="">All statuses</option><option value="PAID">Received</option><option value="PENDING">Pending</option><option value="FAILED">Failed</option><option value="REFUNDED">Refunded</option>
          </SelectField>
        </div>
        {list.data && list.data.rows.length === 0 ? (
          <EmptyState icon={Wallet} title={status || q ? 'No payments match' : 'No payments recorded yet'} action={!status && !q && <Button onClick={() => setOpen(true)}><Plus /> Record the first payment</Button>}>
            {!status && !q && 'When a customer pays (for example Sinohydro by bank transfer), record it here once you see the money on your statement.'}
          </EmptyState>
        ) : (
          <DataTable>
            <thead><tr><th>Transaction</th><th>Company</th><th>Method</th><th>Plan</th><th className="text-right">Amount</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {list.data?.rows.map((p) => (
                <tr key={p.id} className="cursor-pointer" onClick={() => setSelected(p)}>
                  <td><div className="font-medium text-[#142238]">{p.reference}</div><div className="font-mono text-[11px] text-[#8A93A3]">{p.id.slice(-10)}</div></td>
                  <td>{p.companyId ? <Link to={`/companies/${p.companyId}`} onClick={(e) => e.stopPropagation()} className="hover:text-[#3267D6]">{p.companyName}</Link> : p.companyName}</td>
                  <td>{METHODS[p.method]}</td>
                  <td>{p.planName ?? '—'}</td>
                  <td className="text-right tabular-nums">{num(p.amount)} {p.currency}</td>
                  <td className="whitespace-nowrap">{day(p.paidAt ?? p.createdAt)}</td>
                  <td><Badge tone={payTone[p.status]}>{payLabel[p.status]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>
      <PaymentDialog open={open} onOpenChange={setOpen} />
      {selected && <PaymentDetail payment={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

/** Shows one payment and lets the founder confirm, fail or refund it. */
function PaymentDetail({ payment: p, onClose }: { payment: Payment; onClose: () => void }) {
  const qc = useQueryClient()
  const [status, setStatus] = useState<PayStatus>(p.status)
  const [paidAt, setPaidAt] = useState((p.paidAt ?? new Date().toISOString()).slice(0, 10))
  const [verification, setVerification] = useState(p.verification ?? '')
  const save = useMutation({
    mutationFn: () => api(`/founder/payments/${p.id}`, { method: 'PATCH', body: { status, paidAt: status === 'PAID' || status === 'REFUNDED' ? paidAt : null, verification: verification.trim() || null } }),
    onSuccess: () => { toast.success('Payment updated'); qc.invalidateQueries({ queryKey: ['founder'] }); onClose() },
    onError: (e: Error) => toast.error(e.message),
  })
  const options: PayStatus[] = p.status === 'PAID' || p.status === 'REFUNDED' ? ['PAID', 'REFUNDED'] : ['PENDING', 'PAID', 'FAILED']
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Payment {p.reference}</DialogTitle>
          <DialogDescription>{p.companyName} · {num(p.amount)} {p.currency}</DialogDescription>
        </DialogHeader>
        <Facts items={[
          ['Transaction ID', <span className="font-mono text-xs">{p.id}</span>], ['Method', METHODS[p.method]], ['Plan', p.planName ?? '—'],
          ['Recorded', day(p.createdAt)], ['Received', day(p.paidAt)], ['Refunded', day(p.refundedAt)], ['Confirmed by', p.verification ?? '—'], ['Notes', p.notes ?? '—'],
        ]} />
        <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Status</span>
            <SelectField value={status} onChange={(e) => setStatus(e.target.value as PayStatus)} className="h-9">
              {options.map((o) => <option key={o} value={o}>{payLabel[o]}</option>)}
            </SelectField>
          </label>
          {status === 'PAID' && <label className="grid gap-1.5 text-sm"><span className="font-medium">Date received</span><DateInput value={paidAt} onChange={(e) => setPaidAt(e.target.value)} /></label>}
          {status === 'PAID' && (
            <label className="grid gap-1.5 text-sm sm:col-span-2"><span className="font-medium">How you confirmed it</span>
              <input value={verification} onChange={(e) => setVerification(e.target.value)} placeholder="e.g. Seen on BK statement" className="h-9 rounded-lg border border-input px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20" />
            </label>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button disabled={status === p.status || save.isPending || (status === 'PAID' && !verification.trim())} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
