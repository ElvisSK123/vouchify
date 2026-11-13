import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, CheckCircle2, FileSpreadsheet, FileText, ReceiptText, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

/* Illustrations for the About page. Plain HTML/CSS (no images) so they stay sharp at any size.
 * All figures are sample data for illustration. */

const ROWS = [
  { date: '06/01', ref: '119', payee: 'Prime Insurance', debit: '17,115,476', credit: '' },
  { date: '06/01', ref: '119', payee: 'Bank account', debit: '', credit: '17,115,476' },
  { date: '19/01', ref: '187', payee: 'HLB MN Ltd', debit: '2,950,000', credit: '' },
  { date: '19/01', ref: '187', payee: 'Bank account', debit: '', credit: '2,950,000' },
]

/** Hero: a spreadsheet on the left turns into an organised voucher on the right. */
export function SpreadsheetToVoucher() {
  const reduce = useReducedMotion()
  return (
    <div className="relative mx-auto w-full max-w-[34rem]" aria-hidden>
      {/* Spreadsheet */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="w-[78%] overflow-hidden rounded-xl border border-[#E6E9EF] bg-white shadow-[0_1px_2px_rgba(20,34,56,0.04),0_12px_32px_-16px_rgba(20,34,56,0.18)]"
      >
        <div className="flex items-center gap-2 border-b border-[#E6E9EF] bg-[#FAFBFC] px-3 py-2 text-[11px] font-medium text-[#5F6B7E]">
          <FileSpreadsheet className="size-3.5 text-emerald-600" /> journal-2026.xlsx
        </div>
        <table className="w-full text-[10.5px] tabular-nums">
          <thead className="text-[#8A94A6]">
            <tr className="border-b border-[#EEF0F4]">
              {['Date', 'Ref', 'Payee', 'Debit', 'Credit'].map((h) => <th key={h} className="px-2.5 py-1.5 text-left font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody className="text-[#3b4658]">
            {ROWS.map((r, i) => (
              <tr key={i} className="border-b border-[#F2F4F7] last:border-0">
                <td className="px-2.5 py-1.5">{r.date}</td>
                <td className="px-2.5 py-1.5">{r.ref}</td>
                <td className="truncate px-2.5 py-1.5">{r.payee}</td>
                <td className="px-2.5 py-1.5 text-right">{r.debit}</td>
                <td className="px-2.5 py-1.5 text-right">{r.credit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </motion.div>

      {/* Voucher, overlapping bottom-right */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 24, x: 12 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative -mt-14 ml-auto w-[68%] rounded-xl border border-[#E6E9EF] bg-white p-4 shadow-[0_1px_2px_rgba(20,34,56,0.05),0_24px_48px_-20px_rgba(20,34,56,0.28)]"
      >
        {/* Arrow on the voucher's left edge: spreadsheet in, voucher out */}
        <span className="absolute top-1/2 -left-[18px] flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#3267D6] text-white shadow-[0_8px_20px_-6px_rgba(50,103,214,0.6)] ring-4 ring-[#F8F9F7]">
          <ArrowRight className="size-4" />
        </span>
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] font-medium tracking-wide text-[#8A94A6] uppercase">Journal voucher</div>
            <div className="mt-0.5 text-[15px] font-semibold text-[#142238]">JV-1001</div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
            <Check className="size-3" /> Balanced
          </span>
        </div>
        <div className="mt-3 grid gap-1.5 text-[11px] tabular-nums">
          <div className="flex justify-between text-[#3b4658]"><span>Insurance expense</span><span>17,115,476 Dr</span></div>
          <div className="flex justify-between text-[#3b4658]"><span>Bank account</span><span>17,115,476 Cr</span></div>
        </div>
        <div className="mt-3 rounded-md bg-[#F6F8FA] px-2.5 py-1.5 text-[10px] leading-snug text-[#5F6B7E]">
          Seventeen million one hundred fifteen thousand four hundred seventy-six Rwandan Francs only
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-[#EEF0F4] pt-2.5 text-[10px] text-[#8A94A6]">
          <span>Prepared · Checked · Approved</span>
          <span className="inline-flex items-center gap-1 font-medium text-[#3267D6]"><FileText className="size-3" /> PDF</span>
        </div>
      </motion.div>

    </div>
  )
}

/** "Who we are": a compact picture of the product, one uploaded file and the vouchers it produced. */
export function ProductSnapshot() {
  const items = [
    { ref: 'JV-1001', payee: 'Prime Insurance', amount: '17,115,476', tone: 'ok' as const },
    { ref: 'JV-1002', payee: 'HLB MN Ltd', amount: '2,950,000', tone: 'ok' as const },
    { ref: 'JV-1003', payee: 'Wasac Utility', amount: '88,938', tone: 'review' as const },
    { ref: 'JV-1004', payee: 'Kensrin Company', amount: '637,200', tone: 'ok' as const },
  ]
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-[#E6E9EF] bg-white shadow-[0_1px_2px_rgba(20,34,56,0.04),0_20px_44px_-24px_rgba(20,34,56,0.25)]" aria-hidden>
      <div className="flex items-center gap-2 border-b border-[#E6E9EF] px-4 py-3">
        <span className="flex size-7 items-center justify-center rounded-md bg-[#3267D6] text-white"><ReceiptText className="size-3.5" /></span>
        <span className="text-[13px] font-semibold text-[#142238]">journal-2026.xlsx</span>
        <span className="ml-auto text-[11px] text-[#8A94A6]">186 rows · 54 vouchers</span>
      </div>
      <div className="grid grid-cols-3 border-b border-[#E6E9EF] text-center">
        {[['54', 'Generated', 'text-[#142238]'], ['25', 'Balanced', 'text-emerald-700'], ['29', 'To review', 'text-amber-700']].map(([v, l, c]) => (
          <div key={l} className="border-r border-[#E6E9EF] px-2 py-3 last:border-r-0">
            <div className={cn('text-lg font-semibold tabular-nums', c)}>{v}</div>
            <div className="text-[11px] text-[#8A94A6]">{l}</div>
          </div>
        ))}
      </div>
      <ul className="divide-y divide-[#F2F4F7]">
        {items.map((it) => (
          <li key={it.ref} className="flex items-center gap-3 px-4 py-2.5 text-[12.5px]">
            <span className="w-16 font-medium text-[#3267D6]">{it.ref}</span>
            <span className="min-w-0 flex-1 truncate text-[#3b4658]">{it.payee}</span>
            <span className="tabular-nums text-[#142238]">{it.amount}</span>
            {it.tone === 'ok'
              ? <CheckCircle2 className="size-4 text-emerald-600" />
              : <TriangleAlert className="size-4 text-amber-500" />}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Brand marks for social links (Lucide no longer ships brand logos). */
export function XLogo({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
}
export function InstagramLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  )
}
export function LinkedInLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M8 10.5V16M8 7.5v.01M12 16v-3.2a2.3 2.3 0 0 1 4.6 0V16M12 10.5V16" />
    </svg>
  )
}
