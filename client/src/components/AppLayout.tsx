import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen, ChevronsLeft, CircleHelp, Settings, ChevronsRight, FileSpreadsheet, FolderKanban, KeyRound, LayoutDashboard, LogOut, Menu, Plus,
  MoreHorizontal, ReceiptText, Search, Upload, UserRound, Users,
} from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { can, roleLabels } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import ChangePasswordDialog from './ChangePasswordDialog'
import NotificationBell from './NotificationBell'

type Item = { to: string; label: string; icon: typeof LayoutDashboard; show: boolean }

const COLLAPSE_KEY = 'vouchify.sidebar.collapsed'
const readCollapsed = () => { try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false } }

/** Page names for the header, matched on the first path segment. */
const titles: Record<string, string> = {
  '': 'Dashboard', vouchers: 'Vouchers', 'excel-to-voucher': 'Excel to Voucher', projects: 'Projects',
  accounts: 'Chart of accounts', users: 'Team members', company: 'Settings', settings: 'Settings', help: 'Help & Support',
}

function useNavItems() {
  const { user } = useAuth()
  const main: Item[] = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/vouchers', label: 'Vouchers', icon: ReceiptText, show: true },
    { to: '/excel-to-voucher', label: 'Excel to Voucher', icon: FileSpreadsheet, show: true },
    { to: '/projects', label: 'Projects', icon: FolderKanban, show: true },
  ]
  const workspace: Item[] = [
    { to: '/accounts', label: 'Chart of accounts', icon: BookOpen, show: true },
    { to: '/users', label: 'Team Members', icon: Users, show: can(user, 'admin') },
    { to: '/settings', label: 'Settings', icon: Settings, show: true },
    { to: '/help', label: 'Help & Support', icon: CircleHelp, show: true },
  ]
  return { main: main.filter((i) => i.show), workspace: workspace.filter((i) => i.show) }
}

function NavItem({ item, collapsed, onNavigate }: { item: Item; collapsed: boolean; onNavigate?: () => void }) {
  const link = (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          collapsed && 'justify-center px-0',
          isActive && 'bg-sidebar-accent text-sidebar-accent-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-primary" aria-hidden />}
          <item.icon className={cn('size-4 shrink-0', isActive ? 'text-primary' : 'text-sidebar-foreground/70')} />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </>
      )}
    </NavLink>
  )
  if (!collapsed) return link
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  )
}

