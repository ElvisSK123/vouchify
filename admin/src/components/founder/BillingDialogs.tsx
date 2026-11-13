/** Dialogs to start a subscription and to record a payment, shared by the company, subscription and payment pages. */
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { METHODS, num, type BillingCycle, type PayMethod, type Plan, type Subscription } from '@/lib/founder'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import SelectField from '@/components/SelectField'
import DateInput from '@/components/DateInput'
import type { CompanyRow } from '@/pages/Companies'

const todayIso = () => new Date().toISOString().slice(0, 10)
const field = 'h-9 w-full rounded-lg border border-input bg-white px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20'

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

function useCompanies(enabled: boolean) {
  return useQuery({ queryKey: ['founder', 'companies', ''], queryFn: () => api<CompanyRow[]>('/founder/companies'), enabled })
}

/** One month or one year after the start date. */
function nextRenewal(start: string, cycle: BillingCycle) {
  if (!start || cycle === 'CUSTOM') return ''
  const d = new Date(`${start}T00:00:00Z`)
  if (cycle === 'MONTHLY') d.setUTCMonth(d.getUTCMonth() + 1)
  else d.setUTCFullYear(d.getUTCFullYear() + 1)
  return d.toISOString().slice(0, 10)
}

export function SubscriptionDialog({ open, onOpenChange, companyId }: { open: boolean; onOpenChange: (o: boolean) => void; companyId?: string }) {
  const qc = useQueryClient()
  const companies = useCompanies(open && !companyId)
  const plans = useQuery({ queryKey: ['founder', 'plans'], queryFn: () => api<Plan[]>('/founder/plans'), enabled: open })
  const [f, setF] = useState({ companyId: companyId ?? '', planId: '', billingCycle: 'MONTHLY' as BillingCycle, amount: '', status: 'ACTIVE' as 'ACTIVE' | 'TRIAL', startDate: todayIso(), renewalDate: nextRenewal(todayIso(), 'MONTHLY'), notes: '' })
  useEffect(() => { if (open) setF((s) => ({ ...s, companyId: companyId ?? s.companyId })) }, [open, companyId])
  const plan = plans.data?.find((p) => p.id === f.planId)
  const listPrice = plan ? (f.billingCycle === 'YEARLY' ? plan.annualPrice : plan.monthlyPrice) : null

  const save = useMutation({
    mutationFn: () => api<Subscription>('/founder/subscriptions', {
      body: {
        companyId: f.companyId, planId: f.planId, billingCycle: f.billingCycle, status: f.status, startDate: f.startDate,
        renewalDate: f.renewalDate || null, notes: f.notes || null, ...(f.amount ? { amount: Number(f.amount.replace(/[^\d]/g, '')) } : {}),
      },
    }),
    onSuccess: () => { toast.success('Subscription saved'); qc.invalidateQueries({ queryKey: ['founder'] }); onOpenChange(false) },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Start a subscription</DialogTitle>
          <DialogDescription>If the company already has a subscription, it ends on the start date and this one replaces it.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {!companyId && (
            <Field label="Company">
              <SelectField value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })} className="h-9">
                <option value="" disabled>Choose a company…</option>
                {companies.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </SelectField>
            </Field>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Plan">
              <SelectField value={f.planId} onChange={(e) => setF({ ...f, planId: e.target.value, amount: '' })} className="h-9">
                <option value="" disabled>Choose a plan…</option>
                {plans.data?.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </SelectField>
            </Field>
            <Field label="Billing">
              <SelectField value={f.billingCycle} onChange={(e) => { const c = e.target.value as BillingCycle; setF({ ...f, billingCycle: c, amount: '', renewalDate: nextRenewal(f.startDate, c) }) }} className="h-9">
                <option value="MONTHLY">Monthly</option><option value="YEARLY">Yearly</option><option value="CUSTOM">Custom</option>
              </SelectField>
            </Field>
          </div>
          <Field label="Amount per billing period (RWF)" hint={listPrice != null ? `List price: ${num(listPrice)} RWF. Leave empty to use it.` : 'Enter the agreed amount.'}>
            <input inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder={listPrice != null ? num(listPrice) : 'e.g. 2,112,000'} className={field} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Status">
              <SelectField value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as 'ACTIVE' | 'TRIAL' })} className="h-9">
                <option value="ACTIVE">Active</option><option value="TRIAL">Trial</option>
              </SelectField>
            </Field>
            <Field label="Start date"><DateInput value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, renewalDate: nextRenewal(e.target.value, f.billingCycle) })} /></Field>
            <Field label="Renewal date"><DateInput value={f.renewalDate} onChange={(e) => setF({ ...f, renewalDate: e.target.value })} /></Field>
          </div>
          <Field label="Notes (optional)"><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className={field} placeholder="e.g. Contract signed 10 Nov 2026" /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!f.companyId || !f.planId || !f.startDate || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save subscription'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PaymentDialog({ open, onOpenChange, companyId }: { open: boolean; onOpenChange: (o: boolean) => void; companyId?: string }) {
  const qc = useQueryClient()
  const companies = useCompanies(open)
  const blank = { companyId: companyId ?? '', subscriptionId: '', reference: '', method: 'BANK_TRANSFER' as PayMethod, amount: '', status: 'PENDING' as 'PENDING' | 'PAID' | 'FAILED', paidAt: todayIso(), verification: '', notes: '' }
  const [f, setF] = useState(blank)
  useEffect(() => { if (open) setF({ ...blank, companyId: companyId ?? '' }) }, [open, companyId]) // eslint-disable-line react-hooks/exhaustive-deps
  const subs = useQuery({
    queryKey: ['founder', 'subscriptions'],
    queryFn: () => api<{ rows: Subscription[] }>('/founder/subscriptions'),
    enabled: open,
  })
  const companySubs = subs.data?.rows.filter((s) => s.companyId === f.companyId) ?? []

  const save = useMutation({
    mutationFn: () => api('/founder/payments', {
      body: {
        companyId: f.companyId, subscriptionId: f.subscriptionId || null, reference: f.reference, method: f.method,
        amount: Number(f.amount.replace(/[^\d]/g, '')), status: f.status,
        paidAt: f.status === 'PAID' ? f.paidAt : null, verification: f.verification || null, notes: f.notes || null,
      },
    }),
    onSuccess: () => { toast.success('Payment recorded'); qc.invalidateQueries({ queryKey: ['founder'] }); onOpenChange(false) },
    onError: (e: Error) => toast.error(e.message),
  })
  const amount = Number(f.amount.replace(/[^\d]/g, ''))
  const ready = f.companyId && f.reference.trim().length >= 2 && amount > 0 && (f.status !== 'PAID' || (f.paidAt && f.verification.trim()))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>Mark it as received only after you have seen the money arrive (bank statement or mobile money confirmation).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Field label="Company">
            <SelectField value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value, subscriptionId: '' })} className="h-9" disabled={!!companyId}>
              <option value="" disabled>Choose a company…</option>
              {companies.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectField>
          </Field>
          {companySubs.length > 0 && (
            <Field label="For subscription (optional)">
              <SelectField value={f.subscriptionId} onChange={(e) => setF({ ...f, subscriptionId: e.target.value })} className="h-9">
                <option value="">Not linked to a subscription</option>
                {companySubs.map((s) => <option key={s.id} value={s.id}>{s.planName} · {num(s.amount)} RWF · from {s.startDate.slice(0, 10)}</option>)}
              </SelectField>
            </Field>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount (RWF)"><input inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className={field} placeholder="e.g. 1,500,000" /></Field>
            <Field label="Method">
              <SelectField value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PayMethod })} className="h-9">
                {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </SelectField>
            </Field>
          </div>
          <Field label="Reference" hint="Bank reference, mobile money transaction ID or receipt number">
            <input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} className={field} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Status">
              <SelectField value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as 'PENDING' | 'PAID' | 'FAILED' })} className="h-9">
                <option value="PENDING">Pending (not yet received)</option><option value="PAID">Received</option><option value="FAILED">Failed</option>
              </SelectField>
            </Field>
            {f.status === 'PAID' && <Field label="Date received"><DateInput value={f.paidAt} onChange={(e) => setF({ ...f, paidAt: e.target.value })} /></Field>}
          </div>
          {f.status === 'PAID' && (
            <Field label="How you confirmed it" hint="Required for received payments">
              <input value={f.verification} onChange={(e) => setF({ ...f, verification: e.target.value })} className={field} placeholder="e.g. Seen on Bank of Kigali statement, 12 Nov" />
            </Field>
          )}
          <Field label="Notes (optional)"><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className={field} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!ready || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Record payment'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
