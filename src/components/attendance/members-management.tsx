'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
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
import { UserPlus, Trash2, Users, ShieldCheck, Search, Loader2, Power } from 'lucide-react'

interface Member {
  id: string
  name: string
  email: string
  role: string
  employeeId: string | null
  department: string | null
  phone: string | null
  active: boolean
  createdAt: string
}

const emptyForm = { name: '', email: '', password: '', employeeId: '', department: '', phone: '', role: 'EMPLOYEE' }

export function MembersManagement() {
  const { user } = useAuth()
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<Member | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { users } = await apiFetch<{ users: Member[] }>('/api/members')
      setMembers(users)
    } catch (e: any) {
      toast.error('Could not load members', { description: e?.message })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = members.filter((m) => {
    const q = search.toLowerCase()
    return !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || (m.employeeId || '').toLowerCase().includes(q) || (m.department || '').toLowerCase().includes(q)
  })

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const { user: created } = await apiFetch<{ user: Member }>('/api/members', {
        method: 'POST',
        body: JSON.stringify(form),
      })
      toast.success('Member added', { description: `${created.name} can now sign in.` })
      setMembers((prev) => [...prev, created])
      setForm(emptyForm)
      setAddOpen(false)
    } catch (e: any) {
      toast.error('Could not add member', { description: e?.message })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await apiFetch(`/api/members/${toDelete.id}`, { method: 'DELETE' })
      toast.success('Member deleted', { description: `${toDelete.name} and their attendance records were removed.` })
      setMembers((prev) => prev.filter((m) => m.id !== toDelete.id))
      setToDelete(null)
    } catch (e: any) {
      toast.error('Could not delete member', { description: e?.message })
    } finally {
      setDeleting(false)
    }
  }

  const handleToggle = async (m: Member) => {
    setToggling(m.id)
    try {
      await apiFetch(`/api/members/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !m.active }),
      })
      setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, active: !x.active } : x)))
      toast.success(m.active ? 'Member deactivated' : 'Member activated', { description: m.name })
    } catch (e: any) {
      toast.error('Could not update member', { description: e?.message })
    } finally {
      setToggling(null)
    }
  }

  const adminCount = members.filter((m) => m.role === 'ADMIN' && m.active).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Members</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Add, remove and manage team members. Only admins can perform these actions.</p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <UserPlus className="h-4 w-4 mr-2" /> Add Member
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard icon={<Users className="h-5 w-5 text-primary" />} label="Total Members" value={members.length} />
        <StatCard icon={<ShieldCheck className="h-5 w-5 text-amber-600" />} label="Admins" value={adminCount} />
        <StatCard icon={<Users className="h-5 w-5 text-emerald-600" />} label="Employees" value={members.filter((m) => m.role === 'EMPLOYEE').length} />
        <StatCard icon={<Power className="h-5 w-5 text-rose-600" />} label="Inactive" value={members.filter((m) => !m.active).length} />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4 text-primary" /> Team Members</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search members…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[180px]">Name</TableHead>
                    <TableHead className="min-w-[120px]">Employee ID</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((m) => (
                    <TableRow key={m.id} className={!m.active ? 'opacity-60' : ''}>
                      <TableCell>
                        <div className="font-medium">{m.name}{m.id === user?.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</div>
                        <div className="text-xs text-muted-foreground">{m.email}</div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{m.employeeId || '—'}</TableCell>
                      <TableCell>{m.department || '—'}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={m.role === 'ADMIN' ? 'bg-primary/15 text-primary border-primary/20' : ''}>
                          {m.role === 'ADMIN' ? 'Admin' : 'Employee'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={m.active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}>
                          {m.active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-amber-600 hover:bg-amber-50"
                            onClick={() => handleToggle(m)}
                            disabled={toggling === m.id || (m.role === 'ADMIN' && m.active && adminCount <= 1)}
                            title={m.active ? 'Deactivate' : 'Activate'}
                          >
                            {toggling === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setToDelete(m)}
                            disabled={m.id === user?.id}
                            title={m.id === user?.id ? 'You cannot delete your own account' : 'Delete member'}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {filtered.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                  <Users className="h-8 w-8 mb-2 opacity-40" />
                  <p className="text-sm">No members found.</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add member dialog */}
      <Dialog open={addOpen} onOpenChange={(o) => !saving && setAddOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5 text-primary" /> Add New Member</DialogTitle>
            <DialogDescription>Create a new account. The member can sign in immediately with these credentials.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="m-name">Full name *</Label>
                <Input id="m-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-emp">Employee ID</Label>
                <Input id="m-emp" placeholder="GS-006" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-email">Email *</Label>
              <Input id="m-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-pass">Password *</Label>
              <Input id="m-pass" type="text" placeholder="Min 6 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="m-dept">Department</Label>
                <Input id="m-dept" placeholder="Production" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-phone">Phone</Label>
                <Input id="m-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMPLOYEE">Employee</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)} disabled={saving}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UserPlus className="h-4 w-4 mr-2" />}
                Add Member
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete member?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <span className="font-medium text-foreground">{toDelete?.name}</span> ({toDelete?.email}) and all of their attendance records. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? 'Deleting…' : 'Delete permanently'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">{icon}</div>
        <div>
          <div className="text-xl font-semibold tabular-nums">{value}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  )
}
