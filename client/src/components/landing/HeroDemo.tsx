import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Check, Download, Eye, FileSpreadsheet, Loader2, MousePointer2, ReceiptText, UploadCloud } from 'lucide-react'
import { COBALT, NAVY, ROWS, SHEET_FILE, TOTAL_VOUCHERS, VOUCHERS, amount } from './demoData'

/**
 * The animated "spreadsheet to vouchers" story shown on the laptop screen. Drawn on a 960 x 600 canvas
 * that the laptop scales down. Purely illustrative: it does not read any file.
 */

export const STAGES = ['Spreadsheet', 'Processing', 'Validation', 'Vouchers'] as const
const DURATION = [4200, 4200, 4000, 5600] // ms per stage

const ease = [0.22, 1, 0.36, 1] as const

/** Runs the four stages in a loop while visible. Reduced motion: shows the final stage, no loop. */
export function useDemoLoop(reduced: boolean, active: boolean) {
  const [stage, setStage] = useState(reduced ? 3 : 0)
  const [run, setRun] = useState(0)
  useEffect(() => {
    if (reduced) {
      setStage(3)
      return
    }
    if (!active) return
    const t = setTimeout(() => setStage((s) => (s + 1) % STAGES.length), DURATION[stage])
    return () => clearTimeout(t)
  }, [stage, reduced, active, run])
  const replay = useCallback(() => {
    setStage(0)
    setRun((r) => r + 1)
  }, [])
  return { stage, replay, run }
}

function AppChrome({ children, stage }: { children: React.ReactNode; stage: number }) {
  return (
    <div className="flex h-full w-full flex-col bg-[#F8F9F7]" style={{ color: NAVY, fontSize: 15 }}>
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg text-white" style={{ background: COBALT }}><ReceiptText className="size-[18px]" /></span>
          <span className="text-[17px] font-semibold tracking-tight">Vouchify</span>
          <span className="ml-3 text-slate-400">/</span>
          <span className="ml-1 text-slate-500">Excel to Voucher</span>
        </div>
        <div className="flex items-center gap-1.5">
          {STAGES.map((s, i) => (
            <span key={s} className="h-1.5 rounded-full transition-all duration-500" style={{ width: i === stage ? 28 : 8, background: i <= stage ? COBALT : '#d6dbe3' }} />
          ))}
        </div>
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  )
}

