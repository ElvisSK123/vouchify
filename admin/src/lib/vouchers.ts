/** Voucher statuses as shown in the customer app (used on company pages). */
export type VoucherStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID' | 'VOID'

export const statusMeta: Record<VoucherStatus, { label: string }> = {
  DRAFT: { label: 'Draft' },
  SUBMITTED: { label: 'Awaiting approval' },
  APPROVED: { label: 'Approved' },
  REJECTED: { label: 'Rejected' },
  PAID: { label: 'Paid' },
  VOID: { label: 'Void' },
}
