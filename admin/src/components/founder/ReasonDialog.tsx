import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** Confirms a founder action and asks for an optional reason, which goes into the audit log. */
export default function ReasonDialog({ open, onOpenChange, title, description, confirmLabel, destructive, busy, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: ReactNode; confirmLabel: string; destructive?: boolean; busy?: boolean
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setReason('') }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <label className="grid gap-1.5 text-sm">
          <span className="font-medium">Reason <span className="font-normal text-muted-foreground">(saved in the audit log)</span></span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} className="rounded-lg border border-input px-3 py-2 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20" />
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant={destructive ? 'destructive' : 'default'} disabled={busy} onClick={() => onConfirm(reason.trim())}>{busy ? 'Saving…' : confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
