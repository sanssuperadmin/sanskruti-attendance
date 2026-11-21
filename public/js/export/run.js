// Browser side of the Excel export: loads ExcelJS (pinned CDN, optional), gathers the data, builds and downloads the file.
import { api } from '../api.js';
import { buildWorkbook } from './excel.js';
export const EXCELJS_URL = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
let loading = null;
export function loadExcelJS() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  return (loading ||= new Promise((res, rej) => {
    const s = document.createElement('script'), t = setTimeout(() => { loading = null; rej(new Error('The Excel library took too long to load.')); }, 25000);
    s.src = EXCELJS_URL; s.async = true; s.referrerPolicy = 'no-referrer';
    s.onload = () => { clearTimeout(t); window.ExcelJS ? res(window.ExcelJS) : (loading = null, rej(new Error('The Excel library did not start.'))); };
    s.onerror = () => { clearTimeout(t); loading = null; rej(new Error('The Excel library could not be loaded. Your network or browser may be blocking it.')); };
    document.head.append(s);
  }));
}
// The school logo as a PNG (ExcelJS cannot use SVG). Returns null if anything fails: the logo is optional.
async function logoPng() { try { const svg = await (await fetch('/assets/logo.svg')).text(), img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = url; });
  const c = document.createElement('canvas'); c.width = c.height = 168; c.getContext('2d').drawImage(img, 0, 0, 168, 168); URL.revokeObjectURL(url); return c.toDataURL('image/png').split(',')[1]; } catch { return null; } }
const sessionLabel = (months) => { if (!months.length) return ''; const of = (k) => (+k.slice(5, 7) >= 4 ? +k.slice(0, 4) : +k.slice(0, 4) - 1), a = of(months[0]), b = of(months.at(-1)), l = (y) => `${y}-${String(y + 1).slice(2)}`; return a === b ? l(a) : `${l(a)} to ${l(b)}`; };
// opts: { months:[keys], staffIds:Set|null, rupees:boolean }
export async function exportExcel(ctx, opts, user, progress = () => {}) {
  progress('Loading the Excel library…'); const ExcelJS = await loadExcelJS(), data = ctx.data;
  progress('Collecting records…'); let master = null; try { master = await api('/export/data'); } catch { /* sheets that need it are skipped */ }
  const marks = {}; let missing = false;
  for (const m of data.months.filter((x) => !opts.months || opts.months.includes(x.key))) { progress(`Reading ${m.key}…`); try { marks[m.key] = await api('/attendance?month=' + m.key); } catch { missing = true; } }
  progress('Building the workbook…'); const logo = await logoPng(), sel = data.months.filter((m) => !opts.months || opts.months.includes(m.key)).map((m) => m.key);
  const wb = buildWorkbook(ExcelJS, { data, master, marks, school: data.settings?.school_name || 'Sanskruti', session: sessionLabel(sel), generatedBy: user.name, generatedAt: new Date(), logoPng: logo }, { ...opts, rupees: !!opts.rupees });
  const buf = await wb.xlsx.writeBuffer(), name = `sanskruti-attendance-${new Date().toISOString().slice(0, 10)}.xlsx`, a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return { name, size: buf.byteLength, partial: missing || !master };
}
