// Shared loaders so every route sees the same data the same way.
import { computeYear, settingsObject } from './policy.js';
const all = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).all().then((x) => x.results);
export const loadSettings = async (env) => settingsObject(await all(env, 'SELECT key,value FROM settings'));
export const loadHolidays = async (env) => new Set((await all(env, 'SELECT date FROM holidays')).map((h) => h.date));
export async function monthState(env, date) { return (await env.DB.prepare('SELECT * FROM months WHERE key=?').bind(date.slice(0, 7)).first()) || {}; }
export async function loadYear(env, { ignoreFrozen = [] } = {}) {
  const [settings, months, staff, hol, att, man, snaps, pens] = await Promise.all([all(env, 'SELECT key,value FROM settings'), all(env, 'SELECT * FROM months ORDER BY key'),
    all(env, 'SELECT * FROM staff ORDER BY id'), all(env, 'SELECT date,occasion FROM holidays ORDER BY date'), all(env, 'SELECT staff_id,date,code FROM attendance'),
    all(env, 'SELECT * FROM monthly_manual'), all(env, 'SELECT month,snapshot_json FROM month_snapshots'), all(env, 'SELECT staff_id,date,amount FROM penalties WHERE cancelled=0')]);
  const S = settingsObject(settings), marks = {}, manual = {}, frozen = {}, penalties = {};
  att.forEach((a) => ((marks[a.staff_id] ||= {})[a.date] = a.code)); man.forEach((m) => (manual[`${m.staff_id}|${m.month}`] = m));
  snaps.forEach((s) => { if (!ignoreFrozen.includes(s.month)) frozen[s.month] = JSON.parse(s.snapshot_json); });
  pens.forEach((p) => { const k = `${p.staff_id}|${p.date.slice(0, 7)}`; penalties[k] = (penalties[k] || 0) + p.amount; });
  const calc = computeYear({ months, staff, marks, manual, holidays: new Set(hol.map((h) => h.date)), S, frozen, penalties });
  return { S, months, staff, holidays: hol, calc };
}
