import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Pencil, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { can } from '@/lib/format'
import type { Account } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState, NativeSelect, PageHeader } from '@/components/common'

const TYPES: Account['type'][] = ['EXPENSE', 'ASSET', 'LIABILITY', 'EQUITY', 'INCOME']
type Draft = { id?: string; code: string; name: string; type: Account['type']; active: boolean }

export default function AccountsPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [q, setQ] = useState('')
  const list = useQuery({ queryKey: ['accounts'], queryFn: () => api<Account[]>('/accounts') })
  const rows = useMemo(() => {
    const s = q.toLowerCase()
    return (list.data ?? []).filter((a) => !s || a.code.toLowerCase().includes(s) || a.name.toLowerCase().includes(s))
  }, [list.data, q])

  const save = useMutation({
    mutationFn: (d: Draft) => {
      const { id, ...body } = d
      return id ? api(`/accounts/${id}`, { method: 'PATCH', body }) : api('/accounts', { body })
    },
    onSuccess: () => {
      toast.success('Account saved')
      setDraft(null)
      qc.invalidateQueries({ queryKey: ['accounts'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const editable = can(user, 'write')
  const set = (k: keyof Draft, v: string | boolean) => setDraft((d) => (d ? { ...d, [k]: v } : d))

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Chart of accounts' }]}
        title="Chart of accounts"
        description="Account codes suggested when entering journal lines."
        actions={editable && <Button onClick={() => setDraft({ code: '', name: '', type: 'EXPENSE', active: true })}><Plus /> New account</Button>}
      />
      <div className="relative mb-3 max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-8" placeholder="Search code or name" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card className="gap-0 py-0">
        {rows.length === 0 && !list.isLoading ? (
          <EmptyState icon={<BookOpen />} title="No accounts found" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="pl-4 font-mono">{a.code}</TableCell>
                  <TableCell>{a.name}</TableCell>
                  <TableCell className="capitalize">{a.type.toLowerCase()}</TableCell>
                  <TableCell>{a.active ? 'Active' : <span className="text-muted-foreground">Inactive</span>}</TableCell>
                  <TableCell className="pr-4">
                    {editable && (
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${a.code}`} onClick={() => setDraft({ id: a.id, code: a.code, name: a.name, type: a.type, active: a.active })}>
                        <Pencil />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={Boolean(draft)} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent>
          {draft && (
            <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(draft) }}>
              <DialogHeader><DialogTitle>{draft.id ? 'Edit account' : 'New account'}</DialogTitle></DialogHeader>
              <div className="grid grid-cols-[1fr_2fr] gap-3">
                <div className="grid gap-2"><Label>Code</Label><Input value={draft.code} onChange={(e) => set('code', e.target.value)} required /></div>
                <div className="grid gap-2"><Label>Name</Label><Input value={draft.name} onChange={(e) => set('name', e.target.value)} required /></div>
              </div>
              <div className="grid gap-2">
                <Label>Type</Label>
                <NativeSelect value={draft.type} onChange={(e) => set('type', e.target.value)}>
                  {TYPES.map((t) => <option key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</option>)}
                </NativeSelect>
              </div>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={draft.active} onCheckedChange={(c) => set('active', Boolean(c))} /> Active</label>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDraft(null)}>Cancel</Button>
                <Button type="submit" disabled={save.isPending}>Save</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
