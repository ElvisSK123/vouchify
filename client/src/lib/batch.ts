export type BatchStatus = 'Balanced' | 'Unbalanced' | 'Needs Review'

export interface BatchEntry {
  row: number
  nr: string
  code: string
  name: string
  narration: string
  debit: number | null
  credit: number | null
  extra?: Record<string, string>
  /** Set only on vouchers that pay several suppliers: shown in its own "Supplier / Company name" column */
  supplier?: string
}

export interface VoucherDetail {
  label: string
  zh: string
  value: string
}

export interface LineColumn {
  key: string
  label: string
  zh: string
  align: 'left' | 'right'
  weight: number
}

export interface BatchVoucher {
  key: string
  /** Short running number in this file: 1, 2, 3 … */
  no: number
  ref: string
  date: string | null
  rawDate: string
  supplier: string
  paymentMode: string
  paymentModeRaw: string
  project: string
  invoiceNumber: string
  bankAccountName: string
  bankAccountNumber: string
  currency: string
  entries: BatchEntry[]
  totalDebit: number
  totalCredit: number
  difference: number
  amount: number
  amountInWords: string
  status: BatchStatus
  issues: string[]
  fileName: string
  description: string
  details: VoucherDetail[]
  lineColumns: LineColumn[]
  originalAmount: string
}

export interface RowIssue {
  sheet: string
  row: number
  ref: string
  problem: string
  excluded: boolean
}

export type ColumnRole =
  | 'ref' | 'date' | 'debit' | 'credit' | 'amount' | 'dc' | 'code' | 'name' | 'narration' | 'supplier'
  | 'mode' | 'project' | 'invoice' | 'bankName' | 'bankNumber' | 'currency' | 'nr' | 'creditName' | 'vat'
export type ColumnUse = ColumnRole | 'detail' | 'skip'

/** What each column can be used as, in the order shown in the matching window. */
export const COLUMN_USES: { value: ColumnUse; label: string; hint?: string }[] = [
  { value: 'ref', label: 'Voucher number', hint: 'Rows with the same number become one voucher' },
  { value: 'date', label: 'Date' },
  { value: 'debit', label: 'Debit amount' },
  { value: 'credit', label: 'Credit amount' },
  { value: 'amount', label: 'Amount (one column)', hint: 'Negative = credit, unless a Debit/credit indicator is chosen' },
  { value: 'dc', label: 'Debit / credit indicator', hint: 'D, Dr, C, Cr, 借, 贷 …' },
  { value: 'code', label: 'Account code' },
  { value: 'name', label: 'Account name' },
  { value: 'creditName', label: 'Credit account', hint: 'With an Account column and one Amount: each row becomes a debit line and a credit line' },
  { value: 'vat', label: 'VAT amount', hint: 'Added as its own VAT line next to the amount' },
  { value: 'narration', label: 'Narration / description' },
  { value: 'supplier', label: 'Supplier / payee' },
  { value: 'mode', label: 'Payment mode' },
  { value: 'project', label: 'Project' },
  { value: 'invoice', label: 'Invoice number' },
  { value: 'bankName', label: 'Bank account name' },
  { value: 'bankNumber', label: 'Bank account number' },
  { value: 'currency', label: 'Currency' },
  { value: 'nr', label: 'Line number' },
  { value: 'detail', label: 'Other detail (print it on the voucher)' },
  { value: 'skip', label: 'Do not use' },
]

export interface SheetColumn {
  index: number
  header: string
  use: ColumnUse
  sample: string
}

export interface SheetLayout {
  sheet: string
  format: 'standard' | 'erp' | 'generic' | 'unreadable'
  headerRow: number
  columns: SheetColumn[]
}

export interface BatchResult {
  file: string
  sheets: string[]
  transactionCount: number
  missingColumns: string[]
  missingOptional: string[]
  rowIssues: RowIssue[]
  vouchers: BatchVoucher[]
  layouts: SheetLayout[]
  notes: string[]
  currency: { default: string; forced: string | null; used: string[] }
  /** Decisions about the file the person can change (absent when not needed) */
  choices?: Choices
}

/** How rows of a sheet without a voucher-number column become vouchers */
export type Grouping = 'auto' | 'row' | 'date' | 'supplier' | 'all'
export interface AccountChoice { code: string; name: string }
export interface Choices {
  grouping?: { value: Grouping; sheets: string[] }
  lineAccount?: { value: AccountChoice | null; sheets: string[] }
  paidFrom?: { value: AccountChoice | null; count: number }
}
/** What is sent back when the file is read again */
export interface ChoiceValues {
  grouping?: Grouping
  lineAccount?: AccountChoice | null
  paidFrom?: AccountChoice | null
}
export const choiceValues = (c?: Choices): ChoiceValues => ({
  grouping: c?.grouping?.value,
  lineAccount: c?.lineAccount?.value ?? null,
  paidFrom: c?.paidFrom?.value ?? null,
})

export const amountText = (n: number | null) =>
  n === null ? '' : n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })

export const batchStatusClass: Record<BatchStatus, string> = {
  Balanced: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Unbalanced: 'bg-red-50 text-red-700 border-red-200',
  'Needs Review': 'bg-amber-50 text-amber-800 border-amber-200',
}

export const voucherDate = (v: BatchVoucher) => {
  if (!v.date) return v.rawDate || '—'
  const [y, m, d] = v.date.split('-')
  return `${d}/${m}/${y}`
}
