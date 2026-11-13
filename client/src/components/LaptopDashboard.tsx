import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BookOpen, CheckCircle2, Clock, FileEdit, FileSpreadsheet, FolderKanban, LayoutDashboard, Plus, ReceiptText, Wallet,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const SCREEN_W = 960
const SCREEN_H = 600

const NAV = [
  { label: 'Dashboard', icon: LayoutDashboard, active: true },
  { label: 'Vouchers', icon: ReceiptText },
  { label: 'Excel to Voucher', icon: FileSpreadsheet },
  { label: 'Projects', icon: FolderKanban },
  { label: 'Chart of accounts', icon: BookOpen },
]

const TILES = [
  { label: 'Drafts', value: '8', sub: '4,612,400 RWF', icon: FileEdit },
  { label: 'Awaiting approval', value: '5', sub: '3,265,138 RWF', icon: Clock },
  { label: 'Approved, not paid', value: '3', sub: '20,065,476 RWF', icon: CheckCircle2 },
  { label: 'This month', value: '54', sub: '366,832,202 RWF', icon: Wallet },
]

const STATUS = {
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Approved: 'bg-blue-50 text-blue-700 border-blue-200',
  'Awaiting approval': 'bg-amber-50 text-amber-800 border-amber-200',
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
}

const RECENT: [string, string, string, string, keyof typeof STATUS][] = [
  ['JV-0119', '06/01/2026', 'PRIME INSURANCE Ltd', '17,115,476', 'Paid'],
  ['JV-0187', '19/01/2026', 'HLB MN Ltd', '2,950,000', 'Approved'],
  ['JV-0179', '23/01/2026', 'WASAC UTILITY LTD', '88,938', 'Awaiting approval'],
  ['JV-0118', '26/01/2026', 'KENSRIN COMPANY Ltd', '637,200', 'Draft'],
  ['JV-0154', '27/01/2026', 'MUNEZA MODESTE', '3,600,000', 'Draft'],
]

const PROJECTS: [string, number, string][] = [
  ['MUHANGA PROJECT', 100, '366.8M'],
  ['MUVUMBA PROJECT', 46, '168.4M'],
  ['RWEMPASHA PROJECT', 28, '102.7M'],
]

function Screen() {
  return (
    <div className="flex h-full w-full bg-[oklch(0.975_0.003_260)] text-slate-900" style={{ fontSize: 13 }}>
      <aside className="flex w-[190px] shrink-0 flex-col bg-sidebar p-4 text-sidebar-foreground">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-white"><ReceiptText className="size-5" /></span>
          <span className="text-base font-semibold text-white">Vouchify</span>
        </div>
        <nav className="mt-7 space-y-1">
          {NAV.map(({ label, icon: Icon, active }) => (
            <div key={label} className={cn('flex items-center gap-2.5 rounded-md px-3 py-2', active ? 'bg-sidebar-accent text-white' : 'text-sidebar-foreground/75')}>
              <Icon className="size-4" /> {label}
            </div>
          ))}
        </nav>
        <div className="mt-auto text-[11px] text-sidebar-foreground/50">Journal Voucher &amp; Payment Application</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-end gap-3 border-b bg-white px-6">
          <span className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-medium text-white"><Plus className="size-4" /> New voucher</span>
          <span className="flex size-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold">AM</span>
        </header>
        <main className="flex-1 space-y-4 overflow-hidden p-6">
          <div>
            <div className="text-xl font-semibold">Welcome, Alice</div>
            <div className="text-slate-500">Overview of journal vouchers and payment applications.</div>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {TILES.map(({ label, value, sub, icon: Icon }) => (
              <div key={label} className="flex items-start justify-between rounded-xl border bg-white p-3.5">
                <div>
                  <div className="text-xs text-slate-500">{label}</div>
                  <div className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">{sub}</div>
                </div>
                <span className="rounded-lg bg-primary/10 p-1.5 text-primary"><Icon className="size-4" /></span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 rounded-xl border bg-white">
              <div className="px-4 pt-3 pb-2 font-semibold">Recent vouchers</div>
              <table className="w-full text-[12px]">
                <thead className="text-left text-slate-500">
                  <tr className="border-y"><th className="py-1.5 pl-4 font-medium">Voucher</th><th className="font-medium">Payee</th><th className="text-right font-medium">Amount</th><th className="pr-4 pl-3 font-medium">Status</th></tr>
                </thead>
                <tbody>
                  {RECENT.map(([ref, date, payee, amount, status]) => (
                    <tr key={ref} className="border-b last:border-0">
                      <td className="py-1.5 pl-4"><div className="font-medium text-primary">{ref}</div><div className="text-[10px] text-slate-400">{date}</div></td>
                      <td>{payee}</td>
                      <td className="text-right tabular-nums">{amount} <span className="text-[10px] text-slate-400">RWF</span></td>
                      <td className="pr-4 pl-3"><span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap', STATUS[status])}>{status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <div className="font-semibold">Approved spend by project</div>
              <div className="mt-4 space-y-4">
                {PROJECTS.map(([name, pct, total]) => (
                  <div key={name}>
                    <div className="flex justify-between text-[11px]"><span className="font-medium">{name}</span><span className="text-slate-500 tabular-nums">{total}</span></div>
                    <div className="mt-1.5 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

/**
 * The laptop frame (bezel, camera, base). What is shown on its 960 x 600 screen can be swapped with `children`;
 * without children it shows the Vouchify dashboard.
 */
export default function LaptopDashboard({ children, label = 'The Vouchify dashboard shown on a laptop', className }: { children?: ReactNode; label?: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.5)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const update = () => setScale(el.clientWidth / SCREEN_W)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div className={`landing-float mx-auto w-full ${className ?? 'max-w-2xl'}`} role="img" aria-label={label}>
      <div className="rounded-t-2xl bg-slate-900 p-[2.2%] pb-[2.6%] shadow-2xl ring-1 ring-slate-950/20">
        <div className="mx-auto mb-[1.2%] size-1.5 rounded-full bg-slate-600" aria-hidden />
        <div ref={box} className="relative overflow-hidden rounded-md bg-white" style={{ aspectRatio: `${SCREEN_W} / ${SCREEN_H}` }}>
          <div className="pointer-events-none absolute top-0 left-0 origin-top-left select-none" style={{ width: SCREEN_W, height: SCREEN_H, transform: `scale(${scale})` }} aria-hidden>
            {children ?? <Screen />}
          </div>
        </div>
      </div>
      <div className="relative -mx-[7%] h-3 rounded-b-xl bg-gradient-to-b from-slate-300 to-slate-400 shadow-lg sm:h-4">
        <div className="absolute top-0 left-1/2 h-1.5 w-[16%] -translate-x-1/2 rounded-b-md bg-slate-400/80" />
      </div>
    </div>
  )
}
