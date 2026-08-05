'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { ChevronLeft, ChevronRight, CalendarDays, Camera, Clock, Timer, MapPin } from 'lucide-react'
import {
  type AttendanceStatus, STATUS_META, monthMatrix, todayKey, toDateKey, parseDateKey,
  isWeekend, formatTime, formatHours, formatMinutes,
} from '@/lib/attendance'

interface Member { id: string; name: string; employeeId: string | null; department: { name: string } | null }
interface Holiday { id: string; name: string; date: string; type: string }
interface Settings { officeStart: string; officeEnd: string; lateThresholdMin: number; halfDayHours: number; fullDayHours: number; overtimeAfterHours: number; workWeek: string }

interface Record {
  id: string; date: string; checkIn: string | null; checkOut: string | null;
  selfieIn: string | null; selfieOut: string | null; status: string;
  workHours: number | null; overtimeHours: number | null; lateMinutes: number | null;
  earlyExitMinutes: number | null; source: string | null; notes: string | null;
  inLat: number | null; inLng: number | null; inAccuracy: number | null;
  user?: { name: string; employeeId: string | null; department: { name: string } | null }
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function parseWorkWeek(s: string): Set<number> {
  const map: { [k: string]: number } = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 0 }
  return new Set(s.split(',').map((x) => map[x.trim()]).filter((n) => n !== undefined))
}

