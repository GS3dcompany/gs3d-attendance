'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { apiFetch } from '@/lib/client'
import { AuthProvider, useAuth } from '@/components/attendance/auth-context'
import { NavProvider } from '@/components/attendance/nav-context'
import { Logo, LogoLockup } from '@/components/attendance/logo'
import { ThemeToggle } from '@/components/attendance/theme-toggle'
import { NotificationBell } from '@/components/attendance/notification-bell'
import { SelfieCapture } from '@/components/attendance/selfie-capture'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Separator } from '@/components/ui/separator'
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend as RLegend, ResponsiveContainer } from 'recharts'
import { LayoutDashboard, CalendarDays, ClipboardList, Users, FileSpreadsheet, Building2, RotateCcw, History, Plane, Settings as SettingsIcon, BarChart3, UserCircle, Loader2, LogIn, Eye, EyeOff, ShieldCheck, User, KeyRound, MailCheck, LogOut, ChevronDown, ChevronLeft, ChevronRight, MoreVertical, Plus, Search, Download, Upload, Trash2, Pencil, Clock, Camera, CheckCircle2, XCircle, AlertTriangle, Info, TrendingUp, Minus, CheckCheck, Briefcase, Unlock, Ban, Calendar, RefreshCw, Activity, Timer, UserPlus, X, Check, ArrowUpDown, FileUp, FileDown, Wallet, BadgeDollarSign, Banknote, Receipt } from 'lucide-react'
import { toast } from 'sonner'

// ─── Types ───────────────────────────────────────────────
interface NavItem { id: string; label: string; icon: React.ComponentType<{ className?: string }> }
interface AttRec { id: string; userId: string; date: string; checkIn: string | null; checkOut: string | null; status: string; hours: number | null; user?: { id: string; name: string; email: string; department?: string; employeeId?: string } }
interface Dept { id: string; name: string; description?: string; active: boolean; _count?: { users: number } }
interface Shift { id: string; name: string; startTime: string; endTime: string; lateThreshold: number; active: boolean }
interface Desig { id: string; name: string; departmentId?: string; department?: string; active: boolean }
interface Hol { id: string; name: string; date: string; recurring: boolean }
interface LeaveReq { id: string; userId: string; type: string; status: string; fromDate: string; toDate: string; reason: string; createdAt: string; user?: { id: string; name: string; department?: string } }
interface LeaveBal { type: string; total: number; used: number; remaining: number }
interface AuditLog { id: string; userId: string; action: string; details: string; createdAt: string; user?: { name: string } }
interface Member { id: string; name: string; email: string; role: string; active: boolean; employeeId: string | null; departmentId: string | null; designation: string | null; department: string | null; shiftId: string | null; faceRegistered: boolean; lastActiveAt: string | null }

