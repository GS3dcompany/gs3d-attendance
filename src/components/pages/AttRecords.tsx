'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ClipboardList } from 'lucide-react'
import { fmt, fmtT, fmtH, sCol, getMS } from './shared'
import type { AttRec } from './shared'

export function AttRecords({ admin }: { admin?: boolean }) {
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