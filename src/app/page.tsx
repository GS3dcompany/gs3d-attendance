'use client'

import { useState } from 'react'
import { AuthProvider, useAuth } from '@/components/attendance/auth-context'
import { LoginView } from '@/components/attendance/login-view'
import { AppShell, type NavItem } from '@/components/attendance/app-shell'
import { CheckInOut } from '@/components/attendance/check-in-out'
import { CalendarView } from '@/components/attendance/calendar-view'
import { AttendanceHistory } from '@/components/attendance/attendance-history'
import { MembersManagement } from '@/components/attendance/members-management'
import { ImportExport } from '@/components/attendance/import-export'
import { Overview } from '@/components/attendance/overview'
import {
  LayoutDashboard,
  Fingerprint,
  CalendarDays,
  ClipboardList,
  Users,
  FileSpreadsheet,
  Loader2,
} from 'lucide-react'

const EMPLOYEE_NAV: NavItem[] = [
  { id: 'checkinout', label: 'Check In / Out', icon: Fingerprint },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'history', label: 'My Attendance', icon: ClipboardList },
]

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'checkinout', label: 'Check In / Out', icon: Fingerprint },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'attendance', label: 'All Attendance', icon: ClipboardList },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'import', label: 'Import / Export', icon: FileSpreadsheet },
]

function Dashboard() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const nav = isAdmin ? ADMIN_NAV : EMPLOYEE_NAV
  const [active, setActive] = useState(isAdmin ? 'overview' : 'checkinout')

  return (
    <AppShell active={active} onNavigate={setActive} nav={nav}>
      {active === 'overview' && isAdmin && <Overview />}
      {active === 'checkinout' && <CheckInOut />}
      {active === 'calendar' && <CalendarView />}
      {active === 'history' && !isAdmin && <AttendanceHistory title="My Attendance" />}
      {active === 'attendance' && isAdmin && <AttendanceHistory title="All Attendance" adminScope />}
      {active === 'members' && isAdmin && <MembersManagement />}
      {active === 'import' && isAdmin && <ImportExport />}
    </AppShell>
  )
}

function Gate() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <p className="text-sm">Loading GS3D Attendance…</p>
        </div>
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
