'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Search, History, RefreshCw } from 'lucide-react'
import type { AuditLog } from './shared'

export function AuditPage() {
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
