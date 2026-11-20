// Settings (needs settings.edit): the policy rules in plain words. Only changed values are saved; server messages are shown inline.
import { api } from '../api.js';
import { esc, toast } from '../ui.js';
import { field, opts, skel, busy, confirmBox, errorCard } from '../components/kit.js';
import { reload } from '../main.js';

// [key, label, kind, help ("what changes"), extra]
const SECTIONS = [
  ['School', [['school_name', 'School name', 'text', 'Shown on the top bar, printed reports and certificates.'], ['session_start_year', 'Session starts in April of', 'num', 'Sets which April-to-March year the app works on. Change it only when you start a new session.'], ['report_time', 'Reporting time', 'time', 'The time teachers must report (circular: 07:30). Used in messages and reminders, it does not change marks.']]],
  ['Blue Late (late arrival)', [['bl_per_deduction', 'Blue Lates that make one deduction', 'num', 'With 3, every 3 Blue Lates in a month cost the days below. The remainder carries to next month. Lower numbers mean more deductions.'], ['bl_deduction_days', 'Days deducted per group of Blue Lates', 'num', 'Days of salary lost for each full group. Changing it changes every open month; closed months stay frozen.']]],
  ['Absence and leave', [['aa_deduction_days', 'Days deducted for each uninformed absence (AA)', 'num', 'Policy 9: 2 means each AA costs two days. Affects open months only.'], ['cl_per_month', 'Casual Leave per month', 'num', 'Full-day leaves with an application up to this number are not deducted. 0 switches CL off.'], ['cl_service_months', 'Months of service before CL starts', 'num', 'Policy 3: 12 means CL begins one year after joining. Teachers without a joining date cannot use CL.']]],
  ['Joining and leaving', [['probation_months', 'Probation (months)', 'num', 'New teachers show as "Probation" for this long after joining.'], ['notice_months_senior', 'Notice period for PGT / TGT (months)', 'num', 'Used to work out the last working day when notice is given.'], ['notice_months_prt', 'Notice period for PRT (months)', 'num', 'Same, for primary teachers.']]],
  ['Money', [['salary_divisor', 'Day rate is monthly salary divided by', 'select', 'Calendar days uses the real days of the month. 30 uses a flat 30. School days uses working days. Only changes rupee amounts for people who may see salary.', [['calendar', 'Calendar days of the month'], ['30', 'A flat 30 days'], ['school', 'School days of the month']]], ['uniform_penalty_enabled', 'Uniform penalty', 'select', 'When OFF, the Penalties page refuses uniform penalties.', [['0', 'Off'], ['1', 'On']]], ['uniform_penalty_amount', 'Default uniform penalty (Rs per day)', 'num', 'Pre-filled on the Penalties page. You can still change it for each penalty.']]],
  ['Sundays and holidays', [['sandwich_mode', 'Leave on both sides of a holiday', 'select', 'Flag (same as the Excel) only marks it for review. Deduct applies Policy 5a/5b fully. Example: leave on Saturday and Monday with Sunday between. Flag: Sunday is only flagged. Deduct: Sunday is counted as a deducted day too.', [['flag', 'Flag only (same as the Excel)'], ['deduct', 'Deduct the holiday days']]]]],
];
export default async function (el, ctx) {
  el.innerHTML = `<div class="h1">Settings</div><div id="box">${skel(3)}</div>`; const box = el.querySelector('#box');
  async function load() {
    box.innerHTML = skel(3); let cur;
    try { cur = Object.fromEntries((await api('/settings')).settings.map((s) => [s.key, s.value])); } catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = load; return; }
    box.innerHTML = `<div class="grid">${SECTIONS.map(([t, items]) => `<div class="card s6 sgroup"><h3>${t}</h3>${items.map(([k, label, kind, help, ch]) => field(label,
      kind === 'select' ? `<select data-k="${k}">${opts(ch, cur[k])}</select>` : `<input data-k="${k}" ${kind === 'num' ? 'inputmode="decimal"' : kind === 'time' ? 'type="time"' : 'maxlength="99"'} value="${esc(cur[k] ?? '')}">` + `<span class="err" data-e="${k}" role="alert"></span>`, help)).join('')}</div>`).join('')}
      <div class="card s12"><div class="row"><span class="muted">Closed months are frozen and do not change when you edit rules. Domain sign-in is on the Access requests page.</span><span class="spacer"></span><button class="btn ghost" id="rs">Undo changes</button><button class="btn lime" id="sv">Save settings</button></div><p class="err" id="ge" role="alert"></p></div></div>`;
    box.querySelector('#rs').onclick = load;
    box.querySelector('#sv').onclick = (ev) => busy(ev.currentTarget, async () => {
      box.querySelectorAll('[data-e]').forEach((x) => (x.textContent = '')); const ge = box.querySelector('#ge'); ge.textContent = '';
      const ch = {}; box.querySelectorAll('[data-k]').forEach((i) => { if (i.value.trim() !== String(cur[i.dataset.k] ?? '')) ch[i.dataset.k] = i.value.trim(); });
      if (!Object.keys(ch).length) return toast('Nothing changed');
      const bad = Object.keys(ch).find((k) => ch[k] === ''); if (bad) { box.querySelector(`[data-e="${bad}"]`).textContent = 'This cannot be empty.'; return; }
      if (!(await confirmBox('Save these changes?', `${Object.keys(ch).length} setting(s) will change. Open months are recalculated; closed months stay as they are.`, 'Save'))) return;
      try { await api('/settings', 'PUT', ch); toast('Settings saved'); try { await reload(); } catch { /* year data refreshes on next page */ } load(); }
      catch (x) { const k = Object.keys(ch).find((n) => x.message.includes(n)); if (k && box.querySelector(`[data-e="${k}"]`)) box.querySelector(`[data-e="${k}"]`).textContent = x.message; else ge.textContent = x.message; }
    }, toast);
  }
  load();
}
