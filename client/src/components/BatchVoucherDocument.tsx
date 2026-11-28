import { amountText, voucherDate, type BatchEntry, type BatchVoucher } from '@/lib/batch'

/** The generated voucher is English only: any Chinese character left in a value is removed. */
const en = (s: string) =>
  (s ?? '').normalize('NFKC').replace(/[　-〿㐀-䶿一-鿿豈-﫿]/g, ' ').replace(/\s+/g, ' ').replace(/\(\s*\)/g, '').trim()

const label = 'border border-slate-700 bg-slate-100 px-2 py-1.5 font-semibold'
const value = 'border border-slate-700 px-2 py-1.5'

type Field = { name: string; zh: string; value: string; bold?: boolean }

function Grid({ fields, perRow }: { fields: Field[]; perRow: number }) {
  const rows: Field[][] = []
  for (let i = 0; i < fields.length; i += perRow) rows.push(fields.slice(i, i + perRow))
  return (
    <table className="w-full border-collapse">
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((f, j) => (
              <FieldCells key={f.name} f={f} span={j === row.length - 1 ? (perRow - row.length) * 2 + 1 : 1} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function FieldCells({ f, span }: { f: Field; span: number }) {
  return (
    <>
      <td className={label}>{en(f.name)}</td>
      <td className={`${value} ${f.bold ? 'font-semibold' : ''}`} colSpan={span}>{en(f.value)}</td>
    </>
  )
}

type Col = { name: string; zh: string; right?: boolean; get: (e: BatchEntry) => string }

export default function BatchVoucherDocument({ v, company }: { v: BatchVoucher; company: string }) {
  const details = v.details ?? []
  const lineColumns = v.lineColumns ?? []
  const full = details.length > 0 || lineColumns.length > 0

  const header: Field[] = [
    { name: 'Date', zh: '日期', value: voucherDate(v) },
    { name: 'Voucher Number', zh: '凭证编号', value: v.ref, bold: true },
    ...(v.project ? [{ name: 'Project', zh: '项目', value: v.project }] : []),
    ...(v.paymentMode ? [{ name: 'Payment Mode', zh: '付款方式', value: v.paymentMode }] : []),
    ...details.map((d) => ({ name: d.label, zh: d.zh, value: d.value })),
  ]

  // Several suppliers: no Supplier / Company name box, each line shows its own supplier in the table
  const perLineSupplier = v.entries.some((e) => e.supplier)
  const supplier: Field[] = [
    ...(perLineSupplier ? [] : [{ name: 'Supplier / Company name', zh: '公司名称', value: v.supplier, bold: true }]),
    ...(v.description ? [{ name: 'Description', zh: '摘要', value: v.description }] : []),
    ...(v.invoiceNumber ? [{ name: 'Invoice Number', zh: '发票号码', value: v.invoiceNumber }] : []),
    ...(v.bankAccountName ? [{ name: 'Bank Account name', zh: '银行账户名称', value: v.bankAccountName }] : []),
    ...(v.bankAccountNumber ? [{ name: 'Bank account number', zh: '银行账号', value: v.bankAccountNumber }] : []),
    { name: 'Amount to pay in figures', zh: '应付金额（数字）', value: `${amountText(v.amount)} ${v.currency}`, bold: true },
    ...(v.originalAmount ? [{ name: 'Amount in original currency', zh: '原币金额', value: v.originalAmount, bold: true }] : []),
    { name: 'Currency', zh: '货币', value: v.currency },
  ]
  const words: Field = { name: 'Amount to pay in words', zh: '应付金额（大写）', value: v.amountInWords }

  const cols: Col[] = [
    { name: 'Code Account', zh: '代码账户', get: (e) => e.code },
    { name: 'Code Name', zh: '代号', get: (e) => e.name },
    // Vouchers paying several suppliers show each line's supplier in its own column
    ...(perLineSupplier ? [{ name: 'Supplier / Company name', zh: '公司名称', get: (e: BatchEntry) => e.supplier ?? '' }] : []),
    { name: 'Narration', zh: '摘要', get: (e) => e.narration },
    ...lineColumns.filter((c) => c.align === 'left').map((c) => ({ name: c.label, zh: c.zh, get: (e: BatchEntry) => e.extra?.[c.key] ?? '' })),
    { name: full ? `Debit ${v.currency}` : 'Debit', zh: '借方', right: true, get: (e) => amountText(e.debit) },
    { name: full ? `Credit ${v.currency}` : 'Credit', zh: '贷方', right: true, get: (e) => amountText(e.credit) },
    ...lineColumns.filter((c) => c.align === 'right').map((c) => ({ name: c.label, zh: c.zh, right: true, get: (e: BatchEntry) => e.extra?.[c.key] ?? '' })),
  ]
  const debitIndex = cols.findIndex((c) => c.name.startsWith('Debit'))

  return (
    <div className={`bg-white p-5 leading-snug text-slate-900 sm:p-8 ${full ? 'text-[11px]' : 'text-[12px]'}`}>
      {v.no > 0 && <div className="-mt-2 text-right text-xs font-normal sm:-mt-4">{v.no}</div>}
      <div className="text-center">
        <div className="text-xl font-bold tracking-wide">{en(company)}</div>
        <div className="mt-1 text-sm font-semibold">Journal Voucher and Payment Application</div>
      </div>

      <div className="mt-5 overflow-x-auto"><Grid fields={header} perRow={full ? 3 : 2} /></div>
      <div className="mt-4 overflow-x-auto">
        {full ? <Grid fields={[...supplier, words]} perRow={2} /> : <Grid fields={[...supplier, words]} perRow={1} />}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className={`w-full border-collapse ${full ? 'min-w-[900px]' : 'min-w-[620px]'}`}>
          <thead>
            <tr className="bg-slate-100">
              {cols.map((c) => (
                <th key={c.name} className={`${label} ${c.right ? 'text-right' : 'text-left'}`}>{en(c.name)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {v.entries.map((e) => (
              <tr key={e.row}>
                {cols.map((c) => (
                  <td key={c.name} className={`${value} ${c.right ? 'text-right tabular-nums' : ''}`}>{en(c.get(e))}</td>
                ))}
              </tr>
            ))}
            <tr className="bg-slate-100 font-bold">
              <td colSpan={debitIndex} className={`${value} text-right`}>Total</td>
              <td className={`${value} text-right tabular-nums`}>{amountText(v.totalDebit)}</td>
              <td className={`${value} text-right tabular-nums`}>{amountText(v.totalCredit)}</td>
              {cols.length - debitIndex - 2 > 0 && <td colSpan={cols.length - debitIndex - 2} className={value} />}
            </tr>
          </tbody>
        </table>
      </div>
      {v.difference !== 0 && (
        <div className="mt-2 font-semibold text-red-700">Not balanced: difference {amountText(v.difference)} {v.currency}</div>
      )}
    </div>
  )
}
