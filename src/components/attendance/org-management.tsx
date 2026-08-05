'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Building2, Briefcase, CalendarOff, Clock, Plus, Trash2, Pencil, Loader2 } from 'lucide-react'
import type { Department, Designation, Holiday, Shift } from './org-types'

export function OrgManagement() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Organization</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage departments, designations, holidays and shifts.</p>
      </div>
      <Tabs defaultValue="departments">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto">
          <TabsTrigger value="departments" className="text-xs sm:text-sm"><Building2 className="h-3.5 w-3.5 mr-1.5" /> Departments</TabsTrigger>
          <TabsTrigger value="designations" className="text-xs sm:text-sm"><Briefcase className="h-3.5 w-3.5 mr-1.5" /> Designations</TabsTrigger>
          <TabsTrigger value="holidays" className="text-xs sm:text-sm"><CalendarOff className="h-3.5 w-3.5 mr-1.5" /> Holidays</TabsTrigger>
          <TabsTrigger value="shifts" className="text-xs sm:text-sm"><Clock className="h-3.5 w-3.5 mr-1.5" /> Shifts</TabsTrigger>
        </TabsList>
        <TabsContent value="departments" className="mt-4"><DepartmentsTab /></TabsContent>
        <TabsContent value="designations" className="mt-4"><DesignationsTab /></TabsContent>
        <TabsContent value="holidays" className="mt-4"><HolidaysTab /></TabsContent>
        <TabsContent value="shifts" className="mt-4"><ShiftsTab /></TabsContent>
      </Tabs>
    </div>
  )
}

