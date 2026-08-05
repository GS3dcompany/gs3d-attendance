'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ChevronLeft, ChevronRight, Loader2, Check, Eye, RefreshCw, Wallet, Banknote, Timer, Minus, Receipt } from 'lucide-react'
import { toast } from 'sonner'
import { ini, fmt, getMS } from './shared'

interface PayrollRec {
  id: string; userId: string; month: string;
  workingDays: number; presentDays: number; absentDays: number; leaveDays: number; holidayDays: number;
  totalWorkHours: number; overtimeHours: number; lateCount: number;
  basePay: number; leaveDeduction: number; absentDeduction: number; overtimePay: number; bonus: number; netPay: number;
  hourlyRate: number; totalHours: number; totalPay: number;
  status: string; paidAt: string | null; notes: string | null;
  userName: string; userEmail: string; userRole: string; employeeId: string | null;
  department: string | null; designation: string | null; salaryType: string | null; baseSalary: number | null;
}

export function PayrollPage() {
  const [records, setRecords] = useState<PayrollRec[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [month, setMonth] = useState(getMS())
  const [summary, setSummary] = useState<any>(null)
  const [slip, setSlip] = useState<PayrollRec | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await apiFetch<{ records: PayrollRec[]; summary: any }>(`/api/payroll?month=${month}`)
      setRecords(r.records || [])
      setSummary(r.summary)
    } catch {} finally { setLoading(false) }
  }, [month])

  useEffect(() => { load() }, [load])

  const generate = async () => {
    setGenerating(true)
    try {
      const r = await apiFetch<{ generated: number }>('/api/payroll/generate', { method: 'POST', body: JSON.stringify({ month }) })
      toast.success(`Payroll generated for ${r.generated} members`)
      load()
    } catch (e: any) { toast.error(e?.message) } finally { setGenerating(false) }
  }

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/payroll/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      toast.success(`Marked as ${status}`)
      load()
    } catch (e: any) { toast.error(e?.message) }
  }

  const fmtM = (m: string) => {
    const [y, mo] = m.split('-')
    return new Date(parseInt(y), parseInt(mo) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }
  const cur = (v: number) => `\u20b9${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const changeMonth = (dir: number) => {
    const [y, m] = month.split('-').map(Number)
    const d = new Date(y, m - 1 + dir, 1)
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">Payroll</h1><p className="text-sm text-muted-foreground mt-0.5">{fmtM(month)}</p></div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => changeMonth(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Input type="month" value={month} onChange={e => setMonth(e.target.value)} className="h-7 w-36 text-xs border-0 bg-transparent" />
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => changeMonth(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <Button onClick={generate} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            {records.length > 0 ? 'Regenerate' : 'Generate'}
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      {summary && records.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="p-4"><div className="flex items-center gap-2"><Banknote className="h-4 w-4 text-emerald-500" /><span className="text-xs text-muted-foreground">Total Payout</span></div><p className="text-lg font-bold mt-1">{cur(summary.totalNet)}</p></Card>
          <Card className="p-4"><div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-blue-500" /><span className="text-xs text-muted-foreground">Base Salaries</span></div><p className="text-lg font-bold mt-1">{cur(summary.totalBase)}</p></Card>
          <Card className="p-4"><div className="flex items-center gap-2"><Timer className="h-4 w-4 text-amber-500" /><span className="text-xs text-muted-foreground">Overtime Pay</span></div><p className="text-lg font-bold mt-1">{cur(summary.totalOvertime)}</p></Card>
          <Card className="p-4"><div className="flex items-center gap-2"><Minus className="h-4 w-4 text-red-500" /><span className="text-xs text-muted-foreground">Deductions</span></div><p className="text-lg font-bold mt-1">{cur(summary.totalDeductions)}</p></Card>
        </div>
      )}

      {/* Table */}
      {loading ? <Card><CardContent className="p-4 space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</CardContent></Card>
      : records.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center py-16 text-muted-foreground">
          <Wallet className="h-12 w-12 mb-3 opacity-30" />
          <p className="text-sm font-medium">No payroll generated for this month</p>
          <p className="text-xs mt-1">Click &quot;Generate&quot; to calculate payroll from attendance data</p>
          <Button className="mt-4" onClick={generate} disabled={generating}>{generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}Generate Payroll</Button>
        </CardContent></Card>
      ) : (
        <Card><CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead className="text-xs">Member</TableHead>
                <TableHead className="text-xs text-center">Present</TableHead>
                <TableHead className="text-xs text-center">Absent</TableHead>
                <TableHead className="text-xs text-center">Leaves</TableHead>
                <TableHead className="text-xs text-center">OT Hours</TableHead>
                <TableHead className="text-xs text-right">Base / Rate</TableHead>
                <TableHead className="text-xs text-right">Deductions</TableHead>
                <TableHead className="text-xs text-right">Net Pay</TableHead>
                <TableHead className="text-xs text-center">Status</TableHead>
                <TableHead className="text-xs w-24">Actions</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {records.map(r => (
                  <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSlip(r)}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-8 w-8"><AvatarFallback className={`text-xs font-semibold ${r.userRole === 'FREELANCER' ? 'bg-violet-500/10 text-violet-600' : 'bg-primary/15 text-primary'}`}>{ini(r.userName)}</AvatarFallback></Avatar>
                        <div>
                          <p className="text-sm font-medium">{r.userName}</p>
                          <p className="text-[11px] text-muted-foreground">{r.department || r.userRole}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center text-sm">{r.presentDays}<span className="text-muted-foreground text-xs">/{r.workingDays}</span></TableCell>
                    <TableCell className="text-center text-sm">{r.absentDays}</TableCell>
                    <TableCell className="text-center text-sm">{r.leaveDays}</TableCell>
                    <TableCell className="text-center text-sm">{r.overtimeHours > 0 ? r.overtimeHours.toFixed(1) : '\u2014'}</TableCell>
                    <TableCell className="text-right text-sm font-medium">{r.salaryType === 'HOURLY' ? `${cur(r.hourlyRate)}/hr` : cur(r.basePay)}</TableCell>
                    <TableCell className="text-right text-sm text-destructive">{(r.leaveDeduction + r.absentDeduction) > 0 ? `-${cur(r.leaveDeduction + r.absentDeduction)}` : '\u2014'}</TableCell>
                    <TableCell className="text-right text-sm font-bold text-emerald-600 dark:text-emerald-400">{r.userRole === 'FREELANCER' || r.salaryType === 'HOURLY' ? cur(r.totalPay) : cur(r.netPay)}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className={`text-xs ${r.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : r.status === 'APPROVED' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'}`}>{r.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        {r.status === 'DRAFT' && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(r.id, 'APPROVED')}><Check className="h-3 w-3 mr-1" />Approve</Button>}
                        {r.status === 'APPROVED' && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(r.id, 'PAID')}><Banknote className="h-3 w-3 mr-1" />Paid</Button>}
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setSlip(r)}><Eye className="h-3.5 w-3.5" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {/* Summary footer */}
          {summary && (
            <div className="border-t border-border/60 px-4 py-3 flex flex-wrap gap-6 text-sm bg-muted/30">
              <div><span className="text-muted-foreground">Total Members:</span> <span className="font-semibold">{summary.count}</span></div>
              <div><span className="text-muted-foreground">Total Payout:</span> <span className="font-bold text-emerald-600">{cur(summary.totalNet)}</span></div>
              <div><span className="text-muted-foreground">Base:</span> <span className="font-medium">{cur(summary.totalBase)}</span></div>
              <div><span className="text-muted-foreground">Overtime:</span> <span className="font-medium text-amber-600">{cur(summary.totalOvertime)}</span></div>
              <div><span className="text-muted-foreground">Deductions:</span> <span className="font-medium text-destructive">-{cur(summary.totalDeductions)}</span></div>
            </div>
          )}
        </CardContent></Card>
      )}

      {/* Pay Slip Dialog */}
      {!!slip && <PaySlipDialog record={slip} onClose={() => setSlip(null)} onUpdate={load} />}
    </div>
  )
}

