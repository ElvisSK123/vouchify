import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity, ArrowLeftRight, BarChart3, Building2, CreditCard, LayoutDashboard, LifeBuoy, LogOut, Menu, ReceiptText, ScrollText, Settings, Users, Wallet,
} from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { APP_URL } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/users', label: 'Users', icon: Users },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/payments', label: 'Payments & Revenue', icon: Wallet },
  { to: '/usage', label: 'Usage Analytics', icon: BarChart3 },
  { to: '/system', label: 'System Monitoring', icon: Activity },
  { to: '/audit', label: 'Audit Logs', icon: ScrollText },
  { to: '/support', label: 'Support', icon: LifeBuoy },
  { to: '/settings', label: 'Founder Settings', icon: Settings },
]

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  return (
    <div className="flex h-full flex-col bg-[#142238] text-white">
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-white/10 px-4">
        <span className="flex size-8 items-center justify-center rounded-lg bg-white text-[#142238]"><ReceiptText className="size-4" /></span>
        <span className="min-w-0">
          <span className="block text-[14.5px] leading-tight font-semibold tracking-tight">Vouchify</span>
          <span className="block text-[11px] leading-tight text-white/60">Founder workspace</span>
        </span>
      </div>
      <nav className="flex flex-col gap-0.5 px-3 pt-4" aria-label="Founder">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={onNavigate}
            className={({ isActive }) => cn(
              'flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium text-white/70 transition-colors hover:bg-white/8 hover:text-white',
              isActive && 'bg-white/12 text-white',
            )}
          >
            <n.icon className="size-4 shrink-0" />
            <span className="truncate">{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto border-t border-white/10 p-3">
        <a href={APP_URL} className="flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium text-white/80 hover:bg-white/8 hover:text-white">
          <ArrowLeftRight className="size-4" /> Company workspace
        </a>
        <div className="mt-2 flex items-center gap-2.5 rounded-lg px-3 py-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/12 text-[11px] font-semibold">
            {(user?.name ?? '?').split(/\s+/).map((s) => s[0]).join('').slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold">{user?.name}</span>
            <span className="block truncate text-[11px] text-white/60">Founder</span>
          </span>
          <button type="button" onClick={logout} className="rounded-md p-1.5 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Sign out" title="Sign out"><LogOut className="size-4" /></button>
        </div>
      </div>
    </div>
  )
}

/** Layout of the admin site: navy sidebar, warm off-white page, and a way back to the company workspace. */
export default function FounderLayout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const current = [...NAV].reverse().find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)))
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="min-h-screen bg-[#F8F9F7]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block"><Sidebar /></aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 border-none p-0">
          <SheetTitle className="sr-only">Founder navigation</SheetTitle>
          <Sidebar onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-[#E6E8E3] bg-[#F8F9F7]/90 px-4 backdrop-blur sm:px-6">
          <button type="button" onClick={() => setOpen(true)} className="-ml-1 rounded-md p-2 text-[#142238] hover:bg-black/5 lg:hidden" aria-label="Open menu"><Menu className="size-5" /></button>
          <span className="inline-flex items-center rounded-md bg-[#142238] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white">ADMIN</span>
          <span className="truncate text-sm font-medium text-[#142238]">{current?.label ?? 'Founder'}</span>
          <span className="ml-auto hidden text-[13px] text-[#5F6B7E] sm:block">{today}</span>
        </header>
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
