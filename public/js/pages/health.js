// System health (needs health.view): runs the checks on open, shows green/amber/red cards, and copies a plain-text report the owner can paste into Claude.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, toast, timeAgo } from '../ui.js';
import { skel, errorCard, busy } from '../components/kit.js';
const ST = { pass: ['Working', 'check'], warn: ['Needs a look', 'bell'], fail: ['Problem', 'shield'] };
export async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; } }
export default async function (el) {
  el.innerHTML = `<div class="h1">System health <span class="spacer"></span><button class="btn ghost" id="cp" disabled>${icon('doc', 16)} Copy report</button><button class="btn lime" id="run">Run checks again</button></div><div id="box">${skel(2)}</div>`;
  const box = el.querySelector('#box'), cp = el.querySelector('#cp'); let res = null, errs = [];
  const report = () => [`Sanskruti Attendance – health report`, `Checked: ${res.at}`, `Overall: ${res.ok ? 'OK' : 'PROBLEM'}`, `Browser: ${navigator.userAgent}`, `Page cache: sk-shell-v5`, '', 'Checks:',
    ...res.checks.map((c) => `[${c.status.toUpperCase()}] ${c.name}${c.detail ? ' - ' + c.detail : ''}`), '', `Open errors (latest ${Math.min(10, errs.length)} of ${errs.length}):`,
    ...(errs.length ? errs.slice(0, 10).map((e) => `#${e.id} ${e.source || 'api'} ${e.route || ''}: ${String(e.message || '').slice(0, 200)} (${e.at})`) : ['none'])].join('\n');
  async function run() {
    box.innerHTML = skel(2); cp.disabled = true;
    try {
      const prev = await api('/health/last').catch(() => null); res = await api('/health/run', 'POST'); errs = (await api('/errors').catch(() => [])).filter((e) => !e.resolved);
      const bad = res.checks.filter((c) => c.status === 'fail').length, warn = res.checks.filter((c) => c.status === 'warn').length, tone = bad ? 'fail' : warn ? 'warn' : '';
      box.innerHTML = `<div class="card bigstat ${tone}" style="margin-bottom:14px"><span class="dot"></span><div style="flex:1;min-width:200px"><h3>${bad ? `${bad} problem${bad > 1 ? 's' : ''} found` : warn ? 'Working, with something to look at' : 'Everything is working'}</h3>
        <p class="muted">Checked just now. ${prev ? `Previous check ${timeAgo(prev.at)}: ${prev.ok ? 'no problems' : 'had problems'}.` : 'This is the first check on record.'} ${errs.length ? `<a href="#/errors">${errs.length} open error${errs.length > 1 ? 's' : ''}</a>.` : 'No open errors.'}</p></div></div>
        <div class="hcards">${res.checks.map((c) => `<div class="hc ${c.status}"><span class="st">${icon(ST[c.status][1], 16)} ${ST[c.status][0]}</span><b>${esc(c.name)}</b>${c.detail ? `<span>${esc(c.detail)}</span>` : ''}</div>`).join('')}</div>
        <p class="muted" style="margin-top:14px">Something wrong? Press <b>Copy report</b> and paste it to Claude, with a screenshot of what you see.</p>`;
      cp.disabled = false;
    } catch (x) { box.innerHTML = errorCard(x.message); box.querySelector('[data-retry]').onclick = run; }
  }
  cp.onclick = async () => toast((await copyText(report())) ? 'Report copied. Paste it into your chat.' : 'Could not copy. Select the cards and copy by hand.');
  el.querySelector('#run').onclick = (ev) => busy(ev.currentTarget, run, toast);
  run();
}
