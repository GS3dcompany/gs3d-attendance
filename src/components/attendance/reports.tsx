'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts'
import { toast } from 'sonner'
import { FileSpreadsheet, FileText, FileDown, Loader2, TrendingUp, Award, Users } from 'lucide-react'
import { type AttendanceStatus, STATUS_META } from '@/lib/attendance'

interface ReportData {
  month: string
  daily: { date: string; present: number; late: number; absent: number; half: number; leave: number }[]
  departments: { name: string; present: number; late: number; absent: number; total: number }[]
  totals: { present: number; late: number; half: number; absent: number; leave: number; overtime: number; totalOvertimeHours: number; avgWorkHours: number }
  employees: { id: string; name: string; employeeId: string | null; department: string | null; present: number; late: number; absent: number; overtimeHours: number; workedHours: number; attendanceRate: number; records: number }[]
  rate: { attendance: number; late: number; absentee: number }
}

export function Reports() {
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { const d = await apiFetch<ReportData>(`/api/reports?month=${month}`); setData(d) } catch { setData(null) } finally { setLoading(false) }
  }, [month])
  useEffect(() => { load() }, [load])

  const dailyChart = useMemo(() => data?.daily.map((d) => ({ date: d.date.slice(8), Present: d.present, Late: d.late, Absent: d.absent })) || [], [data])
  const deptChart = useMemo(() => data?.departments.filter((d) => d.total > 0).map((d) => ({ name: d.name, Present: d.present, Late: d.late, Absent: d.absent })) || [], [data])
  const pieData = useMemo(() => data ? [
    { name: 'Present', value: data.totals.present, status: 'PRESENT' },
    { name: 'Late', value: data.totals.late, status: 'LATE' },
    { name: 'Half Day', value: data.totals.half, status: 'HALF_DAY' },
    { name: 'Absent', value: data.totals.absent, status: 'ABSENT' },
    { name: 'Leave', value: data.totals.leave, status: 'LEAVE' },
  ].filter((p) => p.value > 0) : [], [data])

  const doExport = async (fmt: 'xlsx' | 'csv' | 'pdf') => {
    setExporting(fmt)
    try {
      const url = fmt === 'xlsx' ? `/api/attendance/export?month=${month}` : fmt === 'csv' ? `/api/attendance/export-csv?month=${month}` : `/api/attendance/export-pdf?month=${month}`
      const res = await fetch(url, { credentials: 'same-origin' })
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      const cd = res.headers.get('Content-Disposition') || ''
      a.download = cd.match(/filename="([^"]+)"/)?.[1] || `attendance.${fmt === 'xlsx' ? 'xlsx' : fmt === 'csv' ? 'csv' : 'pdf'}`
      a.click(); URL.revokeObjectURL(a.href)
      toast.success('Export downloaded')
    } catch (e: any) { toast.error(e?.message) } finally { setExporting(null) }
  }

  if (loading) return <div className="space-y-6"><Skeleton className="h-8 w-48" /><div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div><Skeleton className="h-72 rounded-xl" /></div>
  if (!data) return <div className="py-10 text-center text-muted-foreground">No data</div>

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Reports & Analytics</h1><p className="text-sm text-muted-foreground mt-0.5">Attendance insights for {data.month}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-[150px]" />
          <Button variant="outline" size="sm" onClick={() => doExport('xlsx')} disabled={!!exporting}>{exporting === 'xlsx' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileSpreadsheet className="h-4 w-4 mr-1.5 text-emerald-600" />} Excel</Button>
          <Button variant="outline" size="sm" onClick={() => doExport('csv')} disabled={!!exporting}>{exporting === 'csv' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileText className="h-4 w-4 mr-1.5 text-sky-600" />} CSV</Button>
          <Button variant="outline" size="sm" onClick={() => doExport('pdf')} disabled={!!exporting}>{exporting === 'pdf' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileDown className="h-4 w-4 mr-1.5 text-rose-600" />} PDF</Button>
        </div>
      </div>

      {/* Rate cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-4">
        <RateCard icon={<TrendingUp className="h-5 w-5 text-emerald-600" />} label="Attendance Rate" value={`${data.rate.attendance}%`} bg="bg-emerald-50 dark:bg-emerald-950/30" />
        <RateCard icon={<Award className="h-5 w-5 text-amber-600" />} label="Late Rate" value={`${data.rate.late}%`} bg="bg-amber-50 dark:bg-amber-950/30" />
        <RateCard icon={<Users className="h-5 w-5 text-rose-600" />} label="Absentee Rate" value={`${data.rate.absentee}%`} bg="bg-rose-50 dark:bg-rose-950/30" />
        <RateCard icon={<Award className="h-5 w-5 text-teal-600" />} label="Overtime Hours" value={`${data.totals.totalOvertimeHours}h`} bg="bg-teal-50 dark:bg-teal-950/30" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Daily Attendance Trend</CardTitle></CardHeader><CardContent>
          <ResponsiveContainer width="100%" height={260}><BarChart data={dailyChart} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} /><XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} allowDecimals={false} /><Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} /><Bar dataKey="Present" stackId="a" fill="#10b981" /><Bar dataKey="Late" stackId="a" fill="#f59e0b" /><Bar dataKey="Absent" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
        </CardContent></Card>
        <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Status Distribution</CardTitle></CardHeader><CardContent>
          {pieData.length === 0 ? <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">No data</div> : <ResponsiveContainer width="100%" height={260}><PieChart><Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={2} label={(e: any) => `${e.name}: ${e.value}`}>{pieData.map((entry, i) => <Cell key={i} fill={STATUS_META[entry.status as AttendanceStatus]?.hex || '#94a3b8'} />)}</Pie><Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} /></PieChart></ResponsiveContainer>}
        </CardContent></Card>
      </div>

      <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Department Breakdown</CardTitle></CardHeader><CardContent>
        <ResponsiveContainer width="100%" height={260}><BarChart data={deptChart} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} horizontal={false} /><XAxis type="number" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} allowDecimals={false} /><YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={90} /><Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} /><Bar dataKey="Present" stackId="a" fill="#10b981" /><Bar dataKey="Late" stackId="a" fill="#f59e0b" /><Bar dataKey="Absent" stackId="a" fill="#f43f5e" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer>
      </CardContent></Card>

      {/* Employee performance */}
      <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Employee Performance</CardTitle></CardHeader><CardContent className="p-0">
        <div className="overflow-x-auto scroll-thin"><Table><TableHeader><TableRow><TableHead>Employee</TableHead><TableHead>Dept</TableHead><TableHead>Present</TableHead><TableHead>Late</TableHead><TableHead>Absent</TableHead><TableHead>Worked</TableHead><TableHead>Overtime</TableHead><TableHead>Rate</TableHead></TableRow></TableHeader>
          <TableBody>{data.employees.map((e) => <TableRow key={e.id}><TableCell className="font-medium">{e.name}<div className="text-xs text-muted-foreground font-mono">{e.employeeId}</div></TableCell><TableCell>{e.department || '—'}</TableCell><TableCell>{e.present}</TableCell><TableCell>{e.late}</TableCell><TableCell>{e.absent}</TableCell><TableCell>{e.workedHours}h</TableCell><TableCell>{e.overtimeHours}h</TableCell><TableCell><Badge variant="secondary" className={e.attendanceRate >= 80 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : e.attendanceRate >= 50 ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400' : 'bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400'}>{e.attendanceRate}%</Badge></TableCell></TableRow>)}</TableBody>
        </Table></div>
      </CardContent></Card>
    </div>
  )
}

function RateCard({ icon, label, value, bg }: { icon: React.ReactNode; label: string; value: string; bg: string }) {
  return <Card className="glass"><CardContent className="flex items-center gap-3 p-4"><div className={`flex h-10 w-10 items-center justify-center rounded-lg ${bg}`}>{icon}</div><div><div className="text-2xl font-semibold tabular-nums">{value}</div><div className="text-xs text-muted-foreground">{label}</div></div></CardContent></Card>
}
