import { useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/PasswordInput'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/**
 * Confirmation for permanent actions: says what will happen, asks for the user's password
 * and, when `typeToConfirm` is set, for that exact text (e.g. the company name).
 */
export default function DangerConfirm({
  open, onOpenChange, title, children, button, typeToConfirm, pending, onConfirm,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  children: ReactNode
  button: string
  typeToConfirm?: string
  pending?: boolean
  onConfirm: (password: string, typed: string) => void
}) {
  const [password, setPassword] = useState('')
  const [typed, setTyped] = useState('')
  useEffect(() => { if (!open) { setPassword(''); setTyped('') } }, [open])
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
  const ready = password.length > 0 && (!typeToConfirm || norm(typed) === norm(typeToConfirm))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (ready) onConfirm(password, typed) }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertTriangle className="size-5 text-red-600" /> {title}</DialogTitle>
            <DialogDescription asChild><div className="grid gap-2 text-sm text-muted-foreground">{children}</div></DialogDescription>
          </DialogHeader>
          {typeToConfirm && (
            <div className="grid gap-2">
              <Label>Type <b className="font-semibold text-foreground">{typeToConfirm}</b> to confirm</Label>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </div>
          )}
          <div className="grid gap-2">
            <Label>Your password</Label>
            <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={!ready || pending}>{pending && <Loader2 className="animate-spin" />} {button}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
