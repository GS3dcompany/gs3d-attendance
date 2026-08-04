'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Users,
  UserCheck,
  Clock,
  UserX,
  TrendingUp,
  CalendarCheck,
  Activity,
  Timer,
} from 'lucide-react'
import {
  type AttendanceStatus,
  STATUS_META,
  todayKey,
  formatTime,
  formatHours,
} from '@/lib/attendance'

interface Member {
  id: string
  name: string
  employeeId: string | null
  department: string | null
  role: string
  active: boolean
}

interface Record {
  id: string
  date: string
  checkIn: string | null
  checkOut: string | null
  status: string
  workHours: number | null
  source: string | null
  user: { name: string; employeeId: string | null; department: string | null }
}

function initials(name: string) {
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
}

export function Overview() {
  const [members, setMembers] = useState<Member[]>([])
  const [records, setRecords] = useState<Record[]>([])
  const [loading, setLoading] = useState(true)

  const monthKey = useMemo(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [m, r] = await Promise.all([
        apiFetch<{ users: Member[] }>('/api/members'),
        apiFetch<{ records: Record[] }>(`/api/attendance?month=${monthKey}`),
      ])
      setMembers(m.users)
      setRecords(r.records)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [monthKey])

  useEffect(() => {
    load()
  }, [load])

  const todayK = todayKey()
  const todayRecords = useMemo(() => records.filter((r) => r.date === todayK), [records, todayK])
  const activeEmployees = members.filter((m) => m.role === 'EMPLOYEE' && m.active)

  const present = todayRecords.filter((r) => r.status === 'PRESENT').length
  const late = todayRecords.filter((r) => r.status === 'LATE').length
  const half = todayRecords.filter((r) => r.status === 'HALF_DAY').length
  const checkedInCount = todayRecords.filter((r) => r.checkIn).length
  const notCheckedIn = activeEmployees.length - checkedInCount

  // Month stats
  const monthStats = useMemo(() => {
    const c = { present: 0, late: 0, half: 0, absent: 0, leave: 0 }
    records.forEach((r) => {
      if (r.status === 'PRESENT') c.present++
      else if (r.status === 'LATE') c.late++
      else if (r.status === 'HALF_DAY') c.half++
      else if (r.status === 'ABSENT') c.absent++
      else if (r.status === 'LEAVE') c.leave++
    })
    return c
  }, [records])

  const total = records.length || 1
  const attendanceRate = Math.round(((monthStats.present + monthStats.late) / total) * 100)

  // Who's in today, sorted: late first then by check-in time
  const todaySorted = [...todayRecords].sort((a, b) => {
    const aLate = a.status === 'LATE' ? 0 : 1
    const bLate = b.status === 'LATE' ? 0 : 1
    if (aLate !== bLate) return aLate - bLate
    return (a.checkIn || '').localeCompare(b.checkIn || '')
  })

  const maxStat = Math.max(monthStats.present, monthStats.late, monthStats.half, monthStats.absent, monthStats.leave, 1)

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </p>
      </div>

      {/* Today stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-4">
        <StatCard icon={<UserCheck className="h-5 w-5 text-emerald-600" />} bg="bg-emerald-50" label="Present Today" value={present + half} sub={`${present} present · ${half} half day`} />
        <StatCard icon={<Clock className="h-5 w-5 text-amber-600" />} bg="bg-amber-50" label="Late Today" value={late} sub="Arrived after 9:30 AM" />
        <StatCard icon={<UserX className="h-5 w-5 text-rose-600" />} bg="bg-rose-50" label="Not Checked In" value={Math.max(notCheckedIn, 0)} sub={`of ${activeEmployees.length} employees`} />
        <StatCard icon={<Users className="h-5 w-5 text-primary" />} bg="bg-primary/10" label="Total Members" value={members.length} sub={`${activeEmployees.length} active employees`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Today's check-ins */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" /> Today&apos;s Check-ins
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {todaySorted.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
                <UserCheck className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-sm">No one has checked in yet today.</p>
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto scroll-thin divide-y divide-border">
                {todaySorted.map((r) => {
                  const st = r.status as AttendanceStatus
                  const meta = STATUS_META[st] || STATUS_META.ABSENT
                  return (
                    <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">
                          {initials(r.user.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium truncate">{r.user.name}</span>
                          <Badge variant="secondary" className={meta.badge}>{meta.label}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-2">
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {formatTime(r.checkIn)}</span>
                          {r.checkOut && <span className="flex items-center gap-1"><Timer className="h-3 w-3" /> {formatHours(r.workHours)}</span>}
                          {r.user.department && <span>· {r.user.department}</span>}
                        </div>
                      </div>
                      {r.checkOut ? (
                        <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Checked out</Badge>
                      ) : r.checkIn ? (
                        <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700">Working</Badge>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Month breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> This Month
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-gradient-to-br from-primary/10 to-transparent p-4">
              <div>
                <div className="text-xs text-muted-foreground">Attendance rate</div>
                <div className="text-2xl font-semibold text-primary">{attendanceRate}%</div>
              </div>
              <CalendarCheck className="h-10 w-10 text-primary/30" />
            </div>

            <div className="space-y-2.5">
              {([
                ['PRESENT', monthStats.present, 'bg-emerald-500'],
                ['LATE', monthStats.late, 'bg-amber-500'],
                ['HALF_DAY', monthStats.half, 'bg-violet-500'],
                ['ABSENT', monthStats.absent, 'bg-rose-500'],
                ['LEAVE', monthStats.leave, 'bg-sky-500'],
              ] as [AttendanceStatus, number, string][]).map(([s, val, color]) => (
                <div key={s} className="flex items-center gap-3">
                  <span className="w-20 text-xs text-muted-foreground">{STATUS_META[s].label}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-muted overflow-hidden">
                    <div className={`h-full rounded-full ${color}`} style={{ width: `${(val / maxStat) * 100}%` }} />
                  </div>
                  <span className="w-8 text-right text-sm font-semibold tabular-nums">{val}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-3 text-xs text-muted-foreground">
              Based on {records.length} attendance record{records.length !== 1 ? 's' : ''} this month.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function StatCard({ icon, bg, label, value, sub }: { icon: React.ReactNode; bg: string; label: string; value: number; sub: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className={`mb-2 flex h-9 w-9 items-center justify-center rounded-lg ${bg}`}>{icon}</div>
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        <div className="text-xs font-medium text-foreground/80">{label}</div>
        <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>
      </CardContent>
    </Card>
  )
}
