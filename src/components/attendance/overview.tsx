'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRouter } from './nav-context'
import { Users, UserCheck, Clock, UserX, TrendingUp, CalendarCheck, Activity, Timer, ChevronRight } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts'
import { type AttendanceStatus, STATUS_META, todayKey, formatTime, formatHours } from '@/lib/attendance'

interface Member { id: string; name: string; employeeId: string | null; department: { name: string } | null; role: string; active: boolean }
interface Record {
  id: string; date: string; checkIn: string | null; checkOut: string | null; status: string;
  workHours: number | null; overtimeHours: number | null; lateMinutes: number | null; source: string | null;
  user: { name: string; employeeId: string | null; department: { name: string } | null }
}

function initials(name: string) { return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase() }

export function Overview() {
  const { go } = useRouter()
  const [members, setMembers] = useState<Member[]>([])
  const [records, setRecords] = useState<Record[]>([])
  const [loading, setLoading] = useState(true)
  const [deptFilter, setDeptFilter] = useState('all')

  const monthKey = useMemo(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [m, r] = await Promise.all([
        apiFetch<{ users: Member[] }>('/api/members'),
        apiFetch<{ records: Record[] }>(`/api/attendance?month=${monthKey}`),
      ])
      setMembers(m.users)
      setRecords(r.records)
    } catch {} finally { setLoading(false) }
  }, [monthKey])

  useEffect(() => { load() }, [load])

  const todayK = todayKey()
  const todayRecords = useMemo(() => records.filter((r) => r.date === todayK), [records, todayK])
  const activeEmployees = members.filter((m) => m.role === 'EMPLOYEE' && m.active)
  const present = todayRecords.filter((r) => r.status === 'PRESENT' || r.status === 'OVERTIME').length
  const late = todayRecords.filter((r) => r.status === 'LATE').length
  const half = todayRecords.filter((r) => r.status === 'HALF_DAY').length
  const checkedInCount = todayRecords.filter((r) => r.checkIn).length
  const notCheckedIn = activeEmployees.length - checkedInCount

  const departments = useMemo(() => Array.from(new Set(members.map((m) => m.department?.name).filter(Boolean))) as string[], [members])

  const todaySorted = [...todayRecords].sort((a, b) => {
    const aLate = a.status === 'LATE' ? 0 : 1
    const bLate = b.status === 'LATE' ? 0 : 1
    if (aLate !== bLate) return aLate - bLate
    return (a.checkIn || '').localeCompare(b.checkIn || '')
  }).filter((r) => deptFilter === 'all' || r.user.department?.name === deptFilter)

  // Last 7 days trend
  const trend = useMemo(() => {
    const days: { date: string; present: number; late: number; absent: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i)
      const key = todayKey(d)
      const dr = records.filter((r) => r.date === key)
      days.push({
        date: d.toLocaleDateString('en-US', { weekday: 'short' }),
        present: dr.filter((r) => r.status === 'PRESENT' || r.status === 'OVERTIME').length,
        late: dr.filter((r) => r.status === 'LATE').length,
        absent: dr.filter((r) => r.status === 'ABSENT').length,
      })
    }
    return days
  }, [records])

  // Status distribution pie
  const pieData = useMemo(() => {
    const c: { [k: string]: number } = {}
    records.forEach((r) => { c[r.status] = (c[r.status] || 0) + 1 })
    return Object.entries(c).map(([k, v]) => ({ name: (STATUS_META[k as AttendanceStatus]?.label) || k, value: v, status: k }))
  }, [records])

  if (loading) {
    return <div className="space-y-6"><Skeleton className="h-8 w-48" /><div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div><div className="grid grid-cols-1 gap-6 lg:grid-cols-2"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div></div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => go('reports')}><TrendingUp className="h-4 w-4 mr-1.5" /> View Reports</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-4">
        <StatCard icon={<UserCheck className="h-5 w-5 text-emerald-600" />} bg="bg-emerald-50 dark:bg-emerald-950/30" label="Present Today" value={present + half} sub={`${present} present · ${half} half day`} />
        <StatCard icon={<Clock className="h-5 w-5 text-amber-600" />} bg="bg-amber-50 dark:bg-amber-950/30" label="Late Today" value={late} sub="Arrived after grace" />
        <StatCard icon={<UserX className="h-5 w-5 text-rose-600" />} bg="bg-rose-50 dark:bg-rose-950/30" label="Not Checked In" value={Math.max(notCheckedIn, 0)} sub={`of ${activeEmployees.length} employees`} />
        <StatCard icon={<Users className="h-5 w-5 text-primary" />} bg="bg-primary/10" label="Total Members" value={members.length} sub={`${activeEmployees.length} active`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="glass">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" /> 7-Day Attendance Trend</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={trend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="present" name="Present" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="late" name="Late" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /> Status Distribution (This Month)</CardTitle></CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="flex items-center justify-center h-[240px] text-sm text-muted-foreground">No data this month</div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2}>
                    {pieData.map((entry, i) => <Cell key={i} fill={STATUS_META[entry.status as AttendanceStatus]?.hex || '#94a3b8'} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="glass">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /> Today&apos;s Check-ins</CardTitle>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="w-[160px] h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {todaySorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground"><UserCheck className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No one has checked in yet today.</p></div>
          ) : (
            <div className="max-h-96 overflow-y-auto scroll-thin divide-y divide-border">
              {todaySorted.map((r) => {
                const st = r.status as AttendanceStatus
                const meta = STATUS_META[st] || STATUS_META.ABSENT
                return (
                  <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                    <Avatar className="h-9 w-9"><AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">{initials(r.user.name)}</AvatarFallback></Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2"><span className="text-sm font-medium truncate">{r.user.name}</span><Badge variant="secondary" className={meta.badge}>{meta.label}</Badge></div>
                      <div className="text-xs text-muted-foreground flex items-center gap-2">
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {formatTime(r.checkIn)}</span>
                        {r.checkOut && <span className="flex items-center gap-1"><Timer className="h-3 w-3" /> {formatHours(r.workHours)}</span>}
                        {r.user.department && <span>· {r.user.department.name}</span>}
                      </div>
                    </div>
                    {r.checkOut ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">Checked out</Badge> : r.checkIn ? <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400">Working</Badge> : null}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({ icon, bg, label, value, sub }: { icon: React.ReactNode; bg: string; label: string; value: number; sub: string }) {
  return <Card className="glass"><CardContent className="flex items-center gap-3 p-4"><div className={`flex h-10 w-10 items-center justify-center rounded-lg ${bg}`}>{icon}</div><div><div className="text-2xl font-semibold tabular-nums">{value}</div><div className="text-xs font-medium text-foreground/80">{label}</div><div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div></div></CardContent></Card>
}