export function CalendarView() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [members, setMembers] = useState<Member[]>([])
  const [holidays, setHolidays] = useState<Holiday[]>([])
  const [settings, setSettings] = useState<Settings | null>(null)
  const [selectedUserId, setSelectedUserId] = useState<string>('me')
  const [records, setRecords] = useState<Record[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDay, setSelectedDay] = useState<Record | null>(null)

  const monthKey = useMemo(() => `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`, [cursor])

  useEffect(() => {
    if (!isAdmin) return
    apiFetch<{ users: any[] }>('/api/members').then(({ users }) => setMembers(users.filter((u) => u.role === 'EMPLOYEE').map((u) => ({ id: u.id, name: u.name, employeeId: u.employeeId, department: u.department })))).catch(() => {})
  }, [isAdmin])

  useEffect(() => {
    apiFetch<{ holidays: Holiday[] }>('/api/holidays').then(({ holidays }) => setHolidays(holidays)).catch(() => {})
    apiFetch<{ config: Settings }>('/api/settings').then(({ config }) => setSettings(config)).catch(() => {})
  }, [])

  const workWeek = useMemo(() => settings ? parseWorkWeek(settings.workWeek) : new Set([1,2,3,4,5]), [settings])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const userId = selectedUserId === 'me' ? '' : `&userId=${selectedUserId}`
      const { records } = await apiFetch<{ records: Record[] }>(`/api/attendance?month=${monthKey}${userId}`)
      setRecords(records)
    } catch { setRecords([]) } finally { setLoading(false) }
  }, [monthKey, selectedUserId])

  useEffect(() => { load() }, [load])

  const weeks = monthMatrix(cursor.getFullYear(), cursor.getMonth())
  const byDate = useMemo(() => new Map(records.map((r) => [r.date, r])), [records])
  const holidayMap = useMemo(() => new Map(holidays.map((h) => [h.date, h])), [holidays])
  const todayK = todayKey()

  const stats = useMemo(() => {
    const c = { present: 0, late: 0, half: 0, absent: 0, leave: 0, overtime: 0 }
    records.forEach((r) => {
      if (r.status === 'PRESENT') c.present++
      else if (r.status === 'LATE') c.late++
      else if (r.status === 'HALF_DAY') c.half++
      else if (r.status === 'ABSENT') c.absent++
      else if (r.status.includes('LEAVE')) c.leave++
      else if (r.status === 'OVERTIME') c.overtime++
    })
    return c
  }, [records])

  const viewingSelf = selectedUserId === 'me'
  const viewingName = viewingSelf ? user?.name : members.find((m) => m.id === selectedUserId)?.name
  const goPrev = () => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))
  const goNext = () => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))
  const goToday = () => { const d = new Date(); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)) }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Attendance Calendar</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{viewingSelf ? 'Your' : `${viewingName}'s`} attendance for {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger className="w-[180px] h-9"><SelectValue placeholder="Select member" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="me">My attendance</SelectItem>
                {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.name} {m.employeeId ? `· ${m.employeeId}` : ''}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={goPrev} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="sm" className="h-9" onClick={goToday}>Today</Button>
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={goNext} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 glass">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-7 gap-2">{Array.from({ length: 35 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-lg" />)}</div>
            ) : (
              <div className="space-y-1">
                <div className="grid grid-cols-7 gap-1.5 mb-1">{WEEKDAYS.map((d) => <div key={d} className="text-center text-[11px] font-semibold text-muted-foreground py-1">{d}</div>)}</div>
                {weeks.map((week, wi) => (
                  <div key={wi} className="grid grid-cols-7 gap-1.5">
                    {week.map((date, di) => {
                      if (!date) return <div key={di} className="aspect-square" />
                      const key = toDateKey(date)
                      const rec = byDate.get(key)
                      const holiday = holidayMap.get(key)
                      const weekend = isWeekend(date, workWeek)
                      const isToday = key === todayK
                      const st = rec?.status as AttendanceStatus | undefined
                      const meta = rec?.checkIn && st ? STATUS_META[st] : null
                      const cls = rec ? (meta ? `${meta.badge} border-transparent cursor-pointer hover:brightness-95` : 'bg-card border-border')
                        : holiday ? 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700'
                        : weekend ? 'bg-muted/50 border-border/60' : 'bg-background border-border/60 hover:bg-accent/40'
                      return (
                        <button key={di} onClick={() => rec && setSelectedDay(rec)} title={holiday?.name}
                          className={`relative flex aspect-square flex-col items-center justify-start rounded-lg border p-1.5 text-left transition-colors ${isToday ? 'ring-2 ring-primary ring-offset-1' : ''} ${cls}`}>
                          <span className={`text-xs font-semibold ${rec || holiday ? '' : 'text-muted-foreground'}`}>{date.getDate()}</span>
                          {holiday && <span className="mt-auto text-[8px] leading-tight line-clamp-1 text-slate-500">{holiday.name.split(' ')[0]}</span>}
                          {rec?.checkIn && <span className="mt-auto text-[9px] font-medium leading-tight line-clamp-1">{formatTime(rec.checkIn)}</span>}
                          {rec?.checkIn && <span className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${meta?.dot}`} />}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Month Summary</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <SummaryRow label="Present" value={stats.present} dot="bg-emerald-500" />
              <SummaryRow label="Late" value={stats.late} dot="bg-amber-500" />
              <SummaryRow label="Half Day" value={stats.half} dot="bg-violet-500" />
              <SummaryRow label="Overtime" value={stats.overtime} dot="bg-teal-500" />
              <SummaryRow label="Absent" value={stats.absent} dot="bg-rose-500" />
              <SummaryRow label="On Leave" value={stats.leave} dot="bg-sky-500" />
              <div className="mt-2 border-t border-border pt-2 flex items-center justify-between text-sm"><span className="text-muted-foreground">Total records</span><span className="font-semibold">{records.length}</span></div>
            </CardContent>
          </Card>
          <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Legend</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                {(['PRESENT', 'LATE', 'HALF_DAY', 'OVERTIME', 'ABSENT', 'LEAVE', 'HOLIDAY', 'WEEKEND'] as AttendanceStatus[]).map((s) => (
                  <div key={s} className="flex items-center gap-2 text-xs"><span className={`h-2.5 w-2.5 rounded-full ${STATUS_META[s].dot}`} /> {STATUS_META[s].label}</div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={!!selectedDay} onOpenChange={(o) => !o && setSelectedDay(null)}>
        <DialogContent className="sm:max-w-lg">
          {selectedDay && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary" /> {parseDateKey(selectedDay.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</DialogTitle>
                <DialogDescription>{selectedDay.user?.name ? `${selectedDay.user.name} · ` : ''}{STATUS_META[selectedDay.status as AttendanceStatus]?.label || selectedDay.status}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <DetailStat icon={<Clock className="h-4 w-4 text-emerald-600" />} label="Check In" value={formatTime(selectedDay.checkIn)} />
                  <DetailStat icon={<Clock className="h-4 w-4 text-rose-600" />} label="Check Out" value={formatTime(selectedDay.checkOut)} />
                  <DetailStat icon={<Timer className="h-4 w-4 text-primary" />} label="Hours" value={formatHours(selectedDay.workHours)} />
                  <DetailStat icon={<Timer className="h-4 w-4 text-teal-600" />} label="Overtime" value={formatHours(selectedDay.overtimeHours)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <DetailStat icon={<Clock className="h-4 w-4 text-amber-600" />} label="Late by" value={formatMinutes(selectedDay.lateMinutes)} />
                  <DetailStat icon={<MapPin className="h-4 w-4 text-sky-600" />} label="Location" value={selectedDay.inLat != null ? `${selectedDay.inLat.toFixed(3)}, ${selectedDay.inLng?.toFixed(3)}` : '—'} />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="secondary" className={STATUS_META[selectedDay.status as AttendanceStatus]?.badge}>{STATUS_META[selectedDay.status as AttendanceStatus]?.label || selectedDay.status}</Badge>
                  <Badge variant="outline" className="text-muted-foreground">{selectedDay.source === 'IMPORT' ? 'Imported' : selectedDay.source === 'OFFLINE' ? 'Offline sync' : 'Selfie'}</Badge>
                </div>
                {(selectedDay.selfieIn || selectedDay.selfieOut) && (
                  <div className="grid grid-cols-2 gap-3">
                    <SelfieBox label="Check In" data={selectedDay.selfieIn} />
                    <SelfieBox label="Check Out" data={selectedDay.selfieOut} />
                  </div>
                )}
                {selectedDay.notes && <div className="rounded-lg bg-muted/60 p-3 text-sm"><div className="text-xs font-medium text-muted-foreground mb-1">Notes</div>{selectedDay.notes}</div>}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SummaryRow({ label, value, dot }: { label: string; value: number; dot: string }) {
  return <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-muted-foreground"><span className={`h-2.5 w-2.5 rounded-full ${dot}`} /> {label}</span><span className="font-semibold tabular-nums">{value}</span></div>
}
function DetailStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="rounded-lg border border-border/60 bg-card/60 p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon} {label}</div><div className="mt-1 text-base font-semibold">{value}</div></div>
}
function SelfieBox({ label, data }: { label: string; data: string | null }) {
  return <div><div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1"><Camera className="h-3 w-3" /> {label}</div><div className="relative aspect-[3/4] overflow-hidden rounded-lg border border-border bg-muted">{data ? <img src={data} alt={`${label} selfie`} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-muted-foreground/50"><Camera className="h-5 w-5" /></div>}</div></div>
}
