import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { ago } from '@/lib/founder'
import { Button } from '@/components/ui/button'
import ChangePasswordDialog from '@/components/ChangePasswordDialog'
import { Badge, Facts, FounderHeader, LoadError, Panel } from '@/components/founder/kit'

interface Settings {
  founders: { email: string; account: { name: string; active: boolean; lastActiveAt: string | null } | null }[]
  platform: { appUrl: string; environment: string; timezone: string; currency: string }
  integrations: { email: { configured: boolean; from: string | null }; googleSignIn: { configured: boolean }; payments: { provider: string | null; note: string } }
}

const Status = ({ ok, yes = 'Connected', no = 'Not set up' }: { ok: boolean; yes?: string; no?: string }) => <Badge tone={ok ? 'green' : 'gray'}>{ok ? yes : no}</Badge>

export default function FounderSettings() {
  const { user, refresh } = useAuth()
  const q = useQuery({ queryKey: ['founder', 'settings'], queryFn: () => api<Settings>('/founder/settings') })
  const [pw, setPw] = useState(false)
  const notify = useMutation({
    mutationFn: (emailNotifications: boolean) => api('/auth/me', { method: 'PATCH', body: { emailNotifications } }),
    onSuccess: async () => { await refresh(); toast.success('Saved') },
    onError: (e: Error) => toast.error(e.message),
  })
  const [name, setName] = useState(user?.name ?? '')
  const rename = useMutation({
    mutationFn: (n: string) => api('/auth/me', { method: 'PATCH', body: { name: n } }),
    onSuccess: async () => { await refresh(); toast.success('Name saved') },
    onError: (e: Error) => toast.error(e.message),
  })
  const d = q.data

  return (
    <div>
      <FounderHeader title="Founder settings" description="Your founder account, platform information and connected services." />
      {q.error && <LoadError error={q.error} />}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Founder profile">
          <form
            className="mb-4 flex items-end gap-2"
            onSubmit={(e) => { e.preventDefault(); if (name.trim().length >= 2 && name.trim() !== user?.name) rename.mutate(name.trim()) }}
          >
            <label className="grid flex-1 gap-1.5 text-sm">
              <span className="text-xs text-[#5F6B7E]">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} className="h-9 rounded-lg border border-input bg-white px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20" />
            </label>
            <Button type="submit" size="sm" className="h-9" disabled={rename.isPending || name.trim().length < 2 || name.trim() === user?.name}>Save</Button>
          </form>
          <Facts items={[['Email', user?.email], ['Company account', user?.company?.name], ['Access', 'Founder (all companies)']]} />
        </Panel>
        <Panel title="Account security">
          <div className="grid gap-3 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <span><span className="font-medium text-[#142238]">Password</span><span className="block text-xs text-[#5F6B7E]">The same password works on Vouchify and Vouchify Admin</span></span>
              <Button variant="outline" size="sm" onClick={() => setPw(true)}>Change password</Button>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-[#F0F1ED] pt-3">
              <span><span className="font-medium text-[#142238]">Two-factor authentication</span><span className="block text-xs text-[#5F6B7E]">Not available in Vouchify yet. Signing in with Google lets you use your Google account&apos;s 2-step verification.</span></span>
              <Badge tone="gray">Not available</Badge>
            </div>
          </div>
        </Panel>
        <Panel title="Notifications">
          <label className="flex items-start gap-3 text-[13px]">
            <input type="checkbox" className="mt-0.5 size-4 accent-[#3267D6]" checked={user?.emailNotifications ?? true} disabled={notify.isPending} onChange={(e) => notify.mutate(e.target.checked)} />
            <span><span className="font-medium text-[#142238]">Email me about vouchers and approvals</span><span className="block text-xs text-[#5F6B7E]">Founder alerts (errors, overdue subscriptions, pending payments) show on the Overview page.</span></span>
          </label>
        </Panel>
        <Panel title="Platform">
          <Facts items={[['Address', d?.platform.appUrl], ['Environment', d?.platform.environment], ['Time zone', d?.platform.timezone], ['Billing currency', d?.platform.currency]]} />
        </Panel>
        <Panel title="Connected services">
          <ul className="grid gap-3 text-[13px]">
            <li className="flex items-center justify-between gap-3"><span><span className="font-medium text-[#142238]">Email (Resend)</span><span className="block text-xs text-[#5F6B7E]">{d?.integrations.email.from ?? 'Needed for password resets and notification emails'}</span></span>{d && <Status ok={d.integrations.email.configured} />}</li>
            <li className="flex items-center justify-between gap-3 border-t border-[#F0F1ED] pt-3"><span className="font-medium text-[#142238]">Sign in with Google</span>{d && <Status ok={d.integrations.googleSignIn.configured} />}</li>
            <li className="flex items-center justify-between gap-3 border-t border-[#F0F1ED] pt-3"><span><span className="font-medium text-[#142238]">Payment provider</span><span className="block text-xs text-[#5F6B7E]">{d?.integrations.payments.note}</span></span>{d && <Status ok={!!d.integrations.payments.provider} no="None connected" />}</li>
          </ul>
        </Panel>
        <Panel title="Subscription settings">
          <p className="text-[13px] text-[#5F6B7E]">Prices, limits and features of each plan are managed under <Link to="/subscriptions?tab=plans" className="text-[#3267D6] hover:underline">Subscriptions → Plans</Link>. Billing is in RWF; yearly prices are set per plan.</p>
        </Panel>
        <Panel title="Administrative access" className="lg:col-span-2" description="Founder access is controlled on the server by the FOUNDER_EMAILS setting on Render. It cannot be granted from inside the app.">
          <ul className="grid gap-2 text-[13px]">
            {d?.founders.map((f) => (
              <li key={f.email} className="flex items-center justify-between gap-3 rounded-lg border border-[#F0F1ED] px-3 py-2">
                <span><span className="font-medium text-[#142238]">{f.account?.name ?? 'No account yet'}</span><span className="block text-xs text-[#5F6B7E]">{f.email}</span></span>
                <span className="text-xs text-[#5F6B7E]">{f.account ? `Last active ${ago(f.account.lastActiveAt)}` : 'Create an account with this email to use it'}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <ChangePasswordDialog open={pw} onOpenChange={setPw} />
    </div>
  )
}