function Sheet({ compact = false, highlight = false }: { compact?: boolean; highlight?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_18px_50px_-20px_rgba(20,34,56,0.35)]">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-[#f3f6f2] px-4 py-2.5 text-[13px]">
        <FileSpreadsheet className="size-4 text-emerald-700" />
        <span className="font-medium">{SHEET_FILE}</span>
        <span className="ml-auto text-slate-400">Sheet1</span>
      </div>
      <table className="w-full border-collapse text-[12.5px] tabular-nums">
        <thead>
          <tr className="bg-slate-50 text-left text-[11px] tracking-wide text-slate-500 uppercase">
            {['Date', 'Reference', 'Description', 'Debit', 'Credit', 'Currency'].map((h, i) => (
              <th key={h} className={`border-b border-slate-200 px-3 py-2 font-medium ${i >= 3 && i <= 4 ? 'text-right' : ''}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.slice(0, compact ? 6 : 8).map((r, i) => (
            <tr key={i} className={`border-b border-slate-100 last:border-0 ${highlight && i >= 6 ? 'bg-amber-50' : ''}`}>
              <td className="px-3 py-[7px] text-slate-500">{r.date}</td>
              <td className="px-3 font-medium">{r.ref}</td>
              <td className="px-3 whitespace-nowrap">{r.description}</td>
              <td className="px-3 text-right">{amount(r.debit)}</td>
              <td className="px-3 text-right">{amount(r.credit)}</td>
              <td className="px-3 text-slate-500">{r.currency}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Stage 1: the spreadsheet is dragged into the upload area */
function StageSheet() {
  return (
    <div className="absolute inset-0 p-7">
      <motion.div
        className="absolute top-7 left-7 w-[560px]"
        initial={{ opacity: 0, y: 24, rotate: -1.5 }}
        animate={{ opacity: [0, 1, 1, 1, 0.9], y: [24, 0, 0, 0, 20], x: [0, 0, 0, 250, 270], rotate: [-1.5, -1, -1, 0.5, 0], scale: [1, 1, 1, 0.62, 0.5] }}
        transition={{ duration: 4, times: [0, 0.2, 0.45, 0.85, 1], ease }}
      >
        <Sheet />
      </motion.div>
      <motion.div
        className="absolute right-7 bottom-7 flex h-[220px] w-[300px] flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center"
        initial={{ opacity: 0, borderColor: '#cbd3df' }}
        animate={{ opacity: 1, borderColor: ['#cbd3df', '#cbd3df', COBALT], backgroundColor: ['#ffffff00', '#ffffff00', '#3267d60f'] }}
        transition={{ duration: 3.6, times: [0, 0.6, 0.9], delay: 0.3 }}
      >
        <UploadCloud className="size-9" style={{ color: COBALT }} />
        <div className="mt-3 font-semibold">Drop your Excel or CSV file</div>
        <div className="mt-1 text-[13px] text-slate-500">.xlsx, .xls or .csv</div>
      </motion.div>
      <motion.div
        className="absolute"
        initial={{ opacity: 0, left: 420, top: 300 }}
        animate={{ opacity: [0, 1, 1, 1, 0], left: [420, 420, 420, 700, 720], top: [300, 300, 300, 440, 450] }}
        transition={{ duration: 4, times: [0, 0.3, 0.45, 0.85, 1], ease }}
      >
        <MousePointer2 className="size-7 fill-white drop-shadow" style={{ color: NAVY }} />
      </motion.div>
    </div>
  )
}

const STEPS = ['Reading spreadsheet', 'Grouping transactions', 'Checking balances', 'Generating vouchers']

/** Stage 2: progress and rows reorganising into voucher groups */
function StageProcessing() {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 950)
    return () => clearInterval(t)
  }, [])
  const groups = ['PV-101', 'PV-102', 'PV-103', 'PV-104']
  return (
    <div className="absolute inset-0 grid grid-cols-[300px_1fr] gap-6 p-7">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="text-[13px] text-slate-500">{SHEET_FILE}</div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <motion.div className="h-full rounded-full" style={{ background: COBALT }} initial={{ width: '4%' }} animate={{ width: '100%' }} transition={{ duration: 3.8, ease: 'easeInOut' }} />
        </div>
        <ul className="mt-5 space-y-3.5 text-[14px]">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2.5" style={{ color: i <= step ? NAVY : '#a3acb9' }}>
              {i < step ? (
                <span className="flex size-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><Check className="size-3.5" /></span>
              ) : i === step ? (
                <Loader2 className="size-5 animate-spin" style={{ color: COBALT }} />
              ) : (
                <span className="size-5 rounded-full border border-slate-200" />
              )}
              {s}
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-3">
        {groups.map((g, gi) => (
          <motion.div
            key={g}
            className="rounded-xl border border-slate-200 bg-white"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9 + gi * 0.35, duration: 0.5, ease }}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 text-[13px]">
              <span className="font-semibold">{g}</span>
              <span className="text-slate-400">2 lines</span>
            </div>
            {ROWS.filter((r) => r.ref === g).map((r, i) => (
              <motion.div
                key={i}
                className="grid grid-cols-[1fr_110px_110px] px-4 py-1.5 text-[12.5px] tabular-nums"
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.1 + gi * 0.35 + i * 0.12, duration: 0.45, ease }}
              >
                <span>{r.description}</span>
                <span className="text-right">{amount(r.debit)}</span>
                <span className="text-right">{amount(r.credit)}</span>
              </motion.div>
            ))}
          </motion.div>
        ))}
      </div>
    </div>
  )
}

/** Stage 3: every voucher is checked; one is flagged */
function StageValidation() {
  return (
    <div className="absolute inset-0 p-7">
      <div className="mb-4 flex items-baseline justify-between">
        <div className="text-[18px] font-semibold">Checking every voucher</div>
        <div className="text-[13px] text-slate-500">Debit must equal credit</div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[70px_100px_1fr_130px_130px_150px] border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-[11px] tracking-wide text-slate-500 uppercase">
          <span>No.</span><span>Voucher</span><span>Payee</span><span className="text-right">Debit</span><span className="text-right">Credit</span><span className="text-right">Check</span>
        </div>
        {VOUCHERS.slice(0, 5).map((v, i) => (
          <div key={v.ref} className={`grid grid-cols-[70px_100px_1fr_130px_130px_150px] items-center border-b border-slate-100 px-5 py-3 text-[14px] tabular-nums last:border-0 ${v.review ? 'bg-amber-50/70' : ''}`}>
            <span className="text-slate-400">{v.no}</span>
            <span className="font-semibold">{v.ref}</span>
            <span>{v.payee}</span>
            <span className="text-right">{amount(v.debit)}</span>
            <span className="text-right">{amount(v.credit)}</span>
            <span className="flex justify-end">
              <motion.span
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 + i * 0.45, duration: 0.35, ease }}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ${v.review ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}
              >
                {v.review ? <AlertTriangle className="size-3.5" /> : <Check className="size-3.5" />}
                {v.review ? 'Needs review' : 'Balanced'}
              </motion.span>
            </span>
          </div>
        ))}
      </div>
      <motion.div
        className="mt-4 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[14px] text-amber-900"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.4, duration: 0.45, ease }}
      >
        <AlertTriangle className="size-4 shrink-0" />
        <span><b>PV-104</b> is not balanced: debit 1,250,000 vs credit 1,200,000, a difference of <b>50,000 RWF</b>. Flagged before export.</span>
      </motion.div>
    </div>
  )
}

function MiniVoucher({ v, delay }: { v: (typeof VOUCHERS)[number]; delay: number }) {
  return (
    <motion.div
      className="relative rounded-xl border border-slate-200 bg-white p-4 shadow-[0_10px_30px_-18px_rgba(20,34,56,0.4)]"
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.5, ease }}
    >
      <div className="flex items-start justify-between">
        <div className="text-[11px] tracking-wide text-slate-400 uppercase">Payment voucher</div>
        <div className="text-[13px] font-bold">No. {v.no}</div>
      </div>
      <div className="mt-2 text-[14px] font-semibold">{v.payee}</div>
      <div className="text-[12px] text-slate-500">{v.ref} · {v.date}</div>
      <div className="mt-2.5 text-[17px] font-semibold tabular-nums">{amount(v.amount)} <span className="text-[11px] font-medium text-slate-400">RWF</span></div>
      <div className="mt-1 line-clamp-1 text-[11px] text-slate-500">{v.words}</div>
      <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] tabular-nums text-slate-500">
        <span>Dr {amount(v.debit)}</span>
        <span>Cr {amount(v.credit)}</span>
      </div>
      {v.review && (
        <span className="absolute top-3 right-14 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
          <AlertTriangle className="size-3" /> Review
        </span>
      )}
    </motion.div>
  )
}

/** Stage 4: finished voucher previews, summary and export actions */
function StageResults() {
  return (
    <div className="absolute inset-0 flex flex-col p-7">
      <motion.div
        className="mb-4 flex items-center justify-between"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease }}
      >
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><Check className="size-5" /></span>
          <div>
            <div className="text-[18px] font-semibold">{TOTAL_VOUCHERS} vouchers generated. 1 needs review.</div>
            <div className="text-[13px] text-slate-500">From 26 transactions in {SHEET_FILE}</div>
          </div>
        </div>
        <div className="flex gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[14px] font-medium"><Eye className="size-4" /> Preview Vouchers</span>
          <motion.span
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[14px] font-medium text-white"
            style={{ background: COBALT }}
            animate={{ boxShadow: ['0 0 0 0 rgba(50,103,214,0)', '0 0 0 6px rgba(50,103,214,0.18)', '0 0 0 0 rgba(50,103,214,0)'] }}
            transition={{ delay: 2.2, duration: 1.6, repeat: 1 }}
          >
            <Download className="size-4" /> Download ZIP
          </motion.span>
        </div>
      </motion.div>
      <div className="grid flex-1 grid-cols-3 gap-4">
        {VOUCHERS.map((v, i) => <MiniVoucher key={v.ref} v={v} delay={0.35 + i * 0.16} />)}
      </div>
    </div>
  )
}

export default function HeroDemo({ stage, run }: { stage: number; run: number }) {
  const key = `${run}-${stage}`
  const views = [StageSheet, StageProcessing, StageValidation, StageResults]
  const View = views[stage]
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div ref={ref} className="h-full w-full">
      <AppChrome stage={stage}>
        <AnimatePresence mode="wait">
          <motion.div
            key={key}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, filter: 'blur(2px)' }}
            transition={{ duration: 0.35 }}
          >
            <View />
          </motion.div>
        </AnimatePresence>
      </AppChrome>
    </div>
  )
}