function PaySlipDialog({ record: r, onClose, onUpdate }: { record: PayrollRec; onClose: () => void; onUpdate: () => void }) {
  const [notes, setNotes] = useState(r.notes || '')
  const [bonus, setBonus] = useState(r.bonus || 0)
  const [saving, setSaving] = useState(false)

  const save = async (data: any) => {
    setSaving(true)
    try {
      await apiFetch(`/api/payroll/${r.id}`, { method: 'PATCH', body: JSON.stringify(data) })
      toast.success('Updated')
      onUpdate()
    } catch (e: any) { toast.error(e?.message) } finally { setSaving(false) }
  }

  const cur = (v: number) => `\u20b9${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const fmtM = (m: string) => {
    const [y, mo] = m.split('-')
    return new Date(parseInt(y), parseInt(mo) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }

  const isFreelancer = r.userRole === 'FREELANCER' || r.salaryType === 'HOURLY'
  const netPay = isFreelancer ? r.totalPay + (bonus - r.bonus) : r.netPay + (bonus - r.bonus)

  return (
    <Dialog open={!!r} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Receipt className="h-5 w-5" />Pay Slip</DialogTitle>
          <DialogDescription>{r.userName} \u2014 {fmtM(r.month)}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Employee info */}
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-muted-foreground">Name:</span> <span className="font-medium">{r.userName}</span></div>
            <div><span className="text-muted-foreground">ID:</span> <span className="font-medium">{r.employeeId || '\u2014'}</span></div>
            <div><span className="text-muted-foreground">Department:</span> <span className="font-medium">{r.department || '\u2014'}</span></div>
            <div><span className="text-muted-foreground">Role:</span> <Badge variant="outline" className={`text-xs ${r.userRole === 'FREELANCER' ? 'bg-violet-500/10 text-violet-600' : ''}`}>{r.userRole}</Badge></div>
          </div>

          <Separator />

          {/* Attendance summary */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Attendance Summary</p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Working Days', value: r.workingDays, color: 'text-foreground' },
                { label: 'Present', value: r.presentDays, color: 'text-emerald-600' },
                { label: 'Absent', value: r.absentDays, color: 'text-red-600' },
                { label: 'Leaves', value: r.leaveDays, color: 'text-amber-600' },
                { label: 'Holidays', value: r.holidayDays, color: 'text-blue-600' },
                { label: 'OT Hours', value: r.overtimeHours.toFixed(1), color: 'text-amber-600' },
                { label: 'Late Count', value: r.lateCount, color: 'text-red-600' },
                { label: 'Total Hours', value: r.totalWorkHours.toFixed(1), color: 'text-foreground' },
              ].map((item, i) => (
                <div key={i} className="bg-muted/50 rounded-lg p-2 text-center">
                  <p className={`text-lg font-bold ${item.color}`}>{item.value}</p>
                  <p className="text-[10px] text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Pay breakdown */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Pay Breakdown</p>
            {isFreelancer ? (
              <div className="space-y-2">
                <div className="flex justify-between text-sm"><span>Hourly Rate</span><span className="font-medium">{cur(r.hourlyRate)}</span></div>
                <div className="flex justify-between text-sm"><span>Total Hours Worked</span><span className="font-medium">{r.totalHours.toFixed(1)} hrs</span></div>
                <Separator />
                <div className="flex justify-between text-sm"><span>Gross Pay</span><span className="font-medium">{cur(r.totalPay)}</span></div>
                <div className="flex justify-between text-sm"><span>Bonus</span><span className="font-medium text-emerald-600">+{cur(r.bonus)}</span></div>
                <Separator />
                <div className="flex justify-between text-sm font-bold"><span>Net Pay</span><span className="text-emerald-600">{cur(netPay)}</span></div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between text-sm"><span>Base Salary</span><span className="font-medium">{cur(r.basePay)}</span></div>
                <div className="flex justify-between text-sm text-red-600"><span>Leave Deduction ({r.leaveDays} days)</span><span>-{cur(r.leaveDeduction)}</span></div>
                <div className="flex justify-between text-sm text-red-600"><span>Absent Deduction ({r.absentDays} days)</span><span>-{cur(r.absentDeduction)}</span></div>
                <div className="flex justify-between text-sm text-amber-600"><span>Overtime Pay ({r.overtimeHours.toFixed(1)} hrs)</span><span>+{cur(r.overtimePay)}</span></div>
                <Separator />
                <div className="flex justify-between text-sm font-bold"><span>Net Pay</span><span className="text-emerald-600">{cur(netPay)}</span></div>
              </div>
            )}
          </div>

          {/* Notes & Bonus */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Bonus</Label>
              <Input type="number" min="0" step="0.01" value={bonus || ''} onChange={e => setBonus(parseFloat(e.target.value) || 0)} className="h-8" placeholder="0.00" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="text-sm" placeholder="Add notes..." />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Badge variant="outline" className={`text-xs ${r.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-600' : r.status === 'APPROVED' ? 'bg-blue-500/10 text-blue-600' : 'bg-amber-500/10 text-amber-600'}`}>{r.status}</Badge>
          {r.paidAt && <span className="text-xs text-muted-foreground">Paid on {fmt(r.paidAt)}</span>}
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
          <Button type="button" disabled={saving} onClick={() => save({ bonus, notes })}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
