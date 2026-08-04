'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toast } from 'sonner'
import { RotateCcw, Trash2, Users, CalendarClock, Loader2 } from 'lucide-react'

interface RecycleMember { id: string; name: string; email: string; employeeId: string | null; department: { name: string } | null; deletedAt: string }
interface RecycleAttendance { id: string; date: string; status: string; user: { name: string; employeeId: string | null } | null; deletedAt: string }

export function RecycleBin() {
  const [members, setMembers] = useState<RecycleMember[]>([])
  const [attendance, setAttendance] = useState<RecycleAttendance[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiFetch<{ members?: RecycleMember[]; attendance?: RecycleAttendance[] }>('/api/recycle-bin')
      setMembers(data.members || []); setAttendance(data.attendance || [])
    } catch {} finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const restore = async (type: 'member' | 'attendance', id: string) => {
    setBusy(id)
    try { await apiFetch('/api/recycle-bin', { method: 'POST', body: JSON.stringify({ action: 'restore', type, id }) }); toast.success('Restored'); await load() }
    catch (e: any) { toast.error(e?.message) } finally { setBusy(null) }
  }
  const purge = async (type: 'member' | 'attendance', id: string) => {
    setBusy(id)
    try { await apiFetch('/api/recycle-bin', { method: 'POST', body: JSON.stringify({ action: 'purge', type, id }) }); toast.success('Permanently deleted'); await load() }
    catch (e: any) { toast.error(e?.message) } finally { setBusy(null) }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Recycle Bin</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Restore or permanently purge deleted members and attendance records.</p>
      </div>
      <Tabs defaultValue="members">
        <TabsList><TabsTrigger value="members"><Users className="h-3.5 w-3.5 mr-1.5" /> Members ({members.length})</TabsTrigger><TabsTrigger value="attendance"><CalendarClock className="h-3.5 w-3.5 mr-1.5" /> Attendance ({attendance.length})</TabsTrigger></TabsList>
        <TabsContent value="members" className="mt-4">
          <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Deleted Members</CardTitle></CardHeader><CardContent className="p-0">
            {loading ? <div className="p-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div> : members.length === 0 ? <div className="py-10 text-center text-muted-foreground text-sm">Recycle bin is empty</div> : (
              <div className="overflow-x-auto scroll-thin"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Department</TableHead><TableHead>Deleted</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                <TableBody>{members.map((m) => <TableRow key={m.id}><TableCell className="font-medium">{m.name}</TableCell><TableCell className="text-xs">{m.email}</TableCell><TableCell>{m.department?.name || '—'}</TableCell><TableCell className="text-xs text-muted-foreground">{new Date(m.deletedAt!).toLocaleDateString()}</TableCell><TableCell className="text-right"><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" className="h-8" onClick={() => restore('member', m.id)} disabled={busy === m.id}>{busy === m.id ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5 mr-1" />} Restore</Button><Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => purge('member', m.id)} disabled={busy === m.id}><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell></TableRow>)}</TableBody>
              </Table></div>
            )}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="attendance" className="mt-4">
          <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Deleted Attendance Records</CardTitle></CardHeader><CardContent className="p-0">
            {loading ? <div className="p-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div> : attendance.length === 0 ? <div className="py-10 text-center text-muted-foreground text-sm">No deleted attendance records</div> : (
              <div className="overflow-x-auto scroll-thin"><Table><TableHeader><TableRow><TableHead>Employee</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead><TableHead>Deleted</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                <TableBody>{attendance.map((r) => <TableRow key={r.id}><TableCell className="font-medium">{r.user?.name || '—'}</TableCell><TableCell className="font-mono text-xs">{r.date}</TableCell><TableCell><Badge variant="outline">{r.status}</Badge></TableCell><TableCell className="text-xs text-muted-foreground">{new Date(r.deletedAt!).toLocaleDateString()}</TableCell><TableCell className="text-right"><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" className="h-8" onClick={() => restore('attendance', r.id)} disabled={busy === r.id}>{busy === r.id ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5 mr-1" />} Restore</Button><Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => purge('attendance', r.id)} disabled={busy === r.id}><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell></TableRow>)}</TableBody>
              </Table></div>
            )}
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
