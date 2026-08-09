'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { useRouter } from './nav-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { UserPlus, Trash2, Users, ShieldCheck, Search, Loader2, Power, KeyRound, FileUp, FileDown, Pencil, Mail, Copy, Check } from 'lucide-react'
import type { Member, Department, Designation, Shift } from './org-types'

const emptyForm = { name: '', email: '', password: '', employeeId: '', departmentId: '', designationId: '', shiftId: '', phone: '', role: 'EMPLOYEE', joiningDate: '', emergencyContact: '', managerId: '' }

export function MembersManagement() {
  const { user } = useAuth()
  const { go } = useRouter()
  const [members, setMembers] = useState<Member[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [designations, setDesignations] = useState<Designation[]>([])
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Member | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<Member | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)
  const [resetTarget, setResetTarget] = useState<Member | null>(null)
  const [resetPass, setResetPass] = useState('')
  const [resetting, setResetting] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importDefaultPass, setImportDefaultPass] = useState('employee123')
  const [importing, setImporting] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', role: 'EMPLOYEE', departmentId: '', designationId: '', shiftId: '' })
  const [inviting, setInviting] = useState(false)
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [{ users }, { departments: d }, { designations: dg }, { shifts: s }] = await Promise.all([
        apiFetch<{ users: Member[] }>('/api/members'),
        apiFetch<{ departments: Department[] }>('/api/departments'),
        apiFetch<{ designations: Designation[] }>('/api/designations'),
        apiFetch<{ shifts: Shift[] }>('/api/shifts'),
      ])
      setMembers(users); setDepartments(d); setDesignations(dg); setShifts(s)
    } catch (e: any) { toast.error('Could not load members', { description: e?.message }) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const filtered = members.filter((m) => { const q = search.toLowerCase(); return !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || (m.employeeId || '').toLowerCase().includes(q) || (m.department?.name || '').toLowerCase().includes(q) })

  const openAdd = () => { setForm(emptyForm); setAddOpen(true) }
  const openEdit = (m: Member) => {
    setEditTarget(m)
    setForm({ name: m.name, email: m.email, password: '', employeeId: m.employeeId || '', departmentId: m.departmentId || '', designationId: m.designationId || '', shiftId: m.shiftId || '', phone: m.phone || '', role: m.role, joiningDate: m.joiningDate || '', emergencyContact: m.emergencyContact || '', managerId: m.managerId || '' })
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true)
    try {
      await apiFetch('/api/members', { method: 'POST', body: JSON.stringify(form) })
      toast.success('Member added'); setAddOpen(false); setForm(emptyForm); await load()
    } catch (err: any) { toast.error(err?.message) } finally { setSaving(false) }
  }
  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!editTarget) return; setSaving(true)
    try {
      await apiFetch(`/api/members/${editTarget.id}`, { method: 'PATCH', body: JSON.stringify({ name: form.name, departmentId: form.departmentId, designationId: form.designationId, shiftId: form.shiftId, phone: form.phone, role: form.role, joiningDate: form.joiningDate, emergencyContact: form.emergencyContact, employeeId: form.employeeId, managerId: form.managerId }) })
      toast.success('Member updated'); setEditTarget(null); await load()
    } catch (err: any) { toast.error(err?.message) } finally { setSaving(false) }
  }
  const handleDelete = async () => {
    if (!toDelete) return; setDeleting(true)
    try { await apiFetch(`/api/members/${toDelete.id}`, { method: 'DELETE' }); toast.success('Member moved to recycle bin', { description: `${toDelete.name} can be restored from the Recycle Bin.` }); setMembers((p) => p.filter((m) => m.id !== toDelete.id)); setToDelete(null) }
    catch (err: any) { toast.error(err?.message) } finally { setDeleting(false) }
  }
  const handleToggle = async (m: Member) => {
    setToggling(m.id)
    try { await apiFetch(`/api/members/${m.id}`, { method: 'PATCH', body: JSON.stringify({ active: !m.active }) }); setMembers((p) => p.map((x) => x.id === m.id ? { ...x, active: !x.active } : x)); toast.success(m.active ? 'Deactivated' : 'Activated', { description: m.name }) }
    catch (err: any) { toast.error(err?.message) } finally { setToggling(null) }
  }
  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault(); if (!resetTarget) return; setResetting(true)
    try { await apiFetch(`/api/members/${resetTarget.id}/reset-password`, { method: 'POST', body: JSON.stringify({ newPassword: resetPass }) }); toast.success('Password reset', { description: `${resetTarget.name} can sign in with the new password.` }); setResetTarget(null); setResetPass('') }
    catch (err: any) { toast.error(err?.message) } finally { setResetting(false) }
  }

  const downloadTemplate = async () => {
    try { const res = await fetch('/api/employees/template', { credentials: 'same-origin' }); const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'employee-import-template.xlsx'; a.click(); URL.revokeObjectURL(a.href); toast.success('Template downloaded') }
    catch (e: any) { toast.error(e?.message) }
  }
  const handleImport = async () => {
    if (!importFile) return; setImporting(true)
    try { const fd = new FormData(); fd.append('file', importFile); fd.append('defaultPassword', importDefaultPass); const r = await apiFetch<{ imported: number; skipped: number; errors: string[] }>('/api/employees/import', { method: 'POST', body: fd }); toast.success('Import complete', { description: `${r.imported} added, ${r.skipped} skipped` }); setImportOpen(false); setImportFile(null); await load() }
    catch (e: any) { toast.error(e?.message) } finally { setImporting(false) }
  }
  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault(); setInviting(true); setInviteLink(null)
    try {
      const res = await apiFetch<{ link: string }>('/api/invitations', { method: 'POST', body: JSON.stringify(inviteForm) })
      setInviteLink(res.link)
      toast.success('Invitation created')
      await load()
    } catch (err: any) { toast.error(err?.message) } finally { setInviting(false) }
  }
  const copyLink = () => {
    if (!inviteLink) return
    navigator.clipboard.writeText(inviteLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const adminCount = members.filter((m) => m.role === 'ADMIN' && m.active).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Members</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Add, edit, deactivate and manage team members.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}><FileUp className="h-4 w-4 mr-1.5" /> Bulk Import</Button>
          <Button variant="secondary" onClick={() => { setInviteForm({ email: '', role: 'EMPLOYEE', departmentId: '', designationId: '', shiftId: '' }); setInviteLink(null); setInviteOpen(true) }}><Mail className="h-4 w-4 mr-1.5" /> Invite</Button>
          <Button onClick={openAdd}><UserPlus className="h-4 w-4 mr-2" /> Add Member</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard icon={<Users className="h-5 w-5 text-primary" />} label="Total" value={members.length} />
        <StatCard icon={<ShieldCheck className="h-5 w-5 text-amber-600" />} label="Admins" value={adminCount} />
        <StatCard icon={<Users className="h-5 w-5 text-emerald-600" />} label="Employees" value={members.filter((m) => m.role === 'EMPLOYEE').length} />
        <StatCard icon={<Power className="h-5 w-5 text-rose-600" />} label="Inactive" value={members.filter((m) => !m.active).length} />
      </div>

      <Card className="glass">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4 text-primary" /> Team Members</CardTitle>
            <div className="relative w-full sm:w-64"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search members…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" /></div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}</div> : (
            <div className="overflow-x-auto scroll-thin">
              <Table>
                <TableHeader><TableRow><TableHead className="min-w-[180px]">Name</TableHead><TableHead>Emp ID</TableHead><TableHead>Department</TableHead><TableHead>Designation</TableHead><TableHead>Shift</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filtered.map((m) => (
                    <TableRow key={m.id} className={!m.active ? 'opacity-60' : ''}>
                      <TableCell><div className="font-medium">{m.name}{m.id === user?.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</div><div className="text-xs text-muted-foreground">{m.email}</div></TableCell>
                      <TableCell className="font-mono text-xs">{m.employeeId || '—'}</TableCell>
                      <TableCell>{m.department?.name || '—'}</TableCell>
                      <TableCell>{m.designation?.name || '—'}</TableCell>
                      <TableCell>{m.shift?.name || '—'}</TableCell>
                      <TableCell><Badge variant="secondary" className={m.role === 'ADMIN' ? 'bg-primary/15 text-primary border-primary/20' : ''}>{m.role === 'ADMIN' ? 'Admin' : 'Employee'}</Badge></TableCell>
                      <TableCell><Badge variant="outline" className={m.active ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'border-rose-200 bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400'}>{m.active ? 'Active' : 'Inactive'}</Badge></TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary" onClick={() => openEdit(m)} title="Edit"><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-amber-600" onClick={() => setResetTarget(m)} title="Reset password"><KeyRound className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-amber-600" onClick={() => handleToggle(m)} disabled={toggling === m.id || (m.role === 'ADMIN' && m.active && adminCount <= 1)} title={m.active ? 'Deactivate' : 'Activate'}>{toggling === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}</Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => setToDelete(m)} disabled={m.id === user?.id} title="Delete (to recycle bin)"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {filtered.length === 0 && <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground"><Users className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">No members found.</p></div>}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add dialog */}
      <Dialog open={addOpen} onOpenChange={(o) => !saving && setAddOpen(o)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto scroll-thin"><DialogHeader><DialogTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5 text-primary" /> Add New Member</DialogTitle><DialogDescription>Create a new account. The member can sign in immediately.</DialogDescription></DialogHeader>
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Full name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div><div className="space-y-1.5"><Label>Employee ID</Label><Input value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} placeholder="GS-007" /></div></div>
            <div className="space-y-1.5"><Label>Email *</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
            <div className="space-y-1.5"><Label>Password *</Label><Input type="text" placeholder="Min 6 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Department</Label><Select value={form.departmentId || 'none'} onValueChange={(v) => setForm({ ...form, departmentId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label>Designation</Label><Select value={form.designationId || 'none'} onValueChange={(v) => setForm({ ...form, designationId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{designations.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Shift</Label><Select value={form.shiftId || 'none'} onValueChange={(v) => setForm({ ...form, shiftId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{shifts.map((s) => <SelectItem key={s.id} value={s.id}>{s.name} ({s.startTime}-{s.endTime})</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label>Role</Label><Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="EMPLOYEE">Employee</SelectItem><SelectItem value="ADMIN">Admin</SelectItem></SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div><div className="space-y-1.5"><Label>Joining Date</Label><Input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></div></div>
            <div className="space-y-1.5"><Label>Emergency Contact</Label><Input value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} /></div>
            <DialogFooter className="pt-2"><Button type="button" variant="outline" onClick={() => setAddOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UserPlus className="h-4 w-4 mr-2" />} Add Member</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit dialog (reuses form) */}
      <Dialog open={!!editTarget} onOpenChange={(o) => !saving && setEditTarget(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto scroll-thin"><DialogHeader><DialogTitle className="flex items-center gap-2"><Pencil className="h-5 w-5 text-primary" /> Edit Member</DialogTitle><DialogDescription>{editTarget?.name}</DialogDescription></DialogHeader>
          <form onSubmit={handleEdit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div><div className="space-y-1.5"><Label>Employee ID</Label><Input value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} /></div></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Department</Label><Select value={form.departmentId || 'none'} onValueChange={(v) => setForm({ ...form, departmentId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label>Designation</Label><Select value={form.designationId || 'none'} onValueChange={(v) => setForm({ ...form, designationId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{designations.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Shift</Label><Select value={form.shiftId || 'none'} onValueChange={(v) => setForm({ ...form, shiftId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{shifts.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label>Role</Label><Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="EMPLOYEE">Employee</SelectItem><SelectItem value="ADMIN">Admin</SelectItem></SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div><div className="space-y-1.5"><Label>Joining Date</Label><Input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></div></div>
            <div className="space-y-1.5"><Label>Emergency Contact</Label><Input value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} /></div>
            <DialogFooter className="pt-2"><Button type="button" variant="outline" onClick={() => setEditTarget(null)} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null} Save Changes</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Move member to recycle bin?</AlertDialogTitle><AlertDialogDescription><b>{toDelete?.name}</b> ({toDelete?.email}) will be deactivated and moved to the recycle bin. Their attendance records are preserved and can be restored.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleting ? 'Deleting…' : 'Move to recycle bin'}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>

      {/* Reset password */}
      <Dialog open={!!resetTarget} onOpenChange={(o) => !resetting && setResetTarget(null)}>
        <DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" /> Reset Password</DialogTitle><DialogDescription>Set a new password for {resetTarget?.name}.</DialogDescription></DialogHeader>
          <form onSubmit={handleReset} className="space-y-3"><div className="space-y-1.5"><Label>New password</Label><Input type="text" value={resetPass} onChange={(e) => setResetPass(e.target.value)} required minLength={6} /></div><DialogFooter><Button type="button" variant="outline" onClick={() => setResetTarget(null)} disabled={resetting}>Cancel</Button><Button type="submit" disabled={resetting}>{resetting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null} Reset</Button></DialogFooter></form>
        </DialogContent>
      </Dialog>

      {/* Invite dialog */}
      <Dialog open={inviteOpen} onOpenChange={(o) => !inviting && setInviteOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Mail className="h-5 w-5 text-primary" /> Invite Employee</DialogTitle><DialogDescription>Generate a sign-up link. Share it with the employee via email or chat.</DialogDescription></DialogHeader>
          {!inviteLink ? (
            <form onSubmit={handleInvite} className="space-y-3">
              <div className="space-y-1.5"><Label>Email *</Label><Input type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>Role</Label><Select value={inviteForm.role} onValueChange={(v) => setInviteForm({ ...inviteForm, role: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="EMPLOYEE">Employee</SelectItem><SelectItem value="MANAGER">Manager</SelectItem><SelectItem value="FREELANCER">Freelancer</SelectItem></SelectContent></Select></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Department</Label><Select value={inviteForm.departmentId || 'none'} onValueChange={(v) => setInviteForm({ ...inviteForm, departmentId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-1.5"><Label>Designation</Label><Select value={inviteForm.designationId || 'none'} onValueChange={(v) => setInviteForm({ ...inviteForm, designationId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{designations.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select></div>
              </div>
              <div className="space-y-1.5"><Label>Shift</Label><Select value={inviteForm.shiftId || 'none'} onValueChange={(v) => setInviteForm({ ...inviteForm, shiftId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue placeholder="—" /></SelectTrigger><SelectContent><SelectItem value="none">—</SelectItem>{shifts.map((s) => <SelectItem key={s.id} value={s.id}>{s.name} ({s.startTime}-{s.endTime})</SelectItem>)}</SelectContent></Select></div>
              <DialogFooter className="pt-2"><Button type="button" variant="outline" onClick={() => setInviteOpen(false)} disabled={inviting}>Cancel</Button><Button type="submit" disabled={inviting}>{inviting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Mail className="h-4 w-4 mr-2" />} Generate Link</Button></DialogFooter>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Share this link with the employee. It expires in 7 days.</p>
              <div className="flex gap-2">
                <Input value={inviteLink} readOnly className="font-mono text-xs" />
                <Button variant="outline" size="icon" onClick={copyLink}><Copy className="h-4 w-4" /></Button>
              </div>
              {copied && <p className="text-xs text-emerald-600">Copied to clipboard!</p>}
              <DialogFooter><Button variant="outline" onClick={() => { setInviteOpen(false); setInviteLink(null) }}>Done</Button></DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk import */}
      <Dialog open={importOpen} onOpenChange={(o) => !importing && setImportOpen(o)}>
        <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle className="flex items-center gap-2"><FileUp className="h-5 w-5 text-primary" /> Bulk Employee Import</DialogTitle><DialogDescription>Upload an Excel/CSV with employee rows. Download the template for the correct format.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="rounded-xl border-2 border-dashed border-border p-5 text-center"><FileUp className="h-8 w-8 text-primary/70 mx-auto mb-2" /><p className="text-sm font-medium">{importFile?.name || 'Choose a file'}</p><p className="text-xs text-muted-foreground">.xlsx, .xls, .csv</p><input id="emp-import" type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => setImportFile(e.target.files?.[0] ?? null)} /><Button variant="outline" size="sm" className="mt-2" onClick={() => document.getElementById('emp-import')?.click()}>Choose file</Button></div>
            <div className="space-y-1.5"><Label>Default password for imported employees</Label><Input value={importDefaultPass} onChange={(e) => setImportDefaultPass(e.target.value)} /></div>
            <div className="flex gap-2"><Button onClick={handleImport} disabled={!importFile || importing} className="flex-1">{importing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileUp className="h-4 w-4 mr-2" />}Import</Button><Button variant="outline" onClick={downloadTemplate}><FileDown className="h-4 w-4 mr-1.5" /> Template</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return <Card className="glass"><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">{icon}</div><div><div className="text-xl font-semibold tabular-nums">{value}</div><div className="text-xs text-muted-foreground">{label}</div></div></CardContent></Card>
}
