'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Search, Trash2, ClipboardList, ChevronLeft, ChevronRight, Filter, BadgeCheck } from 'lucide-react'
import {
  type AttendanceStatus,
  STATUS_META,
  formatTime,
  formatHours,
  parseDateKey,
} from '@/lib/attendance'

interface Member {
  id: string
  name: string
  employeeId: string | null
  department: string | null
}

interface Record {
  id: string
  date: string
  checkIn: string | null
  checkOut: string | null
  status: string
  workHours: number | null
  source: string | null
  notes: string | null
  faceVerifiedIn?: boolean
  faceScoreIn?: number | null
  user?: { name: string; employeeId: string | null; department: string | null }
}

const PAGE_SIZE = 12

export function AttendanceHistory({ title = 'Attendance Records', adminScope = false }: { title?: string; adminScope?: boolean }) {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN' && adminScope
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [members, setMembers] = useState<Member[]>([])
  const [userId, setUserId] = useState<string>('all')
  const [status, setStatus] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [records, setRecords] = useState<Record[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [toDelete, setToDelete] = useState<Record | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!isAdmin) return
    apiFetch<{ users: Member[] }>('/api/members')
      .then(({ users }) => setMembers(users))
      .catch(() => {})
  }, [isAdmin])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ month })
      if (isAdmin && userId !== 'all') params.set('userId', userId)
      const { records } = await apiFetch<{ records: Record[] }>(`/api/attendance?${params.toString()}`)
      setRecords(records)
    } catch (e) {
      setRecords([])
    } finally {
      setLoading(false)
    }
  }, [month, userId, isAdmin])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    let list = records
    if (status !== 'all') list = list.filter((r) => r.status === status)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        (r) =>
          r.user?.name?.toLowerCase().includes(q) ||
          r.user?.employeeId?.toLowerCase().includes(q) ||
          r.date.includes(q) ||
          r.notes?.toLowerCase().includes(q)
      )
    }
    return list
  }, [records, status, search])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const paged = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const handleDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await apiFetch(`/api/attendance/${toDelete.id}`, { method: 'DELETE' })
      toast.success('Attendance record deleted')
      setRecords((prev) => prev.filter((r) => r.id !== toDelete.id))
      setToDelete(null)
    } catch (e: any) {
      toast.error('Could not delete record', { description: e?.message })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isAdmin ? 'All employee attendance records' : 'Your attendance history'}
          </p>
        </div>
        <div className="text-sm text-muted-foreground">
          {filtered.length} record{filtered.length !== 1 ? 's' : ''}
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="h-4 w-4 text-primary" /> Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Month</label>
              <Input type="month" value={month} onChange={(e) => { setMonth(e.target.value); setPage(0) }} className="w-[170px]" />
            </div>
            {isAdmin && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Employee</label>
                <Select value={userId} onValueChange={(v) => { setUserId(v); setPage(0) }}>
                  <SelectTrigger className="w-[200px]"><SelectValue placeholder="All employees" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All employees</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.name} {m.employeeId ? `· ${m.employeeId}` : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Status</label>
              <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0) }}>
                <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="PRESENT">Present</SelectItem>
                  <SelectItem value="LATE">Late</SelectItem>
                  <SelectItem value="HALF_DAY">Half Day</SelectItem>
                  <SelectItem value="ABSENT">Absent</SelectItem>
                  <SelectItem value="LEAVE">On Leave</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 flex-1 min-w-[180px]">
              <label className="text-xs font-medium text-muted-foreground">Search</label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Name, ID, date…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} className="pl-8" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-primary" /> Records
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : paged.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
              <ClipboardList className="h-8 w-8 mb-2 opacity-40" />
              <p className="text-sm">No attendance records found for the selected filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <Table>
                <TableHeader>
                  <TableRow>
                    {isAdmin && <TableHead className="min-w-[150px]">Employee</TableHead>}
                    <TableHead className="min-w-[130px]">Date</TableHead>
                    <TableHead>Check In</TableHead>
                    <TableHead>Check Out</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead>Status</TableHead>
                    {isAdmin && <TableHead className="text-right">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paged.map((r) => {
                    const st = r.status as AttendanceStatus
                    const meta = STATUS_META[st] || STATUS_META.ABSENT
                    return (
                      <TableRow key={r.id}>
                        {isAdmin && (
                          <TableCell>
                            <div className="font-medium">{r.user?.name || '—'}</div>
                            <div className="text-xs text-muted-foreground">{r.user?.employeeId || ''}{r.user?.department ? ` · ${r.user.department}` : ''}</div>
                          </TableCell>
                        )}
                        <TableCell>
                          <div className="font-medium">{parseDateKey(r.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                          <div className="text-xs text-muted-foreground">{parseDateKey(r.date).toLocaleDateString('en-US', { weekday: 'short' })}</div>
                        </TableCell>
                        <TableCell className="tabular-nums">{formatTime(r.checkIn)}</TableCell>
                        <TableCell className="tabular-nums">{formatTime(r.checkOut)}</TableCell>
                        <TableCell className="tabular-nums">{formatHours(r.workHours)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="secondary" className={meta.badge}>{meta.label}</Badge>
                            {r.faceVerifiedIn && (
                              <span title={`Face verified ${r.faceScoreIn != null ? `(${r.faceScoreIn}%)` : ''}`} className="inline-flex items-center text-emerald-600">
                                <BadgeCheck className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                        </TableCell>
                        {isAdmin && (
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setToDelete(r)}
                              aria-label="Delete record"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {!loading && filtered.length > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3">
              <span className="text-xs text-muted-foreground">
                Showing {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" disabled={safePage === 0} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 text-xs text-muted-foreground">Page {safePage + 1} / {pageCount}</span>
                <Button variant="outline" size="sm" disabled={safePage >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete attendance record?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the attendance record for{' '}
              <span className="font-medium text-foreground">
                {toDelete?.user?.name || 'this employee'}
              </span>{' '}
              on{' '}
              <span className="font-medium text-foreground">
                {toDelete ? parseDateKey(toDelete.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
              </span>
              . This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? 'Deleting…' : 'Delete record'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
