// Add / edit teacher form (all profile fields). Salary only appears when the user has salary.view.
import { api } from '../api.js';
import { esc, modal, toast } from '../ui.js';
import { field, opts, busy } from './kit.js';
import { can, reload } from '../main.js';
const DES = ['', 'PGT', 'TGT', 'PRT', 'Nursery', 'Other'], WING = ['Scholars', 'Pre-primary', 'Primary', 'Secondary', 'Senior Secondary', 'Office'];
export function staffForm(s = {}, onSaved) {
  const v = (k) => esc(s[k] ?? ''), inp = (k, label, type = 'text', extra = '') => field(label, `<input data-k="${k}" type="${type}" value="${v(k)}" ${extra}>`);
  const m = modal(`<h3>${s.id ? 'Edit' : 'Add'} teacher</h3><div class="formgrid">
    ${inp('name', 'Full name', 'text', 'maxlength="80" required')}
    ${field('Designation', `<select data-k="designation">${opts(DES, s.designation)}</select>`)}
    ${field('Wing', `<select data-k="wing">${opts(WING, s.wing || 'Scholars')}</select>`)}
    ${inp('doj', 'Date of joining', 'date')}${inp('dob', 'Date of birth', 'date')}
    ${field('Gender', `<select data-k="gender">${opts([['', ''], ['F', 'Female'], ['M', 'Male'], ['O', 'Other']], s.gender)}</select>`)}
    ${inp('phone', 'Phone', 'tel', 'maxlength="20"')}${inp('email', 'Email', 'email', 'maxlength="120"')}
    ${inp('employee_code', 'Employee code', 'text', 'maxlength="20"')}${inp('pf_uan', 'PF / UAN', 'text', 'maxlength="20"')}
    ${inp('emergency_name', 'Emergency contact', 'text', 'maxlength="80"')}${inp('emergency_phone', 'Emergency phone', 'tel', 'maxlength="20"')}
    ${can('salary.view') ? inp('salary_monthly', 'Monthly salary (Rs)', 'number', 'min="0" step="1"') : ''}
    <div style="grid-column:1/-1">${field('Address', `<textarea data-k="address" rows="2" maxlength="300">${v('address')}</textarea>`)}</div>
    ${s.id ? `<label class="muted" style="grid-column:1/-1;display:flex;gap:8px;align-items:center"><input type="checkbox" data-k="active" ${s.active ? 'checked' : ''}> Active (shows in the register)</label>` : ''}</div>
    <p class="muted" data-err style="color:var(--red)" role="alert"></p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn lime" data-s>Save</button></div>`);
  m.querySelector('.box').classList.add('wide');
  m.querySelector('[data-x]').onclick = () => m.remove();
  m.querySelector('[data-s]').onclick = (e) => busy(e.currentTarget, async () => {
    const b = {}; m.querySelectorAll('[data-k]').forEach((i) => (b[i.dataset.k] = i.type === 'checkbox' ? (i.checked ? 1 : 0) : i.value));
    if (!b.name.trim()) { m.querySelector('[data-err]').textContent = 'Name is required'; return; }
    if (b.salary_monthly === '') delete b.salary_monthly;
    try { const r = await api(s.id ? '/staff/' + s.id : '/staff', s.id ? 'PUT' : 'POST', b); m.remove(); toast('Saved'); await reload(); onSaved?.(r); } catch (x) { m.querySelector('[data-err]').textContent = x.message; }
  });
}
