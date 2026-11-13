import DateInput from '@/components/DateInput'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Loader2, Plus, Scale, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { amountToWords, isoDay, money, paymentModes, round2, today, voucherRef } from '@/lib/format'
import type { Account, PaymentMode, Project, Voucher } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect, PageHeader } from '@/components/common'
import { cn } from '@/lib/utils'
import { CURRENCIES } from '@/lib/currencies'

type Form = {
  date: string
  projectId: string
  paymentMode: PaymentMode
  companyName: string
  bankAccountName: string
  bankAccountNumber: string
  invoiceNumber: string
  currency: string
  amountInWords: string
  invoiceDetails: string
  directorName: string
  projectManagerName: string
  financeManagerName: string
  managingDirectorName: string
  payeeName: string
  receiptDate: string
  notes: string
}

type LineRow = { key: string; accountCode: string; accountName: string; narration: string; debit: string; credit: string }

const emptyForm: Form = {
  date: today(), projectId: '', paymentMode: 'CASH', companyName: '', bankAccountName: '', bankAccountNumber: '', invoiceNumber: '',
  currency: 'RWF', amountInWords: '', invoiceDetails: '', directorName: '', projectManagerName: '', financeManagerName: '',
  managingDirectorName: '', payeeName: '', receiptDate: '', notes: '',
}

let keySeq = 0
const newLine = (p: Partial<LineRow> = {}): LineRow => ({ key: `l${++keySeq}`, accountCode: '', accountName: '', narration: '', debit: '', credit: '', ...p })
const num = (s: string) => {
  const n = parseFloat(String(s).replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label className="text-xs">
        {label}
      </Label>
      {children}
    </div>
  )
}

