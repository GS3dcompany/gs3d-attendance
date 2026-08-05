'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Pencil, Trash2, Building2, Clock, Briefcase, Calendar } from 'lucide-react'
import { toast } from 'sonner'
import { fmt } from './shared'
import type { Dept, Shift, Desig, Hol } from './shared'

export function OrgPage() {
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Organization</h1><p className="text-sm text-muted-foreground mt-1">Manage departments, shifts, designations, and holidays</p></div>
      <Tabs defaultValue="departments" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4"><TabsTrigger value="departments">Departments</TabsTrigger><TabsTrigger value="shifts">Shifts</TabsTrigger><TabsTrigger value="designations">Designations</TabsTrigger><TabsTrigger value="holidays">Holidays</TabsTrigger></TabsList>
        <TabsContent value="departments"><DeptTab /></TabsContent>
        <TabsContent value="shifts"><ShiftTab /></TabsContent>
        <TabsContent value="designations"><DesigTab /></TabsContent>
        <TabsContent value="holidays"><HolidayTab /></TabsContent>
      </Tabs>
    </div>
  )
}

function DeptTab() {
  const [items, setItems] = useState<Dept[]>([])
  const [loading, setLoading] = useState(true)
  const [dlg, setDlg] = useState<any>(null)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ departments: Dept[] }>('/api/departments'); setItems(r.departments || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const save = async (d: any) => { try { if (d.id) { await apiFetch(`/api/departments/${d.id}`, { method: 'PUT', body: JSON.stringify(d) }) } else { await apiFetch('/api/departments', { method: 'POST', body: JSON.stringify(d) }) } toast.success('Saved'); setDlg(null); load() } catch (e: any) { toast.error(e?.message) } }
  const del = async (id: string) => { try { await apiFetch(`/api/departments/${id}`, { method: 'DELETE' }); toast.success('Deleted'); load() } catch (e: any) { toast.error(e?.message) } }
  return (
    <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-base">Departments</CardTitle><Button size="sm" onClick={() => setDlg({})}><Plus className="h-4 w-4 mr-1" />Add</Button></CardHeader><CardContent className="p-0">
      {loading ? <div className="p-4 space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Building2 className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No departments</p></div> : (
        <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Members</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-xs w-20">Actions</TableHead></TableRow></TableHeader><TableBody>{items.map(d => <TableRow key={d.id}><TableCell className="font-medium text-sm">{d.name}{d.description && <span className="block text-xs text-muted-foreground">{d.description}</span>}</TableCell><TableCell className="text-sm">{d._count?.users ?? 0}</TableCell><TableCell><Badge variant="outline" className={`text-xs ${d.active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600'}`}>{d.active ? 'Active' : 'Inactive'}</Badge></TableCell><TableCell><div className="flex gap-1"><Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setDlg(d)}><Pencil className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => del(d.id)}><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell></TableRow>)}</TableBody></Table>)}
    </CardContent></Card>
  )
}

function ShiftTab() {
  const [items, setItems] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ shifts: Shift[] }>('/api/shifts'); setItems(r.shifts || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  return (
    <Card><CardHeader><CardTitle className="text-base">Shifts</CardTitle></CardHeader><CardContent className="p-0">
      {loading ? <div className="p-4 space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Clock className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No shifts configured</p></div> : (
        <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Start</TableHead><TableHead className="text-xs">End</TableHead><TableHead className="text-xs">Late Threshold</TableHead><TableHead className="text-xs">Status</TableHead></TableRow></TableHeader><TableBody>{items.map(s => <TableRow key={s.id}><TableCell className="font-medium text-sm">{s.name}</TableCell><TableCell className="text-sm tabular-nums">{s.startTime}</TableCell><TableCell className="text-sm tabular-nums">{s.endTime}</TableCell><TableCell className="text-sm">{s.lateThreshold} min</TableCell><TableCell><Badge variant="outline" className={`text-xs ${s.active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600'}`}>{s.active ? 'Active' : 'Inactive'}</Badge></TableCell></TableRow>)}</TableBody></Table>)}
    </CardContent></Card>
  )
}

function DesigTab() {
  const [items, setItems] = useState<Desig[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ designations: Desig[] }>('/api/designations'); setItems(r.designations || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  return (
    <Card><CardHeader><CardTitle className="text-base">Designations</CardTitle></CardHeader><CardContent className="p-0">
      {loading ? <div className="p-4 space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Briefcase className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No designations</p></div> : (
        <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Department</TableHead><TableHead className="text-xs">Status</TableHead></TableRow></TableHeader><TableBody>{items.map(d => <TableRow key={d.id}><TableCell className="font-medium text-sm">{d.name}</TableCell><TableCell className="text-sm text-muted-foreground">{d.department || '—'}</TableCell><TableCell><Badge variant="outline" className={`text-xs ${d.active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600'}`}>{d.active ? 'Active' : 'Inactive'}</Badge></TableCell></TableRow>)}</TableBody></Table>)}
    </CardContent></Card>
  )
}

function HolidayTab() {
  const [items, setItems] = useState<Hol[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ holidays: Hol[] }>('/api/holidays'); setItems(r.holidays || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  return (
    <Card><CardHeader><CardTitle className="text-base">Holidays</CardTitle></CardHeader><CardContent className="p-0">
      {loading ? <div className="p-4 space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-8 text-muted-foreground"><Calendar className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No holidays</p></div> : (
        <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Date</TableHead><TableHead className="text-xs">Recurring</TableHead></TableRow></TableHeader><TableBody>{items.map(h => <TableRow key={h.id}><TableCell className="font-medium text-sm">{h.name}</TableCell><TableCell className="text-sm">{fmt(h.date)}</TableCell><TableCell><Badge variant="outline" className="text-xs">{h.recurring ? 'Every Year' : 'One-time'}</Badge></TableCell></TableRow>)}</TableBody></Table>)}
    </CardContent></Card>
  )
}
