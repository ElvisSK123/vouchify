import { currencyInfo } from './currencies'
import type { PaymentMode, Role, User, VoucherStatus } from './types'

export const voucherRef = (n: number) => `JV-${String(n).padStart(4, '0')}`

export const money = (v: number | null | undefined, currency?: string) => {
  const s = Number(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return currency ? `${s} ${currency}` : s
}

export const dmy = (d: string | Date | null | undefined) => {
  if (!d) return ''
  const x = new Date(d)
  return `${String(x.getUTCDate()).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')}/${x.getUTCFullYear()}`
}

export const isoDay = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : '')

export const today = () => new Date().toISOString().slice(0, 10)

export const paymentModes: Record<PaymentMode, { en: string }> = {
  CHEQUE: { en: 'Cheque' },
  BANK_TRANSFER: { en: 'Bank Transfer' },
  MOBILE_MONEY: { en: 'Mobile Money' },
  CASH: { en: 'Cash' },
}

export const statusMeta: Record<VoucherStatus, { label: string; className: string }> = {
  DRAFT: { label: 'Draft', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  SUBMITTED: { label: 'Awaiting approval', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  APPROVED: { label: 'Approved', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  REJECTED: { label: 'Rejected', className: 'bg-red-50 text-red-700 border-red-200' },
  PAID: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  VOID: { label: 'Void', className: 'bg-zinc-100 text-zinc-500 border-zinc-200 line-through' },
}

export const roleLabels: Record<Role, string> = {
  ADMIN: 'Administrator',
  ACCOUNTANT: 'Accountant',
  APPROVER: 'Approver',
  VIEWER: 'Viewer',
}

/** What each role may do — mirrors the server rules. */
export const can = (user: User | null, action: 'write' | 'approve' | 'admin') => {
  if (!user) return false
  if (user.role === 'ADMIN') return true
  if (action === 'write') return user.role === 'ACCOUNTANT'
  if (action === 'approve') return user.role === 'APPROVER'
  return false
}

/* ---- Amount in words (same rules as the server) ---- */
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion']

function below1000(n: number) {
  const p: string[] = []
  if (n >= 100) { p.push(`${ONES[Math.floor(n / 100)]} hundred`); n %= 100 }
  if (n >= 20) p.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''))
  else if (n > 0) p.push(ONES[n])
  return p.join(' ')
}
function intWords(n: number) {
  n = Math.floor(Math.abs(n))
  if (!n) return 'zero'
  const g: string[] = []
  let i = 0
  while (n > 0) {
    const c = n % 1000
    if (c) g.unshift(below1000(c) + (SCALES[i] ? ` ${SCALES[i]}` : ''))
    n = Math.floor(n / 1000)
    i++
  }
  return g.join(' ')
}
export function amountToWords(amount: number, currency = 'RWF') {
  if (!amount) return ''
  const { major, minor, decimals } = currencyInfo(currency || 'RWF')
  const whole = Math.floor(Math.abs(amount))
  const cents = decimals === 0 ? 0 : Math.round((Math.abs(amount) - whole) * 100)
  let w = `${intWords(whole)} ${major}`
  if (cents) w += ` and ${intWords(cents)} ${minor}`
  w += ' only'
  return w.charAt(0).toUpperCase() + w.slice(1)
}

export const round2 = (n: number) => Math.round(n * 100) / 100
