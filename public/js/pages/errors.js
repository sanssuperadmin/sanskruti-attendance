// Errors (needs health.view): server (api) and browser (ui) errors, filters, details drawer, mark resolved.
import { api } from '../api.js';
import { esc, toast, timeAgo } from '../ui.js';
import { skel, empty, errorCard, busy, opts } from '../components/kit.js';
import { copyText } from './health.js';
export default async function (el) {
  el.innerHTML = `<div class="h1">Errors</div><div class="toolbar"><select id="fs" aria-label="Status"><option value="open">Open</option><option value="done">Resolved</option><option value="all">All</option></select>
   <select id="fo" aria-label="Where it happened"><option value="">Server and browser</option><option value="api">Server (api)</option><option value="ui">Browser (ui)</option></select><input type="search" id="q" placeholder="Search message or page" aria-label="Search"></div><div id="box">${skel(3)}</div>`;
  const box = el.querySelector('#box'); let all = [];
  const view = () => { const st = el.querySelector('#fs').value, so = el.querySelector('#fo').value, q = el.querySelector('#q').value.toLowerCase();
    const list = all.filter((e) => (st === 'all' || (st === 'open' ? !e.resolved : !!e.resolved)) && (!so || (e.source || 'api') === so) && (!q || `${e.message} ${e.route}`.toLowerCase().includes(q)));
    box.innerHTML = list.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>Where</th><th>Page / route</th><th>Message</th><th>Status</th></tr></thead><tbody>${list.map((e) => `<tr class="clk" data-id="${e.id}" tabindex="0"><td>${timeAgo(e.at)}</td><td><span class="badge ${e.source === 'ui' ? 'warn' : ''}">${e.source === 'ui' ? 'Browser' : 'Server'}</span></td><td class="trunc">${esc(e.route)}</td><td class="trunc">${esc(e.message)}</td><td>${e.resolved ? '<span class="badge ok">Resolved</span>' : '<span class="badge bad">Open</span>'}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="margin-top:8px">Showing ${list.length} of the latest ${all.length} errors. Tap a row for details.</p>`
      : `<div class="card">${empty(all.length ? 'Nothing matches these filters' : 'No errors recorded', all.length ? '' : 'When something goes wrong on the server or in a browser, it shows up here.')}</div>`; };
  const open = (e) => { const d = document.createElement('div'); d.className = 'drawer'; d.innerHTML = `<div class="panel" role="dialog" aria-label="Error details"><div class="row"><h3>Error #${e.id}</h3><span class="spacer"></span><button class="btn ghost" data-x>Close</button></div>
    <div class="chips"><span class="badge ${e.source === 'ui' ? 'warn' : ''}">${e.source === 'ui' ? 'Browser' : 'Server'}</span><span class="badge">${esc(e.severity || 'error')}</span>${e.resolved ? '<span class="badge ok">Resolved</span>' : '<span class="badge bad">Open</span>'}</div>
    <dl class="kv"><dt>When</dt><dd>${esc(e.at)} (UTC)</dd><dt>Page / route</dt><dd>${esc(e.route || '–')}</dd><dt>User id</dt><dd>${e.user_id ?? '–'}</dd></dl><b>Message</b><p style="word-break:break-word">${esc(e.message)}</p>
    <b>Technical details</b><pre class="stack">${esc(e.stack || 'No details recorded.')}</pre><div class="row"><button class="btn ghost" data-c>Copy details</button>${e.resolved ? '' : '<button class="btn lime" data-r>Mark resolved</button>'}</div></div>`;
    d.onclick = (ev) => { if (ev.target === d || ev.target.closest('[data-x]')) d.remove(); }; document.body.append(d);
    d.querySelector('[data-c]').onclick = async () => toast((await copyText(`Error #${e.id} (${e.source}) ${e.at}\n${e.route}\n${e.message}\n${e.stack || ''}`)) ? 'Copied' : 'Could not copy');
    d.querySelector('[data-r]')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => { await api(`/errors/${e.id}/resolve`, 'PUT'); e.resolved = 1; d.remove(); toast('Marked resolved'); view(); }, toast)); };
  async function load() { box.innerHTML = skel(3); try { all = await api('/errors'); view(); } catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = load; } }
  box.onclick = (ev) => { const r = ev.target.closest('tr[data-id]'); if (r) open(all.find((x) => x.id === +r.dataset.id)); };
  box.onkeydown = (ev) => { if (ev.key === 'Enter') { const r = ev.target.closest('tr[data-id]'); if (r) open(all.find((x) => x.id === +r.dataset.id)); } };
  ['#fs', '#fo'].forEach((s) => (el.querySelector(s).onchange = view)); el.querySelector('#q').oninput = view; load();
}
