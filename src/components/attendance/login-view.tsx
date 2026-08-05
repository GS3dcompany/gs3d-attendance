'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from './auth-context'
import { Logo } from './logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { LogIn, Loader2, Eye, EyeOff, ShieldCheck, User, KeyRound, MailCheck } from 'lucide-react'
import { apiFetch } from '@/lib/client'
import { toast } from 'sonner'

export function LoginView() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Forgot password
  const [forgotOpen, setForgotOpen] = useState(false)
  const [fpEmail, setFpEmail] = useState('')
  const [fpStep, setFpStep] = useState<'email' | 'reset' | 'done'>('email')
  const [fpToken, setFpToken] = useState('')
  const [fpNew, setFpNew] = useState('')
  const [fpLoading, setFpLoading] = useState(false)
  const [demoToken, setDemoToken] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try { await login(email, password, remember) }
    catch (err: any) { setError(err?.message || 'Login failed') }
    finally { setLoading(false) }
  }

  const quickFill = async (role: 'admin' | 'employee') => {
    const creds = role === 'admin'
      ? { email: 'admin@gs3dprinting.com', password: 'admin123' }
      : { email: 'rahul@gs3dprinting.com', password: 'employee123' }
    // Fill the visible fields for feedback
    setEmail(creds.email)
    setPassword(creds.password)
    // Login directly with the credentials (don't wait for state update)
    setError(null)
    setLoading(true)
    try { await login(creds.email, creds.password, remember) }
    catch (err: any) { setError(err?.message || 'Login failed') }
    finally { setLoading(false) }
  }

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setFpLoading(true)
    try {
      const res = await apiFetch<{ ok: boolean; demo?: { token: string; email: string } | null }>('/api/auth/forgot-password', {
        method: 'POST', body: JSON.stringify({ email: fpEmail }),
      })
      if (res.demo) {
        setDemoToken(res.demo.token)
        setFpStep('reset')
        toast.info('Reset token generated', { description: 'In production this is emailed. For this demo, use the token shown.' })
      } else {
        setFpStep('done')
      }
    } catch (err: any) { toast.error(err?.message || 'Request failed') }
    finally { setFpLoading(false) }
  }

  const doReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setFpLoading(true)
    try {
      await apiFetch('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token: fpToken, newPassword: fpNew }) })
      setFpStep('done')
      toast.success('Password reset successfully', { description: 'You can now sign in with your new password.' })
    } catch (err: any) { toast.error(err?.message || 'Reset failed') }
    finally { setFpLoading(false) }
  }

  const closeForgot = () => {
    setForgotOpen(false)
    setTimeout(() => { setFpStep('email'); setFpEmail(''); setFpToken(''); setFpNew(''); setDemoToken(null) }, 200)
  }

  return (
    <div className="brand-gradient min-h-screen flex flex-col">
      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="w-full max-w-md">
          <div className="flex flex-col items-center mb-6">
            <div className="rounded-2xl bg-white p-3 shadow-xl ring-1 ring-border"><Logo height={64} /></div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">GS3D Printing</h1>
            <p className="text-sm text-muted-foreground">Enterprise Attendance Management</p>
          </div>

          <Card className="glass shadow-2xl border-border/60">
            <CardHeader className="space-y-1 pb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2"><LogIn className="h-5 w-5 text-primary" /> Sign in</h2>
              <p className="text-sm text-muted-foreground">Enter your credentials to access your dashboard.</p>
            </CardHeader>
            <CardContent>
              <form onSubmit={submit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" autoComplete="username" placeholder="you@gs3dprinting.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={loading} />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <button type="button" onClick={() => setForgotOpen(true)} className="text-xs text-primary hover:underline">Forgot password?</button>
                  </div>
                  <div className="relative">
                    <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required disabled={loading} className="pr-10" />
                    <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1" tabIndex={-1} aria-label={show ? 'Hide password' : 'Show password'}>
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox id="remember" checked={remember} onCheckedChange={(v) => setRemember(!!v)} />
                  <Label htmlFor="remember" className="text-sm font-normal cursor-pointer">Remember me on this device</Label>
                </div>
                {error && <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive">{error}</div>}
                <Button type="submit" className="w-full glow-primary" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <LogIn className="h-4 w-4 mr-2" />} Sign in
                </Button>
              </form>
              <div className="mt-5 pt-4 border-t border-border/60">
                <p className="text-xs font-medium text-muted-foreground mb-2">Quick demo login</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => quickFill('admin')}><ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-primary" /> Admin</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => quickFill('employee')}><User className="h-3.5 w-3.5 mr-1.5 text-primary" /> Employee</Button>
                </div>
              </div>
            </CardContent>
          </Card>
          <p className="mt-6 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} GS3D Printing · Liveness-verified secure attendance</p>
        </motion.div>
      </main>

      {/* Forgot password dialog */}
      <Dialog open={forgotOpen} onOpenChange={(o) => !o && closeForgot()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" /> Reset Password</DialogTitle>
            <DialogDescription>
              {fpStep === 'email' && 'Enter your email to receive a reset token.'}
              {fpStep === 'reset' && 'Enter the reset token and your new password.'}
              {fpStep === 'done' && 'Your password has been reset.'}
            </DialogDescription>
          </DialogHeader>
          {fpStep === 'email' && (
            <form onSubmit={requestReset} className="space-y-3">
              <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={fpEmail} onChange={(e) => setFpEmail(e.target.value)} required /></div>
              <Button type="submit" className="w-full" disabled={fpLoading}>{fpLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <MailCheck className="h-4 w-4 mr-2" />} Send reset token</Button>
            </form>
          )}
          {fpStep === 'reset' && (
            <form onSubmit={doReset} className="space-y-3">
              {demoToken && (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs">
                  <p className="font-medium text-amber-800 dark:text-amber-200 mb-1">Demo reset token (emailed in production):</p>
                  <code className="break-all font-mono text-amber-900 dark:text-amber-100">{demoToken}</code>
                </div>
              )}
              <div className="space-y-1.5"><Label>Reset token</Label><Input value={fpToken} onChange={(e) => setFpToken(e.target.value)} required /></div>
              <div className="space-y-1.5"><Label>New password</Label><Input type="password" value={fpNew} onChange={(e) => setFpNew(e.target.value)} required minLength={6} /></div>
              <Button type="submit" className="w-full" disabled={fpLoading}>{fpLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <KeyRound className="h-4 w-4 mr-2" />} Reset password</Button>
            </form>
          )}
          {fpStep === 'done' && (
            <DialogFooter><Button onClick={closeForgot} className="w-full">Back to sign in</Button></DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
