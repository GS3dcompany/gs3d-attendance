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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Search, Plus, Users, MoreVertical, Pencil, Trash2, Unlock, Ban, Loader2, Check, Wallet, Clock, Briefcase } from 'lucide-react'
import { toast } from 'sonner'
import { ini } from './shared'
import type { Member, Dept } from './shared'

const cur = (v: number | null | undefined) => v ? `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'
const salaryLabel = (m: Member) => {
  if (!m.baseSalary && !m.projectRate) return null
  if (m.salaryType === 'HOURLY') return `${cur(m.baseSalary)}/hr`
  if (m.salaryType === 'PROJECT') return `${cur(m.projectRate)}/project`
  return cur(m.baseSalary) + '/mo'
}

export function MembersPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<any>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<{ users: Member[] }>('/api/members'); setMembers(r.users || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const filtered = members.filter(m => !search || m.name.toLowerCase().includes(search.toLowerCase()) || m.email.toLowerCase().includes(search.toLowerCase()))
  const toggleActive = async (id: string, active: boolean) => { try { await apiFetch(`/api/members/${id}`, { method: 'PATCH', body: JSON.stringify({ active: !active }) }); toast.success(active ? 'Deactivated' : 'Activated'); load() } catch (e: any) { toast.error(e?.message) } }
  const delMember = async (id: string) => { try { await apiFetch(`/api/members/${id}`, { method: 'DELETE' }); toast.success('Member deleted'); load() } catch (e: any) { toast.error(e?.message) } finally { setConfirmDel(null) } }
  const resetPw = async (id: string) => { try { await apiFetch(`/api/members/${id}/reset-password`, { method: 'POST' }); toast.success('Password reset') } catch (e: any) { toast.error(e?.message) } }
  const saveMember = async (data: any) => { try { if (data.id) { await apiFetch(`/api/members/${data.id}`, { method: 'PATCH', body: JSON.stringify(data) }); toast.success('Member updated') } else { await apiFetch('/api/members', { method: 'POST', body: JSON.stringify(data) }); toast.success('Member created') } setDialog(null); load() } catch (e: any) { toast.error(e?.message) } }
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">Team Members</h1><p className="text-sm text-muted-foreground mt-0.5">{members.length} members</p></div>
        <div className="flex gap-2"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-56" /></div><Button onClick={() => setDialog({})}><Plus className="h-4 w-4 mr-2" />Add Member</Button></div>
      </div>
      {loading ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{[...Array(6)].map((_, i) => <Card key={i}><CardContent className="p-4"><Skeleton className="h-20" /></CardContent></Card>)}</div> : filtered.length === 0 ? <Card><CardContent className="flex flex-col items-center py-12 text-muted-foreground"><Users className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No members found</p></CardContent></Card> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{filtered.map(m => {
          const sal = salaryLabel(m)
          return (
            <Card key={m.id} className={`transition-shadow hover:shadow-md ${!m.active ? 'opacity-60' : ''}`}><CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3"><Avatar className="h-10 w-10"><AvatarFallback className={`text-sm font-semibold ${m.active ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>{ini(m.name)}</AvatarFallback></Avatar><div><p className="font-medium text-sm">{m.name}</p><p className="text-xs text-muted-foreground">{m.email}</p></div></div>
                <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setDialog(m)}><Pencil className="h-4 w-4 mr-2" />Edit</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => resetPw(m.id)}><Unlock className="h-4 w-4 mr-2" />Reset Password</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => toggleActive(m.id, m.active)}><Ban className="h-4 w-4 mr-2" />{m.active ? 'Deactivate' : 'Activate'}</DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onClick={() => setConfirmDel(m.id)}><Trash2 className="h-4 w-4 mr-2" />Delete</DropdownMenuItem>
                </DropdownMenuContent></DropdownMenu>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-3">
                <Badge variant="outline" className={`text-xs ${m.role === 'FREELANCER' ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400' : m.role === 'ADMIN' ? 'bg-primary/10 text-primary' : ''}`}>{m.role === 'FREELANCER' ? 'Freelancer' : m.role}</Badge>
                {m.department && <Badge variant="secondary" className="text-xs">{m.department}</Badge>}
                {m.designation && <Badge variant="secondary" className="text-xs">{m.designation}</Badge>}
                {!m.active && <Badge variant="outline" className="text-xs bg-red-500/10 text-red-600 dark:text-red-400">Inactive</Badge>}
                {m.faceRegistered && <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">Face</Badge>}
              </div>
              {/* Salary display on card */}
              {sal && (
                <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border/40">
                  {m.salaryType === 'HOURLY' ? <Clock className="h-3.5 w-3.5 text-amber-500" /> : m.salaryType === 'PROJECT' ? <Briefcase className="h-3.5 w-3.5 text-violet-500" /> : <Wallet className="h-3.5 w-3.5 text-emerald-500" />}
                  <span className="text-sm font-semibold">{sal}</span>
                  {m.salaryType && <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{m.salaryType === 'HOURLY' ? 'Hourly' : m.salaryType === 'PROJECT' ? 'Per Project' : 'Monthly'}</span>}
                </div>
              )}
              {m.employeeId && <p className="text-xs text-muted-foreground mt-2">ID: {m.employeeId}</p>}
            </CardContent></Card>
          )
        })}</div>)}
      {/* Member Dialog */}
      {!!dialog && <MemberDialog key={dialog?.id || 'new'} open data={dialog} onClose={() => setDialog(null)} onSave={saveMember} />}
      <AlertDialog open={!!confirmDel} onOpenChange={o => !o && setConfirmDel(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete Member</AlertDialogTitle><AlertDialogDescription>This will soft-delete the member. They can be restored from the Recycle Bin.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel onClick={() => setConfirmDel(null)}>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => confirmDel && delMember(confirmDel)}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function MemberDialog({ open, data, onClose, onSave }: { open: boolean; data: any; onClose: () => void; onSave: (d: any) => Promise<void> }) {
  const [f, setF] = useState({
    name: data?.name || '',
    email: data?.email || '',
    password: '',
    role: data?.role || 'EMPLOYEE',
    employeeId: data?.employeeId || '',
    departmentId: data?.departmentId || '',
    shiftId: data?.shiftId || '',
    // Salary
    salaryType: data?.role === 'FREELANCER' ? (data?.salaryType || 'HOURLY') : (data?.salaryType || 'MONTHLY'),
    baseSalary: data?.baseSalary || 0,
    projectRate: data?.projectRate || 0,
  })
  const [saving, setSaving] = useState(false)
  const [depts, setDepts] = useState<Dept[]>([])
  useEffect(() => {
    apiFetch<{ departments: Dept[] }>('/api/departments').then(r => setDepts(r.departments || [])).catch(() => {})
  }, [])
  // When role changes, auto-adjust salary type
  const handleRoleChange = (role: string) => {
    setF(prev => ({
      ...prev,
      role,
      salaryType: role === 'FREELANCER' ? 'HOURLY' : 'MONTHLY',
    }))
  }
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    // For PROJECT type, use projectRate; for others, use baseSalary
    await onSave({
      ...f,
      id: data?.id,
      // Ensure projectRate is included
    })
    setSaving(false)
  }

  const isFreelancer = f.role === 'FREELANCER'
  const isProject = f.salaryType === 'PROJECT'

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{data?.id ? 'Edit Member' : 'Add Member'}</DialogTitle>
          <DialogDescription>{data?.id ? 'Update member details and compensation.' : 'Create a new team member and set their pay.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          {/* Basic Info */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Basic Information</p>
            <div className="space-y-1.5"><Label>Name</Label><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required /></div>
            <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required /></div>
            {!data?.id && <div className="space-y-1.5"><Label>Password</Label><Input type="password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} required minLength={6} /></div>}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select value={f.role} onValueChange={handleRoleChange}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                    <SelectItem value="EMPLOYEE">Employee</SelectItem>
                    <SelectItem value="MANAGER">Manager</SelectItem>
                    <SelectItem value="FREELANCER">Freelancer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Employee ID</Label><Input value={f.employeeId} onChange={e => setF({ ...f, employeeId: e.target.value })} /></div>
            </div>
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select value={f.departmentId} onValueChange={v => setF({ ...f, departmentId: v })}>
                <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent>{depts.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          {/* Compensation Section */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5" />
              Compensation
            </p>

            {/* Salary Type selector - 3 options for freelancers, 2 for employees */}
            <div className="grid grid-cols-3 gap-2">
              {(['MONTHLY', 'HOURLY', 'PROJECT'] as const).map(type => {
                const isActive = f.salaryType === type
                const isDisabled = !isFreelancer && (type === 'PROJECT' || type === 'HOURLY')
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => setF({ ...f, salaryType: type })}
                    className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center ${
                      isDisabled
                        ? 'opacity-40 cursor-not-allowed border-border bg-muted/30'
                        : isActive
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-border hover:border-primary/40 bg-card'
                    }`}
                  >
                    {type === 'MONTHLY' && <Wallet className={`h-5 w-5 ${isActive ? 'text-emerald-500' : 'text-muted-foreground'}`} />}
                    {type === 'HOURLY' && <Clock className={`h-5 w-5 ${isActive ? 'text-amber-500' : 'text-muted-foreground'}`} />}
                    {type === 'PROJECT' && <Briefcase className={`h-5 w-5 ${isActive ? 'text-violet-500' : 'text-muted-foreground'}`} />}
                    <span className={`text-xs font-semibold ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {type === 'MONTHLY' ? 'Monthly' : type === 'HOURLY' ? 'Hourly' : 'Per Project'}
                    </span>
                    {isActive && <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary flex items-center justify-center"><Check className="h-2.5 w-2.5 text-primary-foreground" /></div>}
                  </button>
                )
              })}
            </div>

            {/* Amount input */}
            {isProject ? (
              <div className="space-y-1.5">
                <Label>Project Rate (₹)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium">₹</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={f.projectRate || ''}
                    onChange={e => setF({ ...f, projectRate: parseFloat(e.target.value) || 0 })}
                    className="pl-8"
                    placeholder="0.00"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">Fixed charge per project for this freelancer</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>{f.salaryType === 'HOURLY' ? 'Hourly Rate (₹)' : 'Monthly Salary (₹)'}</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium">₹</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={f.baseSalary || ''}
                    onChange={e => setF({ ...f, baseSalary: parseFloat(e.target.value) || 0 })}
                    className="pl-8"
                    placeholder="0.00"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {f.salaryType === 'HOURLY' ? 'Rate per hour worked' : 'Fixed monthly salary'}
                </p>
              </div>
            )}

            {/* Summary */}
            {(f.baseSalary > 0 || f.projectRate > 0) && (
              <div className="rounded-xl bg-muted/50 border border-border/40 p-3 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Expected {isProject ? 'project' : isFreelancer ? 'hourly' : 'monthly'} pay</span>
                <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {cur(isProject ? f.projectRate : f.baseSalary)}
                  <span className="text-xs font-normal text-muted-foreground ml-1">
                    {isProject ? '/project' : f.salaryType === 'HOURLY' ? '/hr' : '/month'}
                  </span>
                </span>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}
              {data?.id ? 'Update Member' : 'Create Member'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
