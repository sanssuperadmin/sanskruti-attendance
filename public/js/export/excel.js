// Builds the formatted Excel workbook. PURE: no DOM, no network, ExcelJS is passed in, so the same code is tested in Node.
// Numbers always come from the server's report (Excel parity stays in ONE place); this file only lays them out. Totals/percentages are real formulas.
const NAVY = 'FF14153A', WHITE = 'FFFFFFFF', GREY = 'FFE9EAF0', SOFT = 'FFF6F7FB';
const CODE = { P: ['FFDCF8E8', 'FF0B8A3E'], L: ['FFFFE8CC', 'FFB85F00'], HD: ['FFFFF3BD', 'FF8A6D00'], BL: ['FFDCE7FF', 'FF1C47C4'], AA: ['FFFFDCDE', 'FFC0242A'] };
export const POLICY_COLS = [['L', 'Leaves'], ['BL', 'Blue Late'], ['HD', 'Half days'], ['AA', 'AA'], ['fwd', 'BL b/f'], ['blTotal', 'BL total'], ['blDed', 'BL ded.'], ['carry', 'BL c/f'], ['aaDed', 'AA ded.'], ['calActual', 'Working days (calendar)'], ['actual', 'ACTUAL DAYS'], ['clExcess', 'Leaves above CL'], ['sandwich', 'Sandwich flags'], ['dedDays', 'Deduction days']];
const SUMMED = new Set(['L', 'BL', 'HD', 'AA', 'blDed', 'aaDed', 'dedDays']);
const EVENT = { hired: 'Hired', confirmed: 'Confirmed', designation_change: 'Designation change', transfer: 'Transfer', notice_given: 'Notice given', left: 'Left', rejoined: 'Rejoined', warning: 'Warning', note: 'Note' };
const STATUS = { probation: 'Probation', active: 'Active', notice: 'On notice', left: 'Left' };
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (k) => `${MON[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
const short = (k) => `${MON[+k.slice(5, 7) - 1].slice(0, 3)} ${k.slice(2, 4)}`;
export const colName = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const dateOf = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(iso.slice(0, 10) + 'T00:00:00Z') : null);
const addMonthsISO = (d, n) => { const x = new Date(d + 'T00:00:00Z'), day = x.getUTCDate(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + n); x.setUTCDate(Math.min(day, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate())); return x.toISOString().slice(0, 10); };
const clean = (v) => (v == null ? '' : typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '') : v); // control characters make Excel ask to "repair" the file
const sheetName = (wb, want) => { let n = String(want).replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet', i = 2; while (wb.worksheets.some((w) => w.name.toLowerCase() === n.toLowerCase())) n = n.slice(0, 28) + ' ' + i++; return n; };
const fillOf = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = { style: 'thin', color: { argb: 'FFD5D8E4' } }, box = { top: thin, left: thin, bottom: thin, right: thin };
function header(row, from = 1, to = row.cellCount) { for (let c = from; c <= to; c++) { const x = row.getCell(c); x.fill = fillOf(NAVY); x.font = { bold: true, color: { argb: WHITE } }; x.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; x.border = box; } row.height = 32; }
function title(ws, text, sub, span) { ws.getCell('A1').value = text; ws.getCell('A1').font = { bold: true, size: 15, color: { argb: NAVY } }; ws.getRow(1).height = 24; if (sub) { ws.getCell('A2').value = sub; ws.getCell('A2').font = { italic: true, color: { argb: 'FF6A6E86' } }; } }
function printSetup(ws, landscape, titleRows, school) { ws.pageSetup = { paperSize: 9, orientation: landscape ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 }, ...(titleRows ? { printTitlesRow: titleRows } : {}) }; ws.headerFooter = { oddHeader: `&L&B${String(school).replace(/&/g, '&&')}&R&A`, oddFooter: '&LGenerated &D&RPage &P of &N' }; }
const hasData = (rows, ids) => ids.some((id) => rows && rows[id]);

export function buildWorkbook(ExcelJS, input, opts = {}) {
  const { data, master = null, marks = {}, school = 'Sanskruti', session = '', generatedBy = '', generatedAt = new Date(), logoPng = null } = input;
  const money = !!opts.rupees, wb = new ExcelJS.Workbook(), S = data.settings || {};
  wb.creator = generatedBy || school; wb.created = generatedAt; wb.title = `${school} staff attendance ${session}`.trim();
  const ids = new Set(data.staff.filter((s) => !opts.staffIds || opts.staffIds.has(s.id)).map((s) => s.id)), staff = data.staff.filter((s) => ids.has(s.id));
  const months = data.months.filter((m) => (!opts.months || opts.months.includes(m.key)) && hasData(data.rows[m.key], [...ids]));
  const holidays = new Set((data.holidays || []).map((h) => h.date));
  const full = (id) => (master?.staff || []).find((x) => x.id === id) || data.staff.find((x) => x.id === id);

  // ---- Cover
  const cv = wb.addWorksheet(sheetName(wb, 'Cover'), { views: [{ showGridLines: false }] });
  cv.columns = [{ width: 4 }, { width: 30 }, { width: 62 }];
  if (logoPng) { try { const id = wb.addImage({ base64: logoPng, extension: 'png' }); cv.addImage(id, { tl: { col: 1, row: 1 }, ext: { width: 84, height: 84 } }); } catch { /* logo is optional */ } }
  cv.getCell('B6').value = school; cv.getCell('B6').font = { bold: true, size: 22, color: { argb: NAVY } };
  cv.getCell('B7').value = 'Staff attendance, leave and deductions'; cv.getCell('B7').font = { size: 14, color: { argb: 'FF6A6E86' } };
  const info = [['Session', session || '–'], ['Months included', months.length ? `${monthName(months[0].key)} to ${monthName(months.at(-1).key)} (${months.length})` : 'none'], ['Teachers included', staff.length], ['Rupee figures', money ? 'Included' : 'Not included'], ['Prepared by', generatedBy || '–'], ['Prepared on', generatedAt.toISOString().slice(0, 10)]];
  info.forEach(([k, v], i) => { const r = 9 + i; cv.getCell(`B${r}`).value = k; cv.getCell(`B${r}`).font = { bold: true }; cv.getCell(`C${r}`).value = clean(v); cv.getCell(`C${r}`).alignment = { horizontal: 'left' }; });
  cv.getCell('B16').value = 'Sheets in this file'; cv.getCell('B16').font = { bold: true, color: { argb: NAVY } };
  const index = []; // filled as sheets are added
  cv.getCell('B15').value = 'Confidential: contains personal and payroll-related information. Share only with people who need it.'; cv.getCell('B15').font = { italic: true, size: 10, color: { argb: 'FF6A6E86' } };
  printSetup(cv, false, null, school);

  // ---- Staff Master
  {
    const ws = wb.addWorksheet(sheetName(wb, 'Staff Master'), { views: [{ state: 'frozen', xSplit: 3, ySplit: 3 }] }); index.push([ws.name, 'Profile, joining, probation, status and exit data']);
    const cols = [['SR', 5], ['Employee code', 13], ['Name', 28], ['Designation', 13], ['Wing', 12], ['Gender', 8], ['Date of birth', 13], ['Phone', 14], ['Email', 28], ['Joined', 13], ['Probation ends', 13], ['Confirmed on', 13], ['Status', 12], ['PF / UAN', 16], ['Notice given', 13], ['Last working day', 14], ['Left on', 13], ['Exit reason', 30]]; if (money) cols.push(['Monthly salary (Rs)', 16]);
    title(ws, `${school}: Staff master`, `${staff.length} teachers · prepared ${generatedAt.toISOString().slice(0, 10)}`, cols.length); ws.columns = cols.map(([, w]) => ({ width: w }));
    cols.forEach(([h], i) => (ws.getCell(3, i + 1).value = h)); header(ws.getRow(3), 1, cols.length);
    staff.forEach((s, i) => { const f = full(s.id), pe = f.doj ? addMonthsISO(f.doj, +S.probation_months || 3) : null;
      const vals = [i + 1, f.employee_code, f.name, f.designation, f.wing, f.gender, dateOf(f.dob), f.phone, f.email, dateOf(f.doj), dateOf(pe), dateOf(f.confirmation_date), STATUS[f.status] || f.status, f.pf_uan, dateOf(f.notice_date), dateOf(f.last_working_day), dateOf(f.exit_date), f.exit_reason]; if (money) vals.push(f.salary_monthly ?? null);
      const r = ws.addRow(vals.map(clean)); r.eachCell((c, n) => { c.border = box; if ([7, 10, 11, 12, 15, 16, 17].includes(n) && c.value instanceof Date) c.numFmt = 'dd-mmm-yyyy'; if (money && n === 19) c.numFmt = '#,##0'; }); });
    ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + Math.max(staff.length, 1), column: cols.length } }; printSetup(ws, true, '3:3', school);
  }

  // ---- One sheet per month
  for (const m of months) {
    const rows = data.rows[m.key] || {}, mk = marks[m.key] || {}, days = Array.from({ length: m.calendar_days }, (_, i) => `${m.key}-${String(i + 1).padStart(2, '0')}`), grid = Object.keys(mk).length > 0;
    const list = staff.filter((s) => rows[s.id]), policy = POLICY_COLS.filter(([k]) => true), nd = grid ? days.length : 0, first = 3 + nd; // first policy column index (1-based)
    const ws = wb.addWorksheet(sheetName(wb, short(m.key)), { views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }] }); index.push([ws.name, `${monthName(m.key)}: ${grid ? 'day-by-day marks and ' : ''}policy results`]);
    const labels = ['SR', 'Teacher', ...(grid ? days.map((d) => String(+d.slice(8))) : []), ...policy.map((p) => p[1]), ...(money ? ['Salary deduction (Rs)'] : []), 'Remarks'], total = labels.length;
    title(ws, `${school}: Attendance, ${monthName(m.key)}`, `School days ${m.school_days} · calendar days ${m.calendar_days}${m.closed ? ' · month CLOSED (figures frozen)' : ''}${grid ? '' : ' · monthly totals only (no day-by-day marks for this month)'}`, Math.min(total, 12));
    ws.getRow(3).values = []; labels.forEach((h, i) => (ws.getCell(4, i + 1).value = h));
    if (grid) days.forEach((d, i) => { const wd = new Date(d + 'T00:00:00Z').getUTCDay(); ws.getCell(3, 3 + i).value = 'SMTWTFS'[wd]; ws.getCell(3, 3 + i).alignment = { horizontal: 'center' }; ws.getCell(3, 3 + i).font = { size: 9, color: { argb: 'FF6A6E86' } }; });
    header(ws.getRow(4), 1, total); ws.getRow(4).height = 44;
    ws.getColumn(1).width = 5; ws.getColumn(2).width = 28; if (grid) for (let i = 0; i < nd; i++) ws.getColumn(3 + i).width = 3.6;
    policy.forEach(([k], i) => (ws.getColumn(first + i).width = ['calActual', 'clExcess', 'sandwich'].includes(k) ? 13 : 10)); if (money) ws.getColumn(first + policy.length).width = 15; ws.getColumn(total).width = 34;
    list.forEach((s, i) => {
      const r = rows[s.id], rn = 5 + i, row = ws.getRow(rn); row.getCell(1).value = i + 1; row.getCell(2).value = clean(s.name);
      if (grid) days.forEach((d, j) => { const c = row.getCell(3 + j), code = (mk[s.id] || {})[d]; if (code) { c.value = code; const [bg, fg] = CODE[code] || []; if (bg) { c.fill = fillOf(bg); c.font = { bold: true, color: { argb: fg }, size: 9 }; } } else if (new Date(d + 'T00:00:00Z').getUTCDay() === 0 || holidays.has(d)) c.fill = fillOf(GREY); c.alignment = { horizontal: 'center' }; });
      policy.forEach(([k], j) => { const c = row.getCell(first + j); c.value = r[k] ?? null; if (k === 'actual') c.font = { bold: true }; c.alignment = { horizontal: 'center' }; });
      if (money) { const c = row.getCell(first + policy.length); c.value = r.salaryDed == null ? null : Math.round(r.salaryDed); c.numFmt = '#,##0'; }
      row.getCell(total).value = clean(r.remarks || ''); for (let c = 1; c <= total; c++) row.getCell(c).border = box; row.getCell(2).font = { bold: false };
    });
    const last = 4 + Math.max(list.length, 1), tr = ws.getRow(last + 1); tr.getCell(2).value = 'TOTAL'; tr.getCell(2).font = { bold: true };
    policy.forEach(([k], j) => { if (!SUMMED.has(k) || !list.length) return; const col = colName(first + j), v = list.reduce((a, s) => a + (+rows[s.id][k] || 0), 0); tr.getCell(first + j).value = { formula: `SUM(${col}5:${col}${last})`, result: v }; });
    if (money && list.length) { const col = colName(first + policy.length); tr.getCell(first + policy.length).value = { formula: `SUM(${col}5:${col}${last})`, result: list.reduce((a, s) => a + Math.round(rows[s.id].salaryDed || 0), 0) }; tr.getCell(first + policy.length).numFmt = '#,##0'; }
    for (let c = 1; c <= total; c++) { const x = tr.getCell(c); x.fill = fillOf(SOFT); x.font = { bold: true }; x.border = box; x.alignment = { horizontal: c <= 2 ? 'left' : 'center' }; }
    if (grid && list.length) { const ref = `C5:${colName(2 + nd)}${last}`; ws.addConditionalFormatting({ ref, rules: Object.entries(CODE).map(([code, [bg, fg]], i) => ({ type: 'cellIs', operator: 'equal', formulae: [`"${code}"`], priority: i + 1, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: bg } }, font: { color: { argb: fg }, bold: true } } })) }); }
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: total } }; printSetup(ws, true, '1:4', school);
  }

  // ---- Year Summary
  if (months.length) {
    const ws = wb.addWorksheet(sheetName(wb, 'Year Summary'), { views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }] }); index.push([ws.name, 'Actual days per month, totals and attendance %']);
    const mc = 3, tot = mc + months.length, poss = tot + 1, pct = tot + 2, lv = tot + 3, bl = tot + 4, dd = tot + 5, width = dd;
    title(ws, `${school}: Year summary ${session}`.trim(), 'Attendance % = actual days ÷ school days of the months the teacher has records for', Math.min(width, 10));
    ws.getCell(3, 2).value = 'School days'; ws.getCell(3, 2).font = { bold: true }; months.forEach((m, i) => { ws.getCell(3, mc + i).value = m.school_days; ws.getCell(3, mc + i).alignment = { horizontal: 'center' }; ws.getCell(3, mc + i).font = { bold: true, color: { argb: 'FF6A6E86' } }; });
    const heads = ['Teacher', 'Designation', ...months.map((m) => short(m.key)), 'Total actual days', 'School days (recorded)', 'Attendance %', 'Leaves', 'Blue Late', 'Deduction days']; heads.forEach((h, i) => (ws.getCell(4, i + 1).value = h)); header(ws.getRow(4), 1, width);
    ws.getColumn(1).width = 28; ws.getColumn(2).width = 13; months.forEach((_, i) => (ws.getColumn(mc + i).width = 9)); [tot, poss, pct, lv, bl, dd].forEach((c) => (ws.getColumn(c).width = 13));
    staff.forEach((s, i) => { const rn = 5 + i, row = ws.getRow(rn); row.getCell(1).value = clean(s.name); row.getCell(2).value = clean(s.designation || '');
      let t = 0, p = 0, L = 0, B = 0, D = 0; months.forEach((m, j) => { const r = data.rows[m.key]?.[s.id]; if (r) { row.getCell(mc + j).value = r.actual; t += r.actual; p += m.school_days; L += +r.L || 0; B += +r.BL || 0; D += +r.dedDays || 0; } row.getCell(mc + j).alignment = { horizontal: 'center' }; });
      row.getCell(tot).value = { formula: `SUM(${colName(mc)}${rn}:${colName(tot - 1)}${rn})`, result: t }; row.getCell(tot).font = { bold: true };
      row.getCell(poss).value = p; row.getCell(pct).value = { formula: `IF(${colName(poss)}${rn}=0,"",${colName(tot)}${rn}/${colName(poss)}${rn})`, result: p ? t / p : '' }; row.getCell(pct).numFmt = '0.0%'; row.getCell(lv).value = L; row.getCell(bl).value = B; row.getCell(dd).value = D;
      for (let c = 1; c <= width; c++) { row.getCell(c).border = box; if (c > 2) row.getCell(c).alignment = { horizontal: 'center' }; } });
    const e = 4 + Math.max(staff.length, 1); if (staff.length) ws.addConditionalFormatting({ ref: `${colName(pct)}5:${colName(pct)}${e}`, rules: [{ type: 'cellIs', operator: 'lessThan', formulae: ['0.8'], priority: 1, style: { font: { color: { argb: 'FFC0242A' }, bold: true } } }] });
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: e, column: width } }; printSetup(ws, true, '3:4', school);
  }

  // ---- Leave Register
  if (master?.leaves) {
    const ws = wb.addWorksheet(sheetName(wb, 'Leave Register'), { views: [{ state: 'frozen', ySplit: 3 }] }); index.push([ws.name, 'All leave applications and decisions']);
    const cols = [['No.', 7], ['Teacher', 28], ['Type', 8], ['From', 13], ['To', 13], ['Half day', 9], ['Reason', 34], ['Status', 12], ['Applied by', 14], ['Decided by', 14], ['Decision note', 30]];
    title(ws, `${school}: Leave register`, '', cols.length); ws.columns = cols.map(([, w]) => ({ width: w })); cols.forEach(([h], i) => (ws.getCell(3, i + 1).value = h)); header(ws.getRow(3), 1, cols.length);
    const rows = master.leaves.filter((l) => ids.has(l.staff_id)); rows.forEach((l) => { const r = ws.addRow([l.id, clean(l.staff_name), l.type, dateOf(l.from_date), dateOf(l.to_date), l.half_day ? 'Yes' : '', clean(l.reason), l.status, clean(l.applied_by), clean(l.decided_by), clean(l.decision_note)]); r.eachCell((c, n) => { c.border = box; if (n === 4 || n === 5) c.numFmt = 'dd-mmm-yyyy'; }); });
    ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + Math.max(rows.length, 1), column: cols.length } }; printSetup(ws, true, '3:3', school);
  }

  // ---- Deductions
  if (months.length) {
    const ws = wb.addWorksheet(sheetName(wb, 'Deductions'), { views: [{ state: 'frozen', xSplit: 2, ySplit: 3 }] }); index.push([ws.name, money ? 'Deduction days and rupees (including penalties)' : 'Deduction days per month']);
    const dm = 3, dt = dm + months.length, rm = dt + 1, rt = rm + months.length, pn = rt + 1, sal = pn + 1, width = money ? sal : dt;
    title(ws, `${school}: Deductions ${session}`.trim(), money ? 'Days = leaves + half days + Blue Late + AA + sandwich. Rupees include uniform/other penalties.' : 'Days = leaves + half days + Blue Late + AA + sandwich.', Math.min(width, 10));
    const heads = ['Teacher', 'Designation', ...months.map((m) => `Days ${short(m.key)}`), 'Total days', ...(money ? [...months.map((m) => `Rs ${short(m.key)}`), 'Total Rs', 'of which penalties Rs', 'Monthly salary Rs'] : [])]; heads.forEach((h, i) => (ws.getCell(3, i + 1).value = h)); header(ws.getRow(3), 1, width);
    ws.getColumn(1).width = 28; ws.getColumn(2).width = 13; for (let c = 3; c <= width; c++) ws.getColumn(c).width = 11;
    staff.forEach((s, i) => { const rn = 4 + i, row = ws.getRow(rn); row.getCell(1).value = clean(s.name); row.getCell(2).value = clean(s.designation || ''); let td = 0, tr = 0, tp = 0;
      months.forEach((m, j) => { const r = data.rows[m.key]?.[s.id]; if (r) { row.getCell(dm + j).value = r.dedDays; td += +r.dedDays || 0; if (money) { const v = r.salaryDed == null ? null : Math.round(r.salaryDed); row.getCell(rm + j).value = v; tr += v || 0; tp += +r.penalty || 0; row.getCell(rm + j).numFmt = '#,##0'; } } });
      row.getCell(dt).value = { formula: `SUM(${colName(dm)}${rn}:${colName(dt - 1)}${rn})`, result: td }; row.getCell(dt).font = { bold: true };
      if (money) { row.getCell(rt).value = { formula: `SUM(${colName(rm)}${rn}:${colName(rt - 1)}${rn})`, result: tr }; row.getCell(rt).numFmt = '#,##0'; row.getCell(rt).font = { bold: true }; row.getCell(pn).value = tp; row.getCell(pn).numFmt = '#,##0'; row.getCell(sal).value = full(s.id)?.salary_monthly ?? null; row.getCell(sal).numFmt = '#,##0'; }
      for (let c = 1; c <= width; c++) { row.getCell(c).border = box; if (c > 2) row.getCell(c).alignment = { horizontal: 'center' }; } });
    ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + Math.max(staff.length, 1), column: width } }; printSetup(ws, true, '3:3', school);
  }

  // ---- Track Record
  if (master?.events) {
    const ws = wb.addWorksheet(sheetName(wb, 'Track Record'), { views: [{ state: 'frozen', ySplit: 2 }] }); index.push([ws.name, 'Each teacher\'s history from hiring to leaving']);
    ws.columns = [{ width: 14 }, { width: 22 }, { width: 70 }, { width: 16 }]; title(ws, `${school}: Track record`, '', 4);
    staff.forEach((s) => { const f = full(s.id), ev = (master.events || []).filter((e) => e.staff_id === s.id); const r = ws.addRow([`${clean(f.name)}  ·  ${clean(f.designation || '')}  ·  joined ${f.doj || '–'}  ·  ${STATUS[f.status] || f.status || ''}`]); ws.mergeCells(r.number, 1, r.number, 4); r.height = 22; r.getCell(1).fill = fillOf(NAVY); r.getCell(1).font = { bold: true, color: { argb: WHITE } };
      const h = ws.addRow(['Date', 'Event', 'Detail', 'Recorded by']); h.eachCell((c) => { c.font = { bold: true }; c.fill = fillOf(SOFT); c.border = box; });
      if (!ev.length) { const e = ws.addRow(['', 'No events recorded']); e.getCell(2).font = { italic: true, color: { argb: 'FF6A6E86' } }; }
      ev.forEach((e) => { const x = ws.addRow([dateOf(e.date), EVENT[e.type] || e.type, clean(e.detail || ''), clean(e.by_user || '')]); x.getCell(1).numFmt = 'dd-mmm-yyyy'; x.eachCell((c) => (c.border = box)); x.getCell(3).alignment = { wrapText: true, vertical: 'top' }; });
      ws.addRow([]); });
    printSetup(ws, false, '1:2', school);
  }

  index.forEach(([n, d], i) => { const r = 17 + i; cv.getCell(`B${r}`).value = { text: n, hyperlink: `#'${n.replace(/'/g, "''")}'!A1` }; cv.getCell(`B${r}`).font = { color: { argb: 'FF3B6FF5' }, underline: true }; cv.getCell(`C${r}`).value = d; });
  return wb;
}
