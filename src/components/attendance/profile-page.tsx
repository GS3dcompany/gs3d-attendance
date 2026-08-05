'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import { User, KeyRound, CalendarDays, Phone, Mail, Building2, Briefcase, Save, Loader2, Shield, Plane, ScanFace, Camera, CheckCircle2 } from 'lucide-react'
import { LivenessSelfie } from './liveness-selfie'

interface Profile {
  id: string; name: string; email: string; employeeId: string | null; phone: string | null;
  emergencyContact: string | null; joiningDate: string | null;
  department: { name: string } | null; designation: { name: string } | null; shift: { name: string; startTime: string; endTime: string } | null;
}
interface Balance { casual: number; sick: number; paid: number; earned: number; year: number }
interface FaceReg { registered: boolean; registeredAt: string | null; selfie: string | null; descriptor: string | null }

export function ProfilePage() {
  const { user, refresh } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [balance, setBalance] = useState<Balance | null>(null)
  const [faceReg, setFaceReg] = useState<FaceReg | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [savingPw, setSavingPw] = useState(false)
  const [faceOpen, setFaceOpen] = useState(false)
  const [savingFace, setSavingFace] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { user } = await apiFetch<{ user: Profile }>('/api/profile')
      setProfile(user)
      const [{ balance }, face] = await Promise.all([
        apiFetch<{ balance: Balance | null }>('/api/leaves?scope=balance'),
        apiFetch<FaceReg>('/api/profile/registration-selfie'),
      ])
      setBalance(balance)
      setFaceReg(face)
    } catch {} finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const registerFace = async (selfie: string, _livenessToken: string) => {
    setSavingFace(true)
    try {
      await apiFetch('/api/profile/registration-selfie', { method: 'POST', body: JSON.stringify({ selfie }) })
      toast.success('Face registered', { description: 'Your face reference has been saved.' })
      setFaceOpen(false)
      await load()
    } catch (e: any) {
      toast.error('Could not register face', { description: e?.message })
      throw e
    } finally { setSavingFace(false) }
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); if (!profile) return; setSavingProfile(true)
    try { await apiFetch('/api/profile', { method: 'PATCH', body: JSON.stringify({ name: profile.name, phone: profile.phone, emergencyContact: profile.emergencyContact }) }); toast.success('Profile updated'); await refresh() }
    catch (e: any) { toast.error(e?.message) } finally { setSavingProfile(false) }
  }
  const changePw = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pw.newPassword !== pw.confirmPassword) { toast.error('Passwords do not match'); return }
    setSavingPw(true)
    try { await apiFetch('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: pw.currentPassword, newPassword: pw.newPassword }) }); toast.success('Password changed'); setPw({ currentPassword: '', newPassword: '', confirmPassword: '' }) }
    catch (e: any) { toast.error(e?.message) } finally { setSavingPw(false) }
  }

  if (loading || !profile) return <div className="space-y-6"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 rounded-xl" /></div>

  return (
    <div className="space-y-6">
      <div><h1 className="text-xl sm:text-2xl font-semibold tracking-tight">My Profile</h1><p className="text-sm text-muted-foreground mt-0.5">Manage your personal information and security.</p></div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Profile card */}
        <Card className="glass lg:col-span-1">
          <CardContent className="flex flex-col items-center p-6 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/15 text-primary text-2xl font-bold">{profile.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}</div>
            <h2 className="mt-3 text-lg font-semibold">{profile.name}</h2>
            <p className="text-sm text-muted-foreground">{profile.email}</p>
            <Badge variant="secondary" className="mt-2 bg-primary/15 text-primary">{user?.role === 'ADMIN' ? 'Administrator' : 'Employee'}</Badge>
            <div className="mt-4 w-full space-y-2 text-left text-sm">
              {profile.employeeId && <Info icon={<User className="h-4 w-4" />} label="Employee ID" value={profile.employeeId} />}
              {profile.department && <Info icon={<Building2 className="h-4 w-4" />} label="Department" value={profile.department.name} />}
              {profile.designation && <Info icon={<Briefcase className="h-4 w-4" />} label="Designation" value={profile.designation.name} />}
              {profile.shift && <Info icon={<CalendarDays className="h-4 w-4" />} label="Shift" value={`${profile.shift.name} (${profile.shift.startTime}-${profile.shift.endTime})`} />}
              {profile.joiningDate && <Info icon={<CalendarDays className="h-4 w-4" />} label="Joined" value={profile.joiningDate} />}
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-2 space-y-6">
          <Tabs defaultValue="edit">
            <TabsList><TabsTrigger value="edit"><User className="h-3.5 w-3.5 mr-1.5" /> Edit Profile</TabsTrigger><TabsTrigger value="face"><ScanFace className="h-3.5 w-3.5 mr-1.5" /> Face ID</TabsTrigger><TabsTrigger value="password"><KeyRound className="h-3.5 w-3.5 mr-1.5" /> Security</TabsTrigger><TabsTrigger value="leave"><Plane className="h-3.5 w-3.5 mr-1.5" /> Leave Balance</TabsTrigger></TabsList>
            <TabsContent value="edit" className="mt-4">
              <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Personal Information</CardTitle></CardHeader><CardContent>
                <form onSubmit={saveProfile} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label>Full name</Label><Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>Email</Label><Input value={profile.email} disabled /><Mail className="h-3.5 w-3.5 text-muted-foreground ml-auto -mt-7 mr-2" /></div>
                    <div className="space-y-1.5"><Label>Phone</Label><Input value={profile.phone || ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="+91 ..." /></div>
                    <div className="space-y-1.5"><Label>Emergency contact</Label><Input value={profile.emergencyContact || ''} onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })} /></div>
                  </div>
                  <Button type="submit" disabled={savingProfile}>{savingProfile ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />} Save changes</Button>
                </form>
              </CardContent></Card>
            </TabsContent>
            <TabsContent value="face" className="mt-4">
              <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><ScanFace className="h-4 w-4 text-primary" /> Face Registration</CardTitle></CardHeader><CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">Your registered face photo is used to verify your identity every time you mark attendance. A live selfie with liveness detection is required — gallery uploads are not allowed.</p>
                <div className="flex items-center gap-4">
                  <div className="relative h-28 w-28 overflow-hidden rounded-xl border border-border bg-muted shrink-0">
                    {faceReg?.selfie ? <img src={faceReg.selfie} alt="Registered face" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-muted-foreground/50"><Camera className="h-7 w-7" /></div>}
                  </div>
                  <div className="flex-1">
                    {faceReg?.registered ? (
                      <div className="flex items-center gap-2 text-sm font-medium text-emerald-600"><CheckCircle2 className="h-4 w-4" /> Face registered{faceReg.registeredAt ? ` on ${new Date(faceReg.registeredAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}</div>
                    ) : (
                      <div className="flex items-center gap-2 text-sm font-medium text-amber-600"><Camera className="h-4 w-4" /> Not registered yet</div>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">Your first check-in will also auto-register your face if you skip this step.</p>
                    <Button className="mt-3" size="sm" onClick={() => setFaceOpen(true)}><ScanFace className="h-4 w-4 mr-1.5" /> {faceReg?.registered ? 'Update face' : 'Register face'}</Button>
                  </div>
                </div>
              </CardContent></Card>
            </TabsContent>
            <TabsContent value="password" className="mt-4">
              <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Shield className="h-4 w-4 text-primary" /> Change Password</CardTitle></CardHeader><CardContent>
                <form onSubmit={changePw} className="space-y-3">
                  <div className="space-y-1.5"><Label>Current password</Label><Input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label>New password</Label><Input type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={6} /></div>
                    <div className="space-y-1.5"><Label>Confirm new password</Label><Input type="password" value={pw.confirmPassword} onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} required /></div>
                  </div>
                  <Button type="submit" disabled={savingPw}>{savingPw ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <KeyRound className="h-4 w-4 mr-2" />} Update password</Button>
                </form>
              </CardContent></Card>
            </TabsContent>
            <TabsContent value="leave" className="mt-4">
              <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Leave Balance — {balance?.year}</CardTitle></CardHeader><CardContent>
                <div className="grid grid-cols-2 gap-3">
                  <LeaveCard label="Casual Leave" value={balance?.casual ?? 0} color="text-cyan-700 bg-cyan-50 dark:bg-cyan-950/30 dark:text-cyan-400" />
                  <LeaveCard label="Sick Leave" value={balance?.sick ?? 0} color="text-indigo-700 bg-indigo-50 dark:bg-indigo-950/30 dark:text-indigo-400" />
                  <LeaveCard label="Paid Leave" value={balance?.paid ?? 0} color="text-sky-700 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400" />
                  <LeaveCard label="Earned Leave" value={balance?.earned ?? 0} color="text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400" />
                </div>
              </CardContent></Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <LivenessSelfie
        open={faceOpen}
        title="Register Face"
        description="Capture a clear live selfie with liveness detection. This becomes your identity reference."
        onClose={() => !savingFace && setFaceOpen(false)}
        onCapture={registerFace}
      />
    </div>
  )
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="flex items-center gap-2.5"><span className="text-muted-foreground">{icon}</span><div><div className="text-[11px] text-muted-foreground">{label}</div><div className="text-sm font-medium">{value}</div></div></div>
}
function LeaveCard({ label, value, color }: { label: string; value: number; color: string }) {
  return <div className={`rounded-xl p-4 ${color}`}><div className="text-2xl font-bold">{value}</div><div className="text-xs font-medium opacity-80">{label}</div></div>
}
