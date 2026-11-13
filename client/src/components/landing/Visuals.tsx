import { motion } from 'framer-motion'
import {
  AlertTriangle, ArrowRight, Check, FileArchive, FileSpreadsheet, FileText, KeyRound, ReceiptText, SlidersHorizontal, UploadCloud,
} from 'lucide-react'
import { COBALT, NAVY, VOUCHERS, amount } from './demoData'

const ease = [0.22, 1, 0.36, 1] as const
const inView = { once: true, margin: '-80px' } as const

/** Shared surface for every product preview on the page */
export function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-[#e4e7e2] bg-white shadow-[0_24px_60px_-32px_rgba(20,34,56,0.35)] ${className}`} style={{ color: NAVY }}>
      {children}
    </div>
  )
}

function PanelBar({ icon: Icon, title, right }: { icon: typeof FileText; title: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b border-[#eceee9] px-4 py-3 text-sm">
      <Icon className="size-4 text-slate-500" />
      <span className="font-medium">{title}</span>
      <span className="ml-auto text-xs text-slate-400">{right}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ Feature 01 */

const MAPPING: [string, string, string][] = [
  ['Posting Date', '14/03/2026', 'Date'],
  ['Num', 'JE-0412', 'Voucher number'],
  ['Memo', 'Fuel, March', 'Narration'],
  ['GL Account', 'Transport', 'Account name'],
  ['Amount (USD)', '1,250.00', 'Amount'],
  ['Dr/Cr', 'Dr', 'Debit / credit'],
]

export function ColumnMappingVisual() {
  return (
    <Panel>
      <PanelBar icon={FileSpreadsheet} title="GL_export_Q1.csv" right="6 columns recognised" />
      <div className="divide-y divide-[#f0f1ee]">
        {MAPPING.map(([head, sample, use], i) => (
          <motion.div
            key={head}
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-2.5 text-sm sm:px-5"
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={inView}
            transition={{ delay: i * 0.08, duration: 0.5, ease }}
          >
            <div className="min-w-0">
              <div className="truncate font-medium">{head}</div>
              <div className="truncate text-xs text-slate-400">{sample}</div>
            </div>
            <ArrowRight className="size-4 text-slate-300" />
            <motion.span
              className="justify-self-start rounded-full px-2.5 py-1 text-xs font-medium"
              initial={{ backgroundColor: '#f1f3f0', color: '#8a93a1' }}
              whileInView={{ backgroundColor: '#eaf0fc', color: COBALT }}
              viewport={inView}
              transition={{ delay: 0.5 + i * 0.12, duration: 0.4 }}
            >
              {use}
            </motion.span>
          </motion.div>
        ))}
      </div>
      <div className="flex items-start gap-2 border-t border-[#eceee9] bg-[#fafbf9] px-4 py-3 text-xs text-slate-500 sm:px-5">
        <SlidersHorizontal className="mt-px size-3.5 shrink-0" />
        <p>Something guessed wrong? Change it in <span className="font-medium" style={{ color: NAVY }}>Column matching</span> and read the file again.</p>
      </div>
    </Panel>
  )
}

/* ------------------------------------------------------------------ Feature 02 */

export function ValidationVisual() {
  const rows = VOUCHERS.slice(0, 4)
  return (
    <Panel>
      <PanelBar icon={ReceiptText} title="Balance check" right="4 of 12 shown" />
      <div className="divide-y divide-[#f0f1ee] text-sm tabular-nums">
        {rows.map((v, i) => (
          <div key={v.ref} className={`grid grid-cols-[2.25rem_1fr_auto] items-center gap-3 px-4 py-3 sm:px-5 ${v.review ? 'bg-amber-50/60' : ''}`}>
            <span className="text-xs text-slate-400">No. {v.no}</span>
            <div className="min-w-0">
              <div className="truncate font-medium">{v.ref} · {v.payee}</div>
              <div className="text-xs text-slate-500">Dr {amount(v.debit)} · Cr {amount(v.credit)}</div>
            </div>
            <motion.span
              initial={{ opacity: 0, scale: 0.7 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={inView}
              transition={{ delay: 0.3 + i * 0.25, duration: 0.35, ease }}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${v.review ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}
            >
              {v.review ? <AlertTriangle className="size-3" /> : <Check className="size-3" />}
              {v.review ? 'Needs review' : 'Balanced'}
            </motion.span>
          </div>
        ))}
      </div>
      <motion.div
        className="m-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:mx-5"
        initial={{ opacity: 0, y: 8 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={inView}
        transition={{ delay: 1.4, duration: 0.45, ease }}
      >
        <div className="flex items-center gap-2 font-medium"><AlertTriangle className="size-4" /> Not balanced</div>
        <div className="mt-1 text-amber-800/90">Debit 1,250,000 vs credit 1,200,000. Difference 50,000 RWF.</div>
      </motion.div>
    </Panel>
  )
}

/* ------------------------------------------------------------------ Feature 03 */

export function ExportVisual() {
  const docs = VOUCHERS.slice(0, 3)
  const files = ['001_Voucher_PV-101.pdf', '002_Voucher_PV-102.pdf', '003_Voucher_PV-103.pdf', '004_Voucher_PV-104.pdf']
  return (
    <div className="relative">
      <div className="relative mx-auto h-[250px] max-w-md sm:h-[270px]">
        {docs.map((v, i) => (
          <motion.div
            key={v.ref}
            className="absolute inset-x-6 top-0 rounded-xl border border-[#e4e7e2] bg-white p-5 shadow-[0_20px_50px_-30px_rgba(20,34,56,0.45)] sm:inset-x-10"
            style={{ color: NAVY, zIndex: 3 - i }}
            initial={{ y: 0, rotate: 0, opacity: 0 }}
            whileInView={{ y: i * 18, rotate: (i - 1) * 2.2, opacity: 1 - i * 0.12 }}
            viewport={inView}
            transition={{ delay: i * 0.15, duration: 0.7, ease }}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] tracking-wide text-slate-400 uppercase">Journal voucher and payment application</div>
                <div className="mt-1 font-semibold">{v.payee}</div>
              </div>
              <div className="text-sm font-bold">No. {v.no}</div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <span className="text-slate-400">Date</span><span>{v.date}</span>
              <span className="text-slate-400">Voucher number</span><span>{v.ref}</span>
              <span className="text-slate-400">Amount</span><span className="font-semibold tabular-nums">{amount(v.amount)} RWF</span>
            </div>
            <div className="mt-3 rounded-lg bg-[#f6f7f4] px-3 py-2 text-xs text-slate-600">{v.words}</div>
          </motion.div>
        ))}
      </div>
      <Panel className="relative z-10 mx-auto -mt-6 max-w-sm">
        <PanelBar icon={FileArchive} title="Generated_Vouchers.zip" right="12 PDFs" />
        <ul className="divide-y divide-[#f0f1ee] text-sm">
          {files.map((f, i) => (
            <motion.li
              key={f}
              className="flex items-center gap-2.5 px-4 py-2"
              initial={{ opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={inView}
              transition={{ delay: 0.6 + i * 0.1, duration: 0.4, ease }}
            >
              <FileText className="size-4 text-red-500/80" />
              <span className="truncate font-mono text-xs">{f}</span>
            </motion.li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}

/* ------------------------------------------------------------------ How it works previews */

export function StepUpload() {
  return (
    <Panel>
      <PanelBar icon={UploadCloud} title="Excel to Voucher" />
      <div className="p-5 sm:p-6">
        <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-[#cdd6e6] bg-[#f7f9fd] px-6 py-8 text-center">
          <UploadCloud className="size-8" style={{ color: COBALT }} />
          <div className="mt-3 font-medium">Drop your Excel or CSV file</div>
          <div className="mt-1 text-sm text-slate-500">Journals, payment lists, bank statements and ERP exports</div>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#eceee9] px-3.5 py-2.5 text-sm">
          <FileSpreadsheet className="size-4 text-emerald-700" />
          <span className="font-medium">March_2026_payments.xlsx</span>
          <span className="ml-auto text-xs text-slate-400">186 rows</span>
        </div>
      </div>
    </Panel>
  )
}

export function StepReview() {
  return <ValidationVisual />
}

export function StepExport() {
  return (
    <Panel>
      <PanelBar icon={FileArchive} title="12 vouchers ready" />
      <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 sm:p-6">
        {VOUCHERS.slice(0, 6).map((v) => (
          <div key={v.ref} className="rounded-lg border border-[#eceee9] p-3 text-xs">
            <div className="flex justify-between text-slate-400"><span>{v.ref}</span><span className="font-semibold" style={{ color: NAVY }}>No. {v.no}</span></div>
            <div className="mt-1.5 truncate font-medium">{v.payee}</div>
            <div className="mt-1 tabular-nums">{amount(v.amount)} RWF</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 border-t border-[#eceee9] px-5 py-3 sm:px-6">
        <span className="rounded-lg border border-[#e4e7e2] px-3 py-1.5 text-sm font-medium">Download PDF</span>
        <span className="rounded-lg px-3 py-1.5 text-sm font-medium text-white" style={{ background: COBALT }}>Download ZIP</span>
      </div>
    </Panel>
  )
}

/* ------------------------------------------------------------------ Teams */

const MEMBERS: [string, string, string][] = [
  ['Aline Mukamana', 'Administrator', 'AM'],
  ['Jean Bosco Niyonzima', 'Accountant', 'JN'],
  ['Wei Zhang', 'Approver', 'WZ'],
  ['Eric Habimana', 'Viewer', 'EH'],
]
const RECENT: [string, string, string, string][] = [
  ['JV-1042', 'Guardian Security', '850,000', 'Approved'],
  ['JV-1041', 'Kigali Hardware', '2,400,000', 'Paid'],
  ['JV-1040', 'Rwanda Energy Group', '1,200,000', 'Submitted'],
]
const STATUS_TONE: Record<string, string> = { Approved: 'bg-[#eaf0fc] text-[#3267D6]', Paid: 'bg-emerald-50 text-emerald-700', Submitted: 'bg-amber-50 text-amber-800' }

export function WorkspaceVisual() {
  return (
    <Panel>
      <div className="flex items-center justify-between border-b border-[#eceee9] px-5 py-4">
        <div>
          <div className="text-xs text-slate-400">Company workspace</div>
          <div className="font-semibold">Kigali Build Co. Ltd</div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-[#e4e7e2] bg-[#fafbf9] px-3 py-1.5 text-xs">
          <KeyRound className="size-3.5 text-slate-500" />
          <span className="text-slate-500">Join code</span>
          <span className="font-mono font-semibold tracking-widest">K7PQ-M2XD</span>
        </div>
      </div>
      <div className="grid sm:grid-cols-2">
        <div className="border-b border-[#eceee9] p-5 sm:border-r sm:border-b-0">
          <div className="text-xs font-medium tracking-wide text-slate-400 uppercase">Team</div>
          <ul className="mt-3 space-y-3">
            {MEMBERS.map(([name, role, initials]) => (
              <li key={name} className="flex items-center gap-3 text-sm">
                <span className="flex size-8 items-center justify-center rounded-full bg-[#eaf0fc] text-xs font-semibold" style={{ color: COBALT }}>{initials}</span>
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <span className="text-xs text-slate-500">{role}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium tracking-wide text-slate-400 uppercase">Recent vouchers</div>
          <ul className="mt-3 space-y-3">
            {RECENT.map(([ref, payee, amt, status]) => (
              <li key={ref} className="flex items-center gap-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{payee}</div>
                  <div className="text-xs text-slate-400 tabular-nums">{ref} · {amt} RWF</div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[status]}`}>{status}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  )
}