function DepartmentsTab() {
  const [items, setItems] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState({ name: '', code: '' })
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<Department | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { const { departments } = await apiFetch<{ departments: Department[] }>('/api/departments'); setItems(departments) } catch {} finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true)
    try {
      const { department } = await apiFetch<{ department: Department }>('/api/departments', { method: 'POST', body: JSON.stringify(form) })
      toast.success('Department added'); setItems((p) => [...p, department].sort((a, b) => a.name.localeCompare(b.name)))
      setForm({ name: '', code: '' }); setAddOpen(false)
    } catch (err: any) { toast.error(err?.message) } finally { setSaving(false) }
  }
  const del = async () => {
    if (!toDelete) return; setDeleting(true)
    try { await apiFetch(`/api/departments/${toDelete.id}`, { method: 'DELETE' }); toast.success('Department deleted'); setItems((p) => p.filter((x) => x.id !== toDelete.id)); setToDelete(null) }
    catch (err: any) { toast.error(err?.message) } finally { setDeleting(false) }
  }

  return (
    <Card className="glass">
      <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-base">Departments</CardTitle><Button size="sm" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add</Button></div></CardHeader>
      <CardContent className="p-0">
        {loading ? <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}</div> : (
          <div className="overflow-x-auto scroll-thin"><Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Members</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {items.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.name}</TableCell>
                  <TableCell><Badge variant="outline" className="font-mono">{d.code || '—'}</Badge></TableCell>
                  <TableCell>{(d as any)._count?.members ?? 0}</TableCell>
                  <TableCell className="text-right"><Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => setToDelete(d)}><Trash2 className="h-4 w-4" /></Button></TableCell>
                </TableRow>
              ))}
              {items.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No departments yet</TableCell></TableRow>}
            </TableBody>
          </Table></div>
        )}
      </CardContent>
      <Dialog open={addOpen} onOpenChange={(o) => !saving && setAddOpen(o)}>
        <DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Add Department</DialogTitle><DialogDescription>Create a new department.</DialogDescription></DialogHeader>
          <form onSubmit={add} className="space-y-3">
            <div className="space-y-1.5"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="space-y-1.5"><Label>Code</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="PROD" /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}Add</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete department?</AlertDialogTitle><AlertDialogDescription>This will permanently delete <b>{toDelete?.name}</b>. Members assigned to it must be reassigned first.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel><AlertDialogAction onClick={del} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleting ? 'Deleting…' : 'Delete'}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function DesignationsTab() {
  const [items, setItems] = useState<Designation[]>([])
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<Designation | null>(null)
  const load = useCallback(async () => { setLoading(true); try { const { designations } = await apiFetch<{ designations: Designation[] }>('/api/designations'); setItems(designations) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const add = async (e: React.FormEvent) => { e.preventDefault(); setSaving(true); try { const { designation } = await apiFetch<{ designation: Designation }>('/api/designations', { method: 'POST', body: JSON.stringify({ name }) }); toast.success('Designation added'); setItems((p) => [...p, designation]); setName(''); setAddOpen(false) } catch (err: any) { toast.error(err?.message) } finally { setSaving(false) } }
  const del = async (d: Designation) => { try { await apiFetch(`/api/designations/${d.id}`, { method: 'DELETE' }); toast.success('Deleted'); setItems((p) => p.filter((x) => x.id !== d.id)) } catch (err: any) { toast.error(err?.message) } }
  return (
    <Card className="glass">
      <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-base">Designations</CardTitle><Button size="sm" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add</Button></div></CardHeader>
      <CardContent className="p-0">
        {loading ? <div className="p-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div> : (
          <div className="overflow-x-auto scroll-thin"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Members</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
            <TableBody>{items.map((d) => <TableRow key={d.id}><TableCell className="font-medium">{d.name}</TableCell><TableCell>{(d as any)._count?.members ?? 0}</TableCell><TableCell className="text-right"><Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => del(d)}><Trash2 className="h-4 w-4" /></Button></TableCell></TableRow>)}
              {items.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-8">No designations yet</TableCell></TableRow>}
            </TableBody></Table></div>
        )}
      </CardContent>
      <Dialog open={addOpen} onOpenChange={(o) => !saving && setAddOpen(o)}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Add Designation</DialogTitle></DialogHeader><form onSubmit={add} className="space-y-3"><div className="space-y-1.5"><Label>Name *</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div><DialogFooter><Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>Add</Button></DialogFooter></form></DialogContent></Dialog>
    </Card>
  )
}

function HolidaysTab() {
  const [items, setItems] = useState<Holiday[]>([])
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState({ name: '', date: '', type: 'PUBLIC' })
  const [saving, setSaving] = useState(false)
  const load = useCallback(async () => { setLoading(true); try { const { holidays } = await apiFetch<{ holidays: Holiday[] }>('/api/holidays'); setItems(holidays) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const add = async (e: React.FormEvent) => { e.preventDefault(); setSaving(true); try { const { holiday } = await apiFetch<{ holiday: Holiday }>('/api/holidays', { method: 'POST', body: JSON.stringify(form) }); toast.success('Holiday added'); setItems((p) => [...p, holiday].sort((a, b) => a.date.localeCompare(b.date))); setForm({ name: '', date: '', type: 'PUBLIC' }); setAddOpen(false) } catch (err: any) { toast.error(err?.message) } finally { setSaving(false) } }
  const del = async (h: Holiday) => { try { await apiFetch(`/api/holidays/${h.id}`, { method: 'DELETE' }); toast.success('Deleted'); setItems((p) => p.filter((x) => x.id !== h.id)) } catch (err: any) { toast.error(err?.message) } }
  const typeBadge = (t: string) => t === 'PUBLIC' ? 'bg-sky-100 text-sky-700' : t === 'COMPANY' ? 'bg-violet-100 text-violet-700' : 'bg-amber-100 text-amber-700'
  return (
    <Card className="glass">
      <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-base">Holidays</CardTitle><Button size="sm" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add</Button></div></CardHeader>
      <CardContent className="p-0">
        {loading ? <div className="p-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div> : (
          <div className="overflow-x-auto scroll-thin"><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
            <TableBody>{items.map((h) => <TableRow key={h.id}><TableCell className="font-mono text-xs">{h.date}</TableCell><TableCell className="font-medium">{h.name}</TableCell><TableCell><Badge variant="secondary" className={typeBadge(h.type)}>{h.type}</Badge></TableCell><TableCell className="text-right"><Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => del(h)}><Trash2 className="h-4 w-4" /></Button></TableCell></TableRow>)}
              {items.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No holidays yet</TableCell></TableRow>}
            </TableBody></Table></div>
        )}
      </CardContent>
      <Dialog open={addOpen} onOpenChange={(o) => !saving && setAddOpen(o)}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Add Holiday</DialogTitle></DialogHeader><form onSubmit={add} className="space-y-3">
        <div className="space-y-1.5"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
        <div className="space-y-1.5"><Label>Date *</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></div>
        <div className="space-y-1.5"><Label>Type</Label><Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PUBLIC">Public</SelectItem><SelectItem value="COMPANY">Company</SelectItem><SelectItem value="RESTRICTED">Restricted</SelectItem></SelectContent></Select></div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>Add</Button></DialogFooter></form></DialogContent></Dialog>
    </Card>
  )
}

function ShiftsTab() {
  const [items, setItems] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState({ name: '', startTime: '09:00', endTime: '18:00', graceMinutes: 10, halfDayHours: 5, overtimeAfter: 9 })
  const [saving, setSaving] = useState(false)
  const load = useCallback(async () => { setLoading(true); try { const { shifts } = await apiFetch<{ shifts: Shift[] }>('/api/shifts'); setItems(shifts) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const add = async (e: React.FormEvent) => { e.preventDefault(); setSaving(true); try { const { shift } = await apiFetch<{ shift: Shift }>('/api/shifts', { method: 'POST', body: JSON.stringify(form) }); toast.success('Shift added'); setItems((p) => [...p, shift]); setForm({ name: '', startTime: '09:00', endTime: '18:00', graceMinutes: 10, halfDayHours: 5, overtimeAfter: 9 }); setAddOpen(false) } catch (err: any) { toast.error(err?.message) } finally { setSaving(false) } }
  const del = async (s: Shift) => { try { await apiFetch(`/api/shifts/${s.id}`, { method: 'DELETE' }); toast.success('Deleted'); setItems((p) => p.filter((x) => x.id !== s.id)) } catch (err: any) { toast.error(err?.message) } }
  return (
    <Card className="glass">
      <CardHeader className="pb-3"><div className="flex items-center justify-between"><CardTitle className="text-base">Shifts</CardTitle><Button size="sm" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add</Button></div></CardHeader>
      <CardContent className="p-0">
        {loading ? <div className="p-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div> : (
          <div className="overflow-x-auto scroll-thin"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead>Grace</TableHead><TableHead>Half-Day</TableHead><TableHead>Members</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
            <TableBody>{items.map((s) => <TableRow key={s.id}><TableCell className="font-medium">{s.name}</TableCell><TableCell className="font-mono text-xs">{s.startTime}</TableCell><TableCell className="font-mono text-xs">{s.endTime}</TableCell><TableCell>{s.graceMinutes}m</TableCell><TableCell>{s.halfDayHours}h</TableCell><TableCell>{(s as any)._count?.members ?? 0}</TableCell><TableCell className="text-right"><Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => del(s)}><Trash2 className="h-4 w-4" /></Button></TableCell></TableRow>)}
              {items.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No shifts yet</TableCell></TableRow>}
            </TableBody></Table></div>
        )}
      </CardContent>
      <Dialog open={addOpen} onOpenChange={(o) => !saving && setAddOpen(o)}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Add Shift</DialogTitle></DialogHeader><form onSubmit={add} className="space-y-3">
        <div className="space-y-1.5"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
        <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Start Time</Label><Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></div><div className="space-y-1.5"><Label>End Time</Label><Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></div></div>
        <div className="grid grid-cols-3 gap-3"><div className="space-y-1.5"><Label>Grace (min)</Label><Input type="number" value={form.graceMinutes} onChange={(e) => setForm({ ...form, graceMinutes: Number(e.target.value) })} /></div><div className="space-y-1.5"><Label>Half-Day (h)</Label><Input type="number" step="0.5" value={form.halfDayHours} onChange={(e) => setForm({ ...form, halfDayHours: Number(e.target.value) })} /></div><div className="space-y-1.5"><Label>Overtime after</Label><Input type="number" step="0.5" value={form.overtimeAfter} onChange={(e) => setForm({ ...form, overtimeAfter: Number(e.target.value) })} /></div></div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>Add</Button></DialogFooter></form></DialogContent></Dialog>
    </Card>
  )
}
