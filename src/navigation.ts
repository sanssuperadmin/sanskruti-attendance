import {
  Activity,
  Award,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ChartNoAxesCombined,
  CircleAlert,
  CircleCheck,
  Clock3,
  FileText,
  HardDriveDownload,
  LayoutDashboard,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  Users,
  UserCog,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  key: string
  label: string
  permission: string | string[] | null
  icon: LucideIcon
  group?: string
  data?: boolean
  own?: boolean
  tab?: boolean | 'own'
}

export const navigation: NavItem[] = [
  { key: 'dashboard', label: 'Overview', permission: null, icon: LayoutDashboard, tab: true },
  { key: 'daily', label: 'Attendance', permission: ['attendance.view'], icon: CalendarCheck, data: true, tab: true },
  { key: 'approvals', label: 'Approvals', permission: ['leave.approve'], icon: CircleCheck, tab: true },
  { key: 'my-attendance', label: 'My attendance', permission: ['self.view'], icon: Clock3, own: true, tab: true },
  { key: 'leaves', label: 'Leaves', permission: ['leave.apply'], icon: FileText, tab: 'own' },
  { key: 'staff', label: 'Staff directory', permission: ['staff.view'], icon: Users, data: true, tab: true },
  { key: 'report', label: 'Reports', permission: ['reports.view'], icon: ChartNoAxesCombined, data: true },
  { key: 'my-profile-data', label: 'My record', permission: ['self.view'], icon: ShieldCheck, own: true },
  { key: 'admin-users', label: 'Users & rights', permission: ['users.manage'], icon: UserCog, group: 'Administration' },
  { key: 'admin-access', label: 'Access requests', permission: ['access.approve'], icon: ShieldCheck, group: 'Administration' },
  { key: 'calendar', label: 'School calendar', permission: ['calendar.edit'], icon: CalendarDays, group: 'Administration' },
  { key: 'month-close', label: 'Month close', permission: ['month.close'], icon: CalendarRange, group: 'Administration' },
  { key: 'penalties', label: 'Penalties', permission: ['penalty.apply'], icon: FileText, group: 'Administration' },
  { key: 'settings', label: 'Settings', permission: ['settings.edit'], icon: SlidersHorizontal, group: 'Administration' },
  { key: 'certificates', label: 'Certificates', permission: ['staff.exit'], icon: Award, group: 'Administration' },
  { key: 'session', label: 'New session', permission: ['settings.edit'], icon: CalendarRange, group: 'Administration' },
  { key: 'health', label: 'System health', permission: ['health.view'], icon: Activity, group: 'Administration' },
  { key: 'errors', label: 'Error reports', permission: ['health.view'], icon: CircleAlert, group: 'Administration' },
  { key: 'audit', label: 'Audit log', permission: ['audit.view'], icon: Clock3, group: 'Administration' },
  { key: 'backup', label: 'Backup & export', permission: ['backup.run'], icon: HardDriveDownload, group: 'Administration' },
  { key: 'profile', label: 'My profile', permission: null, icon: UserRound, tab: true },
]

export function canAccess(perms: string[], permission: NavItem['permission']): boolean {
  if (!permission) return true
  return (Array.isArray(permission) ? permission : [permission]).some((key) => perms.includes(key))
}

export function visibleNavigation(perms: string[]): NavItem[] {
  const canViewAttendance = perms.includes('attendance.view')
  return navigation.filter((item) => canAccess(perms, item.permission) && !(item.own && canViewAttendance))
}

export function quickNavigation(items: NavItem[], isTeacher: boolean): NavItem[] {
  return items.filter((item) => item.tab === true || (item.tab === 'own' && isTeacher)).slice(0, 5)
}
