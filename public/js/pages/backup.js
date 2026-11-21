// Backup (needs backup.run): downloads everything as one JSON file. Password hashes are never included.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { toast, esc } from '../ui.js';
import { busy } from '../components/kit.js';
export default async function (el) {
  el.innerHTML = `<div class="h1">Backup</div><div class="grid"><div class="card s7" style="display:grid;gap:12px"><h3>Download a full backup</h3>
   <p class="muted">One file with all teachers, attendance, leaves, settings, penalties and the audit log. Passwords are never included. Keep it somewhere private (it contains personal details), for example a locked folder on your computer.</p>
   <div><button class="btn lime" id="go">${icon('down', 16)} Download backup now</button></div><div id="out"></div></div>
   <div class="card s5"><h3>Good habits</h3><p class="muted">Download one at the end of every month, after closing the month. Then, if anything ever goes wrong, nothing is lost.</p></div></div>`;
  el.querySelector('#go').onclick = (ev) => busy(ev.currentTarget, async () => {
    const j = await api('/backup'), name = `sanskruti-backup-${new Date().toISOString().slice(0, 10)}.json`, blob = new Blob([JSON.stringify(j, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    const t = j.tables || {}; el.querySelector('#out').innerHTML = `<div class="hintbox"><b>Downloaded ${esc(name)} (${(blob.size / 1024).toFixed(0)} KB)</b><span>${['staff', 'users', 'attendance', 'leave_applications', 'audit_log'].map((k) => `${(t[k] || []).length} ${k.replace('_', ' ')}`).join(' · ')}</span></div>`; toast('Backup downloaded');
  }, toast);
}
