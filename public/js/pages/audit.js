// Audit log (needs audit.view): who did what and when. The server returns the latest 500 entries; search and filters work on those.
import { api } from '../api.js';
import { esc } from '../ui.js';
import { skel, empty, errorCard, opts } from '../components/kit.js';
const label = (a) => { const t = String(a || '').replace(/[._]/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const when = (iso) => { const d = new Date(String(iso).replace(' ', 'T') + 'Z'); return isNaN(d) ? esc(iso) : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
export default async function (el) {
  el.innerHTML = `<div class="h1">Audit log</div><div id="box">${skel(3)}</div>`; const box = el.querySelector('#box'); let all = [], shown = 100;
  const draw = () => { const q = el.querySelector('#q').value.toLowerCase(), g = el.querySelector('#g').value;
    const list = all.filter((a) => (!g || String(a.action).split('.')[0] === g) && (!q || `${a.user} ${a.action} ${a.entity || ''} ${a.entity_id || ''} ${a.detail || ''}`.toLowerCase().includes(q)));
    el.querySelector('#res').innerHTML = list.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr></thead><tbody>${list.slice(0, shown).map((a) => `<tr><td style="white-space:nowrap">${when(a.at)}</td><td>${esc(a.user || 'system')}</td><td><b>${esc(label(a.action))}</b>${a.entity ? `<div class="muted">${esc(a.entity)}${a.entity_id ? ' ' + esc(a.entity_id) : ''}</div>` : ''}</td><td class="trunc" title="${esc(a.detail || '')}">${esc(a.detail || '')}</td></tr>`).join('')}</tbody></table></div>
      <p class="muted" style="margin-top:8px">${Math.min(shown, list.length)} of ${list.length} shown${list.length > shown ? ' · <button class="btn ghost" id="more" style="display:inline-flex">Show 100 more</button>' : ''}</p>` : `<div class="card">${empty('Nothing matches', 'Try a different word or clear the filter.')}</div>`;
    el.querySelector('#more')?.addEventListener('click', () => { shown += 100; draw(); }); };
  try { all = await api('/audit'); const groups = [...new Set(all.map((a) => String(a.action).split('.')[0]))].sort();
    box.innerHTML = `<div class="toolbar"><input type="search" id="q" placeholder="Search person, action or detail" aria-label="Search"><select id="g" aria-label="Kind of action"><option value="">All actions</option>${opts(groups.map((x) => [x, label(x)]))}</select></div><div id="res"></div><p class="muted">Shows the latest 500 entries. Older entries stay stored and are included in the Backup.</p>`;
    el.querySelector('#q').oninput = () => { shown = 100; draw(); }; el.querySelector('#g').onchange = () => { shown = 100; draw(); }; draw();
  } catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = () => location.reload(); }
}
