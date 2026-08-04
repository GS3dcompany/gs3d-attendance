'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { SelfieCapture } from './selfie-capture'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import {
  LogIn,
  LogOut,
  Clock,
  CalendarDays,
  CheckCircle2,
  Camera,
  Timer,
  UserCircle,
} from 'lucide-react'
import {
  type AttendanceStatus,
  STATUS_META,
  todayKey,
  formatTime,
  formatHours,
  parseDateKey,
  isWeekend,
} from '@/lib/attendance'

interface TodayRecord {
  id: string
  date: string
  checkIn: string | null
  checkOut: string | null
  selfieIn: string | null
  selfieOut: string | null
  status: string
  workHours: number | null
  source: string | null
}

export function CheckInOut() {
  const { user } = useAuth()
  const [record, setRecord] = useState<TodayRecord | null>(null)
  const [week, setWeek] = useState<TodayRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<null | 'in' | 'out'>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [{ record: today }, { records }] = await Promise.all([
        apiFetch<{ record: TodayRecord | null }>('/api/attendance/today'),
        apiFetch<{ records: TodayRecord[] }>(`/api/attendance?month=${currentMonthKey()}`),
      ])
      setRecord(today)
      // last 7 days (including today)
      const map = new Map(records.map((r) => [r.date, r]))
      const days: TodayRecord[] = []
      for (let i = 6; i >= 0; i--) {
        const d = new Date()
        d.setDate(d.getDate() - i)
        const key = todayKey(d)
        days.push(map.get(key) ?? { id: '', date: key, checkIn: null, checkOut: null, selfieIn: null, selfieOut: null, status: 'ABSENT', workHours: null, source: null })
      }
      setWeek(days)
    } catch (e: any) {
      toast.error('Could not load attendance', { description: e?.message })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleCapture = async (selfie: string) => {
    setBusy(true)
    try {
      const url = mode === 'in' ? '/api/attendance/check-in' : '/api/attendance/check-out'
      const { record } = await apiFetch<{ record: TodayRecord }>(url, {
        method: 'POST',
        body: JSON.stringify({ selfie }),
      })
      setRecord(record)
      setMode(null)
      toast.success(mode === 'in' ? 'Checked in successfully' : 'Checked out successfully', {
        description: formatTime(record.checkIn) + (record.checkOut ? ' → ' + formatTime(record.checkOut) : ''),
      })
      await load()
    } catch (e: any) {
      toast.error('Action failed', { description: e?.message })
      setMode(null)
    } finally {
      setBusy(false)
    }
  }

  const checkedIn = !!record?.checkIn
  const checkedOut = !!record?.checkOut
  const status = (record?.status as AttendanceStatus) || 'ABSENT'
  const meta = STATUS_META[status] || STATUS_META.ABSENT
  const today = new Date()
  const todayDateStr = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Check In / Out</h1>
          <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
            <CalendarDays className="h-3.5 w-3.5" /> {todayDateStr}
          </p>
        </div>
        <div className="text-sm text-muted-foreground flex items-center gap-1.5">
          <UserCircle className="h-4 w-4 text-primary" /> {user?.name}
        </div>
      </div>

      {/* Status card */}
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${meta.badge} ring-1`}>
                {checkedIn ? <CheckCircle2 className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Today&apos;s status</div>
                <div className={`text-lg font-semibold ${meta.color}`}>
                  {checkedIn ? meta.label : 'Not checked in'}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end">
              {checkedIn ? (
                <Button
                  size="lg"
                  variant={checkedOut ? 'secondary' : 'default'}
                  disabled={busy || checkedOut}
                  onClick={() => setMode('out')}
                  className="min-w-[150px]"
                >
                  {checkedOut ? (
                    <><CheckCircle2 className="h-4 w-4 mr-2" /> Done for today</>
                  ) : (
                    <><LogOut className="h-4 w-4 mr-2" /> Check Out</>
                  )}
                </Button>
              ) : (
                <Button size="lg" disabled={busy} onClick={() => setMode('in')} className="min-w-[150px]">
                  <LogIn className="h-4 w-4 mr-2" /> Check In
                </Button>
              )}
              <span className="mt-1.5 text-[11px] text-muted-foreground flex items-center gap-1">
                <Camera className="h-3 w-3" /> Selfie verification required
              </span>
            </div>
          </div>
        </div>

        <CardContent className="grid grid-cols-1 gap-4 p-5 pt-5 sm:grid-cols-3 sm:p-6">
          <Stat label="Check In" value={formatTime(record?.checkIn)} icon={<LogIn className="h-4 w-4 text-emerald-600" />} sub={record?.selfieIn ? 'Selfie captured' : '—'} />
          <Stat label="Check Out" value={formatTime(record?.checkOut)} icon={<LogOut className="h-4 w-4 text-rose-600" />} sub={record?.selfieOut ? 'Selfie captured' : '—'} />
          <Stat label="Work Hours" value={formatHours(record?.workHours)} icon={<Timer className="h-4 w-4 text-primary" />} sub={record?.source === 'IMPORT' ? 'Imported' : record?.checkIn ? 'Selfie' : '—'} />
        </CardContent>
      </Card>

      {/* Selfie previews + weekly strip */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Camera className="h-4 w-4 text-primary" /> Today&apos;s Selfie</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="aspect-[3/4] rounded-lg" />
                <Skeleton className="aspect-[3/4] rounded-lg" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <SelfieThumb label="Check In" data={record?.selfieIn} time={record?.checkIn} />
                <SelfieThumb label="Check Out" data={record?.selfieOut} time={record?.checkOut} />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> Last 7 Days</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-lg" />)}
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-2">
                {week.map((d, i) => {
                  const date = parseDateKey(d.date)
                  const weekend = isWeekend(date)
                  const st = (d.status as AttendanceStatus) || 'ABSENT'
                  const m = d.checkIn ? STATUS_META[st] : (weekend ? null : STATUS_META.ABSENT)
                  return (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div className="text-[10px] font-medium text-muted-foreground">
                        {date.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2)}
                      </div>
                      <div
                        title={d.date + (d.checkIn ? ` — ${m?.label}` : weekend ? ' — Weekend' : ' — Absent')}
                        className={`flex aspect-square w-full items-center justify-center rounded-lg text-[11px] font-semibold ${
                          d.checkIn
                            ? `${m?.badge} ring-1`
                            : weekend
                            ? 'bg-muted text-muted-foreground'
                            : 'bg-rose-50 text-rose-600 ring-1 ring-rose-100'
                        }`}
                      >
                        {date.getDate()}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
              {(['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT'] as AttendanceStatus[]).map((s) => (
                <span key={s} className="flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${STATUS_META[s].dot}`} /> {STATUS_META[s].label}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <SelfieCapture
        open={mode !== null}
        title={mode === 'in' ? 'Check In — Capture Selfie' : 'Check Out — Capture Selfie'}
        description="Position your face inside the guide and capture a clear selfie."
        onClose={() => !busy && setMode(null)}
        onCapture={handleCapture}
      />
    </div>
  )
}

function Stat({ label, value, icon, sub }: { label: string; value: string; icon: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon} {label}
      </div>
      <div className="mt-1 text-xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  )
}

function SelfieThumb({ label, data, time }: { label: string; data: string | null; time: string | null }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
        <span>{label}</span>
        <span>{formatTime(time)}</span>
      </div>
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg border border-border bg-muted">
        {data ? (
           
          <img src={data} alt={`${label} selfie`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center text-muted-foreground/60">
            <Camera className="h-6 w-6 mb-1" />
            <span className="text-[11px]">No selfie</span>
          </div>
        )}
      </div>
    </div>
  )
}

function currentMonthKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
