'use client'

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '@/components/attendance/auth-context'
import { Logo } from '@/components/attendance/logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { LogIn, Eye, EyeOff, ShieldCheck, User, KeyRound, MailCheck, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/client'

export function LoginView() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fpOpen, setFpOpen] = useState(false)
  const [fpEmail, setFpEmail] = useState('')
  const [fpStep, setFpStep] = useState<'email' | 'reset' | 'done'>('email')
  const [fpToken, setFpToken] = useState('')
  const [fpNew, setFpNew] = useState('')
  const [fpLoading, setFpLoading] = useState(false)
  const [demoTk, setDemoTk] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => { e.preventDefault(); setError(null); setLoading(true); try { await login(email, password) } catch (err: any) { setError(err?.message || 'Login failed') } finally { setLoading(false) } }
  const quick = async (role: 'admin' | 'employee') => { const c = role === 'admin' ? { email: 'admin@gs3dprinting.com', password: 'admin123' } : { email: 'rahul@gs3dprinting.com', password: 'employee123' }; setEmail(c.email); setPassword(c.password); setError(null); setLoading(true); try { await login(c.email, c.password) } catch (err: any) { setError(err?.message || 'Login failed') } finally { setLoading(false) } }
  const reqReset = async (e: React.FormEvent) => { e.preventDefault(); setFpLoading(true); try { const r = await apiFetch<{ ok: boolean; demo?: { token: string } | null }>('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: fpEmail }) }); if (r.demo) { setDemoTk(r.demo.token); setFpStep('reset'); toast.info('Reset token generated') } else { setFpStep('done') } } catch (e: any) { toast.error(e?.message) } finally { setFpLoading(false) } }
  const doReset = async (e: React.FormEvent) => { e.preventDefault(); setFpLoading(true); try { await apiFetch('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token: fpToken, newPassword: fpNew }) }); setFpStep('done'); toast.success('Password reset') } catch (e: any) { toast.error(e?.message) } finally { setFpLoading(false) } }
  const closeFp = () => { setFpOpen(false); setTimeout(() => { setFpStep('email'); setFpEmail(''); setFpToken(''); setFpNew(''); setDemoTk(null) }, 200) }

  return (
    <div className="brand-gradient min-h-screen flex flex-col">
      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <motion.div initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-md">
          <div className="flex flex-col items-center mb-8">
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1 }} className="rounded-2xl bg-white p-3 shadow-2xl ring-1 ring-black/5 dark:ring-white/10"><Logo height={64} /></motion.div>
            <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-5 text-2xl font-bold tracking-tight">GS3D Printing</motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="text-sm text-muted-foreground mt-1">Enterprise Attendance Management System</motion.p>
          </div>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <Card className="glass-strong shadow-2xl border-border/40">
              <CardHeader className="space-y-1 pb-4">
                <CardTitle className="text-lg flex items-center gap-2"><LogIn className="h-5 w-5 text-primary" /> Sign in</CardTitle>
                <CardDescription>Enter your credentials to access the dashboard</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={submit} className="space-y-4">
                  <div className="space-y-2"><Label htmlFor="email">Email address</Label><div className="relative"><MailCheck className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input id="email" type="email" autoComplete="username" placeholder="you@gs3dprinting.com" value={email} onChange={e => setEmail(e.target.value)} required disabled={loading} className="pl-10" /></div></div>
                  <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="password">Password</Label><button type="button" onClick={() => setFpOpen(true)} className="text-xs text-primary hover:underline">Forgot password?</button></div><div className="relative"><KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" value={password} onChange={e => setPassword(e.target.value)} required disabled={loading} className="pl-10 pr-10" /><button type="button" onClick={() => setShow(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" tabIndex={-1}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
                  {error && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-2.5 text-sm text-destructive flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</motion.div>}
                  <Button type="submit" className="w-full glow-primary" size="lg" disabled={loading}>{loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Signing in\u2026</> : <><LogIn className="h-4 w-4 mr-2" />Sign in</>}</Button>
                </form>
                <div className="mt-6 pt-5 border-t border-border/60">
                  <p className="text-xs font-medium text-muted-foreground mb-3 text-center">Quick Demo Access</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" className="h-11" onClick={() => quick('admin')} disabled={loading}><ShieldCheck className="h-4 w-4 mr-2 text-primary" />Admin</Button>
                    <Button type="button" variant="outline" className="h-11" onClick={() => quick('employee')} disabled={loading}><User className="h-4 w-4 mr-2 text-primary" />Employee</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-8 text-center text-xs text-muted-foreground">\u00a9 {new Date().getFullYear()} GS3D Printing \u00b7 Liveness-verified secure attendance</motion.p>
        </motion.div>
      </main>
      <Dialog open={fpOpen} onOpenChange={o => !o && closeFp()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" />Reset Password</DialogTitle><DialogDescription>{fpStep === 'email' ? 'Enter your email to receive a reset token.' : fpStep === 'reset' ? 'Enter the token and new password.' : 'Password has been reset.'}</DialogDescription></DialogHeader>
          {fpStep === 'email' && <form onSubmit={reqReset} className="space-y-3"><div className="space-y-1.5"><Label>Email</Label><Input type="email" value={fpEmail} onChange={e => setFpEmail(e.target.value)} required /></div><Button type="submit" className="w-full" disabled={fpLoading}>{fpLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <MailCheck className="h-4 w-4 mr-2" />}Send reset token</Button></form>}
          {fpStep === 'reset' && <form onSubmit={doReset} className="space-y-3">{demoTk && <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs"><p className="font-medium text-amber-800 dark:text-amber-200 mb-1">Demo token:</p><code className="break-all font-mono">{demoTk}</code></div>}<div className="space-y-1.5"><Label>Token</Label><Input value={fpToken} onChange={e => setFpToken(e.target.value)} required /></div><div className="space-y-1.5"><Label>New password</Label><Input type="password" value={fpNew} onChange={e => setFpNew(e.target.value)} required minLength={6} /></div><Button type="submit" className="w-full" disabled={fpLoading}>{fpLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <KeyRound className="h-4 w-4 mr-2" />}Reset</Button></form>}
          {fpStep === 'done' && <div className="flex flex-col items-center gap-3 py-4"><div className="rounded-full bg-emerald-100 dark:bg-emerald-900/30 p-3"><CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" /></div><Button onClick={closeFp} className="w-full">Back to sign in</Button></div>}
        </DialogContent>
      </Dialog>
    </div>
  )
}
