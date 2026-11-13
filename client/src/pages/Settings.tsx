import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Building2, FileSpreadsheet, KeyRound, Save, Trash2, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { api, download } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can, roleLabels } from '@/lib/format'
import type { Company } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/common'
import ChangePasswordDialog from '@/components/ChangePasswordDialog'
import DangerConfirm from '@/components/DangerConfirm'
import CompanyPage from '@/pages/Company'

type Tab = 'account' | 'company'

export default function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'company' ? 'company' : 'account'
  const tabs: { id: Tab; label: string; icon: typeof UserRound }[] = [
    { id: 'account', label: 'My account', icon: UserRound },
    { id: 'company', label: 'Company', icon: Building2 },
  ]
  return (
    <>
      <PageHeader crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Settings' }]} title="Settings" description="Your own account, and the company workspace you belong to." />
      <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
        <nav className="flex gap-1 lg:flex-col" aria-label="Settings sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setParams(t.id === 'account' ? {} : { tab: t.id })}
              className={cn('flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-white hover:text-foreground', tab === t.id && 'bg-white text-foreground shadow-[var(--shadow-hairline)] ring-1 ring-border')}
            >
              <t.icon className="size-4" /> {t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">{tab === 'account' ? <AccountSettings /> : <CompanySettings />}</div>
      </div>
    </>
  )
}

function DangerZone({ title, children, action }: { title: string; children: React.ReactNode; action: React.ReactNode }) {
  return (
    <Card className="mt-6 ring-red-200">
      <CardHeader>
        <CardTitle className="text-red-700">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl text-sm text-muted-foreground">{children}</div>
        <div className="shrink-0">{action}</div>
      </CardContent>
    </Card>
  )
}

function AccountSettings() {
  const { user, refresh, logout } = useAuth()
  const [name, setName] = useState(user?.name ?? '')
  const [pwOpen, setPwOpen] = useState(false)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => setName(user?.name ?? ''), [user?.name])

  const saveName = useMutation({
    mutationFn: () => api('/auth/me', { method: 'PATCH', body: { name } }),
    onSuccess: async () => { toast.success('Name saved'); await refresh() },
    onError: (e: Error) => toast.error(e.message),
  })
  const emailPref = useMutation({
    mutationFn: (on: boolean) => api('/auth/me', { method: 'PATCH', body: { emailNotifications: on } }),
    onSuccess: async (_d, on) => { toast.success(on ? 'Notification emails turned on' : 'Notification emails turned off'); await refresh() },
    onError: (e: Error) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (password: string) => api('/auth/me', { method: 'DELETE', body: { password } }),
    onSuccess: () => { toast.success('Your account was deleted'); setConfirm(false); logout() },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Your name is printed as “Prepared by” on the vouchers you create.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid max-w-lg gap-4" onSubmit={(e) => { e.preventDefault(); saveName.mutate() }}>
            <div className="grid gap-2"><Label>Full name</Label><Input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></div>
            <div className="grid gap-2"><Label>Email</Label><Input value={user?.email ?? ''} disabled /><span className="text-xs text-muted-foreground">You sign in with this email. Ask an administrator if it needs to change.</span></div>
            <div className="grid gap-2"><Label>Role</Label><Input value={`${user ? roleLabels[user.role] : ''} · ${user?.company?.name ?? ''}`} disabled /></div>
            <div><Button type="submit" disabled={saveName.isPending || name.trim() === user?.name}><Save /> Save</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>The bell at the top of the app always shows vouchers waiting for you and decisions on yours. You can also get these by email.</CardDescription>
        </CardHeader>
        <CardContent>
          <label className="flex max-w-lg cursor-pointer items-start gap-3">
            <Checkbox
              className="mt-0.5"
              checked={user?.emailNotifications !== false}
              disabled={emailPref.isPending}
              onCheckedChange={(c) => emailPref.mutate(Boolean(c))}
            />
            <span className="text-sm">
              <span className="font-medium">Email me about my vouchers and approvals</span>
              <span className="block text-muted-foreground">For example when a voucher is waiting for your approval, or yours was approved, rejected or paid.</span>
            </span>
          </label>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Use at least 8 characters. You will stay signed in on this device.</CardDescription>
        </CardHeader>
        <CardContent><Button variant="outline" onClick={() => setPwOpen(true)}><KeyRound /> Change password</Button></CardContent>
      </Card>

      <DangerZone
        title="Delete my account"
        action={<Button variant="outline" className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirm(true)}><Trash2 /> Delete my account</Button>}
      >
        You will be signed out and can no longer sign in. Vouchers you prepared stay with the company and keep your name, because they are accounting records.
        If you are the only administrator, make someone else administrator first. If you are the only member, delete the company instead.
      </DangerZone>

      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
      <DangerConfirm
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete your account?"
        button="Delete my account"
        pending={remove.isPending}
        onConfirm={(pw) => remove.mutate(pw)}
      >
        <p>Your sign-in for <b className="text-foreground">{user?.email}</b> is removed and cannot be restored. The company and its vouchers are not affected.</p>
      </DangerConfirm>
    </>
  )
}

function CompanySettings() {
  const { user, logout } = useAuth()
  const admin = can(user, 'admin')
  const [confirm, setConfirm] = useState(false)
  const company = useQuery({ queryKey: ['company'], queryFn: () => api<Company>('/company') })
  const remove = useMutation({
    mutationFn: ({ password, confirmName }: { password: string; confirmName: string }) => api('/company', { method: 'DELETE', body: { password, confirmName } }),
    onSuccess: () => { toast.success('The company and all its data were deleted'); setConfirm(false); logout() },
    onError: (e: Error) => toast.error(e.message),
  })
  const c = company.data?._count

  return (
    <>
      <CompanyPage embedded />
      {admin && (
        <DangerZone
          title="Delete company"
          action={<Button variant="outline" className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirm(true)}><Trash2 /> Delete company</Button>}
        >
          Permanently deletes <b className="text-foreground">{user?.company?.name}</b> with all its members, vouchers, uploaded files, projects and chart of accounts.
          Download the voucher register first if you need a copy.
          <div className="mt-3">
            <Button variant="outline" size="sm" onClick={() => download('/vouchers/export/register.xlsx').catch((e: Error) => toast.error(e.message))}><FileSpreadsheet /> Download voucher register</Button>
          </div>
        </DangerZone>
      )}
      <DangerConfirm
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete the company permanently?"
        button="Delete company and all data"
        typeToConfirm={user?.company?.name}
        pending={remove.isPending}
        onConfirm={(password, confirmName) => remove.mutate({ password, confirmName })}
      >
        <p>This cannot be undone. Everything below is deleted for every member:</p>
        <ul className="list-disc pl-5 text-foreground">
          <li>{(c?.vouchers ?? 0).toLocaleString()} vouchers and their history</li>
          <li>{(c?.users ?? 0).toLocaleString()} member account{c?.users === 1 ? '' : 's'}</li>
          <li>{(c?.projects ?? 0).toLocaleString()} projects, the chart of accounts and all uploaded Excel files</li>
        </ul>
      </DangerConfirm>
    </>
  )
}
