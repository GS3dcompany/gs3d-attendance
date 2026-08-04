'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { History, Search } from 'lucide-react'

interface Log { id: string; action: string; actorName: string | null; detail: string | null; targetType: string | null; ip: string | null; createdAt: string }

const actionColor = (a: string) => {
  if (a.includes('DELETE') || a.includes('PURGE')) return 'bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400'
  if (a.includes('CREATE') || a.includes('IMPORT') || a.includes('RESTORE')) return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'
  if (a.includes('LOGIN') || a.includes('LOGOUT')) return 'bg-sky-100 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400'
  if (a.includes('CHECK')) return 'bg-primary/15 text-primary'
  if (a.includes('PASSWORD')) return 'bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400'
  return 'bg-muted text-muted-foreground'
}

export function AuditLog() {
  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [action, setAction] = useState('all')

  const load = useCallback(async () => {
    setLoading(true)
    try { const { logs } = await apiFetch<{ logs: Log[] }>(`/api/audit?limit=200`); setLogs(logs) } catch {} finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const actions = Array.from(new Set(logs.map((l) => l.action)))
  const filtered = logs.filter((l) => (action === 'all' || l.action === action) && (!search || (l.actorName || '').toLowerCase().includes(search.toLowerCase()) || (l.detail || '').toLowerCase().includes(search.toLowerCase()) || l.action.toLowerCase().includes(search.toLowerCase())))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Audit Logs</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Every privileged action is recorded for compliance.</p>
      </div>
      <Card className="glass">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base flex items-center gap-2"><History className="h-4 w-4 text-primary" /> Activity Log</CardTitle>
            <div className="flex gap-2">
              <div className="relative w-full sm:w-56"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search logs…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" /></div>
              <Select value={action} onValueChange={setAction}><SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All actions</SelectItem>{actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent></Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="p-4 space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div> : (
            <ScrollArea className="max-h-[600px]">
              <div className="divide-y divide-border">
                {filtered.map((l) => (
                  <div key={l.id} className="flex items-start gap-3 px-4 py-3">
                    <Badge variant="secondary" className={actionColor(l.action) + ' font-mono text-[10px] shrink-0'}>{l.action}</Badge>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm"><span className="font-medium">{l.actorName || 'System'}</span>{l.detail && <span className="text-muted-foreground"> — {l.detail}</span>}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{new Date(l.createdAt).toLocaleString('en-US')} {l.ip && l.ip !== 'unknown' && `· ${l.ip}`}</div>
                    </div>
                  </div>
                ))}
                {filtered.length === 0 && <div className="py-10 text-center text-muted-foreground text-sm">No logs found</div>}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
