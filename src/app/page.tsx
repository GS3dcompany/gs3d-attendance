'use client'
import React from 'react'
import { AuthProvider, useAuth } from '@/components/attendance/auth-context'
import { NavProvider } from '@/components/attendance/nav-context'
import { LoginView } from '@/components/pages/LoginView'
import { AppShell } from '@/components/pages/AppShell'
import { DashboardOverview } from '@/components/pages/DashboardOverview'
import { CheckInOutPage } from '@/components/pages/CheckInOutPage'
import { CalendarPage } from '@/components/pages/CalendarPage'
import { AttRecords } from '@/components/pages/AttRecords'
import { ReportsPage } from '@/components/pages/ReportsPage'
import { MembersPage } from '@/components/pages/MembersPage'
import { PayrollPage } from '@/components/pages/PayrollPage'
import { OrgPage } from '@/components/pages/OrgPage'
import { LeavePage } from '@/components/pages/LeavePage'
import { SettingsPage } from '@/components/pages/SettingsPage'
import { ProfilePage } from '@/components/pages/ProfilePage'
import { ImportExportPage } from '@/components/pages/ImportExportPage'
import { RecyclePage } from '@/components/pages/RecyclePage'
import { AuditPage } from '@/components/pages/AuditPage'
import { ADM_NAV, FL_NAV, EMP_NAV } from '@/components/pages/nav-config'
import { Loader2 } from 'lucide-react'

function Gate() {
  const { user, loading } = useAuth()
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background mesh-bg">
      <div className="flex flex-col items-center gap-3 text-muted-foreground"><Loader2 className="h-7 w-7 animate-spin text-primary" /><p className="text-sm">Loading GS3D Attendance\u2026</p></div>
    </div>
  )
  if (!user) return <LoginView />
  return <MainApp />
}

function MainApp() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const isFreelancer = user?.role === 'FREELANCER'
  const nav = isAdmin ? ADM_NAV : isFreelancer ? FL_NAV : EMP_NAV
  const [active, setActive] = React.useState(isAdmin ? 'overview' : 'checkinout')
  return (
    <NavProvider go={setActive} active={active}>
      <AppShell active={active} onNav={setActive} nav={nav}>
        {active === 'overview' && isAdmin && <DashboardOverview />}
        {active === 'checkinout' && <CheckInOutPage />}
        {active === 'calendar' && <CalendarPage />}
        {active === 'history' && !isAdmin && <AttRecords />}
        {active === 'attendance' && isAdmin && <AttRecords admin />}
        {active === 'reports' && isAdmin && <ReportsPage />}
        {active === 'members' && isAdmin && <MembersPage />}
        {active === 'org' && isAdmin && <OrgPage />}
        {active === 'payroll' && isAdmin && <PayrollPage />}
        {active === 'leaves' && !isFreelancer && <LeavePage />}
        {active === 'import' && isAdmin && <ImportExportPage />}
        {active === 'recycle' && isAdmin && <RecyclePage />}
        {active === 'audit' && isAdmin && <AuditPage />}
        {active === 'settings' && isAdmin && <SettingsPage />}
        {active === 'profile' && <ProfilePage />}
      </AppShell>
    </NavProvider>
  )
}

export default function Home() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
