import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Link2, Loader2, RefreshCw, Save } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can } from '@/lib/format'
import type { Company } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect, PageHeader } from '@/components/common'
import { CURRENCIES } from '@/lib/currencies'

type Form = { name: string; tin: string; address: string; phone: string; email: string; country: string; currency: string }
const toForm = (c: Company): Form => ({
  name: c.name, tin: c.tin ?? '', address: c.address ?? '', phone: c.phone ?? '', email: c.email ?? '', country: c.country, currency: c.currency,
})
const pretty = (code: string) => code.replace(/(.{4})(?=.)/g, '$1-')

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${what} copied`)
  } catch {
    toast.error('Could not copy. Select the text and copy it yourself.')
  }
}

export default function CompanyPage({ embedded = false }: { embedded?: boolean }) {
  const { user, refresh } = useAuth()
  const admin = can(user, 'admin')
  const qc = useQueryClient()
  const company = useQuery({ queryKey: ['company'], queryFn: () => api<Company>('/company') })
  const [form, setForm] = useState<Form | null>(null)
  const [confirmNew, setConfirmNew] = useState(false)

  useEffect(() => {
    if (company.data) setForm(toForm(company.data))
  }, [company.data])

  const save = useMutation({
    mutationFn: (f: Form) => api<Company>('/company', { method: 'PATCH', body: f }),
    onSuccess: async () => {
      toast.success('Company details saved')
      await qc.invalidateQueries({ queryKey: ['company'] })
      await refresh()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const newCode = useMutation({
    mutationFn: () => api<{ joinCode: string }>('/company/join-code', { method: 'POST' }),
    onSuccess: () => {
      toast.success('New join code created. The old code and link no longer work.')
      setConfirmNew(false)
      qc.invalidateQueries({ queryKey: ['company'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const set = (k: keyof Form, v: string) => setForm((f) => (f ? { ...f, [k]: v } : f))
  const code = company.data?.joinCode
  const link = code ? `${window.location.origin}/login?code=${code}` : ''

  if (company.isLoading || !form) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading company…
      </div>
    )
  }

  return (
    <>
      {!embedded && <PageHeader
        title="Company"
        description="Everything in Vouchify (users, projects, accounts and vouchers) belongs to this company only. Other companies cannot see it."
      />}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card>
          <CardHeader>
            <CardTitle>Company profile</CardTitle>
            <CardDescription>The company name is printed at the top of every voucher PDF and Excel file. The currency is used when an Excel file does not say which currency it is in.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault()
                save.mutate(form)
              }}
            >
              <fieldset disabled={!admin} className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="name">Company name</Label>
                  <Input id="name" value={form.name} onChange={(e) => set('name', e.target.value)} required minLength={2} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="tin">TIN</Label>
                    <Input id="tin" value={form.tin} onChange={(e) => set('tin', e.target.value)} maxLength={30} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input id="phone" type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="email">Company email</Label>
                  <Input id="email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="address">Address</Label>
                  <Input id="address" value={form.address} onChange={(e) => set('address', e.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                  <div className="grid gap-2">
                    <Label htmlFor="country">Country</Label>
                    <Input id="country" value={form.country} onChange={(e) => set('country', e.target.value)} required />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="currency">Currency</Label>
                    <NativeSelect id="currency" value={form.currency} onChange={(e) => set('currency', e.target.value)} disabled={!admin}>
                      {!CURRENCIES.some((c) => c.code === form.currency) && <option value={form.currency}>{form.currency}</option>}
                      {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}
                    </NativeSelect>
                  </div>
                </div>
              </fieldset>
              {admin ? (
                <div>
                  <Button type="submit" disabled={save.isPending}>
                    {save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save changes
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Only administrators can change these details.</p>
              )}
            </form>
          </CardContent>
        </Card>

        <div className="grid content-start gap-6">
          {admin && code && (
            <Card>
              <CardHeader>
                <CardTitle>Invite your team</CardTitle>
                <CardDescription>
                  Send this link, or the join code, to staff. They create their own account and are added to this company.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-2">
                  <Label>Join code</Label>
                  <div className="flex gap-2">
                    <div className="flex-1 rounded-md border bg-muted px-3 py-2 text-center font-mono text-lg tracking-widest">{pretty(code)}</div>
                    <Button variant="outline" size="icon" onClick={() => copy(code, 'Join code')} aria-label="Copy join code">
                      <Copy />
                    </Button>
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Invite link</Label>
                  <div className="truncate rounded-md border px-3 py-2 text-xs text-muted-foreground" title={link}>{link}</div>
                  <Button variant="outline" onClick={() => copy(link, 'Invite link')}>
                    <Link2 /> Copy invite link
                  </Button>
                </div>
                <Button variant="ghost" className="justify-start text-muted-foreground" onClick={() => setConfirmNew(true)}>
                  <RefreshCw /> Make a new code
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>In this company</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3 text-center">
              {([
                ['Users', company.data?._count?.users],
                ['Projects', company.data?._count?.projects],
                ['Vouchers', company.data?._count?.vouchers],
              ] as const).map(([label, n]) => (
                <div key={label} className="rounded-lg bg-muted p-3">
                  <div className="text-2xl font-semibold">{n ?? 0}</div>
                  <div className="text-xs text-muted-foreground">{label}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={confirmNew} onOpenChange={setConfirmNew}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Make a new join code?</DialogTitle>
            <DialogDescription>
              The current code and invite link stop working straight away. People who already joined keep their accounts.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmNew(false)}>Cancel</Button>
            <Button onClick={() => newCode.mutate()} disabled={newCode.isPending}>
              {newCode.isPending && <Loader2 className="animate-spin" />} Make new code
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
