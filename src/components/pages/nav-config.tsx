'use client'

import { LayoutDashboard, CalendarDays, ClipboardList, Users, FileSpreadsheet, Building2, RotateCcw, History, Plane, Settings as SettingsIcon, BarChart3, UserCircle, Wallet, Camera } from 'lucide-react'
import type { NavItem } from './shared'

export const EMP_NAV: NavItem[] = [
  { id: 'checkinout', label: 'Check In / Out', icon: Camera },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'history', label: 'My Attendance', icon: ClipboardList },
  { id: 'leaves', label: 'My Leaves', icon: Plane },
  { id: 'profile', label: 'Profile', icon: UserCircle },
]
export const FL_NAV: NavItem[] = [
  { id: 'checkinout', label: 'Check In / Out', icon: Camera },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'history', label: 'My Attendance', icon: ClipboardList },
  { id: 'profile', label: 'Profile', icon: UserCircle },
]
export const ADM_NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'checkinout', label: 'Check In/Out', icon: Camera },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'attendance', label: 'Attendance Records', icon: ClipboardList },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'members', label: 'Team Members', icon: Users },
  { id: 'org', label: 'Organization', icon: Building2 },
  { id: 'payroll', label: 'Payroll', icon: Wallet },
  { id: 'leaves', label: 'Leave Requests', icon: Plane },
  { id: 'import', label: 'Import/Export', icon: FileSpreadsheet },
  { id: 'recycle', label: 'Recycle Bin', icon: RotateCcw },
  { id: 'audit', label: 'Audit Logs', icon: History },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
  { id: 'profile', label: 'Profile', icon: UserCircle },
]
