const LIFECYCLE_EVENTS = new Set(['hired', 'left', 'rejoined']);

export function staffOnRollAt(staff, events, date) {
  const lifecycle = events
    .filter((event) => event.staff_id === staff.id && LIFECYCLE_EVENTS.has(event.type))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.id || 0) - (b.id || 0));
  const hasRecordedHire = lifecycle.some((event) => event.type === 'hired' || event.type === 'rejoined');

  let employed = staff.doj
    ? staff.doj <= date
    : !hasRecordedHire && staff.status !== 'left';

  for (const event of lifecycle) {
    if (event.date > date) break;
    if (event.type === 'hired' || event.type === 'rejoined') employed = true;
    if (event.type === 'left') employed = false;
  }

  if (!lifecycle.some((event) => event.type === 'left') && staff.exit_date && staff.exit_date <= date) {
    employed = false;
  }
  if (!staff.doj && !lifecycle.length && staff.status === 'left' && !staff.exit_date) {
    employed = false;
  }

  return employed;
}

export function monthlyStaffRoll(staff, events, months) {
  return months.map((month) => {
    const [year, monthNumber] = month.key.split('-').map(Number);
    const monthEnd = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
    return staff.reduce((count, member) => count + Number(staffOnRollAt(member, events, monthEnd)), 0);
  });
}
