import React from 'react'

// ─── Types ───────────────────────────────────────────────
export interface NavItem { id: string; label: string; icon: React.ComponentType<{ className?: string }> }
export interface AttRec { id: string; userId: string; date: string; checkIn: string | null; checkOut: string | null; status: string; hours: number | null; user?: { id: string; name: string; email: string; department?: string; employeeId?: string } }
export interface Dept { id: string; name: string; description?: string; active: boolean; _count?: { users: number } }
export interface Shift { id: string; name: string; startTime: string; endTime: string; lateThreshold: number; active: boolean }
export interface Desig { id: string; name: string; departmentId?: string; department?: string; active: boolean }
export interface Hol { id: string; name: string; date: string; recurring: boolean }
export interface LeaveReq { id: string; userId: string; type: string; status: string; fromDate: string; toDate: string; reason: string; createdAt: string; user?: { id: string; name: string; department?: string } }
export interface LeaveBal { type: string; total: number; used: number; remaining: number }
export interface AuditLog { id: string; userId: string; action: string; details: string; createdAt: string; user?: { name: string } }
export interface Member { id: string; name: string; email: string; role: string; active: boolean; employeeId: string | null; departmentId: string | null; designation: string | null; department: string | null; shiftId: string | null; faceRegistered: boolean; lastActiveAt: string | null; salaryType: string | null; baseSalary: number | null; projectRate: number | null }

// ─── Helpers ─────────────────────────────────────────────
export const fmt = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
export const fmtT = (d: string | null) => d ? new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '—'
export const fmtH = (h: number | null) => { if (h == null) return '—'; const hr = Math.floor(h); const mn = Math.round((h - hr) * 60); return `${hr}h ${mn}m` }
export const ini = (n: string) => n.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()
export const relT = (iso: string) => { const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000); if (m < 1) return 'just now'; if (m < 60) return `${m}m ago`; const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`; return fmt(iso) }
export const sCol = (s: string) => s === 'PRESENT' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' : s === 'LATE' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/20' : s === 'ABSENT' ? 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/20' : s === 'HALF_DAY' ? 'bg-violet-500/15 text-violet-700 dark:text-violet-400 border-violet-500/20' : s === 'ON_LEAVE' ? 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/20' : 'bg-muted text-muted-foreground border-border'
export const lCol = (s: string) => s === 'APPROVED' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' : s === 'REJECTED' ? 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/20' : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/20'
export const CC = ['#0891b2', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16']
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const getMS = (d: Date = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
