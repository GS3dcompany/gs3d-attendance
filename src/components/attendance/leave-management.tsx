'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { CalendarPlus, Check, X, Loader2 } from 'lucide-react'

interface Request {
  id: string; type: string; fromDate: string; toDate: string; reason: string; status: string;
  createdAt: string; user?: { name: string; employeeId: string | null; department: { name: string } | null }
}

const typeLabel: { [k: string]: string } = { CASUAL: 'Casual', SICK: 'Sick', PAID: 'Paid', EARNED: 'Earned' }

export function LeaveManagement() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [requests, setRequests] = useState<Request[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [applyOpen, setApplyOpen] = useState(false)
  const [form, setForm] = useState({ type: 'CASUAL', fromDate: '', toDate: '', reason: '' })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { const { requests } = await apiFetch<{ requests: Request[] }>('/api/leaves?scope=requests'); setRequests(requests) } catch {} finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const decide = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setBusy(id)
    try { await apiFetch(`/api/leaves/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); toast.success(status === 'APPROVED' ? 'Leave approved' : 'Leave rejected'); await load() }
    catch (e: any) { toast.error(e?.message) } finally { setBusy(null) }
  }
  const apply = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true)
    try { await apiFetch('/api/leaves', { method: 'POST', body: JSON.stringify(form) }); toast.success('Leave request submitted'); setApplyOpen(false); setForm({ type: 'CASUAL', fromDate: '', toDate: '', reason: '' }); await load() }
    catch (e: any) { toast.error(e?.message) } finally { setSaving(false) }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Leave Requests</h1><p className="text-sm text-muted-foreground mt-0.5">{isAdmin ? 'Review and approve employee leave requests.' : 'Apply for leave and track your requests.'}</p></div>
        {!isAdmin && <Button onClick={() => setApplyOpen(true)}><CalendarPlus className="h-4 w-4 mr-2" /> Apply for Leave</Button>}
      </div>
      <Card className="glass">
        <CardHeader className="pb-3"><CardTitle className="text-base">Requests</CardTitle></CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="p-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div> : (
            <div className="overflow-x-auto scroll-thin"><Table><TableHeader><TableRow>{isAdmin && <TableHead>Employee</TableHead>}<TableHead>Type</TableHead><TableHead>From</TableHead><TableHead>To</TableHead><TableHead>Reason</TableHead><TableHead>Status</TableHead>{isAdmin && <TableHead className="text-right">Action</TableHead>}</TableRow></TableHeader>
              <TableBody>
                {requests.map((r) => (
                  <TableRow key={r.id}>
                    {isAdmin && <TableCell><div className="font-medium">{r.user?.name}</div><div className="text-xs text-muted-foreground">{r.user?.department?.name}</div></TableCell>}
                    <TableCell><Badge variant="outline">{typeLabel[r.type] || r.type}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{r.fromDate}</TableCell>
                    <TableCell className="font-mono text-xs">{r.toDate}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">{r.reason}</TableCell>
                    <TableCell><Badge variant="secondary" className={r.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : r.status === 'REJECTED' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400'}>{r.status}</Badge></TableCell>
                    {isAdmin && <TableCell className="text-right">{r.status === 'PENDING' && <div className="flex justify-end gap-1"><Button variant="ghost" size="icon" className="h-8 w-8 hover:text-emerald-600" onClick={() => decide(r.id, 'APPROVED')} disabled={busy === r.id}>{busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}</Button><Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => decide(r.id, 'REJECTED')} disabled={busy === r.id}><X className="h-4 w-4" /></Button></div>}</TableCell>}
                  </TableRow>
                ))}
                {requests.length === 0 && <TableRow><TableCell colSpan={isAdmin ? 7 : 6} className="text-center text-muted-foreground py-8">No leave requests</TableCell></TableRow>}
              </TableBody>
            </Table></div>
          )}
        </CardContent>
      </Card>

      <Dialog open={applyOpen} onOpenChange={(o) => !saving && setApplyOpen(o)}>
        <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Apply for Leave</DialogTitle><DialogDescription>Submit a leave request for approval.</DialogDescription></DialogHeader>
          <form onSubmit={apply} className="space-y-3">
            <div className="space-y-1.5"><label className="text-sm font-medium">Leave Type</label><select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="CASUAL">Casual Leave</option><option value="SICK">Sick Leave</option><option value="PAID">Paid Leave</option><option value="EARNED">Earned Leave</option></select></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><label className="text-sm font-medium">From</label><input type="date" className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} required /></div><div className="space-y-1.5"><label className="text-sm font-medium">To</label><input type="date" className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} required /></div></div>
            <div className="space-y-1.5"><label className="text-sm font-medium">Reason</label><textarea className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setApplyOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}Submit Request</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
