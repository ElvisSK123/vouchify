import { Check } from 'lucide-react'
import { dmy, money, paymentModes } from '@/lib/format'
import type { PaymentMode, Voucher } from '@/lib/types'

const cellBase = 'border border-slate-400 px-2 py-1.5 align-top'
const head = `${cellBase} bg-slate-100 font-semibold`

/** Screen/print version of the "Journal Voucher and Payment Application" form. */
export default function VoucherDocument({ v, company }: { v: Voucher; company: string }) {
  const watermark = !['APPROVED', 'PAID'].includes(v.status)
  return (
    <div className="print-area relative overflow-hidden rounded-xl border bg-white p-5 text-[12px] leading-snug text-slate-900 shadow-sm sm:p-8">
      {watermark && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="-rotate-[30deg] text-[90px] font-black tracking-widest text-slate-200/70 select-none">{v.status}</span>
        </div>
      )}
      <div className="relative">
        <div className="text-center">
          <div className="text-xl font-bold tracking-wide">{company}</div>
          <div className="mt-1 text-sm font-semibold">
            Journal Voucher and Payment Application
          </div>
        </div>

        <div className="mt-5 grid gap-2 border border-slate-400 p-2 sm:grid-cols-3">
          <div><b>Date</b>: {dmy(v.date)}</div>
          <div><b>Project</b>: {v.project.name}</div>
          <div className="sm:text-right"><b>Voucher Number</b>: {v.number}</div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
          <div>
            <b>Payment Mode</b>:
            <div className="text-[10px] text-slate-500">Tick a box where applicable</div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {(Object.keys(paymentModes) as PaymentMode[]).map((m) => (
              <span key={m} className="inline-flex items-center gap-1.5">
                <span className="flex size-4 items-center justify-center border border-slate-500">
                  {v.paymentMode === m && <Check className="size-3.5 stroke-[3]" />}
                </span>
                <span className={v.paymentMode === m ? 'font-semibold' : ''}>
                  {paymentModes[m].en}
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse">
            <tbody>
              {[
                ['Company name', v.companyName],
                ['Bank Account name', v.bankAccountName],
                ['Bank account number', v.bankAccountNumber],
                ['Invoice Number', v.invoiceNumber],
                ['Amount to pay in figures', money(v.amount, v.currency)],
                ['Amount to pay in words', v.amountInWords],
                ['Currency', v.currency],
                ['Details on invoice', v.invoiceDetails],
              ].map(([en, val], i) => (
                <tr key={en}>
                  {i === 0 && (
                    <td rowSpan={8} className={`${head} w-28 text-center align-middle`}>
                      PAY TO SUPPLIER
                    </td>
                  )}
                  <td className={`${cellBase} w-[38%] bg-slate-50`}>{en}</td>
                  <td className={`${cellBase} ${i === 4 ? 'font-semibold' : ''}`}>{val}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse">
            <thead>
              <tr>
                <th className={`${head} text-left`}>Code account</th>
                <th className={`${head} text-left`}>Code Name</th>
                <th className={`${head} text-left`}>Narration</th>
                <th className={`${head} text-right`}>Debit</th>
                <th className={`${head} text-right`}>Credit</th>
              </tr>
            </thead>
            <tbody>
              {v.lines.map((l, i) => (
                <tr key={l.id ?? i}>
                  <td className={cellBase}>{l.accountCode}</td>
                  <td className={cellBase}>{l.accountName}</td>
                  <td className={cellBase}>{l.narration}</td>
                  <td className={`${cellBase} tabular text-right`}>{l.debit ? money(l.debit) : ''}</td>
                  <td className={`${cellBase} tabular text-right`}>{l.credit ? money(l.credit) : ''}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={3} className={`${head} text-right`}>Total</td>
                <td className={`${head} tabular text-right`}>{money(v.totals.debit)}</td>
                <td className={`${head} tabular text-right`}>{money(v.totals.credit)}</td>
              </tr>
            </tbody>
          </table>
          {!v.totals.balanced && (
            <div className="mt-1 text-xs font-semibold text-red-600">Not balanced — difference {money(v.totals.difference)}</div>
          )}
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[620px] table-fixed border-collapse text-[11px]">
            <thead>
              <tr>
                <th className={`${head} text-left`}>Director of Department</th>
                <th className={`${head} text-left`}>Project Manager</th>
                <th className={`${head} text-left`}>Financial Manager</th>
                <th className={`${head} text-left`}>Payee / Beneficiary receiving the money</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                {[v.directorName, v.projectManagerName, v.financeManagerName, v.payeeName].map((n, i) => (
                  <td key={i} className={cellBase}>Name: <b>{n}</b></td>
                ))}
              </tr>
              <tr>
                {[0, 1, 2, 3].map((i) => (
                  <td key={i} className={`${cellBase} h-12`}>Signature:</td>
                ))}
              </tr>
              <tr>
                {[0, 1, 2].map((i) => <td key={i} className={cellBase}>Date:</td>)}
                <td className={cellBase}>Receipt Date: {dmy(v.receiptDate)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mx-auto mt-5 w-full max-w-xs text-[11px]">
          <table className="w-full border-collapse">
            <tbody>
              <tr><td className={head}>Managing Director</td></tr>
              <tr><td className={cellBase}>Name: <b>{v.managingDirectorName}</b></td></tr>
              <tr><td className={`${cellBase} h-12`}>Signature:</td></tr>
              <tr><td className={cellBase}>Date:</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