function SidebarBody({ collapsed, onNavigate, onToggle, onChangePassword }: { collapsed: boolean; onNavigate?: () => void; onToggle?: () => void; onChangePassword: () => void }) {
  const { user } = useAuth()
  const { main, workspace } = useNavItems()
  return (
    <>
      <div className={cn('flex h-14 shrink-0 items-center gap-2 border-b border-sidebar-border px-3', collapsed && 'justify-center px-0')}>
        {collapsed && onToggle ? (
          // Collapsed: the logo turns into the expand arrows on hover/focus
          <button type="button" onClick={onToggle} aria-label="Expand sidebar" className="group/logo relative flex size-8 items-center justify-center rounded-lg">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity group-hover/logo:opacity-0 group-focus-visible/logo:opacity-0">
              <ReceiptText className="size-4" />
            </span>
            <ChevronsRight className="absolute size-4 text-sidebar-foreground opacity-0 transition-opacity group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100" />
          </button>
        ) : (
          <>
            <Link to="/" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 py-1">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <ReceiptText className="size-4" />
              </span>
              <span className="text-[15px] font-semibold tracking-tight text-sidebar-accent-foreground">Vouchify</span>
            </Link>
            {onToggle && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" onClick={onToggle} aria-label="Collapse sidebar" className="flex size-7 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                    <ChevronsLeft className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Collapse sidebar</TooltipContent>
              </Tooltip>
            )}
          </>
        )}
      </div>
      {!collapsed && (
        <div className="px-3 pt-3">
          <div className="flex items-center gap-2.5 rounded-lg border border-sidebar-border px-2.5 py-2" title={user?.company?.name}>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-[#142238] text-[11px] font-semibold text-white">
              {(user?.company?.name ?? '?').trim().slice(0, 2).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-bold tracking-tight text-sidebar-accent-foreground">{user?.company?.name ?? 'Company'}</span>
              <span className="block text-[11px] text-sidebar-foreground/70">Company workspace</span>
            </span>
          </div>
        </div>
      )}
      <nav className="flex flex-col gap-0.5 px-3 pt-4" aria-label="Main">
        {!collapsed && <div className="px-3 pb-1.5 text-[11px] font-medium text-sidebar-foreground/60">Workspace</div>}
        {main.map((i) => <NavItem key={i.to} item={i} collapsed={collapsed} onNavigate={onNavigate} />)}
      </nav>
      <nav className="mt-auto flex flex-col gap-0.5 border-t border-sidebar-border px-3 py-3" aria-label="Settings">
        {workspace.map((i) => <NavItem key={i.to} item={i} collapsed={collapsed} onNavigate={onNavigate} />)}
      </nav>
      <AccountMenu collapsed={collapsed} onNavigate={onNavigate} onChangePassword={onChangePassword} />
    </>
  )
}

/** The signed-in person at the bottom of the sidebar; the "…" button opens their menu. */
function AccountMenu({ collapsed, onNavigate, onChangePassword }: { collapsed: boolean; onNavigate?: () => void; onChangePassword: () => void }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const go = (to: string) => { onNavigate?.(); navigate(to) }
  const initials = (user?.name ?? '?').split(/\s+/).map((s) => s[0]).join('').slice(0, 2).toUpperCase()
  const avatar = (
    <Avatar className="size-8 shrink-0">
      <AvatarFallback className="bg-[#EEF2F7] text-[11px] font-semibold text-[#142238]">{initials}</AvatarFallback>
    </Avatar>
  )
  return (
    <div className="border-t border-sidebar-border p-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account menu"
            className={cn('group flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/40 data-[state=open]:bg-sidebar-accent', collapsed && 'justify-center')}
          >
            {avatar}
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-sidebar-accent-foreground">{user?.name}</span>
                  <span className="block truncate text-xs text-sidebar-foreground/75">{user && roleLabels[user.role]}</span>
                </span>
                <MoreHorizontal className="size-4 shrink-0 text-sidebar-foreground/60 group-hover:text-sidebar-accent-foreground" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side={collapsed ? 'right' : 'top'} align={collapsed ? 'end' : 'start'} sideOffset={8} className="w-64">
          <DropdownMenuLabel className="flex items-center gap-2.5">
            {avatar}
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{user?.name}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">{user?.email}</span>
            </span>
          </DropdownMenuLabel>
          <div className="mx-2.5 mb-1.5 truncate rounded-md bg-[#F6F7F9] px-2 py-1 text-[11px] text-muted-foreground">{user && roleLabels[user.role]} · {user?.company?.name}</div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => go('/settings')}><UserRound /> My profile</DropdownMenuItem>
          <DropdownMenuItem onSelect={onChangePassword}><KeyRound /> Change password</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => go('/settings?tab=company')}><Settings /> Company settings</DropdownMenuItem>
          {can(user, 'admin') && <DropdownMenuItem onSelect={() => go('/users')}><Users /> Team members</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => go('/help')}><CircleHelp /> Help & Support</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={logout}><LogOut /> Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/** The main action for the page you are on, shown in the header. */
function ContextAction() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  if (!can(user, 'write')) return null
  if (pathname.startsWith('/excel-to-voucher')) return null
  // The dashboard has its own "Create new voucher" button; only offer the upload here
  if (pathname === '/') return <Button variant="outline" className="hidden md:inline-flex" onClick={() => navigate('/excel-to-voucher')}><Upload /> Upload Excel</Button>
  if (pathname === '/vouchers') {
    return (
      <>
        <Button variant="outline" className="hidden md:inline-flex" onClick={() => navigate('/excel-to-voucher')}><Upload /> Upload Excel</Button>
        <Button onClick={() => navigate('/vouchers/new')}><Plus /> New voucher</Button>
      </>
    )
  }
  if (pathname.startsWith('/vouchers/')) return null
  return <Button onClick={() => navigate('/vouchers/new')}><Plus /> <span className="hidden sm:inline">New voucher</span></Button>
}

function GlobalSearch() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  return (
    <form
      role="search"
      className="relative hidden w-full max-w-sm md:block"
      onSubmit={(e) => {
        e.preventDefault()
        const s = q.trim()
        if (!s) return
        navigate(`/vouchers?view=all&q=${encodeURIComponent(s)}`)
        setQ('')
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search vouchers: JV number, payee, invoice…"
        aria-label="Search vouchers"
        className="h-8 w-full rounded-lg border border-transparent bg-[#F1F3F6] pr-3 pl-8 text-sm outline-none placeholder:text-muted-foreground focus:border-ring focus:bg-white focus:ring-3 focus:ring-ring/20"
      />
    </form>
  )
}

export default function AppLayout() {
  const { pathname } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  useEffect(() => { try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0') } catch { /* private mode */ } }, [collapsed])
  const title = titles[pathname.split('/')[1] ?? ''] ?? 'Vouchify'

  return (
    <div className="min-h-screen">
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-30 hidden flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:flex',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        <SidebarBody collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} onChangePassword={() => setPwOpen(true)} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="flex w-64 flex-col gap-0 border-none bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarBody collapsed={false} onNavigate={() => setMobileOpen(false)} onChangePassword={() => { setMobileOpen(false); setPwOpen(true) }} />
        </SheetContent>
      </Sheet>

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-16' : 'lg:pl-60')}>
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-white/85 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu />
          </Button>
          <div className="min-w-0 shrink-0 text-sm font-medium">{title}</div>
          <div className="flex flex-1 justify-center px-2"><GlobalSearch /></div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <ContextAction />
          </div>
        </header>
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
    </div>
  )
}
