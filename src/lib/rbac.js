// Roles -> default permissions. Per-user overrides live in user_permissions. Super Admin can never be restricted.
export const PERMS = ['attendance.view', 'attendance.mark', 'leave.apply', 'leave.approve', 'staff.view', 'staff.edit', 'staff.exit', 'reports.view', 'reports.export',
  'users.manage', 'settings.edit', 'calendar.edit', 'health.view', 'audit.view', 'self.view', 'salary.view', 'penalty.apply', 'access.approve', 'month.close', 'backup.run'];
export const ROLES = ['super_admin', 'admin', 'hr', 'principal', 'teacher'];
export const ROLE_DEFAULTS = {
  super_admin: PERMS, admin: PERMS,
  hr: ['attendance.view', 'attendance.mark', 'leave.apply', 'leave.approve', 'staff.view', 'staff.edit', 'staff.exit', 'reports.view', 'reports.export', 'calendar.edit', 'audit.view', 'penalty.apply', 'month.close', 'self.view'],
  principal: ['attendance.view', 'leave.approve', 'staff.view', 'reports.view', 'self.view'],
  teacher: ['self.view', 'leave.apply'],
};
export async function effectivePerms(env, u) {
  const base = new Set(ROLE_DEFAULTS[u.role] || []);
  if (u.role === 'super_admin') return base;
  const o = (await env.DB.prepare('SELECT perm,granted FROM user_permissions WHERE user_id=?').bind(u.id).all()).results;
  for (const r of o) if (PERMS.includes(r.perm)) r.granted ? base.add(r.perm) : base.delete(r.perm);
  return base;
}
export const can = (user, perm) => !perm || (Array.isArray(perm) ? perm.some((p) => user.perms.has(p)) : user.perms.has(perm));
