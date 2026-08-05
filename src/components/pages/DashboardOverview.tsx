'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend as RLegend, ResponsiveContainer } from 'recharts'
import { Users, CheckCircle2, Plane, Clock, Activity } from 'lucide-react'
import { ini, relT, getMS, CC } from './shared'

export function DashboardOverview() {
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
