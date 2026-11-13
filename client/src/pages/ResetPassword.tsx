import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Loader2, ReceiptText } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/PasswordInput'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** Opened from the link in the password-reset email. */
export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) return void toast.error('The two passwords do not match')
    setBusy(true)
    try {
      await api('/auth/reset-password', { body: { token, password } })
      setDone(true)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-6">
      <Link to="/" className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><ReceiptText className="size-5" /></span>
        <span className="text-lg font-semibold">Vouchify</span>
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">{done ? 'Password changed' : 'Choose a new password'}</CardTitle>
          <CardDescription>{done ? 'You can now sign in with your new password.' : 'Use at least 8 characters.'}</CardDescription>
        </CardHeader>
        <CardContent>
          {!token ? (
            <p className="text-sm text-destructive">This link is incomplete. Open the link from the email again, or ask for a new one on the sign-in page.</p>
          ) : done ? (
            <div className="grid gap-4">
              <div className="flex items-center gap-2 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 className="size-4" /> Your password was changed.</div>
              <Button size="lg" onClick={() => navigate('/login', { replace: true })}>Go to sign in</Button>
            </div>
          ) : (
            <form className="grid gap-4" onSubmit={submit}>
              <div className="grid gap-2"><Label htmlFor="np">New password</Label><PasswordInput id="np" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" /></div>
              <div className="grid gap-2"><Label htmlFor="cp">Confirm new password</Label><PasswordInput id="cp" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" /></div>
              <Button type="submit" size="lg" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Save new password</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
