// Builds the downloads in the browser. Nothing is uploaded or stored.
import { volumeRows, dimRows, sumRows } from '@/components/steps/Recon';
import type { CompareResult, TestCase } from '../engine/types.ts';
export type Pack = { cr: string; title: string; user: string; result: CompareResult; tests: TestCase[]; fileA: string; fileB: string; hld?: { name: string; text: string } | null };
const fmt = (n: number) => n.toLocaleString('en-IN');
const stamp = () => new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kolkata' });
const label = { e: 'As expected', u: 'Not as expected', n: 'Not covered by a test case' } as const;
function save(blob: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const base = (p: Pack) => `${p.cr || 'UAT'}_results`;
export function summaryLines(p: Pack) {
  const r = p.result; const pass = r.tc.filter((t) => t.pass).length;
  return [
    ['Change', `${p.cr} ${p.title}`.trim()], ['Prepared', stamp() + ' IST' + (p.user ? ' · ' + p.user : '')],
    ['Decision', r.verdict === 'fit' ? 'Fit for go-live' : 'Not fit for go-live'], ['Test cases passed', `${pass} of ${r.tc.length}`],
    ['BAU file (A)', `${p.fileA} · ${fmt(r.recordsA)} records`], ['Post-change file (B)', `${p.fileB} · ${fmt(r.recordsB)} records`],
    ['Accounts in both', fmt(r.both)], ['A − B (only in BAU)', fmt(r.aMinusB.length)], ['B − A (only in post-change)', fmt(r.bMinusA.length)],
    ['Values changed', fmt(r.valuesChanged)], ['As expected', fmt(r.counts.e)], ['Not as expected', fmt(r.counts.u)], ['Not covered by a test case', fmt(r.counts.n)],
    ['Accounts not as expected', fmt(r.accountsNotAsExpected)],
  ];
}
const tcRows = (p: Pack) => p.tests.filter((t) => t.approved !== false).map((t) => { const x = p.result.tc.find((y) => y.id === t.id); return [t.id, t.scenario, t.field, t.applies_when, t.accepted_values, x ? fmt(x.checked) : '', x ? fmt(x.failed) : '', x?.pass ? 'Pass' : 'Fail', x ? x.failing.slice(0, 20).join(' ') : '']; });
const TC_HEAD = ['Test case', 'Scenario', 'Field', 'Applies when', 'Accepted values', 'Checked', 'Failed', 'Result', 'Failing accounts (first 20)'];
const CH_HEAD = ['Account', 'Field', 'BAU value (A)', 'Post-change value (B)', 'Test case', 'Result', 'Why'];
const chRows = (p: Pack, onlyBad = false) => p.result.changes.filter((c) => !onlyBad || c[5] !== 'e').map((c) => [c[0], c[1], c[2], c[3], c[4], label[c[5]], c[6]]);

export function exportCsv(p: Pack) {
  const esc = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = [CH_HEAD.join(',')];
  for (const r of chRows(p)) lines.push(r.map(esc).join(','));
  for (const a of p.result.aMinusB) lines.push([a, '(whole account)', 'present', 'missing', '', 'Only in BAU (A − B)', ''].map(esc).join(','));
  for (const b of p.result.bMinusA) lines.push([b, '(whole account)', 'missing', 'present', '', 'Only in post-change (B − A)', ''].map(esc).join(','));
  save(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv' }), `${p.cr || 'UAT'}_UAT_detailed_results.csv`);
}

// ---------- The review pack: one shared structure for Excel, PDF and Word ----------
const BRAND = 'EA580C', INK = '111B21', MUTED = '64748B', SOFT = 'FFF7ED', LINE = 'FED7AA';
const GOOD = 'DCFCE7', GOOD_INK = '166534', BAD = 'FFE4E6', BAD_INK = '9F1239', GREY = 'F1F5F9';
const nowIST = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
const dmy = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
function addWorkingDays(d: Date, n: number) { const x = new Date(d); while (n > 0) { x.setDate(x.getDate() + 1); if (x.getDay() % 6) n--; } return x; }
export const TABS: [string, string][] = [
  ['Index', 'This page: what is in the pack and how to read it.'],
  ['HLD', 'The High-Level Design the test cases were written from.'],
  ['Test cases', 'Every approved test case, how many accounts it checked, and whether it passed.'],
  ['Summary', 'The go-live verdict and the key numbers at a glance.'],
  ['Reconciliation', 'Pre vs post: total accounts, A − B, B − A, accounts by status and product, and balance totals.'],
  ['Detailed', 'Every changed or failing value: account, field, before, after, test case and why.'],
  ['Governance', 'Who prepared it, who reviews and approves, by when, and the sign-off checklist.'],
];
export const basis = (p: Pack) => `Based only on the HLD (${p.hld?.name || 'test cases entered by the analyst'}), the pre-change file (${p.fileA}) and the post-change file (${p.fileB}), checked against the 2007 specification layout. No other data was used.`;
export function governance(p: Pack) {
  const r = p.result; const today = nowIST(); const due = addWorkingDays(today, 5);
  const approved = p.tests.filter((t) => t.approved !== false).length; const failed = r.tc.filter((t) => !t.pass).length;
  const details: [string, string][] = [
    ['Change', `${p.cr} ${p.title}`.trim() || 'Not given'], ['Prepared by', p.user || 'Not given'], ['Prepared on', stamp() + ' IST'],
    ['Prepared with', 'BA Tester Assist (files read in the browser only, never stored)'], ['Basis of analysis', basis(p)],
    ['Reviewer (business)', ''], ['Approver (go-live)', ''], ['Approval due by', dmy(due) + ' (5 working days)'],
    ['Current status', 'Draft: awaiting business review'], ['Decision', 'Approve / Approve with conditions / Reject'], ['Sign-off date', ''],
  ];
  const s = (cond: boolean) => (cond ? 'Pending' : 'Not needed');
  const checklist: [string, string, string, string][] = [
    ['HLD received and read', p.hld?.name || 'Test cases entered by hand', 'Done', 'BA'],
    ['Test cases drafted and approved', `${approved} approved`, 'Done', 'BA'],
    ['Pre-change (BAU) file passed the format check', `${p.fileA} · ${fmt(r.recordsA)} records`, 'Done', 'BA'],
    ['Post-change file passed the format check', `${p.fileB} · ${fmt(r.recordsB)} records`, 'Done', 'BA'],
    ['Volume reconciliation agrees (both + A − B = pre, both + B − A = post)', `${fmt(r.recordsA)} pre · ${fmt(r.recordsB)} post`, r.both + r.aMinusB.length === r.recordsA && r.both + r.bMinusA.length === r.recordsB ? 'Done' : 'Pending', 'BA'],
    ['All approved test cases executed', `${r.tc.length} of ${r.tc.length}`, 'Done', 'BA'],
    ['Failed test cases investigated and defects raised', failed ? `${failed} failed` : 'None failed', s(failed > 0), 'BA / Development'],
    ['Accounts only in one file (A − B, B − A) explained', `${fmt(r.aMinusB.length)} / ${fmt(r.bMinusA.length)}`, s(r.aMinusB.length + r.bMinusA.length > 0), 'BA'],
    ['Changes not covered by any test case reviewed', fmt(r.counts.n), s(r.counts.n > 0), 'BA'],
    ['Pack shared with the business for review', 'This workbook', 'Pending', 'BA'],
    ['Business review completed', '', 'Pending', 'Business reviewer'],
    ['Go-live approval given', '', 'Pending', 'Approver'],
  ];
  return { details, checklist, due };
}
export function reconBlocks(p: Pack): { title: string; rows: string[][] }[] {
  const r = p.result; const out = [{ title: 'Volume reconciliation', rows: volumeRows(r) as string[][] }];
  if (r.recon?.sums.length) out.push({ title: 'Balance totals', rows: sumRows(r) });
  for (const d of r.recon?.dims || []) out.push({ title: `${d.label} (${d.field})`, rows: dimRows(d.rows) });
  return out;
}
const RECON_HEAD = ['', 'Pre-change (A)', 'Post-change (B)', 'Difference'];
const fieldCounts = (p: Pack) => Object.entries(p.result.changes.reduce((m, c) => ((m[c[1]] = (m[c[1]] || 0) + 1), m), {} as Record<string, number>)).sort((a, b) => b[1] - a[1]);
const hldLines = (p: Pack) => (p.hld?.text || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).flatMap((x) => (x.length > 30000 ? x.match(/[\s\S]{1,30000}/g)! : [x]));
// only real section headings ("1. Purpose", "3.2 Business rules") are styled as headings
const isHeading = (x: string) => x.length < 80 && /^\d+(\.\d+)*\.?\s+[A-Z(]/.test(x) && !/[.;,]$/.test(x);

const col4 = (d: string) => d !== '' && d !== '0' && d !== '0.00';
export async function exportXlsx(p: Pack) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook(); wb.creator = p.user || 'BA Tester Assist'; wb.created = new Date(); wb.title = `${p.cr} UAT review pack`;
  const r = p.result; const fit = r.verdict === 'fit'; const pass = r.tc.filter((t) => t.pass).length;
  const font = (o: Record<string, unknown> = {}) => ({ name: 'Calibri', size: 11, color: { argb: 'FF' + INK }, ...o });
  const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF' + hex } });
  const cfill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, bgColor: { argb: 'FF' + hex } });
  const thin = { style: 'thin' as const, color: { argb: 'FF' + LINE } }; const box = { top: thin, bottom: thin, left: thin, right: thin };
  const sheet = (name: string, widths: number[], landscape = true) => {
    const ws = wb.addWorksheet(name, { properties: { tabColor: { argb: 'FF' + BRAND } }, views: [{ showGridLines: false }],
      pageSetup: { orientation: landscape ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9, margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 } },
      headerFooter: { oddFooter: `&L&8${p.cr} UAT review pack&C&8Page &P of &N&R&8BA Tester Assist · files never stored` } });
    ws.columns = widths.map((width) => ({ width }));
    return ws;
  };
  const title = (ws: any, text: string, sub: string, span: number) => {
    ws.mergeCells(1, 1, 1, span); const a = ws.getCell(1, 1); a.value = text; a.font = font({ size: 18, bold: true, color: { argb: 'FFFFFFFF' } }); a.fill = fill(BRAND); a.alignment = { vertical: 'middle', indent: 1 }; ws.getRow(1).height = 34;
    ws.mergeCells(2, 1, 2, span); const b = ws.getCell(2, 1); b.value = sub; b.font = font({ size: 10, italic: true, color: { argb: 'FF' + MUTED } }); b.alignment = { indent: 1 }; ws.getRow(2).height = 20;
  };
  const head = (ws: any, row: number, labels: string[]) => { const rr = ws.getRow(row); labels.forEach((l, i) => { const c = rr.getCell(i + 1); c.value = l; c.font = font({ bold: true, color: { argb: 'FFFFFFFF' } }); c.fill = fill(INK); c.alignment = { vertical: 'middle', wrapText: true }; c.border = box; }); rr.height = 22; };
  const back = (ws: any, row: number, span: number) => { ws.mergeCells(row, 1, row, span); const c = ws.getCell(row, 1); c.value = { text: '← Back to Index', hyperlink: "#'Index'!A1" }; c.font = font({ size: 9, color: { argb: 'FF' + BRAND }, underline: true }); };
  const sub = `${`${p.cr} ${p.title}`.trim()} · prepared ${stamp()} IST${p.user ? ' by ' + p.user : ''}`;

  // 1. Index
  const ix = sheet('Index', [4, 28, 80], false); title(ix, 'UAT review pack', sub, 3);
  ix.mergeCells(4, 1, 4, 3); const v = ix.getCell(4, 1); v.value = `Go-live verdict: ${fit ? 'FIT for go-live' : 'NOT fit for go-live yet'}   ·   ${pass} of ${r.tc.length} test cases pass   ·   ${fmt(r.accountsNotAsExpected)} accounts not as expected`;
  v.font = font({ size: 13, bold: true, color: { argb: 'FF' + (fit ? GOOD_INK : BAD_INK) } }); v.fill = fill(fit ? GOOD : BAD); v.alignment = { vertical: 'middle', indent: 1 }; ix.getRow(4).height = 30;
  head(ix, 6, ['#', 'Tab', 'What it shows']);
  TABS.forEach(([t, d], i) => { const rr = ix.getRow(7 + i); rr.values = [i + 1, { text: t, hyperlink: `#'${t}'!A1` }, d]; rr.getCell(2).font = font({ bold: true, color: { argb: 'FF' + BRAND }, underline: true }); rr.eachCell((c: any) => { c.border = box; c.alignment = { vertical: 'middle', wrapText: true }; }); rr.height = 22; });
  const n0 = 7 + TABS.length + 1;
  ix.mergeCells(n0, 1, n0, 3); ix.getCell(n0, 1).value = 'How to read this pack: start with the Summary for the answer, use Detailed to see each difference and why, then complete the Governance tab for sign-off.'; ix.getCell(n0, 1).font = font({ size: 10, color: { argb: 'FF' + MUTED } }); ix.getCell(n0, 1).alignment = { wrapText: true }; ix.getRow(n0).height = 32;
  ix.mergeCells(n0 + 2, 1, n0 + 2, 3); ix.getCell(n0 + 2, 1).value = basis(p); ix.getCell(n0 + 2, 1).font = font({ size: 10, bold: true, color: { argb: 'FF' + INK } }); ix.getCell(n0 + 2, 1).alignment = { wrapText: true }; ix.getRow(n0 + 2).height = 30;
  ix.mergeCells(n0 + 1, 1, n0 + 1, 3); ix.getCell(n0 + 1, 1).value = 'Data handling: the files were read only in the analyst\'s browser. Nothing was uploaded to or stored by BA Tester Assist.'; ix.getCell(n0 + 1, 1).font = font({ size: 10, color: { argb: 'FF' + MUTED } });

  // 2. HLD
  const hd = sheet('HLD', [110], false); title(hd, 'High-Level Design', `${p.hld?.name || 'No HLD uploaded: test cases were entered by hand'} · ${`${p.cr} ${p.title}`.trim()}`, 1); back(hd, 3, 1);
  const lines = hldLines(p); (lines.length ? lines : ['The HLD text is not available for this run.']).forEach((x, i) => { const c = hd.getCell(5 + i, 1); c.value = x; c.alignment = { wrapText: true, vertical: 'top' }; c.font = isHeading(x) ? font({ bold: true, size: 12, color: { argb: 'FF' + BRAND } }) : font(); });

  // 3. Test cases
  const tcs = sheet('Test cases', [11, 42, 22, 40, 34, 11, 10, 11, 44]); title(tcs, 'Test cases and results', sub, 9); back(tcs, 3, 9);
  head(tcs, 5, ['Test case', 'Scenario', 'Field', 'Applies when', 'Accepted values', 'Checked', 'Failed', 'Result', 'Failing accounts (first 20)']);
  tcRows(p).forEach((row, i) => { const rr = tcs.getRow(6 + i); const x = r.tc.find((y) => y.id === row[0]); rr.values = [row[0], row[1], row[2], row[3], row[4], x?.checked ?? '', x?.failed ?? '', row[7], row[8]];
    rr.eachCell({ includeEmpty: true }, (c: any, col: number) => { if (col > 9) return; c.border = box; c.alignment = { vertical: 'top', wrapText: true }; c.font = font({ size: 10 }); if (i % 2) c.fill = fill(SOFT); });
    rr.getCell(6).numFmt = '#,##0'; rr.getCell(7).numFmt = '#,##0'; const res = rr.getCell(8); res.font = font({ size: 10, bold: true, color: { argb: 'FF' + (row[7] === 'Pass' ? GOOD_INK : BAD_INK) } }); res.fill = fill(row[7] === 'Pass' ? GOOD : BAD); res.alignment = { horizontal: 'center', vertical: 'top' }; rr.getCell(9).font = font({ size: 9, name: 'Consolas' }); });
  tcs.views = [{ state: 'frozen', ySplit: 5, showGridLines: false }]; tcs.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + tcRows(p).length, column: 9 } };

  // 4. Summary
  const sm = sheet('Summary', [34, 36, 4, 30, 14], false); title(sm, 'Summary', sub, 5); back(sm, 3, 5);
  sm.mergeCells(5, 1, 5, 5); const vv = sm.getCell(5, 1); vv.value = fit ? '✔  Fit for go-live' : '✖  Not fit for go-live yet'; vv.font = font({ size: 16, bold: true, color: { argb: 'FF' + (fit ? GOOD_INK : BAD_INK) } }); vv.fill = fill(fit ? GOOD : BAD); vv.alignment = { vertical: 'middle', indent: 1 }; sm.getRow(5).height = 34;
  sm.mergeCells(6, 1, 6, 5); sm.getCell(6, 1).value = `${pass} of ${r.tc.length} test cases pass · ${fmt(r.accountsNotAsExpected)} accounts are not as expected.`; sm.getCell(6, 1).font = font({ color: { argb: 'FF' + MUTED } });
  head(sm, 8, ['Measure', 'Value']);
  const kpis: [string, number | string, string?][] = [['Pre-change (BAU) file', p.fileA], ['Post-change file', p.fileB], ['Records in BAU file (A)', r.recordsA], ['Records in post-change file (B)', r.recordsB], ['Accounts in both files', r.both],
    ['Only in BAU file (A − B)', r.aMinusB.length, r.aMinusB.length ? BAD : ''], ['Only in post-change file (B − A)', r.bMinusA.length, r.bMinusA.length ? BAD : ''], ['Values changed', r.valuesChanged], ['As expected', r.counts.e, GOOD], ['Not as expected', r.counts.u, r.counts.u ? BAD : GOOD], ['Not covered by a test case', r.counts.n, r.counts.n ? 'FEF3C7' : ''], ['Test cases passed', `${pass} of ${r.tc.length}`, pass === r.tc.length ? GOOD : BAD]];
  kpis.forEach(([k, val, col], i) => { const rr = sm.getRow(9 + i); rr.values = [k, val]; rr.getCell(1).font = font({ bold: true }); rr.getCell(2).numFmt = '#,##0'; [1, 2].forEach((c) => { rr.getCell(c).border = box; if (col) rr.getCell(c).fill = fill(col); }); rr.getCell(2).alignment = { horizontal: typeof val === 'number' ? 'right' : 'left' }; });
  head(sm, 8, ['Measure', 'Value']); const fr = 8; const fc = fieldCounts(p).slice(0, 15);
  sm.getCell(fr, 4).value = 'Where the values changed'; sm.getCell(fr, 4).font = font({ bold: true, color: { argb: 'FFFFFFFF' } }); sm.getCell(fr, 4).fill = fill(INK); sm.getCell(fr, 5).value = 'Values'; sm.getCell(fr, 5).font = font({ bold: true, color: { argb: 'FFFFFFFF' } }); sm.getCell(fr, 5).fill = fill(INK);
  fc.forEach(([f, n], i) => { sm.getCell(fr + 1 + i, 4).value = f; sm.getCell(fr + 1 + i, 4).font = font({ name: 'Consolas', size: 10 }); sm.getCell(fr + 1 + i, 5).value = n; sm.getCell(fr + 1 + i, 5).numFmt = '#,##0'; [4, 5].forEach((c) => (sm.getCell(fr + 1 + i, c).border = box)); });

  // 5. Reconciliation
  const rc = sheet('Reconciliation', [44, 20, 20, 16], false); title(rc, 'Reconciliation', sub + ' · pre-change vs post-change', 4); back(rc, 3, 4);
  let rn = 5;
  for (const blk of reconBlocks(p)) {
    rc.mergeCells(rn, 1, rn, 4); const tcell = rc.getCell(rn, 1); tcell.value = blk.title; tcell.font = font({ bold: true, size: 13, color: { argb: 'FF' + BRAND } }); rn++;
    head(rc, rn, RECON_HEAD); rn++;
    blk.rows.forEach((row, i) => { const rr = rc.getRow(rn); rr.values = row; rr.eachCell({ includeEmpty: true }, (c: any, col: number) => { if (col > 4) return; c.border = box; c.font = font({ size: 10, bold: col === 1 }); c.alignment = { horizontal: col === 1 ? 'left' : 'right' }; if (i % 2) c.fill = fill(SOFT); });
      const d = String(row[3] || ''); if (col4(d)) { rr.getCell(4).font = font({ size: 10, bold: true, color: { argb: 'FF' + BAD_INK } }); }
      [2, 3].forEach((c) => { const v = String(row[c - 1]); if (v.startsWith('✓')) { rr.getCell(c).fill = fill(GOOD); rr.getCell(c).font = font({ size: 10, bold: true, color: { argb: 'FF' + GOOD_INK } }); } if (v.startsWith('✗')) { rr.getCell(c).fill = fill(BAD); rr.getCell(c).font = font({ size: 10, bold: true, color: { argb: 'FF' + BAD_INK } }); } });
      rn++; });
    rn += 1;
  }
  rc.getCell(rn, 1).value = 'A difference is expected only where the HLD changes that field or adds or removes accounts. Any other difference needs an explanation before sign-off.'; rc.mergeCells(rn, 1, rn, 4); rc.getCell(rn, 1).font = font({ size: 9, italic: true, color: { argb: 'FF' + MUTED } }); rc.getCell(rn, 1).alignment = { wrapText: true }; rc.getRow(rn).height = 28;

  // 6. Detailed
  const dt = sheet('Detailed', [18, 22, 20, 20, 16, 22, 70]); title(dt, 'Detailed analysis', sub + ' · every changed or failing value', 7); back(dt, 3, 7);
  head(dt, 5, ['Account', 'Field', 'BAU value (A)', 'Post-change value (B)', 'Test case', 'Result', 'Why']);
  // problems first, so the reviewer sees what needs attention at the top
  const ord: Record<string, number> = { 'Not as expected': 0, 'Not covered by a test case': 2, 'As expected': 3 };
  const misses = chRows(p).sort((x, y) => (ord[String(x[5])] ?? 1) - (ord[String(y[5])] ?? 1));
  const rows: unknown[][] = misses.filter((x) => x[5] === 'Not as expected'); for (const x of r.aMinusB) rows.push([x, '(whole account)', 'present', 'missing', '', 'Only in BAU (A − B)', 'The account is in the BAU file but missing from the post-change file.']);
  for (const x of r.bMinusA) rows.push([x, '(whole account)', 'missing', 'present', '', 'Only in post-change (B − A)', 'The account appears only in the post-change file.']);
  rows.push(...misses.filter((x) => x[5] !== 'Not as expected'));
  const MAX = 1_048_000; if (rows.length > MAX) { rows.length = MAX; rows.push(['Excel holds about 10 lakh rows per sheet. The CSV export has every row.']); }
  const big = rows.length > 60000;
  const RES: Record<string, [string, string]> = { 'As expected': [GOOD, GOOD_INK], 'Not as expected': [BAD, BAD_INK], 'Not covered by a test case': ['FEF3C7', '92400E'] };
  rows.forEach((row) => { const rr = dt.addRow(row); if (big) return; rr.eachCell({ includeEmpty: true }, (c: any, col: number) => { if (col <= 7) { c.border = box; c.alignment = { vertical: 'top', wrapText: col === 7 }; c.font = font({ size: 10, ...(col === 1 || col === 3 || col === 4 ? { name: 'Consolas' } : {}) }); } });
    const rc = rr.getCell(6); const k = String(row[5] || ''); const cc = RES[k] || (k.startsWith('Only in') ? [BAD, BAD_INK] : null); if (cc) { rc.fill = fill(cc[0]); rc.font = font({ size: 10, bold: true, color: { argb: 'FF' + cc[1] } }); } });
  const last = 5 + rows.length;
  dt.addConditionalFormatting({ ref: `F6:F${last}`, rules: [
    { type: 'containsText', operator: 'containsText', text: 'Not as expected', priority: 1, style: { fill: cfill(BAD), font: { color: { argb: 'FF' + BAD_INK }, bold: true } } },
    { type: 'containsText', operator: 'containsText', text: 'Only in', priority: 2, style: { fill: cfill(BAD), font: { color: { argb: 'FF' + BAD_INK }, bold: true } } },
    { type: 'containsText', operator: 'containsText', text: 'As expected', priority: 3, style: { fill: cfill(GOOD), font: { color: { argb: 'FF' + GOOD_INK } } } },
    { type: 'containsText', operator: 'containsText', text: 'Not covered', priority: 4, style: { fill: cfill('FEF3C7'), font: { color: { argb: 'FF92400E' } } } },
  ] } as any);
  dt.views = [{ state: 'frozen', ySplit: 5, showGridLines: false }]; dt.autoFilter = { from: { row: 5, column: 1 }, to: { row: last, column: 7 } };

  // 7. Governance
  const g = governance(p); const gv = sheet('Governance', [5, 50, 34, 16, 20, 16, 36]); title(gv, 'Governance and sign-off', sub, 7); back(gv, 3, 7);
  head(gv, 5, ['', 'Item', 'Detail']); gv.mergeCells(5, 3, 5, 7);
  g.details.forEach(([k, val], i) => { const rn = 6 + i; gv.mergeCells(rn, 3, rn, 7); const a1 = gv.getCell(rn, 2); a1.value = k; a1.font = font({ bold: true }); const b1 = gv.getCell(rn, 3); b1.value = val; b1.font = font(val ? {} : { color: { argb: 'FF' + MUTED } });
    if (!val || k === 'Decision' || k === 'Current status') b1.fill = fill('FFFBEB'); [2, 3].forEach((c) => (gv.getCell(rn, c).border = box)); if (!val) b1.value = 'To be filled in'; });
  const c0 = 6 + g.details.length + 2;
  gv.mergeCells(c0 - 1, 1, c0 - 1, 7); gv.getCell(c0 - 1, 1).value = 'Sign-off checklist'; gv.getCell(c0 - 1, 1).font = font({ bold: true, size: 13, color: { argb: 'FF' + BRAND } });
  head(gv, c0, ['#', 'Checklist item', 'Evidence', 'Status', 'Owner', 'Due by', 'Comments']);
  g.checklist.forEach(([item, ev, st, owner], i) => { const rr = gv.getRow(c0 + 1 + i); rr.values = [i + 1, item, ev, st, owner, st === 'Pending' ? dmy(g.due) : '', '']; rr.eachCell({ includeEmpty: true }, (c: any, col: number) => { if (col <= 7) { c.border = box; c.alignment = { vertical: 'top', wrapText: true }; c.font = font({ size: 10 }); } });
    rr.getCell(4).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Done,Pending,In progress,Blocked,Not needed"'] }; rr.getCell(4).alignment = { horizontal: 'center', vertical: 'top' };
    const sc: Record<string, [string, string]> = { Done: [GOOD, GOOD_INK], Pending: ['FEF3C7', '92400E'], 'Not needed': [GREY, MUTED] }; const z = sc[st]; if (z) { rr.getCell(4).fill = fill(z[0]); rr.getCell(4).font = font({ size: 10, bold: true, color: { argb: 'FF' + z[1] } }); } });
  const cl = c0 + g.checklist.length;
  gv.addConditionalFormatting({ ref: `D${c0 + 1}:D${cl}`, rules: [
    { type: 'containsText', operator: 'containsText', text: 'Done', priority: 1, style: { fill: cfill(GOOD), font: { color: { argb: 'FF' + GOOD_INK }, bold: true } } },
    { type: 'containsText', operator: 'containsText', text: 'Pending', priority: 2, style: { fill: cfill('FEF3C7'), font: { color: { argb: 'FF92400E' }, bold: true } } },
    { type: 'containsText', operator: 'containsText', text: 'Blocked', priority: 3, style: { fill: cfill(BAD), font: { color: { argb: 'FF' + BAD_INK }, bold: true } } },
    { type: 'containsText', operator: 'containsText', text: 'Not needed', priority: 4, style: { fill: cfill(GREY), font: { color: { argb: 'FF' + MUTED } } } },
  ] } as any);
  gv.mergeCells(cl + 2, 1, cl + 2, 7); gv.getCell(cl + 2, 1).value = 'Pick each status from the drop-down. Yellow cells are for the reviewer and approver to complete.'; gv.getCell(cl + 2, 1).font = font({ size: 9, italic: true, color: { argb: 'FF' + MUTED } });

  const buf = await wb.xlsx.writeBuffer();
  save(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${p.cr || 'UAT'}_UAT_review_pack.xlsx`);
}
export async function exportPdf(p: Pack) {
  const { jsPDF } = await import('jspdf'); const auto = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' }); const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  // the PDF's built-in font has no true minus sign or tick marks: print plain equivalents
  const plain = (t: unknown): unknown => (typeof t === 'string' ? t.replace(/[−–]/g, '-').replace(/✓ /g, '').replace(/✗ /g, '').replace(/[✔✖✓✗]/g, '') : Array.isArray(t) ? t.map(plain) : t);
  const t0 = doc.text.bind(doc); (doc as any).text = (t: any, ...rest: any[]) => (t0 as any)(plain(t), ...rest);
  const r = p.result; const fit = r.verdict === 'fit'; const pass = r.tc.filter((t) => t.pass).length; const g = governance(p);
  const orange: [number, number, number] = [234, 88, 12], ink: [number, number, number] = [17, 27, 33];
  const section = (n: number, t: string, first = false) => { if (!first) doc.addPage(); doc.setFillColor(...orange); doc.rect(0, 0, W, 46, 'F'); doc.setTextColor(255, 255, 255); doc.setFontSize(17); doc.setFont('helvetica', 'bold'); doc.text(`${n}. ${t}`, 36, 30); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(`${p.cr} ${p.title}`.trim(), W - 36, 30, { align: 'right' }); doc.setTextColor(...ink); };
  const opts = { theme: 'grid' as const, styles: { fontSize: 8.5, cellPadding: 4, textColor: ink, lineColor: [254, 215, 170] as [number, number, number] }, headStyles: { fillColor: ink, textColor: 255 }, alternateRowStyles: { fillColor: [255, 247, 237] as [number, number, number] }, margin: { left: 36, right: 36, top: 60 } };
  // 1 Index
  section(1, 'UAT review pack', true); doc.setFontSize(10); doc.setTextColor(100, 116, 139); doc.text(`Prepared ${stamp()} IST${p.user ? ' by ' + p.user : ''}`, 36, 66); doc.setFontSize(8.5); doc.text(doc.splitTextToSize(basis(p), W - 72), 36, H - 40); doc.setFontSize(10);
  doc.setFillColor(...(fit ? [220, 252, 231] : [255, 228, 230]) as [number, number, number]); doc.roundedRect(36, 78, W - 72, 40, 6, 6, 'F'); doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(...(fit ? [22, 101, 52] : [159, 18, 57]) as [number, number, number]);
  doc.text(`${fit ? 'Fit for go-live' : 'Not fit for go-live yet'}  ·  ${pass} of ${r.tc.length} test cases pass  ·  ${fmt(r.accountsNotAsExpected)} accounts not as expected`, 50, 103); doc.setFont('helvetica', 'normal'); doc.setTextColor(...ink);
  auto(doc, { ...opts, startY: 136, head: [['#', 'Section', 'What it shows']], body: TABS.map(([t, d], i) => [String(i + 1), t === 'Index' ? 'Index' : t, d]), columnStyles: { 0: { cellWidth: 26 }, 1: { cellWidth: 110, fontStyle: 'bold' } } });
  // 2 HLD
  section(2, 'High-Level Design'); const lines = hldLines(p); let y = 70; doc.setFontSize(9.5);
  for (const x of lines.length ? lines : ['The HLD text is not available for this run.']) { const h = isHeading(x); doc.setFont('helvetica', h ? 'bold' : 'normal'); doc.setTextColor(...(h ? orange : ink)); for (const ln of doc.splitTextToSize(x, W - 72)) { if (y > H - 40) { doc.addPage(); y = 50; } doc.text(ln, 36, y); y += 13; } y += h ? 2 : 4; }
  doc.setFont('helvetica', 'normal'); doc.setTextColor(...ink);
  // 3 Test cases
  section(3, 'Test cases and results'); auto(doc, { ...opts, startY: 60, head: [TC_HEAD.slice(0, 8)], body: tcRows(p).map((rw) => rw.slice(0, 8)), didParseCell: (d: any) => { if (d.section === 'body' && d.column.index === 7) { const ok = d.cell.raw === 'Pass'; d.cell.styles.fillColor = ok ? [220, 252, 231] : [255, 228, 230]; d.cell.styles.textColor = ok ? [22, 101, 52] : [159, 18, 57]; d.cell.styles.fontStyle = 'bold'; } } });
  // 4 Summary
  section(4, 'Summary'); auto(doc, { ...opts, startY: 60, head: [['Measure', 'Value']], body: summaryLines(p), columnStyles: { 0: { cellWidth: 220, fontStyle: 'bold' } } });
  // 5 Reconciliation
  section(5, 'Reconciliation'); let ry = 60;
  for (const blk of reconBlocks(p)) { if (ry > H - 120) { doc.addPage(); ry = 50; } doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...orange); doc.text(String(blk.title), 36, ry + 10); doc.setFont('helvetica', 'normal'); doc.setTextColor(...ink);
    auto(doc, { ...opts, startY: ry + 16, head: [RECON_HEAD], body: blk.rows, tableWidth: 520, columnStyles: { 0: { cellWidth: 220, fontStyle: 'bold' }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
      didParseCell: (d: any) => { if (d.section === 'body') { const v = String(d.cell.raw || ''); if (v.startsWith('✓')) { d.cell.styles.fillColor = [220, 252, 231]; d.cell.styles.textColor = [22, 101, 52]; d.cell.styles.fontStyle = 'bold'; } if (v.startsWith('✗')) { d.cell.styles.fillColor = [255, 228, 230]; d.cell.styles.textColor = [159, 18, 57]; d.cell.styles.fontStyle = 'bold'; } if (d.column.index === 3 && col4(v)) { d.cell.styles.textColor = [159, 18, 57]; d.cell.styles.fontStyle = 'bold'; } } } });
    ry = (doc as any).lastAutoTable.finalY + 18; }
  // 6 Detailed
  section(6, 'Detailed analysis'); const bad = chRows(p, true); const extra = [...r.aMinusB.map((x) => [x, '(whole account)', 'present', 'missing', '', 'Only in BAU (A − B)', '']), ...r.bMinusA.map((x) => [x, '(whole account)', 'missing', 'present', '', 'Only in post-change (B − A)', ''])];
  doc.setFontSize(9); doc.setTextColor(100, 116, 139); doc.text(`Values not as expected and accounts in only one file (${fmt(bad.length + extra.length)}). The Excel and CSV exports list every changed value.`, 36, 62); doc.setTextColor(...ink);
  const body = [...bad, ...extra].slice(0, 800); if (body.length) auto(doc, { ...opts, startY: 72, head: [CH_HEAD], body, styles: { ...opts.styles, fontSize: 7.5 }, columnStyles: { 6: { cellWidth: 260 } } }); else doc.text('None. Every changed value is what the test cases expect.', 36, 86);
  // 7 Governance
  section(7, 'Governance and sign-off'); auto(doc, { ...opts, startY: 60, head: [['Item', 'Detail']], body: g.details.map(([k, v]) => [k, v || 'To be filled in']), columnStyles: { 0: { cellWidth: 180, fontStyle: 'bold' } } });
  auto(doc, { ...opts, startY: (doc as any).lastAutoTable.finalY + 18, head: [['#', 'Checklist item', 'Evidence', 'Status', 'Owner', 'Due by', 'Comments']], body: g.checklist.map(([i, e, st, o], k) => [String(k + 1), i, e, st, o, st === 'Pending' ? dmy(g.due) : '', '']),
    didParseCell: (d: any) => { if (d.section === 'body' && d.column.index === 3) { const m: Record<string, [number, number, number]> = { Done: [220, 252, 231], Pending: [254, 243, 199], 'Not needed': [241, 245, 249] }; d.cell.styles.fillColor = m[d.cell.raw] || [255, 255, 255]; d.cell.styles.fontStyle = 'bold'; } } });
  const pages = doc.getNumberOfPages(); for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(148, 163, 184); doc.text(`${p.cr} UAT review pack · BA Tester Assist · files never stored`, 36, H - 16); doc.text(`Page ${i} of ${pages}`, W - 36, H - 16, { align: 'right' }); }
  doc.save(`${p.cr || 'UAT'}_UAT_review_pack.pdf`);
}
export async function exportDocx(p: Pack) {
  const d = await import('docx'); const r = p.result; const fit = r.verdict === 'fit'; const pass = r.tc.filter((t) => t.pass).length; const g = governance(p);
  const W = 14400; const cell = (t: string, w: number, opt: { head?: boolean; fill?: string; bold?: boolean; color?: string } = {}) => new d.TableCell({ width: { size: w, type: d.WidthType.DXA }, margins: { top: 60, bottom: 60, left: 90, right: 90 }, shading: opt.head ? { type: d.ShadingType.CLEAR, color: 'auto', fill: INK } : opt.fill ? { type: d.ShadingType.CLEAR, color: 'auto', fill: opt.fill } : undefined, children: [new d.Paragraph({ children: [new d.TextRun({ text: String(t ?? ''), bold: opt.head || opt.bold, color: opt.head ? 'FFFFFF' : opt.color, size: 18 })] })] });
  const table = (head: string[], rows: string[][], widths?: number[], style?: (c: number, v: string) => { fill?: string; bold?: boolean; color?: string }) => { const ws = widths || head.map(() => Math.floor(W / head.length)); return new d.Table({ width: { size: ws.reduce((a, b) => a + b, 0), type: d.WidthType.DXA }, columnWidths: ws, rows: [new d.TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, ws[i], { head: true })) }), ...rows.map((rw) => new d.TableRow({ cantSplit: true, children: rw.map((c, i) => cell(String(c), ws[i], style ? style(i, String(c)) : {})) }))] }); };
  const H1 = (t: string, brk = true) => new d.Paragraph({ heading: d.HeadingLevel.HEADING_1, pageBreakBefore: brk, children: [new d.TextRun(t)] });
  const P = (t: string, o: { bold?: boolean; color?: string; size?: number } = {}) => new d.Paragraph({ spacing: { after: 100 }, children: [new d.TextRun({ text: t, ...o })] });
  const hl = hldLines(p);
  const bad = [...chRows(p, true), ...r.aMinusB.map((x) => [x, '(whole account)', 'present', 'missing', '', 'Only in BAU (A − B)', '']), ...r.bMinusA.map((x) => [x, '(whole account)', 'missing', 'present', '', 'Only in post-change (B − A)', ''])] as string[][];
  const doc = new d.Document({ creator: p.user || 'BA Tester Assist', title: `${p.cr} UAT review pack`,
    styles: { default: { document: { run: { font: 'Calibri', size: 21 } } }, paragraphStyles: [{ id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { size: 32, bold: true, color: BRAND, font: 'Calibri' }, paragraph: { spacing: { before: 120, after: 160 }, keepNext: true, outlineLevel: 0 } }, { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: { size: 24, bold: true, color: INK, font: 'Calibri' }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 1 } }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: d.PageOrientation.LANDSCAPE }, margin: { top: 900, bottom: 900, left: 1000, right: 1000 } } },
      footers: { default: new d.Footer({ children: [new d.Paragraph({ alignment: d.AlignmentType.CENTER, children: [new d.TextRun({ text: `${p.cr} UAT review pack · BA Tester Assist · files never stored · page `, size: 15, color: MUTED }), new d.TextRun({ children: [d.PageNumber.CURRENT], size: 15, color: MUTED })] })] }) },
      children: [
        new d.Paragraph({ children: [new d.TextRun({ text: 'UAT review pack', bold: true, size: 44, color: BRAND })] }),
        P(`${p.cr} ${p.title}`.trim(), { bold: true, size: 26 }), P(`Prepared ${stamp()} IST${p.user ? ' by ' + p.user : ''}`, { color: MUTED, size: 18 }), P(basis(p), { size: 18, bold: true }),
        new d.Paragraph({ shading: { type: d.ShadingType.CLEAR, color: 'auto', fill: fit ? GOOD : BAD }, spacing: { before: 120, after: 200 }, children: [new d.TextRun({ text: `${fit ? 'Fit for go-live' : 'Not fit for go-live yet'}  ·  ${pass} of ${r.tc.length} test cases pass  ·  ${fmt(r.accountsNotAsExpected)} accounts not as expected`, bold: true, size: 24, color: fit ? GOOD_INK : BAD_INK })] }),
        new d.Paragraph({ heading: d.HeadingLevel.HEADING_2, children: [new d.TextRun('Index')] }),
        table(['#', 'Section', 'What it shows'], TABS.map(([t, x], i) => [String(i + 1), t, x]), [700, 2600, 11100], (c) => (c === 1 ? { bold: true, color: BRAND } : {})),
        H1('2. High-Level Design'), P(p.hld?.name || 'No HLD uploaded: test cases were entered by hand.', { color: MUTED, size: 18 }),
        ...(hl.length ? hl : ['The HLD text is not available for this run.']).map((x) => (isHeading(x) ? new d.Paragraph({ heading: d.HeadingLevel.HEADING_2, children: [new d.TextRun(x)] }) : P(x))),
        H1('3. Test cases and results'), table(TC_HEAD.slice(0, 8), tcRows(p).map((rw) => rw.slice(0, 8).map(String)), [1100, 3000, 1700, 2600, 2300, 1100, 900, 1700], (c, v) => (c === 7 ? { fill: v === 'Pass' ? GOOD : BAD, bold: true, color: v === 'Pass' ? GOOD_INK : BAD_INK } : {})),
        H1('4. Summary'), table(['Measure', 'Value'], summaryLines(p), [5000, 9400], (c) => (c === 0 ? { bold: true } : {})),
        H1('5. Reconciliation'), ...reconBlocks(p).flatMap((blk) => [new d.Paragraph({ heading: d.HeadingLevel.HEADING_2, children: [new d.TextRun(blk.title)] }), table(RECON_HEAD, blk.rows, [5600, 3000, 3000, 2800], (c, v) => (v.startsWith('✓') ? { fill: GOOD, bold: true, color: GOOD_INK } : v.startsWith('✗') ? { fill: BAD, bold: true, color: BAD_INK } : c === 0 ? { bold: true } : c === 3 && col4(v) ? { bold: true, color: BAD_INK } : {}))]),
        H1('6. Detailed analysis'), P(`Values not as expected and accounts in only one file (${fmt(bad.length)}). The Excel and CSV exports list every changed value.`, { color: MUTED, size: 18 }),
        ...(bad.length ? [table(CH_HEAD, bad.slice(0, 400), [1700, 1900, 1500, 1500, 1200, 1900, 4700], (c) => (c === 5 ? { fill: BAD, bold: true, color: BAD_INK } : {}))] : [P('None. Every changed value is what the test cases expect.')]),
        H1('7. Governance and sign-off'), table(['Item', 'Detail'], g.details.map(([k, v]) => [k, v || 'To be filled in']), [4200, 10200], (c, v) => (c === 0 ? { bold: true } : v === 'To be filled in' ? { fill: 'FFFBEB', color: MUTED } : {})),
        new d.Paragraph({ heading: d.HeadingLevel.HEADING_2, children: [new d.TextRun('Sign-off checklist')] }),
        table(['#', 'Checklist item', 'Evidence', 'Status', 'Owner', 'Due by', 'Comments'], g.checklist.map(([i, e, st, o], k) => [String(k + 1), i, e, st, o, st === 'Pending' ? dmy(g.due) : '', '']), [600, 4300, 2900, 1400, 1900, 1500, 1800], (c, v) => (c === 3 ? { fill: v === 'Done' ? GOOD : v === 'Pending' ? 'FEF3C7' : GREY, bold: true } : {})),
      ] }] });
  save(await d.Packer.toBlob(doc), `${p.cr || 'UAT'}_UAT_review_pack.docx`);
}
