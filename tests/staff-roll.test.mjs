import assert from 'node:assert/strict';
import { monthlyStaffRoll, staffOnRollAt } from '../src/lib/staff-roll.js';

const staff = [
  { id: 1, doj: '2019-06-12', status: 'active' },
  { id: 2, doj: '2026-11-30', status: 'probation' },
  { id: 3, doj: '2018-02-01', status: 'left', exit_date: '2026-11-15' },
  { id: 4, doj: '2018-02-01', status: 'active' },
  { id: 5, doj: null, status: 'active' },
  { id: 6, doj: null, status: 'active' },
  { id: 7, doj: null, status: 'left' },
  { id: 8, doj: '2018-02-01', status: 'left', exit_date: '2026-11-02' },
];
const events = [
  { id: 1, staff_id: 3, type: 'left', date: '2026-11-15' },
  { id: 2, staff_id: 4, type: 'left', date: '2026-10-31' },
  { id: 3, staff_id: 4, type: 'rejoined', date: '2026-11-01' },
  { id: 4, staff_id: 6, type: 'hired', date: '2026-12-01' },
  { id: 5, staff_id: 7, type: 'left', date: '2026-10-10' },
];
const months = [{ key: '2026-10' }, { key: '2026-11' }, { key: '2026-12' }];

assert.equal(staffOnRollAt(staff[1], events, '2026-11-29'), false, 'a future-dated join is not counted early');
assert.equal(staffOnRollAt(staff[1], events, '2026-11-30'), true, 'a join on the month end is counted for that month');
assert.equal(staffOnRollAt(staff[2], events, '2026-11-30'), false, 'staff who left during the month are not on roll at month end');
assert.equal(staffOnRollAt(staff[3], events, '2026-10-31'), false, 'a departure on month end is excluded from the month-end snapshot');
assert.equal(staffOnRollAt(staff[3], events, '2026-11-30'), true, 'a rejoin restores on-roll status');
assert.equal(staffOnRollAt(staff[4], events, '2026-11-30'), true, 'legacy staff without a joining date remain represented');
assert.equal(staffOnRollAt(staff[5], events, '2026-11-30'), false, 'a future hire is excluded');
assert.equal(staffOnRollAt(staff[6], events, '2026-11-30'), false, 'a left legacy record with no lifecycle date is not counted');
assert.equal(staffOnRollAt(staff[7], [], '2026-11-30'), false, 'the stored exit date handles older records without events');
assert.deepEqual(monthlyStaffRoll(staff, events, months), [4, 4, 5], 'month-end counts follow hiring, exits, rejoining and legacy records');

console.log('10 staff-roll checks passed');
