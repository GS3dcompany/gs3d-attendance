'use client'

import { useState } from 'react'
import { AuthProvider, useAuth } from '@/components/attendance/auth-context'
import { NavProvider } from '@/components/attendance/nav-context'
import { LoginView } from '@/components/attendance/login-view'
import { AppShell, type NavItem } from '@/components/attendance/app-shell'
import { CheckInOut } from '@/components/attendance/check-in-out'
import { CalendarView } from '@/components/attendance/calendar-view'
import { AttendanceHistory } from '@/components/attendance/attendance-history'
import { MembersManagement } from '@/components/attendance/members-management'
import { ImportExport } from '@/components/attendance/import-export'
import { Overview } from '@/components/attendance/overview'
import { OrgManagement } from '@/components/attendance/org-management'
import { RecycleBin } from '@/components/attendance/recycle-bin'
import { AuditLog } from '@/components/attendance/audit-log'
import { LeaveManagement } from '@/components/attendance/leave-management'
import { SettingsPanel } from '@/components/attendance/settings-panel'
import { Reports } from '@/components/attendance/reports'
import { ProfilePage } from '@/components/attendance/profile-page'
import {
  LayoutDashboard, Fingerprint, CalendarDays, ClipboardList, Users, FileSpreadsheet,
  Building2, RotateCcw, History, Plane, Settings as SettingsIcon, BarChart3, UserCircle, Loader2,
} from 'lucide-react'

const EMPLOYEE_NAV: NavItem[] = [
  { id: 'checkinout', label: 'Check In / Out', icon: Fingerprint },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'history', label: 'My Attendance', icon: ClipboardList },
  { id: 'leaves', label: 'My Leaves', icon: Plane },
  { id: 'profile', label: 'Profile', icon: UserCircle },
]

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'checkinout', label: 'Check In / Out', icon: Fingerprint },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'attendance', label: 'All Attendance', icon: ClipboardList },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'org', label: 'Organization', icon: Building2 },
  { id: 'leaves', label: 'Leave Requests', icon: Plane },
  { id: 'import', label: 'Import / Export', icon: FileSpreadsheet },
  { id: 'recycle', label: 'Recycle Bin', icon: RotateCcw },
  { id: 'audit', label: 'Audit Logs', icon: History },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
  { id: 'profile', label: 'Profile', icon: UserCircle },
]

function Dashboard() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const nav = isAdmin ? ADMIN_NAV : EMPLOYEE_NAV
  const [active, setActive] = useState(isAdmin ? 'overview' : 'checkinout')

  return (
    <NavProvider go={setActive} active={active}>
      <AppShell active={active} onNavigate={setActive} nav={nav}>
        {active === 'overview' && isAdmin && <Overview />}
        {active === 'checkinout' && <CheckInOut />}
        {active === 'calendar' && <CalendarView />}
        {active === 'history' && !isAdmin && <AttendanceHistory title="My Attendance" />}
        {active === 'attendance' && isAdmin && <AttendanceHistory title="All Attendance" adminScope />}
        {active === 'reports' && isAdmin && <Reports />}
        {active === 'members' && isAdmin && <MembersManagement />}
        {active === 'org' && isAdmin && <OrgManagement />}
        {active === 'leaves' && <LeaveManagement />}
        {active === 'import' && isAdmin && <ImportExport />}
        {active === 'recycle' && isAdmin && <RecycleBin />}
        {active === 'audit' && isAdmin && <AuditLog />}
        {active === 'settings' && isAdmin && <SettingsPanel />}
        {active === 'profile' && <ProfilePage />}
      </AppShell>
    </NavProvider>
  )
}

function Gate() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background mesh-bg">
        <div className="flex flex-col items-center gap-3 text-muted-foreground"><Loader2 className="h-7 w-7 animate-spin text-primary" /><p className="text-sm">Loading GS3D Attendance…</p></div>
      </div>
    )
  }
  if (!user) return <LoginView />
  return <Dashboard />
}

export default function Home() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
