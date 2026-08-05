'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/components/attendance/auth-context'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Plane, Check, X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { ini, fmt, lCol } from './shared'
import type { LeaveReq, LeaveBal } from './shared'

export function LeavePage() {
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
