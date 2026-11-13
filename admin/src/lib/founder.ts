/** Types and formatting for the Vouchify founder admin app. */

/** Vouchify's public contact details (same as the website footer). */
export const CONTACT = { phone: '+250787932359', phoneDisplay: '+250 787 932 359', email: 'team@vouchify.today' }

export type Range = 'today' | '7d' | '30d' | '90d' | 'year' | 'all'
export const RANGES: { value: Range; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All time' },
]

export type Point = { b: string; v: number }

export interface Overview {
  range: Range
  unit: 'day' | 'month'
  status: { ok: boolean; errors24h: number }
  users: { total: number; newThisMonth: number; growth: number | null }
  companies: { total: number; active: number; suspended: number; newThisMonth: number }
  vouchers: { total: number; today: number; thisMonth: number }
  revenue: { received: number; thisMonth: number; thisYear: number; pending: number; pendingCount: number; refunded: number; failed: number }
  mrr: { current: number; previous: number; change: number | null }
  subscriptions: { free: number; trial: number; byPlan: { name: string; count: number }[] }
  processing: { uploads: number; ok: number; failed: number; filesStored: number; vouchersFromUploads: number }
  activity: { activeUsers: number; newUsers: number; newCompanies: number; recentCompanies: { id: string; name: string; last: string | null }[] }
  alerts: { tone: 'red' | 'amber' | 'blue'; text: string; to: string }[]
  charts: {
    revenue: Point[]; registrations: Point[]; companies: Point[]; vouchers: Point[]; subsNew: Point[]; subsEnded: Point[]
    revenueMonthly: Point[]; revenueByPlan: { name: string; v: number }[]
  }
}

export type CompanyRole = 'ADMIN' | 'ACCOUNTANT' | 'APPROVER' | 'VIEWER'

export interface FounderUserRow {
  id: string; name: string; email: string; role: CompanyRole; active: boolean; createdAt: string; lastActiveAt: string | null
  company: { id: string; name: string; active: boolean }
  vouchers: number; plan: string; isFounder: boolean
}

export interface AuditRow {
  id: string; action: string; actorId: string | null; actorName: string | null; companyId: string | null; companyName: string | null
  targetId: string | null; targetName: string | null; details: string | null; createdAt: string
}

export type SubStatus = 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED'
export type BillingCycle = 'MONTHLY' | 'YEARLY' | 'CUSTOM'
export interface Subscription {
  id: string; companyId: string | null; companyName: string; planId: string | null; planName: string; billingCycle: BillingCycle
  amount: number; currency: string; status: SubStatus; startDate: string; renewalDate: string | null; endedAt: string | null; notes: string | null
  overdue?: boolean; lastPayment?: PayStatus | null
}

export type PayStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED'
export type PayMethod = 'BANK_TRANSFER' | 'MTN_MOMO' | 'AIRTEL_MONEY' | 'CARD' | 'CASH' | 'OTHER'
export interface Payment {
  id: string; reference: string; companyId: string | null; companyName: string; subscriptionId: string | null; planName: string | null
  method: PayMethod; amount: number; currency: string; status: PayStatus; paidAt: string | null; refundedAt: string | null
  verification: string | null; notes: string | null; createdAt: string
}

export interface Plan {
  id: string; code: string; name: string; description: string | null; monthlyPrice: number | null; annualPrice: number | null
  currency: string; voucherLimit: number | null; userLimit: number | null; features: string[]; active: boolean; subscribers?: number
}

export const METHODS: Record<PayMethod, string> = {
  BANK_TRANSFER: 'Bank transfer', MTN_MOMO: 'MTN Mobile Money', AIRTEL_MONEY: 'Airtel Money', CARD: 'Card', CASH: 'Cash', OTHER: 'Other',
}
export const CYCLES: Record<BillingCycle, string> = { MONTHLY: 'Monthly', YEARLY: 'Yearly', CUSTOM: 'Custom' }
export const ROLE_LABEL: Record<CompanyRole, string> = { ADMIN: 'Administrator', ACCOUNTANT: 'Accountant', APPROVER: 'Approver', VIEWER: 'Viewer' }

export const FEATURE_LABEL: Record<string, string> = {
  excel_upload: 'Excel upload', excel_reparse: 'Re-read file', vouchers_saved: 'Vouchers saved from file', pdf_download: 'PDF download',
  zip_export: 'ZIP export', excel_export: 'Excel export', voucher_created: 'Manual voucher', status_change: 'Status change',
  project_created: 'Project created', sign_in: 'Sign-in', sign_up: 'Sign-up',
}

/** Readable labels for audit actions such as "user.suspended". */
export const ACTION_LABEL: Record<string, string> = {
  'company.registered': 'Company registered', 'company.deleted': 'Company deleted', 'company.suspended': 'Company suspended', 'company.reactivated': 'Company reactivated',
  'user.registered': 'User joined', 'user.suspended': 'User suspended', 'user.reactivated': 'User reactivated', 'user.role_changed': 'Role changed',
  'user.removed': 'User removed', 'user.closed_account': 'Account closed',
  'plan.created': 'Plan created', 'plan.updated': 'Plan updated',
  'subscription.created': 'Subscription started', 'subscription.changed': 'Plan changed', 'subscription.updated': 'Subscription updated',
  'payment.recorded': 'Payment recorded', 'payment.updated': 'Payment updated', 'payments.exported': 'Payments exported',
  'founder.registered': 'Founder account created', 'founder.password_set': 'Founder password set',
  'error.resolved': 'Error resolved', 'error.reopened': 'Error reopened',
}
export const actionLabel = (a: string) => ACTION_LABEL[a] ?? a

export const rwf = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n).toLocaleString('en-US')} RWF`)
export const num = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('en-US'))
/** Short money for chart axes: 1.2M, 350k */
export const short = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : String(Math.round(n)))
export const day = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
export const dateTime = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

/** "3 hours ago", "2 days ago", or the date when older than a month. */
export function ago(d: string | null | undefined) {
  if (!d) return 'Never'
  const s = (Date.now() - new Date(d).getTime()) / 1000
  if (s < 60) return 'Just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`
  return day(d)
}

/** Label for a chart bucket: "13 Nov" for days, "Nov 2026" for months. */
export function bucketLabel(b: string) {
  if (b.length === 7) return new Date(`${b}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
  return new Date(`${b}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}
