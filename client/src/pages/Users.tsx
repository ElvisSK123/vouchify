import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2, UserPlus } from 'lucide-react'
import DangerConfirm from '@/components/DangerConfirm'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { roleLabels } from '@/lib/format'
import type { Role, User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/PasswordInput'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { NativeSelect, PageHeader } from '@/components/common'

const ROLES: Role[] = ['ACCOUNTANT', 'APPROVER', 'VIEWER', 'ADMIN']
const roleHelp: Record<Role, string> = {
  ACCOUNTANT: 'Creates, submits and pays vouchers',
  APPROVER: 'Approves or rejects submitted vouchers',
  VIEWER: 'Read-only access and downloads',
  ADMIN: 'Everything, plus users and voiding',
}
type Draft = { id?: string; name: string; email: string; role: Role; password: string; active: boolean }

export default function UsersPage() {
  const { user: me } = useAuth()
  const qc = useQueryClient()
  const [draft, setDraft] = useState<Draft | null>(null)
  const list = useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/users') })
  const [toRemove, setToRemove] = useState<User | null>(null)
  const remove = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => api<{ removed: 'deleted' | 'anonymised' }>(`/users/${id}`, { method: 'DELETE', body: { password } }),
    onSuccess: (r) => {
      toast.success(r.removed === 'deleted' ? `${toRemove?.name} was removed` : `${toRemove?.name} was removed. Their name stays on the vouchers they prepared.`)
      setToRemove(null)
      qc.invalidateQueries({ queryKey: ['users'] })
      qc.invalidateQueries({ queryKey: ['company'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const save = useMutation({
    mutationFn: (d: Draft) =>
      d.id
        ? api(`/users/${d.id}`, { method: 'PATCH', body: { name: d.name, role: d.role, active: d.active, ...(d.password ? { password: d.password } : {}) } })
        : api('/users', { body: { name: d.name, email: d.email, role: d.role, password: d.password } }),
    onSuccess: () => {
      toast.success('User saved')
      setDraft(null)
      qc.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const set = (k: keyof Draft, v: string | boolean) => setDraft((d) => (d ? { ...d, [k]: v } : d))

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Team members' }]}
        title="Team members"
        description="People in your company. Invite staff with the join code in Settings → Company. The first members to join become administrators; later members join as Viewers (read-only) until you change their role here."
        actions={<Button onClick={() => setDraft({ name: '', email: '', role: 'ACCOUNTANT', password: '', active: true })}><UserPlus /> Add user</Button>}
      />
      <Card className="gap-0 py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Name</TableHead>
              <TableHead className="hidden sm:table-cell">Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-20 pr-4"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(list.data ?? []).map((u) => (
              <TableRow key={u.id}>
                <TableCell className="pl-4 font-medium">{u.name}{u.id === me?.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</TableCell>
                <TableCell className="hidden sm:table-cell">{u.email}</TableCell>
                <TableCell>{roleLabels[u.role]}{u.role === 'VIEWER' && <span className="ml-2 text-xs text-muted-foreground">(read-only)</span>}</TableCell>
                <TableCell>{u.active ? 'Active' : <span className="text-muted-foreground">Disabled</span>}</TableCell>
                <TableCell className="pr-4 whitespace-nowrap">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${u.name}`} onClick={() => setDraft({ id: u.id, name: u.name, email: u.email, role: u.role, password: '', active: u.active ?? true })}>
                    <Pencil />
                  </Button>
                  {u.id !== me?.id && (
                    <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-red-700" aria-label={`Remove ${u.name}`} onClick={() => setToRemove(u)}>
                      <Trash2 />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={Boolean(draft)} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent>
          {draft && (
            <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(draft) }}>
              <DialogHeader>
                <DialogTitle>{draft.id ? 'Edit user' : 'Add user'}</DialogTitle>
                <DialogDescription>{draft.id ? 'Leave the password empty to keep it unchanged.' : 'Share the temporary password with the user; they can change it after signing in.'}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2"><Label>Full name</Label><Input value={draft.name} onChange={(e) => set('name', e.target.value)} required /></div>
              <div className="grid gap-2"><Label>Email</Label><Input type="email" value={draft.email} onChange={(e) => set('email', e.target.value)} required disabled={Boolean(draft.id)} /></div>
              <div className="grid gap-2">
                <Label>Role</Label>
                <NativeSelect value={draft.role} onChange={(e) => set('role', e.target.value)}>
                  {ROLES.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
                </NativeSelect>
                <span className="text-xs text-muted-foreground">{roleHelp[draft.role]}</span>
              </div>
              <div className="grid gap-2">
                <Label>{draft.id ? 'New password' : 'Temporary password'}</Label>
                <PasswordInput value={draft.password} onChange={(e) => set('password', e.target.value)} minLength={8} required={!draft.id} autoComplete="new-password" />
              </div>
              {draft.id && <label className="flex items-center gap-2 text-sm"><Checkbox checked={draft.active} onCheckedChange={(c) => set('active', Boolean(c))} /> Account active</label>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDraft(null)}>Cancel</Button>
                <Button type="submit" disabled={save.isPending}>Save</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <DangerConfirm
        open={Boolean(toRemove)}
        onOpenChange={(o) => !o && setToRemove(null)}
        title={`Remove ${toRemove?.name ?? ''}?`}
        button="Remove member"
        pending={remove.isPending}
        onConfirm={(password) => toRemove && remove.mutate({ id: toRemove.id, password })}
      >
        <p><b className="text-foreground">{toRemove?.email}</b> will no longer be able to sign in. This cannot be undone.</p>
        <p>Vouchers and history they worked on stay unchanged and keep their name. To pause access instead, edit the member and untick “Account active”.</p>
      </DangerConfirm>
    </>
  )
}
