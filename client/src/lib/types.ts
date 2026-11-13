export type Role = 'ADMIN' | 'ACCOUNTANT' | 'APPROVER' | 'VIEWER'
export type PaymentMode = 'CHEQUE' | 'BANK_TRANSFER' | 'MOBILE_MONEY' | 'CASH'
export type VoucherStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID' | 'VOID'

export interface Company {
  id: string
  name: string
  tin: string | null
  address: string | null
  phone: string | null
  email: string | null
  country: string
  currency: string
  createdAt: string
  /** Preferred language chosen during onboarding: en, fr or zh */
  language?: string
  _count?: { users: number; projects: number; vouchers: number }
}

export interface User {
  id: string
  name: string
  email: string
  role: Role
  active?: boolean
  /** Receives notification emails (when email is switched on for the server) */
  emailNotifications?: boolean
  createdAt?: string
  companyId?: string
  company?: Company
}

export interface Project {
  id: string
  name: string
  code: string | null
  cashAccountCode: string | null
  cashAccountName: string | null
  active: boolean
  _count?: { vouchers: number }
  /** Figures from the project's vouchers: amounts per currency (void excluded), counts per status */
  stats?: { amounts: Record<string, number>; statuses: Partial<Record<VoucherStatus, number>>; lastVoucherAt: string | null }
}

export interface Account {
  id: string
  code: string
  name: string
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE'
  active: boolean
}

export interface VoucherLine {
  id?: string
  accountCode: string
  accountName: string
  narration: string | null
  debit: number
  credit: number
}

export interface AuditEntry {
  id: string
  action: string
  note: string | null
  createdAt: string
  user: { name: string } | null
}

export interface Voucher {
  id: string
  number: number
  date: string
  projectId: string
  project: Project
  paymentMode: PaymentMode
  companyName: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  invoiceNumber: string | null
  amount: number
  amountInWords: string | null
  currency: string
  invoiceDetails: string | null
  directorName: string | null
  projectManagerName: string | null
  financeManagerName: string | null
  managingDirectorName: string | null
  payeeName: string | null
  receiptDate: string | null
  status: VoucherStatus
  notes: string | null
  source: string | null
  createdBy: { id: string; name: string; email: string }
  createdAt: string
  updatedAt: string
  lines: VoucherLine[]
  totals: { debit: number; credit: number; balanced: boolean; difference: number }
  audit?: AuditEntry[]
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
