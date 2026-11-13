import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { Project } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type Draft = { id?: string; name: string; code: string; cashAccountCode: string; cashAccountName: string; active: boolean }
const blank: Draft = { name: '', code: '', cashAccountCode: '', cashAccountName: '', active: true }
const fromProject = (p: Project): Draft => ({ id: p.id, name: p.name, code: p.code ?? '', cashAccountCode: p.cashAccountCode ?? '', cashAccountName: p.cashAccountName ?? '', active: p.active })

/** Create or edit a project. `project` = null closes it, 'new' creates, a Project edits. */
export default function ProjectDialog({ project, onClose }: { project: Project | 'new' | null; onClose: () => void }) {
  const qc = useQueryClient()
  const [draft, setDraft] = useState<Draft>(blank)
  useEffect(() => { if (project) setDraft(project === 'new' ? blank : fromProject(project)) }, [project])
  const set = (k: keyof Draft, v: string | boolean) => setDraft((d) => ({ ...d, [k]: v }))

  const save = useMutation({
    mutationFn: (d: Draft) => {
      const { id, ...body } = d
      return id ? api(`/projects/${id}`, { method: 'PATCH', body }) : api('/projects', { body })
    },
    onSuccess: () => {
      toast.success('Project saved')
      qc.invalidateQueries({ queryKey: ['projects'] })
      qc.invalidateQueries({ queryKey: ['project'] })
      onClose()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Dialog open={Boolean(project)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(draft) }}>
          <DialogHeader>
            <DialogTitle>{draft.id ? 'Edit project' : 'New project'}</DialogTitle>
            <DialogDescription>Each voucher belongs to a project. The cash account is used by “Balance to project cash”.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2"><Label>Project name</Label><Input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="MUVUMBA PROJECT" required /></div>
          <div className="grid gap-2"><Label>Project code</Label><Input value={draft.code} onChange={(e) => set('code', e.target.value)} placeholder="MUV" /></div>
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <div className="grid gap-2"><Label>Cash account code</Label><Input value={draft.cashAccountCode} onChange={(e) => set('cashAccountCode', e.target.value)} placeholder="570111" /></div>
            <div className="grid gap-2"><Label>Cash account name</Label><Input value={draft.cashAccountName} onChange={(e) => set('cashAccountName', e.target.value)} placeholder="Muvumba project cash 01-143#" /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={draft.active} onCheckedChange={(c) => set('active', Boolean(c))} /> Active (available for new vouchers)</label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
