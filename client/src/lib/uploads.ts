import type { BatchResult, ColumnUse } from './batch'
import type { VoucherStatus } from './types'

/** One uploaded Excel or CSV file, as listed on Excel to Voucher */
export interface UploadSummary {
  id: string
  fileName: string
  fileSize: number
  createdAt: string
  createdBy: { name: string }
  projects: string
  rowCount: number
  voucherCount: number
  balanced: number
  unbalanced: number
  needsReview: number
  currency: string | null
  /** Vouchers saved to the Vouchers list from this file, per status */
  saved: number
  statuses: Partial<Record<VoucherStatus, number>>
}

/** An upload opened in its overlay */
export interface UploadDetail {
  id: string
  fileName: string
  fileSize: number
  createdAt: string
  createdBy: { name: string }
  result: BatchResult
  mapping: Record<string, ColumnUse> | null
  currency: string | null
  saved: Record<string, { id: string; number: number; status: VoucherStatus }>
}

/** Saved vouchers grouped by the file they came from ("manual" = made by hand) */
export interface VoucherGroup {
  id: string
  fileName: string
  createdAt: string
  uploadedBy: string | null
  projects: string
  count: number
  statuses: Partial<Record<VoucherStatus, number>>
  amounts: Record<string, number>
}

export const isManual = (g: { id: string }) => g.id === 'manual'

/** "366,832,202 RWF + 94,500 USD" */
export const amountsText = (amounts: Record<string, number>) =>
  Object.entries(amounts)
    .filter(([, n]) => n)
    .map(([cur, n]) => `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${cur}`)
    .join(' + ') || '0'

/** The furthest step every voucher of a group has reached, for the card's one-word status */
export function groupStage(statuses: Partial<Record<VoucherStatus, number>>, total: number): { label: string; tone: string } {
  const n = (s: VoucherStatus) => statuses[s] ?? 0
  if (!total) return { label: 'Not saved', tone: 'bg-muted text-muted-foreground' }
  if (n('PAID') === total) return { label: 'Paid', tone: 'bg-emerald-50 text-emerald-700' }
  if (n('PAID') + n('APPROVED') === total) return { label: 'Approved', tone: 'bg-emerald-50 text-emerald-700' }
  if (n('DRAFT') === total) return { label: 'Draft', tone: 'bg-slate-100 text-slate-700' }
  if (n('SUBMITTED') && !n('DRAFT')) return { label: 'Awaiting approval', tone: 'bg-amber-50 text-amber-800' }
  return { label: 'In progress', tone: 'bg-blue-50 text-blue-700' }
}
