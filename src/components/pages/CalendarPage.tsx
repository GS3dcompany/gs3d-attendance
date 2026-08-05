'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '@/components/attendance/auth-context'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { DAYS, MON, fmt, fmtT, fmtH, sCol } from './shared'
import type { AttRec, Hol } from './shared'

export function CalendarPage() {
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