// ─── Helpers ─────────────────────────────────────────────
const fmt = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const fmtT = (d: string | null) => d ? new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '—'
const fmtH = (h: number | null) => { if (h == null) return '—'; const hr = Math.floor(h); const mn = Math.round((h - hr) * 60); return `${hr}h ${mn}m` }
const ini = (n: string) => n.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()
const relT = (iso: string) => { const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000); if (m < 1) return 'just now'; if (m < 60) return `${m}m ago`; const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`; return fmt(iso) }
const sCol = (s: string) => s === 'PRESENT' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' : s === 'LATE' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/20' : s === 'ABSENT' ? 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/20' : s === 'HALF_DAY' ? 'bg-violet-500/15 text-violet-700 dark:text-violet-400 border-violet-500/20' : s === 'ON_LEAVE' ? 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/20' : 'bg-muted text-muted-foreground border-border'
const lCol = (s: string) => s === 'APPROVED' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' : s === 'REJECTED' ? 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/20' : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/20'
const CC = ['#0891b2', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const getMS = (d: Date = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

const EMP_NAV: NavItem[] = [
  { id: 'checkinout', label: 'Check In / Out', icon: Camera },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'history', label: 'My Attendance', icon: ClipboardList },
  { id: 'leaves', label: 'My Leaves', icon: Plane },
  { id: 'profile', label: 'Profile', icon: UserCircle },
]
const FL_NAV: NavItem[] = [
  { id: 'checkinout', label: 'Check In / Out', icon: Camera },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'history', label: 'My Attendance', icon: ClipboardList },
  { id: 'profile', label: 'Profile', icon: UserCircle },
]
const ADM_NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'checkinout', label: 'Check In/Out', icon: Camera },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'attendance', label: 'Attendance Records', icon: ClipboardList },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'members', label: 'Team Members', icon: Users },
  { id: 'org', label: 'Organization', icon: Building2 },
  { id: 'payroll', label: 'Payroll', icon: Wallet },
  { id: 'leaves', label: 'Leave Requests', icon: Plane },
  { id: 'import', label: 'Import/Export', icon: FileSpreadsheet },
  { id: 'recycle', label: 'Recycle Bin', icon: RotateCcw },
  { id: 'audit', label: 'Audit Logs', icon: History },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
  { id: 'profile', label: 'Profile', icon: UserCircle },
]

// ═════════════════════════════════════════════════════════
// LOGIN
// ═════════════════════════════════════════════════════════
function LoginView() {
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

// ═════════════════════════════════════════════════════════
// APP SHELL
// ═════════════════════════════════════════════════════════
function AppShell({ active, onNav, nav, children }: { active: string; onNav: (id: string) => void; nav: NavItem[]; children: React.ReactNode }) {
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  // For mobile: show at most 5 tabs in bottom bar; overflow into "More" menu
  const maxMobileTabs = 5
  const mobileNav = nav.slice(0, maxMobileTabs)
  const moreNav = nav.slice(maxMobileTabs)
  const isMoreActive = moreNav.some(n => n.id === active)

  return (
    <div className="h-[100dvh] flex flex-col bg-background mesh-bg overflow-hidden">
      {/* ── Header ── */}
      <header className="sticky top-0 z-40 w-full border-b border-border/60 glass shrink-0">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <LogoLockup height={28} />
          <div className="flex items-center gap-1">
            <NotificationBell /><ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" className="h-9 px-2 gap-2"><Avatar className="h-7 w-7"><AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">{user ? ini(user.name) : '?'}</AvatarFallback></Avatar><span className="hidden sm:flex flex-col items-start leading-tight"><span className="text-sm font-medium max-w-[120px] truncate">{user?.name}</span><span className="text-[10px] text-muted-foreground">{user?.department || user?.email}</span></span><Badge variant="secondary" className={`hidden sm:inline-flex ${user?.role === 'ADMIN' ? 'bg-primary/15 text-primary border-primary/20' : user?.role === 'FREELANCER' ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/20' : ''}`}>{user?.role === 'ADMIN' ? 'Admin' : user?.role === 'FREELANCER' ? 'Freelancer' : user?.role === 'MANAGER' ? 'Manager' : 'Employee'}</Badge><ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel><span>{user?.name}</span><span className="text-xs font-normal text-muted-foreground block">{user?.email}</span></DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onNav('profile')}><UserCircle className="h-4 w-4 mr-2" />Profile</DropdownMenuItem>
                {user?.role === 'ADMIN' && <DropdownMenuItem onClick={() => onNav('settings')}><SettingsIcon className="h-4 w-4 mr-2" />Settings</DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive"><LogOut className="h-4 w-4 mr-2" />Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop sidebar */}
        <aside className={`hidden lg:flex flex-col border-r border-border/40 bg-card/50 backdrop-blur-sm transition-all duration-300 ${collapsed ? 'w-16' : 'w-56'} shrink-0`}>
          <div className="flex-1 py-4 overflow-y-auto scroll-thin">
            <nav className="flex flex-col gap-0.5 px-2">{nav.map(item => { const Ic = item.icon; const a = active === item.id; return (
              <TooltipProvider key={item.id} delayDuration={0}><Tooltip><TooltipTrigger asChild><button onClick={() => onNav(item.id)} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all w-full ${collapsed ? 'justify-center px-2' : ''} ${a ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`}><Ic className="h-4.5 w-4.5 shrink-0" />{!collapsed && <span className="truncate">{item.label}</span>}</button></TooltipTrigger>{collapsed && <TooltipContent side="right" className="text-xs">{item.label}</TooltipContent>}</Tooltip></TooltipProvider>) })}</nav>
          </div>
          <div className="border-t border-border/40 p-2"><button onClick={() => setCollapsed(c => !c)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-accent w-full" style={collapsed ? { justifyContent: 'center' } : {}}>{collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" />Collapse</>}</button></div>
        </aside>

        {/* Main scrollable content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="px-4 py-5 sm:px-6 pb-24 lg:pb-6">
            <AnimatePresence mode="wait"><motion.div key={active} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18, ease: 'easeOut' }}>{children}</motion.div></AnimatePresence>
          </div>
        </main>
      </div>

      {/* ── Mobile Bottom Tab Bar ── */}
      <nav className="lg:hidden sticky bottom-0 z-40 border-t border-border/60 glass shrink-0 safe-area-bottom">
        <div className="flex items-center justify-around px-1 py-1">
          {mobileNav.map(item => { const Ic = item.icon; const a = active === item.id; return (
            <button key={item.id} onClick={() => onNav(item.id)} className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 min-w-[56px] transition-colors ${a ? 'text-primary' : 'text-muted-foreground active:text-foreground'}`}>
              <Ic className={`h-5 w-5 ${a ? 'text-primary' : ''}`} />
              <span className={`text-[10px] leading-tight font-medium truncate max-w-[64px] ${a ? 'text-primary' : ''}`}>{item.label.split(' ')[0]}</span>
            </button>
          )})}
          {/* More menu for overflow items */}
          {moreNav.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 min-w-[56px] transition-colors ${isMoreActive ? 'text-primary' : 'text-muted-foreground active:text-foreground'}`}>
                <MoreVertical className="h-5 w-5" />
                <span className="text-[10px] leading-tight font-medium">More</span>
              </button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="top" className="w-48 mb-2">
                {moreNav.map(item => { const Ic = item.icon; const a = active === item.id; return (
                  <DropdownMenuItem key={item.id} onClick={() => onNav(item.id)} className={a ? 'bg-accent' : ''}><Ic className="h-4 w-4 mr-2" />{item.label}</DropdownMenuItem>
                )})}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {/* Footer text inside bottom bar on mobile */}
        <div className="text-center py-0.5 text-[9px] text-muted-foreground/60">\u00a9 {new Date().getFullYear()} GS3D Printing \u00b7 Secure</div>
      </nav>

      {/* ── Desktop Footer (hidden on mobile since bottom bar replaces it) ── */}
      <footer className="hidden lg:block mt-auto border-t border-border/60 glass shrink-0"><div className="flex items-center justify-between px-6 py-3 text-xs text-muted-foreground max-w-7xl mx-auto"><p>\u00a9 {new Date().getFullYear()} GS3D Printing \u2014 Enterprise Attendance System</p><p className="flex items-center gap-1.5"><span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />Liveness-verified \u00b7 Secure</p></div></footer>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// DASHBOARD
// ═════════════════════════════════════════════════════════
function DashboardOverview() {
  const [stats, setStats] = useState<any>(null)
  const [weekData, setWeekData] = useState<any[]>([])
  const [deptData, setDeptData] = useState<any[]>([])
  const [recent, setRecent] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await apiFetch<any>('/api/reports?month=' + getMS())
      const t = r.totals || {}
      setStats({ total: r.employees?.length ?? 0, present: t.present ?? 0, onLeave: t.leave ?? 0, late: t.late ?? 0 })
      setWeekData((r.daily || []).map((d: any) => ({ day: new Date(d.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' }), present: d.present, late: d.late, absent: d.absent })))
      setDeptData((r.departments || []).map((d: any) => ({ name: d.name, value: d.present || 0 })))
      setRecent((r.employees || []).slice(0, 8).map((e: any) => ({ name: e.name, action: `${e.present}d present`, detail: `${e.overtimeHours || 0}h overtime`, time: new Date().toISOString() })))
    } catch {} finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])
  const sc = [
    { l: 'Total Employees', v: stats?.total ?? 0, i: Users, c: 'text-primary', b: 'bg-primary/10' },
    { l: 'Present Today', v: stats?.present ?? 0, i: CheckCircle2, c: 'text-emerald-600 dark:text-emerald-400', b: 'bg-emerald-500/10' },
    { l: 'On Leave', v: stats?.onLeave ?? 0, i: Plane, c: 'text-sky-600 dark:text-sky-400', b: 'bg-sky-500/10' },
    { l: 'Late Today', v: stats?.late ?? 0, i: Clock, c: 'text-amber-600 dark:text-amber-400', b: 'bg-amber-500/10' },
  ]
  const fallbackWeek = [{ day: 'Mon', present: 8, late: 1, absent: 1 }, { day: 'Tue', present: 9, late: 0, absent: 1 }, { day: 'Wed', present: 7, late: 2, absent: 1 }, { day: 'Thu', present: 10, late: 0, absent: 0 }, { day: 'Fri', present: 8, late: 1, absent: 1 }]
  const fallbackDept = [{ name: 'Engineering', value: 12 }, { name: 'Design', value: 5 }, { name: 'Operations', value: 8 }, { name: 'HR', value: 3 }]
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold tracking-tight">Dashboard</h1><p className="text-sm text-muted-foreground mt-1">Overview of today's attendance</p></div>
      {loading ? <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <Card key={i}><CardContent className="p-4"><Skeleton className="h-20 w-full" /></CardContent></Card>)}</div> : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{sc.map((s, i) => (
          <motion.div key={s.l} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <Card className="hover:shadow-md transition-shadow"><CardContent className="p-4"><div className="flex items-center justify-between"><div><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{s.l}</p><p className="text-2xl font-bold mt-1">{s.v}</p></div><div className={`rounded-xl p-2.5 ${s.b}`}><s.i className={`h-5 w-5 ${s.c}`} /></div></div></CardContent></Card>
          </motion.div>))}</div>)}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2"><CardHeader className="pb-2"><CardTitle className="text-base">Weekly Attendance</CardTitle></CardHeader><CardContent>{loading ? <Skeleton className="h-[250px]" /> : <ResponsiveContainer width="100%" height={250}><BarChart data={weekData.length ? weekData : fallbackWeek}><CartesianGrid strokeDasharray="3 3" className="stroke-border" /><XAxis dataKey="day" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><RTooltip contentStyle={{ borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--card)', fontSize: '12px' }} /><RLegend /><Bar dataKey="present" fill="#10b981" radius={[4,4,0,0]} name="Present" /><Bar dataKey="late" fill="#f59e0b" radius={[4,4,0,0]} name="Late" /><Bar dataKey="absent" fill="#ef4444" radius={[4,4,0,0]} name="Absent" /></BarChart></ResponsiveContainer>}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-base">Department Breakdown</CardTitle></CardHeader><CardContent>{loading ? <Skeleton className="h-[250px]" /> : <ResponsiveContainer width="100%" height={250}><PieChart><Pie data={deptData.length ? deptData : fallbackDept} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>{(deptData.length ? deptData : fallbackDept).map((_: any, i: number) => <Cell key={i} fill={CC[i % CC.length]} />)}</Pie><RLegend iconSize={8} wrapperStyle={{ fontSize: '12px' }} /></PieChart></ResponsiveContainer>}</CardContent></Card>
      </div>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">Recent Activity</CardTitle></CardHeader><CardContent>{loading ? <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : recent.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Activity className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No recent activity</p></div> : <div className="space-y-2 max-h-64 overflow-y-auto scroll-thin">{recent.slice(0, 8).map((a: any, i: number) => <div key={i} className="flex items-center gap-3 py-2 border-b border-border/40 last:border-0"><Avatar className="h-8 w-8"><AvatarFallback className="text-xs bg-primary/10 text-primary">{ini(a.name || 'U')}</AvatarFallback></Avatar><div className="flex-1 min-w-0"><p className="text-sm font-medium truncate">{a.name} — {a.action}</p><p className="text-xs text-muted-foreground">{a.detail || ''}</p></div><span className="text-xs text-muted-foreground shrink-0">{a.time ? relT(a.time) : ''}</span></div>)}</div>}</CardContent></Card>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// CHECK IN / OUT
// ═════════════════════════════════════════════════════════
function CheckInOutPage() {
  const { user } = useAuth()
  const [rec, setRec] = useState<AttRec | null>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [camOpen, setCamOpen] = useState(false)
  const [camAct, setCamAct] = useState<'in' | 'out'>('in')
  const [hrs, setHrs] = useState(0)
  const tRef = useRef<ReturnType<typeof setInterval>>(null)
  const load = useCallback(async () => { try { const r = await apiFetch<{ record: AttRec | null }>('/api/attendance/today'); setRec(r.record) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (rec?.checkIn && !rec?.checkOut) { const calc = () => setHrs((Date.now() - new Date(rec.checkIn!).getTime()) / 3600000); calc(); tRef.current = setInterval(calc, 1000); return () => { if (tRef.current) clearInterval(tRef.current) } }
    else if (rec?.checkIn && rec?.checkOut) setHrs((new Date(rec.checkOut).getTime() - new Date(rec.checkIn).getTime()) / 3600000)
    else setHrs(0)
  }, [rec])
  const doAction = async (selfie?: string, livenessToken?: string) => { setActing(true); try { const res = await apiFetch<{ record: AttRec; faceVerified?: boolean; autoRegistered?: boolean }>(!rec ? '/api/attendance/check-in' : '/api/attendance/check-out', { method: 'POST', body: JSON.stringify({ selfie, livenessToken }) }); const msg = !rec ? 'Checked in successfully' : 'Checked out successfully'; const desc = res.autoRegistered ? 'Your face was auto-registered for future verifications.' : res.faceVerified ? 'Face verified.' : ''; toast.success(msg, { description: desc || undefined }); load() } catch (e: any) { toast.error(e?.message || 'Attendance action failed', { description: 'Please try again.' }) } finally { setActing(false) } }
  const openCam = (a: 'in' | 'out') => { setCamAct(a); setCamOpen(true) }
  const sText = !rec ? 'Not Checked In' : !rec.checkOut ? `Checked In Since ${fmtT(rec.checkIn)}` : `Checked Out at ${fmtT(rec.checkOut)}`
  const sColor = !rec ? 'text-muted-foreground' : !rec.checkOut ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'
  const bLabel = !rec ? 'Check In' : !rec.checkOut ? 'Check Out' : 'Done for Today'
  const bDis = !!rec?.checkOut || acting
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Check In / Out</h1><p className="text-sm text-muted-foreground mt-1">Mark your attendance for today</p></div>
      <div className="flex flex-col items-center gap-6 py-4">
        {loading ? <Skeleton className="h-64 w-64 rounded-full" /> : <>
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200 }} className="relative">
            {!rec?.checkOut && rec?.checkIn && <motion.div className="absolute inset-0 rounded-full bg-emerald-500/20" animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.2, 0.5] }} transition={{ repeat: Infinity, duration: 2 }} style={{ margin: '-12px' }} />}
            <button onClick={() => bDis ? undefined : openCam(!rec ? 'in' : 'out')} disabled={bDis} className={`relative z-10 w-52 h-52 sm:w-64 sm:h-64 rounded-full flex flex-col items-center justify-center gap-3 font-semibold text-lg transition-all ${bDis ? 'bg-muted text-muted-foreground cursor-not-allowed' : !rec ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-xl glow-primary' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl'}`}>
              {acting ? <Loader2 className="h-10 w-10 animate-spin" /> : bDis ? <CheckCircle2 className="h-10 w-10" /> : <Camera className="h-10 w-10" />}<span>{acting ? 'Processing...' : bLabel}</span>
              {!bDis && <span className="text-xs opacity-80 font-normal">Tap for selfie verification</span>}
            </button>
          </motion.div>
          <div className="text-center"><p className={`text-sm font-medium ${sColor}`}>{sText}</p>{rec?.checkIn && !rec?.checkOut && <p className="text-3xl font-bold mt-2 tabular-nums">{Math.floor(hrs)}h {String(Math.floor((hrs % 1) * 60)).padStart(2, '0')}m</p>}{rec?.checkIn && rec?.checkOut && <p className="text-3xl font-bold mt-2 tabular-nums">{fmtH(hrs)}</p>}{!rec && <p className="text-xs text-muted-foreground mt-2">Tap the button to check in</p>}</div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>{user?.department && <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{user.department}</span>}</div>
        </>}
      </div>
      <SelfieCapture open={camOpen} title={camAct === 'in' ? 'Check In Selfie' : 'Check Out Selfie'} description={camAct === 'in' ? 'Take a selfie to verify your identity for check-in.' : 'Take a selfie for check-out verification.'} onClose={() => setCamOpen(false)} onCapture={async (d, token) => { setCamOpen(false); await doAction(d, token) }} />
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// CALENDAR VIEW
// ═════════════════════════════════════════════════════════
function CalendarPage() {
  const { user } = useAuth()
  const [mo, setMo] = useState(new Date().getMonth())
  const [yr, setYr] = useState(new Date().getFullYear())
  const [recs, setRecs] = useState<AttRec[]>([])
  const [hols, setHols] = useState<Hol[]>([])
  const [loading, setLoading] = useState(true)
  const [sel, setSel] = useState<number | null>(null)
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const ms = `${yr}-${String(mo + 1).padStart(2, '0')}`
      const [a, h] = await Promise.all([apiFetch<{ records: AttRec[] }>(`/api/attendance?month=${ms}${user?.role !== 'ADMIN' ? `&userId=${user?.id}` : ''}`), apiFetch<{ holidays: Hol[] }>('/api/holidays')])
      setRecs(a.records || []); setHols(h.holidays || [])
    } catch {} finally { setLoading(false) }
  }, [mo, yr, user])
  useEffect(() => { load() }, [load])
  const fd = new Date(yr, mo, 1).getDay(), dim = new Date(yr, mo + 1, 0).getDate(), td = new Date()
  const isTd = (d: number) => d === td.getDate() && mo === td.getMonth() && yr === td.getFullYear()
  const getRec = (d: number) => { const ds = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return recs.find(r => r.date === ds) }
  const isHol = (d: number) => { const ds = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return hols.some(h => h.date === ds) }
  const dow = (d: number) => new Date(yr, mo, d).getDay()
  const dCol = (d: number) => {
    const w = dow(d); if (w === 0 || w === 6) return 'bg-muted/50 text-muted-foreground'
    if (isHol(d)) return 'bg-gray-100 dark:bg-gray-800/50 text-muted-foreground'
    const r = getRec(d); if (!r) return ''
    if (r.status === 'PRESENT') return 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300'
    if (r.status === 'LATE') return 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300'
    if (r.status === 'ABSENT') return 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300'
    if (r.status === 'ON_LEAVE') return 'bg-sky-100 dark:bg-sky-900/30 text-sky-800 dark:text-sky-300'
    if (r.status === 'HALF_DAY') return 'bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-300'
    return ''
  }
  const selRec = sel !== null ? getRec(sel) : null
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Calendar</h1><p className="text-sm text-muted-foreground mt-1">Your attendance at a glance</p></div>
      <Card><CardHeader className="pb-3">
        <div className="flex items-center justify-between"><Button variant="outline" size="sm" onClick={() => { if (mo === 0) { setMo(11); setYr(y => y - 1) } else setMo(m => m - 1) }}><ChevronLeft className="h-4 w-4" /></Button><CardTitle className="text-lg">{MON[mo]} {yr}</CardTitle><Button variant="outline" size="sm" onClick={() => { if (mo === 11) { setMo(0); setYr(y => y + 1) } else setMo(m => m + 1) }}><ChevronRight className="h-4 w-4" /></Button></div>
        <div className="flex flex-wrap gap-3 text-xs mt-2">{[{ c: 'bg-emerald-500', l: 'Present' }, { c: 'bg-amber-500', l: 'Late' }, { c: 'bg-red-500', l: 'Absent' }, { c: 'bg-sky-500', l: 'Leave' }, { c: 'bg-violet-500', l: 'Half Day' }, { c: 'bg-gray-400', l: 'Holiday/Weekend' }].map(x => <span key={x.l} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${x.c}`} />{x.l}</span>)}</div>
      </CardHeader><CardContent>
        {loading ? <Skeleton className="h-[320px]" /> : <>
          <div className="grid grid-cols-7 gap-1 mb-1">{DAYS.map(d => <div key={d} className="text-center text-xs font-medium text-muted-foreground py-2">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">{[...Array(fd)].map((_, i) => <div key={`e${i}`} />)}{[...Array(dim)].map((_, i) => { const d = i + 1; const r = getRec(d); return (
            <button key={d} onClick={() => setSel(d)} className={`relative aspect-square rounded-lg text-sm font-medium flex flex-col items-center justify-center transition-all hover:ring-2 hover:ring-primary/40 ${dCol(d)} ${isTd(d) ? 'ring-2 ring-primary ring-offset-1 ring-offset-background' : ''} ${sel === d ? 'ring-2 ring-primary' : ''}`}>
              {d}{r && <span className={`absolute bottom-0.5 h-1 w-1 rounded-full ${r.status === 'PRESENT' ? 'bg-emerald-500' : r.status === 'LATE' ? 'bg-amber-500' : 'bg-red-500'}`} />}
            </button>) })}</div>
          <AnimatePresence>{sel && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <div className="mt-4 p-4 rounded-xl bg-muted/50 border border-border/60">
              <div className="flex items-center justify-between mb-2"><p className="font-semibold">{MON[mo]} {sel}, {yr} ({DAYS[dow(sel)]})</p><button onClick={() => setSel(null)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button></div>
              {isHol(sel) && <p className="text-sm text-muted-foreground mb-2">Holiday</p>}
              {selRec ? <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm"><div><span className="text-muted-foreground">Status</span><br /><Badge variant="outline" className={`mt-0.5 ${sCol(selRec.status)}`}>{selRec.status}</Badge></div><div><span className="text-muted-foreground">Check In</span><br /><span className="font-medium mt-0.5 block">{fmtT(selRec.checkIn)}</span></div><div><span className="text-muted-foreground">Check Out</span><br /><span className="font-medium mt-0.5 block">{fmtT(selRec.checkOut)}</span></div><div><span className="text-muted-foreground">Hours</span><br /><span className="font-medium mt-0.5 block">{fmtH(selRec.hours)}</span></div></div> : <p className="text-sm text-muted-foreground">No attendance record</p>}
            </div>
          </motion.div>}</AnimatePresence>
        </>}</CardContent></Card>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// ATTENDANCE RECORDS
// ═════════════════════════════════════════════════════════
function AttRecords({ admin }: { admin?: boolean }) {
  const [recs, setRecs] = useState<AttRec[]>([])
  const [loading, setLoading] = useState(true)
  const [month, setMonth] = useState(getMS())
  const [pg, setPg] = useState(1)
  const [total, setTotal] = useState(0)
  const [sf, setSf] = useState('all')
  const pp = 15
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const p = new URLSearchParams({ month, page: String(pg), limit: String(pp) }); if (sf !== 'all') p.set('status', sf)
      const r = await apiFetch<{ records: AttRec[]; total: number }>(`/api/attendance?${p}`); setRecs(r.records || []); setTotal(r.total || 0)
    } catch {} finally { setLoading(false) }
  }, [month, pg, sf])
  useEffect(() => { load() }, [load])
  const tp = Math.max(1, Math.ceil(total / pp))
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">{admin ? 'Attendance Records' : 'My Attendance'}</h1><p className="text-sm text-muted-foreground mt-0.5">{total} records</p></div>
        <div className="flex items-center gap-2">
          <Input type="month" value={month} onChange={e => { setMonth(e.target.value); setPg(1) }} className="w-44" />
          <Select value={sf} onValueChange={v => { setSf(v); setPg(1) }}><SelectTrigger className="w-32"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">All</SelectItem><SelectItem value="PRESENT">Present</SelectItem><SelectItem value="LATE">Late</SelectItem><SelectItem value="ABSENT">Absent</SelectItem><SelectItem value="HALF_DAY">Half Day</SelectItem></SelectContent></Select>
        </div>
      </div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-4 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div> : recs.length === 0 ? <div className="flex flex-col items-center py-12 text-muted-foreground"><ClipboardList className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No records found</p></div> : <>
          <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead className="text-xs">Date</TableHead>{admin && <TableHead className="text-xs">Employee</TableHead>}<TableHead className="text-xs">Check In</TableHead><TableHead className="text-xs">Check Out</TableHead><TableHead className="text-xs">Hours</TableHead><TableHead className="text-xs">Status</TableHead></TableRow></TableHeader><TableBody>{recs.map(r => <TableRow key={r.id}><TableCell className="text-sm font-medium">{fmt(r.date)}</TableCell>{admin && <TableCell className="text-sm">{r.user?.name || '—'}<br /><span className="text-xs text-muted-foreground">{r.user?.department || ''}</span></TableCell>}<TableCell className="text-sm tabular-nums">{fmtT(r.checkIn)}</TableCell><TableCell className="text-sm tabular-nums">{fmtT(r.checkOut)}</TableCell><TableCell className="text-sm tabular-nums">{fmtH(r.hours)}</TableCell><TableCell><Badge variant="outline" className={`text-xs ${sCol(r.status)}`}>{r.status}</Badge></TableCell></TableRow>)}</TableBody></Table></div>
          {tp > 1 && <div className="flex items-center justify-between px-4 py-3 border-t border-border/60"><p className="text-xs text-muted-foreground">Page {pg} of {tp}</p><div className="flex gap-1"><Button size="sm" variant="outline" disabled={pg <= 1} onClick={() => setPg(p => p - 1)}>Prev</Button><Button size="sm" variant="outline" disabled={pg >= tp} onClick={() => setPg(p => p + 1)}>Next</Button></div></div>}
        </>}
      </CardContent></Card>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// REPORTS
