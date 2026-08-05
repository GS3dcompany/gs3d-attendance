'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer } from 'recharts'
import { Calendar, TrendingUp, Timer, Clock } from 'lucide-react'
import { fmtH, ini, sCol, getMS } from './shared'

export function ReportsPage() {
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