export default function VoucherFormPage() {
  const { id } = useParams()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState<Form>(emptyForm)
  const [lines, setLines] = useState<LineRow[]>([newLine(), newLine()])
  const [loaded, setLoaded] = useState(!editing)

  const projects = useQuery({ queryKey: ['projects'], queryFn: () => api<Project[]>('/projects') })
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => api<Account[]>('/accounts') })
  const existing = useQuery({ queryKey: ['voucher', id], queryFn: () => api<Voucher>(`/vouchers/${id}`), enabled: editing })

  useEffect(() => {
    const v = existing.data
    if (!v || loaded) return
    setForm({
      date: isoDay(v.date), projectId: v.projectId, paymentMode: v.paymentMode, companyName: v.companyName ?? '',
      bankAccountName: v.bankAccountName ?? '', bankAccountNumber: v.bankAccountNumber ?? '', invoiceNumber: v.invoiceNumber ?? '',
      currency: v.currency, amountInWords: v.amountInWords ?? '', invoiceDetails: v.invoiceDetails ?? '', directorName: v.directorName ?? '',
      projectManagerName: v.projectManagerName ?? '', financeManagerName: v.financeManagerName ?? '', managingDirectorName: v.managingDirectorName ?? '',
      payeeName: v.payeeName ?? '', receiptDate: isoDay(v.receiptDate), notes: v.notes ?? '',
    })
    setLines(v.lines.map((l) => newLine({ accountCode: l.accountCode, accountName: l.accountName, narration: l.narration ?? '', debit: l.debit ? String(l.debit) : '', credit: l.credit ? String(l.credit) : '' })))
    setLoaded(true)
  }, [existing.data, loaded])

  // Default the project for new vouchers
  useEffect(() => {
    if (!editing && !form.projectId && projects.data?.length) setForm((f) => ({ ...f, projectId: projects.data!.find((p) => p.active)?.id ?? '' }))
  }, [editing, form.projectId, projects.data])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const setLine = (key: string, patch: Partial<LineRow>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  const totals = useMemo(() => {
    const debit = round2(lines.reduce((s, l) => s + num(l.debit), 0))
    const credit = round2(lines.reduce((s, l) => s + num(l.credit), 0))
    return { debit, credit, diff: round2(debit - credit), balanced: debit > 0 && debit === credit }
  }, [lines])
  const autoWords = amountToWords(totals.debit, form.currency)
  const project = projects.data?.find((p) => p.id === form.projectId)
  const accountByCode = useMemo(() => new Map((accounts.data ?? []).map((a) => [a.code, a])), [accounts.data])

  const onCode = (key: string, code: string) => {
    const acc = accountByCode.get(code.trim())
    setLine(key, acc ? { accountCode: code, accountName: acc.name } : { accountCode: code })
  }

  /** Adds (or fills) a credit line to the project's cash account for the difference. */
  const balance = () => {
    if (totals.diff === 0) return
    const amount = Math.abs(totals.diff)
    const side = totals.diff > 0 ? { credit: String(amount), debit: '' } : { debit: String(amount), credit: '' }
    const narration = lines.find((l) => l.narration)?.narration ?? ''
    setLines((ls) => [
      ...ls.filter((l) => l.accountName || l.accountCode || num(l.debit) || num(l.credit)),
      newLine({ accountCode: project?.cashAccountCode ?? '', accountName: project?.cashAccountName ?? `${project?.name ?? 'Project'} cash`, narration, ...side }),
    ])
  }

  const save = useMutation({
    mutationFn: async (submit: boolean) => {
      const body = {
        ...form,
        receiptDate: form.receiptDate || null,
        amountInWords: form.amountInWords.trim() || null,
        lines: lines
          .filter((l) => l.accountName || l.accountCode || num(l.debit) || num(l.credit))
          .map((l) => ({ accountCode: l.accountCode.trim(), accountName: l.accountName.trim() || l.accountCode.trim(), narration: l.narration || null, debit: num(l.debit), credit: num(l.credit) })),
      }
      const v = editing ? await api<Voucher>(`/vouchers/${id}`, { method: 'PUT', body }) : await api<Voucher>('/vouchers', { body })
      if (submit) await api(`/vouchers/${v.id}/status`, { body: { action: 'submit' } })
      return { v, submit }
    },
    onSuccess: ({ v, submit }) => {
      qc.invalidateQueries({ queryKey: ['vouchers'] })
      qc.invalidateQueries({ queryKey: ['voucher', v.id] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(`${voucherRef(v.number)} ${submit ? 'submitted for approval' : 'saved as draft'}`)
      navigate(`/vouchers/${v.id}`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (editing && !loaded) {
    return <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading voucher…</div>
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(false) }}>
      <PageHeader
        crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Vouchers', to: '/vouchers' }, { label: editing ? 'Edit voucher' : 'New voucher' }]}
        title={editing ? `Edit ${existing.data ? voucherRef(existing.data.number) : 'voucher'}` : 'New voucher'}
        description="Journal Voucher and Payment Application"
        actions={
          <>
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" variant="outline" disabled={save.isPending}>Save draft</Button>
            <Button type="button" disabled={save.isPending || !totals.balanced} onClick={() => save.mutate(true)}>
              {save.isPending ? <Loader2 className="animate-spin" /> : <Send />} Save &amp; submit
            </Button>
          </>
        }
      />

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Voucher details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Date">
              <DateInput value={form.date} onChange={(e) => set('date', e.target.value)} required />
            </Field>
            <Field label="Project" className="lg:col-span-2">
              <NativeSelect value={form.projectId} onChange={(e) => set('projectId', e.target.value)} required>
                <option value="" disabled>Choose a project…</option>
                {(projects.data ?? []).filter((p) => p.active || p.id === form.projectId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Currency">
              <NativeSelect value={form.currency} onChange={(e) => set('currency', e.target.value)}>
                {!CURRENCIES.some((c) => c.code === form.currency) && <option value={form.currency}>{form.currency}</option>}
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}
              </NativeSelect>
            </Field>
            <div className="sm:col-span-2 lg:col-span-4">
              <Label className="text-xs">Payment mode</Label>
              <div className="mt-1.5 grid grid-cols-2 gap-2 md:grid-cols-4">
                {(Object.keys(paymentModes) as PaymentMode[]).map((m) => (
                  <button
                    type="button"
                    key={m}
                    onClick={() => set('paymentMode', m)}
                    className={cn(
                      'rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                      form.paymentMode === m ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'hover:bg-muted',
                    )}
                  >
                    <div className="font-medium">{paymentModes[m].en}</div>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pay to supplier</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Company name"><Input value={form.companyName} onChange={(e) => set('companyName', e.target.value)} /></Field>
            <Field label="Invoice number"><Input value={form.invoiceNumber} onChange={(e) => set('invoiceNumber', e.target.value)} /></Field>
            <Field label="Bank account name"><Input value={form.bankAccountName} onChange={(e) => set('bankAccountName', e.target.value)} /></Field>
            <Field label="Bank account number"><Input value={form.bankAccountNumber} onChange={(e) => set('bankAccountNumber', e.target.value)} /></Field>
            <Field label="Details on invoice" className="sm:col-span-2">
              <Textarea rows={2} value={form.invoiceDetails} onChange={(e) => set('invoiceDetails', e.target.value)} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Journal lines</CardTitle>
            <CardDescription>Each line is either a debit or a credit. Totals must balance before the voucher can be submitted.</CardDescription>
          </CardHeader>
          <CardContent>
            <datalist id="account-codes">
              {(accounts.data ?? []).filter((a) => a.active).map((a) => <option key={a.id} value={a.code}>{a.name}</option>)}
            </datalist>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="w-32 pb-2 font-medium">Code account</th>
                    <th className="pb-2 font-medium">Code name</th>
                    <th className="pb-2 font-medium">Narration</th>
                    <th className="w-36 pb-2 text-right font-medium">Debit</th>
                    <th className="w-36 pb-2 text-right font-medium">Credit</th>
                    <th className="w-9" />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.key} className="align-top">
                      <td className="py-1 pr-2"><Input list="account-codes" value={l.accountCode} onChange={(e) => onCode(l.key, e.target.value)} placeholder="650000" /></td>
                      <td className="py-1 pr-2"><Input value={l.accountName} onChange={(e) => setLine(l.key, { accountName: e.target.value })} placeholder="Staff cost: Staff Medical" /></td>
                      <td className="py-1 pr-2"><Input value={l.narration} onChange={(e) => setLine(l.key, { narration: e.target.value })} placeholder="Supplier / invoice / reference" /></td>
                      <td className="py-1 pr-2"><Input inputMode="decimal" className="text-right tabular" value={l.debit} onChange={(e) => setLine(l.key, { debit: e.target.value, ...(e.target.value ? { credit: '' } : {}) })} /></td>
                      <td className="py-1 pr-2"><Input inputMode="decimal" className="text-right tabular" value={l.credit} onChange={(e) => setLine(l.key, { credit: e.target.value, ...(e.target.value ? { debit: '' } : {}) })} /></td>
                      <td className="py-1">
                        <Button type="button" variant="ghost" size="icon" disabled={lines.length <= 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Remove line">
                          <Trash2 className="text-muted-foreground" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t font-semibold">
                    <td colSpan={3} className="pt-3 text-right">Total</td>
                    <td className="pt-3 pr-5 text-right tabular">{money(totals.debit)}</td>
                    <td className="pt-3 pr-5 text-right tabular">{money(totals.credit)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setLines((ls) => [...ls, newLine({ narration: ls[ls.length - 1]?.narration ?? '' })])}>
                <Plus /> Add line
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={totals.diff === 0} onClick={balance}>
                <Scale /> Balance to project cash
              </Button>
              <div className="flex-1" />
              {totals.balanced ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700"><CheckCircle2 className="size-4" /> Balanced</span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-700">
                  <AlertTriangle className="size-4" /> {totals.debit === 0 ? 'Enter amounts' : `Difference ${money(totals.diff)}`}
                </span>
              )}
            </div>

            <div className="mt-5 grid gap-4 rounded-lg bg-muted/50 p-4 sm:grid-cols-[auto_1fr]">
              <div>
                <div className="text-xs text-muted-foreground">Amount to pay in figures</div>
                <div className="text-xl font-semibold tabular">{money(totals.debit)} {form.currency}</div>
              </div>
              <Field label="Amount to pay in words">
                <Input value={form.amountInWords} onChange={(e) => set('amountInWords', e.target.value)} placeholder={autoWords || 'Filled in automatically'} />
                <span className="text-xs text-muted-foreground">Leave empty to use the automatic wording.</span>
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Signatories</CardTitle>
            <CardDescription>Names printed on the voucher. Signatures are collected on the printed copy.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Director of Department"><Input value={form.directorName} onChange={(e) => set('directorName', e.target.value)} /></Field>
            <Field label="Project Manager"><Input value={form.projectManagerName} onChange={(e) => set('projectManagerName', e.target.value)} /></Field>
            <Field label="Financial Manager"><Input value={form.financeManagerName} onChange={(e) => set('financeManagerName', e.target.value)} /></Field>
            <Field label="Managing Director"><Input value={form.managingDirectorName} onChange={(e) => set('managingDirectorName', e.target.value)} /></Field>
            <Field label="Payee / beneficiary"><Input value={form.payeeName} onChange={(e) => set('payeeName', e.target.value)} /></Field>
            <Field label="Receipt date"><DateInput value={form.receiptDate} onChange={(e) => set('receiptDate', e.target.value)} /></Field>
            <Field label="Internal notes" className="sm:col-span-2 lg:col-span-3">
              <Textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Not printed on the voucher" />
            </Field>
          </CardContent>
        </Card>
      </div>
    </form>
  )
}