// ═════════════════════════════════════════════════════════
function ReportsPage() {
  const [month, setMonth] = useState(getMS())
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { setData(await apiFetch<any>('/api/reports?month=' + month)) } catch {} finally { setLoading(false) } }, [month])
  useEffect(() => { load() }, [load])
  const s = data?.totals || {}
  const rate = data?.rate || {}
  const trends = (data?.daily || []).map((d: any) => ({ day: new Date(d.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' }), rate: d.present && (d.present + d.absent) ? Math.round((d.present / (d.present + d.absent)) * 100) : 0 }))
  const dept = (data?.departments || []).map((d: any) => ({ name: d.name, present: d.present || 0, total: d.total || 0 }))
  const lateArr = (data?.employees || []).filter((e: any) => e.late > 0).sort((a: any, b: any) => b.late - a.late).map((e: any) => ({ name: e.name, department: e.department, count: e.late }))
  const cards = [
    { l: 'Working Days', v: data?.daily?.filter((d: any) => d.present + d.late + d.absent + d.half > 0).length ?? 0, i: Calendar, c: 'text-primary' },
    { l: 'Avg Attendance', v: `${rate.attendance ?? 0}%`, i: TrendingUp, c: 'text-emerald-600 dark:text-emerald-400' },
    { l: 'Avg Hours/Day', v: fmtH(s.avgWorkHours ?? 0), i: Timer, c: 'text-amber-600 dark:text-amber-400' },
    { l: 'Total Late Days', v: s.late ?? 0, i: Clock, c: 'text-red-600 dark:text-red-400' },
  ]
  const fbLine = [{ day: 'Mon', rate: 90 }, { day: 'Tue', rate: 95 }, { day: 'Wed', rate: 85 }, { day: 'Thu', rate: 92 }, { day: 'Fri', rate: 88 }]
  const fbDept = [{ name: 'Engineering', present: 12, total: 14 }, { name: 'Design', present: 4, total: 5 }, { name: 'Operations', present: 7, total: 8 }, { name: 'HR', present: 3, total: 3 }]
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"><div><h1 className="text-2xl font-bold tracking-tight">Reports</h1><p className="text-sm text-muted-foreground mt-0.5">Monthly analytics</p></div><Input type="month" value={month} onChange={e => setMonth(e.target.value)} className="w-44" /></div>
      {loading ? <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <Card key={i}><CardContent className="p-4"><Skeleton className="h-20" /></CardContent></Card>)}</div> : <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{cards.map((c, i) => <motion.div key={c.l} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}><Card><CardContent className="p-4"><div className="flex items-center justify-between"><div><p className="text-xs text-muted-foreground uppercase tracking-wider">{c.l}</p><p className="text-xl font-bold mt-1">{c.v}</p></div><c.i className={`h-5 w-5 ${c.c}`} /></div></CardContent></Card></motion.div>)}</div>}
      <div className="grid lg:grid-cols-2 gap-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-base">Attendance Trend</CardTitle></CardHeader><CardContent>{loading ? <Skeleton className="h-[250px]" /> : <ResponsiveContainer width="100%" height={250}><LineChart data={trends.length ? trends : fbLine}><CartesianGrid strokeDasharray="3 3" className="stroke-border" /><XAxis dataKey="day" tick={{ fontSize: 12 }} /><YAxis domain={[0, 100]} tick={{ fontSize: 12 }} /><RTooltip contentStyle={{ borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--card)', fontSize: '12px' }} /><Line type="monotone" dataKey="rate" stroke="#0891b2" strokeWidth={2} dot={{ fill: '#0891b2', r: 4 }} name="Attendance %" /></LineChart></ResponsiveContainer>}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-base">Department Comparison</CardTitle></CardHeader><CardContent>{loading ? <Skeleton className="h-[250px]" /> : <ResponsiveContainer width="100%" height={250}><BarChart data={dept.length ? dept : fbDept} layout="vertical"><CartesianGrid strokeDasharray="3 3" className="stroke-border" /><XAxis type="number" tick={{ fontSize: 12 }} /><YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={80} /><RTooltip contentStyle={{ borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--card)', fontSize: '12px' }} /><Bar dataKey="present" fill="#10b981" name="Present" radius={[0, 4, 4, 0]} /><Bar dataKey="total" fill="#e2e8f0" name="Total" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer>}</CardContent></Card>
      </div>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">Top Latecomers</CardTitle></CardHeader><CardContent>{loading ? <Skeleton className="h-[200px]" /> : lateArr.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Clock className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No late arrivals this month</p></div> : <div className="space-y-2 max-h-64 overflow-y-auto scroll-thin">{lateArr.slice(0, 10).map((l: any, i: number) => <div key={i} className="flex items-center gap-3 py-2 border-b border-border/40 last:border-0"><span className="text-sm font-bold text-muted-foreground w-6">#{i + 1}</span><Avatar className="h-8 w-8"><AvatarFallback className="text-xs bg-amber-500/10 text-amber-600">{ini(l.name || 'U')}</AvatarFallback></Avatar><div className="flex-1 min-w-0"><p className="text-sm font-medium truncate">{l.name}</p><p className="text-xs text-muted-foreground">{l.department || ''}</p></div><Badge variant="outline" className={sCol('LATE')}>{l.count}x late</Badge></div>)}</div>}</CardContent></Card>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// TEAM MEMBERS
// ═════════════════════════════════════════════════════════
function MembersPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<any>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ users: Member[] }>('/api/members'); setMembers(r.users || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const filtered = members.filter(m => !search || m.name.toLowerCase().includes(search.toLowerCase()) || m.email.toLowerCase().includes(search.toLowerCase()))
  const toggleActive = async (id: string, active: boolean) => { try { await apiFetch(`/api/members/${id}`, { method: 'PATCH', body: JSON.stringify({ active: !active }) }); toast.success(active ? 'Deactivated' : 'Activated'); load() } catch (e: any) { toast.error(e?.message) } }
  const delMember = async (id: string) => { try { await apiFetch(`/api/members/${id}`, { method: 'DELETE' }); toast.success('Member deleted'); load() } catch (e: any) { toast.error(e?.message) } finally { setConfirmDel(null) } }
  const resetPw = async (id: string) => { try { await apiFetch(`/api/members/${id}/reset-password`, { method: 'POST' }); toast.success('Password reset') } catch (e: any) { toast.error(e?.message) } }
  const saveMember = async (data: any) => { try { if (data.id) { await apiFetch(`/api/members/${data.id}`, { method: 'PATCH', body: JSON.stringify(data) }); toast.success('Member updated') } else { await apiFetch('/api/members', { method: 'POST', body: JSON.stringify(data) }); toast.success('Member created') } setDialog(null); load() } catch (e: any) { toast.error(e?.message) } }
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">Team Members</h1><p className="text-sm text-muted-foreground mt-0.5">{members.length} members</p></div>
        <div className="flex gap-2"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-56" /></div><Button onClick={() => setDialog({})}><Plus className="h-4 w-4 mr-2" />Add Member</Button></div>
      </div>
      {loading ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{[...Array(6)].map((_, i) => <Card key={i}><CardContent className="p-4"><Skeleton className="h-20" /></CardContent></Card>)}</div> : filtered.length === 0 ? <Card><CardContent className="flex flex-col items-center py-12 text-muted-foreground"><Users className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No members found</p></CardContent></Card> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{filtered.map(m => (
          <Card key={m.id} className={`transition-shadow hover:shadow-md ${!m.active ? 'opacity-60' : ''}`}><CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3"><Avatar className="h-10 w-10"><AvatarFallback className={`text-sm font-semibold ${m.active ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>{ini(m.name)}</AvatarFallback></Avatar><div><p className="font-medium text-sm">{m.name}</p><p className="text-xs text-muted-foreground">{m.email}</p></div></div>
              <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setDialog(m)}><Pencil className="h-4 w-4 mr-2" />Edit</DropdownMenuItem>
                <DropdownMenuItem onClick={() => resetPw(m.id)}><Unlock className="h-4 w-4 mr-2" />Reset Password</DropdownMenuItem>
                <DropdownMenuItem onClick={() => toggleActive(m.id, m.active)}><Ban className="h-4 w-4 mr-2" />{m.active ? 'Deactivate' : 'Activate'}</DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={() => setConfirmDel(m.id)}><Trash2 className="h-4 w-4 mr-2" />Delete</DropdownMenuItem>
              </DropdownMenuContent></DropdownMenu>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              <Badge variant="outline" className={`text-xs ${m.role === 'FREELANCER' ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400' : m.role === 'ADMIN' ? 'bg-primary/10 text-primary' : ''}`}>{m.role === 'FREELANCER' ? 'Freelancer' : m.role}</Badge>
              {m.department && <Badge variant="secondary" className="text-xs">{m.department}</Badge>}
              {m.designation && <Badge variant="secondary" className="text-xs">{m.designation}</Badge>}
              {!m.active && <Badge variant="outline" className="text-xs bg-red-500/10 text-red-600 dark:text-red-400">Inactive</Badge>}
              {m.faceRegistered && <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">Face</Badge>}
            </div>
            {m.employeeId && <p className="text-xs text-muted-foreground mt-2">ID: {m.employeeId}</p>}
          </CardContent></Card>))}</div>)}
      {/* Member Dialog */}
      {!!dialog && <MemberDialog key={dialog?.id || 'new'} open data={dialog} onClose={() => setDialog(null)} onSave={saveMember} />}
      <AlertDialog open={!!confirmDel} onOpenChange={o => !o && setConfirmDel(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete Member</AlertDialogTitle><AlertDialogDescription>This will soft-delete the member. They can be restored from the Recycle Bin.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel onClick={() => setConfirmDel(null)}>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => confirmDel && delMember(confirmDel)}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function MemberDialog({ open, data, onClose, onSave }: { open: boolean; data: any; onClose: () => void; onSave: (d: any) => Promise<void> }) {
  const [f, setF] = useState({ name: data?.name || '', email: data?.email || '', password: '', role: data?.role || 'EMPLOYEE', employeeId: data?.employeeId || '', departmentId: data?.departmentId || '', shiftId: data?.shiftId || '', salaryType: data?.salaryType || 'MONTHLY', baseSalary: data?.baseSalary || 0 })
  const [saving, setSaving] = useState(false)
  const [depts, setDepts] = useState<Dept[]>([])
  useEffect(() => {
    apiFetch<{ departments: Dept[] }>('/api/departments').then(r => setDepts(r.departments || [])).catch(() => {})
  }, [])
  const save = async (e: React.FormEvent) => { e.preventDefault(); setSaving(true); await onSave({ ...f, id: data?.id }); setSaving(false) }
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{data?.id ? 'Edit Member' : 'Add Member'}</DialogTitle><DialogDescription>{data?.id ? 'Update member details.' : 'Create a new team member.'}</DialogDescription></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div className="space-y-1.5"><Label>Name</Label><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required /></div>
          <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required /></div>
          {!data?.id && <div className="space-y-1.5"><Label>Password</Label><Input type="password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} required minLength={6} /></div>}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Role</Label><Select value={f.role} onValueChange={v => setF({ ...f, role: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ADMIN">Admin</SelectItem><SelectItem value="EMPLOYEE">Employee</SelectItem><SelectItem value="MANAGER">Manager</SelectItem><SelectItem value="FREELANCER">Freelancer</SelectItem></SelectContent></Select></div>
            <div className="space-y-1.5"><Label>Employee ID</Label><Input value={f.employeeId} onChange={e => setF({ ...f, employeeId: e.target.value })} /></div>
          </div>
          <div className="space-y-1.5"><Label>Department</Label><Select value={f.departmentId} onValueChange={v => setF({ ...f, departmentId: v })}><SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger><SelectContent>{depts.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Salary Type</Label><Select value={f.salaryType} onValueChange={v => setF({ ...f, salaryType: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="MONTHLY">Monthly</SelectItem><SelectItem value="HOURLY">Hourly</SelectItem></SelectContent></Select></div>
            <div className="space-y-1.5"><Label>Base Salary</Label><Input type="number" min="0" step="0.01" value={f.baseSalary || ''} onChange={e => setF({ ...f, baseSalary: parseFloat(e.target.value) || 0 })} placeholder="0.00" /></div>
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}{data?.id ? 'Update' : 'Create'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ═════════════════════════════════════════════════════════
// PAYROLL
// ═════════════════════════════════════════════════════════
interface PayrollRec {
  id: string; userId: string; month: string;
  workingDays: number; presentDays: number; absentDays: number; leaveDays: number; holidayDays: number;
  totalWorkHours: number; overtimeHours: number; lateCount: number;
  basePay: number; leaveDeduction: number; absentDeduction: number; overtimePay: number; bonus: number; netPay: number;
  hourlyRate: number; totalHours: number; totalPay: number;
  status: string; paidAt: string | null; notes: string | null;
  userName: string; userEmail: string; userRole: string; employeeId: string | null;
  department: string | null; designation: string | null; salaryType: string | null; baseSalary: number | null;
}

function PayrollPage() {
  const [records, setRecords] = useState<PayrollRec[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [month, setMonth] = useState(getMS())
  const [summary, setSummary] = useState<any>(null)
  const [slip, setSlip] = useState<PayrollRec | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await apiFetch<{ records: PayrollRec[]; summary: any }>(`/api/payroll?month=${month}`)
      setRecords(r.records || [])
      setSummary(r.summary)
    } catch {} finally { setLoading(false) }
  }, [month])

  useEffect(() => { load() }, [load])

  const generate = async () => {
    setGenerating(true)
    try {
      const r = await apiFetch<{ generated: number }>('/api/payroll/generate', { method: 'POST', body: JSON.stringify({ month }) })
      toast.success(`Payroll generated for ${r.generated} members`)
      load()
    } catch (e: any) { toast.error(e?.message) } finally { setGenerating(false) }
  }

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/payroll/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      toast.success(`Marked as ${status}`)
      load()
    } catch (e: any) { toast.error(e?.message) }
  }

  const fmtM = (m: string) => {
    const [y, mo] = m.split('-')
    return new Date(parseInt(y), parseInt(mo) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }
  const cur = (v: number) => `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const changeMonth = (dir: number) => {
    const [y, m] = month.split('-').map(Number)
    const d = new Date(y, m - 1 + dir, 1)
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">Payroll</h1><p className="text-sm text-muted-foreground mt-0.5">{fmtM(month)}</p></div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => changeMonth(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Input type="month" value={month} onChange={e => setMonth(e.target.value)} className="h-7 w-36 text-xs border-0 bg-transparent" />
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => changeMonth(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <Button onClick={generate} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            {records.length > 0 ? 'Regenerate' : 'Generate'}
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      {summary && records.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="p-4"><div className="flex items-center gap-2"><Banknote className="h-4 w-4 text-emerald-500" /><span className="text-xs text-muted-foreground">Total Payout</span></div><p className="text-lg font-bold mt-1">{cur(summary.totalNet)}</p></Card>
          <Card className="p-4"><div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-blue-500" /><span className="text-xs text-muted-foreground">Base Salaries</span></div><p className="text-lg font-bold mt-1">{cur(summary.totalBase)}</p></Card>
          <Card className="p-4"><div className="flex items-center gap-2"><Timer className="h-4 w-4 text-amber-500" /><span className="text-xs text-muted-foreground">Overtime Pay</span></div><p className="text-lg font-bold mt-1">{cur(summary.totalOvertime)}</p></Card>
          <Card className="p-4"><div className="flex items-center gap-2"><Minus className="h-4 w-4 text-red-500" /><span className="text-xs text-muted-foreground">Deductions</span></div><p className="text-lg font-bold mt-1">{cur(summary.totalDeductions)}</p></Card>
        </div>
      )}

      {/* Table */}
      {loading ? <Card><CardContent className="p-4 space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</CardContent></Card>
      : records.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center py-16 text-muted-foreground">
          <Wallet className="h-12 w-12 mb-3 opacity-30" />
          <p className="text-sm font-medium">No payroll generated for this month</p>
          <p className="text-xs mt-1">Click &quot;Generate&quot; to calculate payroll from attendance data</p>
          <Button className="mt-4" onClick={generate} disabled={generating}>{generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}Generate Payroll</Button>
        </CardContent></Card>
      ) : (
        <Card><CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead className="text-xs">Member</TableHead>
                <TableHead className="text-xs text-center">Present</TableHead>
                <TableHead className="text-xs text-center">Absent</TableHead>
                <TableHead className="text-xs text-center">Leaves</TableHead>
                <TableHead className="text-xs text-center">OT Hours</TableHead>
                <TableHead className="text-xs text-right">Base / Rate</TableHead>
                <TableHead className="text-xs text-right">Deductions</TableHead>
                <TableHead className="text-xs text-right">Net Pay</TableHead>
                <TableHead className="text-xs text-center">Status</TableHead>
                <TableHead className="text-xs w-24">Actions</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {records.map(r => (
                  <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSlip(r)}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-8 w-8"><AvatarFallback className={`text-xs font-semibold ${r.userRole === 'FREELANCER' ? 'bg-violet-500/10 text-violet-600' : 'bg-primary/15 text-primary'}`}>{ini(r.userName)}</AvatarFallback></Avatar>
                        <div>
                          <p className="text-sm font-medium">{r.userName}</p>
                          <p className="text-[11px] text-muted-foreground">{r.department || r.userRole}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center text-sm">{r.presentDays}<span className="text-muted-foreground text-xs">/{r.workingDays}</span></TableCell>
                    <TableCell className="text-center text-sm">{r.absentDays}</TableCell>
                    <TableCell className="text-center text-sm">{r.leaveDays}</TableCell>
                    <TableCell className="text-center text-sm">{r.overtimeHours > 0 ? r.overtimeHours.toFixed(1) : '—'}</TableCell>
                    <TableCell className="text-right text-sm font-medium">{r.salaryType === 'HOURLY' ? `${cur(r.hourlyRate)}/hr` : cur(r.basePay)}</TableCell>
                    <TableCell className="text-right text-sm text-destructive">{(r.leaveDeduction + r.absentDeduction) > 0 ? `-${cur(r.leaveDeduction + r.absentDeduction)}` : '—'}</TableCell>
                    <TableCell className="text-right text-sm font-bold text-emerald-600 dark:text-emerald-400">{r.userRole === 'FREELANCER' || r.salaryType === 'HOURLY' ? cur(r.totalPay) : cur(r.netPay)}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className={`text-xs ${r.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : r.status === 'APPROVED' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'}`}>{r.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        {r.status === 'DRAFT' && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(r.id, 'APPROVED')}><Check className="h-3 w-3 mr-1" />Approve</Button>}
                        {r.status === 'APPROVED' && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(r.id, 'PAID')}><Banknote className="h-3 w-3 mr-1" />Paid</Button>}
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setSlip(r)}><Eye className="h-3.5 w-3.5" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {/* Summary footer */}
          {summary && (
            <div className="border-t border-border/60 px-4 py-3 flex flex-wrap gap-6 text-sm bg-muted/30">
              <div><span className="text-muted-foreground">Total Members:</span> <span className="font-semibold">{summary.count}</span></div>
              <div><span className="text-muted-foreground">Total Payout:</span> <span className="font-bold text-emerald-600">{cur(summary.totalNet)}</span></div>
              <div><span className="text-muted-foreground">Base:</span> <span className="font-medium">{cur(summary.totalBase)}</span></div>
              <div><span className="text-muted-foreground">Overtime:</span> <span className="font-medium text-amber-600">{cur(summary.totalOvertime)}</span></div>
              <div><span className="text-muted-foreground">Deductions:</span> <span className="font-medium text-destructive">-{cur(summary.totalDeductions)}</span></div>
            </div>
          )}
        </CardContent></Card>
      )}

      {/* Pay Slip Dialog */}
      {!!slip && <PaySlipDialog record={slip} onClose={() => setSlip(null)} onUpdate={load} />}
    </div>
  )
}

function PaySlipDialog({ record: r, onClose, onUpdate }: { record: PayrollRec; onClose: () => void; onUpdate: () => void }) {
  const [notes, setNotes] = useState(r.notes || '')
  const [bonus, setBonus] = useState(r.bonus || 0)
  const [saving, setSaving] = useState(false)

  const save = async (data: any) => {
    setSaving(true)
    try {
      await apiFetch(`/api/payroll/${r.id}`, { method: 'PATCH', body: JSON.stringify(data) })
      toast.success('Updated')
      onUpdate()
    } catch (e: any) { toast.error(e?.message) } finally { setSaving(false) }
  }

  const cur = (v: number) => `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const fmtM = (m: string) => {
    const [y, mo] = m.split('-')
    return new Date(parseInt(y), parseInt(mo) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }

  const isFreelancer = r.userRole === 'FREELANCER' || r.salaryType === 'HOURLY'
  const netPay = isFreelancer ? r.totalPay + (bonus - r.bonus) : r.netPay + (bonus - r.bonus)

  return (
    <Dialog open={!!r} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Receipt className="h-5 w-5" />Pay Slip</DialogTitle>
          <DialogDescription>{r.userName} — {fmtM(r.month)}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Employee info */}
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-muted-foreground">Name:</span> <span className="font-medium">{r.userName}</span></div>
            <div><span className="text-muted-foreground">ID:</span> <span className="font-medium">{r.employeeId || '—'}</span></div>
            <div><span className="text-muted-foreground">Department:</span> <span className="font-medium">{r.department || '—'}</span></div>
            <div><span className="text-muted-foreground">Role:</span> <Badge variant="outline" className={`text-xs ${r.userRole === 'FREELANCER' ? 'bg-violet-500/10 text-violet-600' : ''}`}>{r.userRole}</Badge></div>
          </div>

          <Separator />

          {/* Attendance summary */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Attendance Summary</p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Working Days', value: r.workingDays, color: 'text-foreground' },
                { label: 'Present', value: r.presentDays, color: 'text-emerald-600' },
                { label: 'Absent', value: r.absentDays, color: 'text-red-600' },
                { label: 'Leaves', value: r.leaveDays, color: 'text-amber-600' },
                { label: 'Holidays', value: r.holidayDays, color: 'text-blue-600' },
                { label: 'OT Hours', value: r.overtimeHours.toFixed(1), color: 'text-amber-600' },
                { label: 'Late Count', value: r.lateCount, color: 'text-red-600' },
                { label: 'Total Hours', value: r.totalWorkHours.toFixed(1), color: 'text-foreground' },
              ].map((item, i) => (
                <div key={i} className="bg-muted/50 rounded-lg p-2 text-center">
                  <p className={`text-lg font-bold ${item.color}`}>{item.value}</p>
                  <p className="text-[10px] text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Pay breakdown */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Pay Breakdown</p>
            {isFreelancer ? (
              <div className="space-y-2">
                <div className="flex justify-between text-sm"><span>Hourly Rate</span><span className="font-medium">{cur(r.hourlyRate)}</span></div>
                <div className="flex justify-between text-sm"><span>Total Hours Worked</span><span className="font-medium">{r.totalHours.toFixed(1)} hrs</span></div>
                <Separator />
                <div className="flex justify-between text-sm"><span>Gross Pay</span><span className="font-medium">{cur(r.totalPay)}</span></div>
                <div className="flex justify-between text-sm"><span>Bonus</span><span className="font-medium text-emerald-600">+{cur(r.bonus)}</span></div>
                <Separator />
                <div className="flex justify-between text-sm font-bold"><span>Net Pay</span><span className="text-emerald-600">{cur(netPay)}</span></div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between text-sm"><span>Base Salary</span><span className="font-medium">{cur(r.basePay)}</span></div>
                <div className="flex justify-between text-sm text-red-600"><span>Leave Deduction ({r.leaveDays} days)</span><span>-{cur(r.leaveDeduction)}</span></div>
                <div className="flex justify-between text-sm text-red-600"><span>Absent Deduction ({r.absentDays} days)</span><span>-{cur(r.absentDeduction)}</span></div>
                <div className="flex justify-between text-sm text-amber-600"><span>Overtime Pay ({r.overtimeHours.toFixed(1)} hrs)</span><span>+{cur(r.overtimePay)}</span></div>
                <Separator />
                <div className="flex justify-between text-sm font-bold"><span>Net Pay</span><span className="text-emerald-600">{cur(netPay)}</span></div>
              </div>
            )}
          </div>

          {/* Notes & Bonus */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Bonus</Label>
              <Input type="number" min="0" step="0.01" value={bonus || ''} onChange={e => setBonus(parseFloat(e.target.value) || 0)} className="h-8" placeholder="0.00" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="text-sm" placeholder="Add notes..." />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Badge variant="outline" className={`text-xs ${r.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-600' : r.status === 'APPROVED' ? 'bg-blue-500/10 text-blue-600' : 'bg-amber-500/10 text-amber-600'}`}>{r.status}</Badge>
          {r.paidAt && <span className="text-xs text-muted-foreground">Paid on {fmt(r.paidAt)}</span>}
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
          <Button type="button" disabled={saving} onClick={() => save({ bonus, notes })}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ═════════════════════════════════════════════════════════
// ORGANIZATION
// ═════════════════════════════════════════════════════════
function OrgPage() {
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Organization</h1><p className="text-sm text-muted-foreground mt-1">Manage departments, shifts, designations, and holidays</p></div>
      <Tabs defaultValue="departments" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4"><TabsTrigger value="departments">Departments</TabsTrigger><TabsTrigger value="shifts">Shifts</TabsTrigger><TabsTrigger value="designations">Designations</TabsTrigger><TabsTrigger value="holidays">Holidays</TabsTrigger></TabsList>
        <TabsContent value="departments"><DeptTab /></TabsContent>
        <TabsContent value="shifts"><ShiftTab /></TabsContent>
        <TabsContent value="designations"><DesigTab /></TabsContent>
        <TabsContent value="holidays"><HolidayTab /></TabsContent>
      </Tabs>
    </div>
  )
}

function DeptTab() {
  const [items, setItems] = useState<Dept[]>([])
  const [loading, setLoading] = useState(true)
  const [dlg, setDlg] = useState<any>(null)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ departments: Dept[] }>('/api/departments'); setItems(r.departments || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const save = async (d: any) => { try { if (d.id) { await apiFetch(`/api/departments/${d.id}`, { method: 'PUT', body: JSON.stringify(d) }) } else { await apiFetch('/api/departments', { method: 'POST', body: JSON.stringify(d) }) } toast.success('Saved'); setDlg(null); load() } catch (e: any) { toast.error(e?.message) } }
  const del = async (id: string) => { try { await apiFetch(`/api/departments/${id}`, { method: 'DELETE' }); toast.success('Deleted'); load() } catch (e: any) { toast.error(e?.message) } }
  return (
    <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-base">Departments</CardTitle><Button size="sm" onClick={() => setDlg({})}><Plus className="h-4 w-4 mr-1" />Add</Button></CardHeader><CardContent className="p-0">
      {loading ? <div className="p-4 space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Building2 className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No departments</p></div> : (
        <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Members</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-xs w-20">Actions</TableHead></TableRow></TableHeader><TableBody>{items.map(d => <TableRow key={d.id}><TableCell className="font-medium text-sm">{d.name}{d.description && <span className="block text-xs text-muted-foreground">{d.description}</span>}</TableCell><TableCell className="text-sm">{d._count?.users ?? 0}</TableCell><TableCell><Badge variant="outline" className={`text-xs ${d.active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600'}`}>{d.active ? 'Active' : 'Inactive'}</Badge></TableCell><TableCell><div className="flex gap-1"><Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setDlg(d)}><Pencil className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => del(d.id)}><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell></TableRow>)}</TableBody></Table>)}
    </CardContent></Card>
  )
}

function ShiftTab() {
  const [items, setItems] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ shifts: Shift[] }>('/api/shifts'); setItems(r.shifts || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  return (
    <Card><CardHeader><CardTitle className="text-base">Shifts</CardTitle></CardHeader><CardContent className="p-0">
      {loading ? <div className="p-4 space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Clock className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No shifts configured</p></div> : (
        <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Start</TableHead><TableHead className="text-xs">End</TableHead><TableHead className="text-xs">Late Threshold</TableHead><TableHead className="text-xs">Status</TableHead></TableRow></TableHeader><TableBody>{items.map(s => <TableRow key={s.id}><TableCell className="font-medium text-sm">{s.name}</TableCell><TableCell className="text-sm tabular-nums">{s.startTime}</TableCell><TableCell className="text-sm tabular-nums">{s.endTime}</TableCell><TableCell className="text-sm">{s.lateThreshold} min</TableCell><TableCell><Badge variant="outline" className={`text-xs ${s.active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600'}`}>{s.active ? 'Active' : 'Inactive'}</Badge></TableCell></TableRow>)}</TableBody></Table>)}
    </CardContent></Card>
  )
}

function DesigTab() {
  const [items, setItems] = useState<Desig[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ designations: Desig[] }>('/api/designations'); setItems(r.designations || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  return (
    <Card><CardHeader><CardTitle className="text-base">Designations</CardTitle></CardHeader><CardContent className="p-0">
      {loading ? <div className="p-4 space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Briefcase className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No designations</p></div> : (
        <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Department</TableHead><TableHead className="text-xs">Status</TableHead></TableRow></TableHeader><TableBody>{items.map(d => <TableRow key={d.id}><TableCell className="font-medium text-sm">{d.name}</TableCell><TableCell className="text-sm text-muted-foreground">{d.department || '—'}</TableCell><TableCell><Badge variant="outline" className={`text-xs ${d.active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600'}`}>{d.active ? 'Active' : 'Inactive'}</Badge></TableCell></TableRow>)}</TableBody></Table>)}
    </CardContent></Card>
  )
}

function HolidayTab() {
  const [items, setItems] = useState<Hol[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ holidays: Hol[] }>('/api/holidays'); setItems(r.holidays || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  return (
    <Card><CardHeader><CardTitle className="text-base">Holidays</CardTitle></CardHeader><CardContent className="p-0">
      {loading ? <div className="p-4 space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Calendar className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No holidays</p></div> : (
        <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Date</TableHead><TableHead className="text-xs">Recurring</TableHead></TableRow></TableHeader><TableBody>{items.map(h => <TableRow key={h.id}><TableCell className="font-medium text-sm">{h.name}</TableCell><TableCell className="text-sm">{fmt(h.date)}</TableCell><TableCell><Badge variant="outline" className="text-xs">{h.recurring ? 'Every Year' : 'One-time'}</Badge></TableCell></TableRow>)}</TableBody></Table>)}
    </CardContent></Card>
  )
}

// ═════════════════════════════════════════════════════════
// LEAVE REQUESTS
// ═════════════════════════════════════════════════════════
function LeavePage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [reqs, setReqs] = useState<LeaveReq[]>([])
  const [bals, setBals] = useState<LeaveBal[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('pending')
  const [applyOpen, setApplyOpen] = useState(false)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ requests: LeaveReq[]; balances: LeaveBal[] }>('/api/leaves'); setReqs(r.requests || []); setBals(r.balances || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const act = async (id: string, status: string) => { try { await apiFetch(`/api/leaves/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }); toast.success(status === 'APPROVED' ? 'Approved' : 'Rejected'); load() } catch (e: any) { toast.error(e?.message) } }
  const filtered = tab === 'all' ? reqs : reqs.filter(r => r.status === tab.toUpperCase())
  const pendingCount = reqs.filter(r => r.status === 'PENDING').length
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">{isAdmin ? 'Leave Requests' : 'My Leaves'}</h1><p className="text-sm text-muted-foreground mt-0.5">{pendingCount} pending</p></div>
        {!isAdmin && <Button onClick={() => setApplyOpen(true)}><Plus className="h-4 w-4 mr-2" />Apply for Leave</Button>}
      </div>
      {/* Balance cards */}
      {bals.length > 0 && <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{bals.map(b => (
        <Card key={b.type}><CardContent className="p-3"><p className="text-xs text-muted-foreground uppercase tracking-wider">{b.type}</p><div className="flex items-baseline gap-2 mt-1"><span className="text-xl font-bold">{b.remaining}</span><span className="text-xs text-muted-foreground">/ {b.total} days</span></div><div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-primary" style={{ width: `${(b.used / b.total) * 100}%` }} /></div></CardContent></Card>
      ))}</div>}
      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="pending">Pending ({pendingCount})</TabsTrigger><TabsTrigger value="all">All</TabsTrigger></TabsList>
        <div className="mt-4">
          {loading ? <Card><CardContent className="p-4 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16" />)}</CardContent></Card> : filtered.length === 0 ? <Card><CardContent className="flex flex-col items-center py-12 text-muted-foreground"><Plane className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No leave requests</p></CardContent></Card> : (
            <div className="space-y-3">{filtered.map(r => (
              <Card key={r.id}><CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10"><AvatarFallback className="text-xs bg-primary/10 text-primary">{ini(r.user?.name || 'U')}</AvatarFallback></Avatar>
                    <div><p className="font-medium text-sm">{isAdmin ? r.user?.name : r.type}</p><p className="text-xs text-muted-foreground">{r.type} · {fmt(r.fromDate)} – {fmt(r.toDate)}</p>{r.reason && <p className="text-xs text-muted-foreground mt-1">{r.reason}</p>}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={lCol(r.status)}>{r.status}</Badge>
                    {isAdmin && r.status === 'PENDING' && <><Button size="sm" className="h-7" onClick={() => act(r.id, 'APPROVED')}><Check className="h-3.5 w-3.5 mr-1" />Approve</Button><Button size="sm" variant="outline" className="h-7 text-destructive" onClick={() => act(r.id, 'REJECTED')}><X className="h-3.5 w-3.5 mr-1" />Reject</Button></>}
                  </div>
                </div>
              </CardContent></Card>))}</div>)}
        </div>
      </Tabs>
      {/* Apply dialog */}
      <ApplyLeaveDialog open={applyOpen} onClose={() => { setApplyOpen(false); load() }} />
    </div>
  )
}

function ApplyLeaveDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [type, setType] = useState('SICK_LEAVE')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setSaving(true); try { await apiFetch('/api/leaves', { method: 'POST', body: JSON.stringify({ type, fromDate: from, toDate: to, reason }) }); toast.success('Leave applied'); onClose() } catch (e: any) { toast.error(e?.message) } finally { setSaving(false) } }
  useEffect(() => { if (open) { setType('SICK_LEAVE'); setFrom(''); setTo(''); setReason('') } }, [open])
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Apply for Leave</DialogTitle><DialogDescription>Submit a leave request for approval.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5"><Label>Type</Label><Select value={type} onValueChange={setType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="SICK_LEAVE">Sick Leave</SelectItem><SelectItem value="CASUAL_LEAVE">Casual Leave</SelectItem><SelectItem value="EARNED_LEAVE">Earned Leave</SelectItem><SelectItem value="MATERNITY_LEAVE">Maternity Leave</SelectItem><SelectItem value="PATERNITY_LEAVE">Paternity Leave</SelectItem></SelectContent></Select></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>From</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} required /></div>
            <div className="space-y-1.5"><Label>To</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} required /></div>
          </div>
          <div className="space-y-1.5"><Label>Reason</Label><Textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} placeholder="Optional reason..." /></div>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}Submit</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ═════════════════════════════════════════════════════════
// SETTINGS
// ═════════════════════════════════════════════════════════
function SettingsPage() {
  const [s, setS] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<any>('/api/settings'); setS(r) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const save = async () => { setSaving(true); try { await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(s) }); toast.success('Settings saved') } catch (e: any) { toast.error(e?.message) } finally { setSaving(false) } }
  const upd = (k: string, v: any) => setS({ ...s, [k]: v })
  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-[400px]" /></div>
  if (!s) return <Card><CardContent className="flex flex-col items-center py-12 text-muted-foreground"><SettingsIcon className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">Unable to load settings</p></CardContent></Card>
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Settings</h1><p className="text-sm text-muted-foreground mt-1">Configure attendance system settings</p></div>
      <div className="grid gap-4">
        <Card><CardHeader><CardTitle className="text-base">Office Hours</CardTitle></CardHeader><CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5"><Label>Start Time</Label><Input type="time" value={s.officeStartTime || '09:00'} onChange={e => upd('officeStartTime', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>End Time</Label><Input type="time" value={s.officeEndTime || '18:00'} onChange={e => upd('officeEndTime', e.target.value)} /></div>
          </div>
          <div className="space-y-1.5"><Label>Late Threshold (minutes)</Label><Input type="number" min={1} max={120} value={s.lateThreshold ?? 15} onChange={e => upd('lateThreshold', parseInt(e.target.value) || 15)} /></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Features</CardTitle></CardHeader><CardContent className="space-y-4">
          <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Geolocation Tracking</p><p className="text-xs text-muted-foreground">Require location for check-in</p></div><Switch checked={!!s.geoEnabled} onCheckedChange={v => upd('geoEnabled', v)} /></div>
          <Separator /><div className="flex items-center justify-between"><div><p className="text-sm font-medium">Face Verification</p><p className="text-xs text-muted-foreground">Require selfie for check-in/out</p></div><Switch checked={!!s.faceEnabled} onCheckedChange={v => upd('faceEnabled', v)} /></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Work Week</CardTitle><CardDescription>Select working days</CardDescription></CardHeader><CardContent>
          <div className="grid grid-cols-7 gap-2">{DAYS.map((d, i) => (
            <button key={d} onClick={() => { const ww = [...(s.workWeek || [1,2,3,4,5])]; const idx = ww.indexOf(i); if (idx >= 0) ww.splice(idx, 1); else ww.push(i); ww.sort(); upd('workWeek', ww) }} className={`flex flex-col items-center gap-1 p-2 rounded-lg text-xs font-medium transition-all ${((s.workWeek || [1,2,3,4,5]).includes(i)) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}><span>{d}</span><Check className={`h-3 w-3 ${((s.workWeek || [1,2,3,4,5]).includes(i)) ? 'opacity-100' : 'opacity-0'}`} /></button>
          ))}</div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Company</CardTitle></CardHeader><CardContent className="space-y-4">
          <div className="space-y-1.5"><Label>Company Name</Label><Input value={s.companyName || ''} onChange={e => upd('companyName', e.target.value)} /></div>
        </CardContent></Card>
        <Button onClick={save} disabled={saving} className="w-full sm:w-auto">{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}Save Settings</Button>
      </div>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// PROFILE
// ═════════════════════════════════════════════════════════
function ProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [pwOpen, setPwOpen] = useState(false)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<any>('/api/profile'); setProfile(r) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-[400px]" /></div>
  const p = profile?.user || user
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Profile</h1><p className="text-sm text-muted-foreground mt-1">Your account details</p></div>
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1"><CardContent className="p-6 flex flex-col items-center text-center">
          <div className="relative mb-4"><Avatar className="h-24 w-24"><AvatarFallback className="text-2xl font-bold bg-primary/15 text-primary">{p ? ini(p.name) : '?'}</AvatarFallback></Avatar><div className="absolute -bottom-1 -right-1 rounded-full bg-emerald-500 p-1"><Check className="h-3 w-3 text-white" /></div></div>
          <h2 className="text-lg font-semibold">{p?.name}</h2>
          <p className="text-sm text-muted-foreground">{p?.email}</p>
          <div className="flex flex-wrap gap-1.5 mt-3 justify-center">
            <Badge variant="outline" className={`text-xs ${p?.role === 'ADMIN' ? 'bg-primary/15 text-primary border-primary/20' : p?.role === 'FREELANCER' ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/20' : ''}`}>{p?.role === 'FREELANCER' ? 'Freelancer' : p?.role}</Badge>
            {p?.department && <Badge variant="secondary">{p.department}</Badge>}
            {p?.designation && <Badge variant="secondary">{p.designation}</Badge>}
          </div>
          {p?.employeeId && <p className="text-xs text-muted-foreground mt-3">Employee ID: {p.employeeId}</p>}
          <Separator className="my-4" />
          <div className="w-full space-y-3 text-left">
            <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Face Registration</span><Badge variant="outline" className={profile?.user?.faceRegistered ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}>{profile?.user?.faceRegistered ? 'Registered' : 'Not Registered'}</Badge></div>
            <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Last Active</span><span className="font-medium">{p?.lastActiveAt ? relT(p.lastActiveAt) : 'Never'}</span></div>
          </div>
          <Button variant="outline" className="w-full mt-4" onClick={() => setPwOpen(true)}><KeyRound className="h-4 w-4 mr-2" />Change Password</Button>
        </CardContent></Card>
        <Card className="lg:col-span-2"><CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader><CardContent>
          <div className="grid sm:grid-cols-2 gap-4">
            {[{ l: 'Full Name', v: p?.name }, { l: 'Email', v: p?.email }, { l: 'Role', v: p?.role }, { l: 'Department', v: p?.department || '—' }, { l: 'Designation', v: p?.designation || '—' }, { l: 'Employee ID', v: p?.employeeId || '—' }, { l: 'Joined', v: p?.createdAt ? fmt(p.createdAt) : '—' }].map(x => (
              <div key={x.l} className="space-y-1"><p className="text-xs text-muted-foreground uppercase tracking-wider">{x.l}</p><p className="text-sm font-medium">{x.v}</p></div>
            ))}
          </div>
        </CardContent></Card>
      </div>
      <ChangePwDialog open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  )
}

function ChangePwDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cur, setCur] = useState('')
  const [nw, setNw] = useState('')
  const [cf, setCf] = useState('')
  const [saving, setSaving] = useState(false)
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (nw !== cf) { toast.error('Passwords do not match'); return }; setSaving(true); try { await apiFetch('/api/profile/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: cur, newPassword: nw }) }); toast.success('Password changed'); onClose() } catch (e: any) { toast.error(e?.message) } finally { setSaving(false) } }
  useEffect(() => { if (open) { setCur(''); setNw(''); setCf('') } }, [open])
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Change Password</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5"><Label>Current Password</Label><Input type="password" value={cur} onChange={e => setCur(e.target.value)} required /></div>
          <div className="space-y-1.5"><Label>New Password</Label><Input type="password" value={nw} onChange={e => setNw(e.target.value)} required minLength={6} /></div>
          <div className="space-y-1.5"><Label>Confirm New Password</Label><Input type="password" value={cf} onChange={e => setCf(e.target.value)} required minLength={6} /></div>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : 'Change'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ═════════════════════════════════════════════════════════
// IMPORT / EXPORT
// ═════════════════════════════════════════════════════════
function ImportExportPage() {
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const handleImport = async () => {
    if (!file) return; setImporting(true); setProgress(0)
    try {
      const fd = new FormData(); fd.append('file', file)
      // Simulate progress for demo
      const iv = setInterval(() => setProgress(p => Math.min(p + 10, 90)), 200)
      await apiFetch('/api/import', { method: 'POST', body: fd })
      clearInterval(iv); setProgress(100)
      toast.success('Import completed'); setFile(null)
    } catch (e: any) { toast.error(e?.message) } finally { setImporting(false); setProgress(0) }
  }
  const handleExport = async (type: string) => {
    try {
      if (type === 'csv') { const r = await apiFetch<any>('/api/export?format=csv'); const blob = new Blob([r], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'attendance.csv'; a.click(); URL.revokeObjectURL(url) }
      else if (type === 'pdf') { toast.info('PDF export initiated') }
      else if (type === 'excel') { toast.info('Excel export initiated') }
      toast.success('Export started')
    } catch (e: any) { toast.error(e?.message) }
  }
  const downloadTemplate = () => { toast.info('Template download started') }
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Import / Export</h1><p className="text-sm text-muted-foreground mt-1">Bulk data operations</p></div>
      <div className="grid md:grid-cols-2 gap-6">
        <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><FileUp className="h-5 w-5 text-primary" />Import Data</CardTitle><CardDescription>Import attendance data from Excel/CSV</CardDescription></CardHeader><CardContent className="space-y-4">
          <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors">
            <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm font-medium">Drop your file here or</p>
            <label className="inline-block mt-2 cursor-pointer"><span className="text-sm text-primary hover:underline">Browse files</span><input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
            {file && <p className="text-xs text-muted-foreground mt-2">{file.name}</p>}
          </div>
          <Button className="w-full" onClick={downloadTemplate} variant="outline"><Download className="h-4 w-4 mr-2" />Download Template</Button>
          {importing && <div className="space-y-2"><Progress value={progress} /><p className="text-xs text-center text-muted-foreground">{progress}% complete</p></div>}
          <Button className="w-full" onClick={handleImport} disabled={!file || importing}>{importing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}{importing ? 'Importing...' : 'Import Data'}</Button>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><FileDown className="h-5 w-5 text-primary" />Export Data</CardTitle><CardDescription>Download attendance data in various formats</CardDescription></CardHeader><CardContent className="space-y-3">
          {[{ t: 'CSV Export', d: 'Export all attendance as CSV spreadsheet', f: 'csv', i: FileSpreadsheet }, { t: 'Excel Export', d: 'Export as Excel workbook with formatting', f: 'excel', i: FileSpreadsheet }, { t: 'PDF Report', d: 'Generate a formatted PDF report', f: 'pdf', i: FileDown }].map(x => (
            <button key={x.f} onClick={() => handleExport(x.f)} className="flex items-center gap-4 w-full p-4 rounded-xl border border-border hover:border-primary/50 hover:bg-accent/50 transition-all text-left">
              <div className="rounded-lg bg-primary/10 p-2.5"><x.i className="h-5 w-5 text-primary" /></div>
              <div><p className="text-sm font-medium">{x.t}</p><p className="text-xs text-muted-foreground">{x.d}</p></div>
            </button>
          ))}
        </CardContent></Card>
      </div>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// RECYCLE BIN
// ═════════════════════════════════════════════════════════
function RecyclePage() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<any>('/api/recycle'); setItems(r.items || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const restore = async (id: string) => { try { await apiFetch(`/api/recycle/${id}`, { method: 'POST' }); toast.success('Restored'); load() } catch (e: any) { toast.error(e?.message) } }
  const permDel = async (id: string) => { try { await apiFetch(`/api/recycle/${id}`, { method: 'DELETE' }); toast.success('Permanently deleted'); load() } catch (e: any) { toast.error(e?.message) } }
  return (
    <div className="space-y-4"><div><h1 className="text-2xl font-bold tracking-tight">Recycle Bin</h1><p className="text-sm text-muted-foreground mt-0.5">{items.length} deleted items</p></div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-4 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-12 text-muted-foreground"><RotateCcw className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">Recycle bin is empty</p></div> : (
          <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Type</TableHead><TableHead className="text-xs">Deleted</TableHead><TableHead className="text-xs w-28">Actions</TableHead></TableRow></TableHeader><TableBody>{items.map((item: any) => <TableRow key={item.id}><TableCell className="font-medium text-sm">{item.name}</TableCell><TableCell className="text-sm text-muted-foreground">{item.type || 'Member'}</TableCell><TableCell className="text-sm text-muted-foreground">{item.deletedAt ? relT(item.deletedAt) : ''}</TableCell><TableCell><div className="flex gap-1"><Button size="sm" variant="outline" className="h-7" onClick={() => restore(item.id)}><RefreshCw className="h-3 w-3 mr-1" />Restore</Button><Button size="sm" variant="outline" className="h-7 text-destructive" onClick={() => permDel(item.id)}><Trash2 className="h-3 w-3 mr-1" />Delete</Button></div></TableCell></TableRow>)}</TableBody></Table>)}
      </CardContent></Card>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// AUDIT LOGS
// ═════════════════════════════════════════════════════════
function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [actionFilter, setActionFilter] = useState('all')
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ logs: AuditLog[] }>('/api/audit'); setLogs(r.logs || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const filtered = actionFilter === 'all' ? logs : logs.filter(l => l.action.toLowerCase().includes(actionFilter.toLowerCase()))
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">Audit Logs</h1><p className="text-sm text-muted-foreground mt-0.5">{logs.length} entries</p></div>
        <div className="flex items-center gap-2"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Filter actions..." value={actionFilter} onChange={e => setActionFilter(e.target.value)} className="pl-9 w-56" /></div><Button size="icon" variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button></div>
      </div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-4 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div> : filtered.length === 0 ? <div className="flex flex-col items-center py-12 text-muted-foreground"><History className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No audit logs</p></div> : (
          <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead className="text-xs">Timestamp</TableHead><TableHead className="text-xs">Actor</TableHead><TableHead className="text-xs">Action</TableHead><TableHead className="text-xs">Details</TableHead></TableRow></TableHeader><TableBody>{filtered.slice(0, 50).map(l => <TableRow key={l.id}><TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</TableCell><TableCell className="text-sm font-medium">{l.user?.name || 'System'}</TableCell><TableCell><Badge variant="secondary" className="text-xs font-mono">{l.action}</Badge></TableCell><TableCell className="text-sm text-muted-foreground max-w-xs truncate">{l.details}</TableCell></TableRow>)}</TableBody></Table></div>)}
      </CardContent></Card>
    </div>
  )
}

// ═════════════════════════════════════════════════════════
// GATE & HOME
// ═════════════════════════════════════════════════════════
function Gate() {
  const { user, loading } = useAuth()
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background mesh-bg">
      <div className="flex flex-col items-center gap-3 text-muted-foreground"><Loader2 className="h-7 w-7 animate-spin text-primary" /><p className="text-sm">Loading GS3D Attendance…</p></div>
    </div>
  )
  if (!user) return <LoginView />
  return <MainApp />
}

function MainApp() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const isFreelancer = user?.role === 'FREELANCER'
  const nav = isAdmin ? ADM_NAV : isFreelancer ? FL_NAV : EMP_NAV
  const [active, setActive] = useState(isAdmin ? 'overview' : 'checkinout')
  return (
    <NavProvider go={setActive} active={active}>
      <AppShell active={active} onNav={setActive} nav={nav}>
        {active === 'overview' && isAdmin && <DashboardOverview />}
        {active === 'checkinout' && <CheckInOutPage />}
        {active === 'calendar' && <CalendarPage />}
        {active === 'history' && !isAdmin && <AttRecords />}
        {active === 'attendance' && isAdmin && <AttRecords admin />}
        {active === 'reports' && isAdmin && <ReportsPage />}
        {active === 'members' && isAdmin && <MembersPage />}
        {active === 'org' && isAdmin && <OrgPage />}
        {active === 'payroll' && isAdmin && <PayrollPage />}
        {active === 'leaves' && !isFreelancer && <LeavePage />}
        {active === 'import' && isAdmin && <ImportExportPage />}
        {active === 'recycle' && isAdmin && <RecyclePage />}
        {active === 'audit' && isAdmin && <AuditPage />}
        {active === 'settings' && isAdmin && <SettingsPage />}
        {active === 'profile' && <ProfilePage />}
      </AppShell>
    </NavProvider>
  )
}

export default function Home() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
