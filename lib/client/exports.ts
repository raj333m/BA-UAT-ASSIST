// Builds the downloads in the browser. Nothing is uploaded or stored.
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
const CH_HEAD = ['Account', 'Field', 'BAU (A)', 'Post-change (B)', 'Test case', 'Result', 'Why'];
const chRows = (p: Pack, onlyBad = false) => p.result.changes.filter((c) => !onlyBad || c[5] !== 'e').map((c) => [c[0], c[1], c[2], c[3], c[4], label[c[5]], c[6]]);

export function exportCsv(p: Pack) {
  const esc = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = [CH_HEAD.join(',')];
  for (const r of chRows(p)) lines.push(r.map(esc).join(','));
  for (const a of p.result.aMinusB) lines.push([a, '(whole account)', 'present', 'missing', '', 'Only in BAU (A − B)', ''].map(esc).join(','));
  for (const b of p.result.bMinusA) lines.push([b, '(whole account)', 'missing', 'present', '', 'Only in post-change (B − A)', ''].map(esc).join(','));
  save(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv' }), base(p) + '.csv');
}
export async function exportXlsx(p: Pack) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const MAX = 1_048_000; // Excel's row limit per sheet
  const add = (rows: unknown[][], name: string, widths: number[]) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map((wch) => ({ wch })); XLSX.utils.book_append_sheet(wb, ws, name); };
  // 1. HLD: the design document the test cases came from, one paragraph per row
  const paras = (p.hld?.text || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
    .flatMap((x) => x.length > 30000 ? x.match(/[\s\S]{1,30000}/g)! : [x]);
  add([['High level design (HLD)'], ['Change', `${p.cr} ${p.title}`.trim()], ['Document', p.hld?.name || 'Not uploaded (test cases were entered by hand)'], [],
    ...(paras.length ? paras.map((x) => [x]) : [['The HLD text is not available for this run.']])], 'HLD', [120, 60]);
  // 2. Test cases, with how each one did
  add([TC_HEAD, ...tcRows(p)], 'Test cases', [12, 40, 22, 40, 40, 12, 10, 10, 60]);
  // 3. Summary: the go-live answer
  add([['BA Tester Assist · UAT summary'], [], ...summaryLines(p)], 'Summary', [30, 70]);
  // 4. Detailed: every changed value, then accounts only in A (A − B) and only in B (B − A)
  const det: unknown[][] = [CH_HEAD, ...chRows(p)];
  for (const x of p.result.aMinusB) det.push([x, '(whole account)', 'present', 'missing', '', 'Only in BAU (A − B)', '']);
  for (const x of p.result.bMinusA) det.push([x, '(whole account)', 'missing', 'present', '', 'Only in post-change (B − A)', '']);
  if (det.length > MAX) { det.length = MAX; det.push(['Excel holds about 10 lakh rows per sheet. The CSV export has every row.']); }
  add(det, 'Detailed', [18, 22, 18, 18, 12, 26, 60]);
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  save(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), base(p) + '.xlsx');
}
export async function exportPdf(p: Pack) {
  const { jsPDF } = await import('jspdf'); const auto = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(18); doc.text('BA Tester Assist · UAT results', 40, 46);
  doc.setFontSize(11); doc.setTextColor(194, 65, 12); doc.text(`${p.cr} ${p.title}`.trim(), 40, 66); doc.setTextColor(17, 27, 33);
  auto(doc, { startY: 82, head: [['Item', 'Detail']], body: summaryLines(p), theme: 'grid', styles: { fontSize: 9 }, headStyles: { fillColor: [234, 88, 12] } });
  auto(doc, { head: [TC_HEAD.slice(0, 8)], body: tcRows(p).map((r) => r.slice(0, 8)), theme: 'grid', styles: { fontSize: 8 }, headStyles: { fillColor: [234, 88, 12] } });
  const bad = chRows(p, true).slice(0, 500);
  if (bad.length) auto(doc, { head: [CH_HEAD], body: bad, theme: 'grid', styles: { fontSize: 7.5 }, headStyles: { fillColor: [225, 29, 72] }, didDrawPage: () => {} });
  doc.setFontSize(8); doc.text('Every changed value is in the CSV and Excel exports. Files and results are never stored by BA Tester Assist.', 40, doc.internal.pageSize.getHeight() - 20);
  doc.save(base(p) + '.pdf');
}
export async function exportDocx(p: Pack) {
  const d = await import('docx');
  const W = 14000; const cell = (t: string, w: number, head = false) => new d.TableCell({ width: { size: w, type: d.WidthType.DXA }, shading: head ? { type: d.ShadingType.CLEAR, color: 'auto', fill: 'FCE7D6' } : undefined, children: [new d.Paragraph({ children: [new d.TextRun({ text: t, bold: head, size: 18 })] })] });
  const table = (head: string[], rows: string[][]) => { const w = Math.floor(W / head.length); return new d.Table({ width: { size: w * head.length, type: d.WidthType.DXA }, columnWidths: head.map(() => w), rows: [new d.TableRow({ tableHeader: true, children: head.map((h) => cell(h, w, true)) }), ...rows.map((r) => new d.TableRow({ cantSplit: true, children: r.map((c) => cell(String(c), w)) }))] }); };
  const H = (t: string) => new d.Paragraph({ heading: d.HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 }, children: [new d.TextRun(t)] });
  const doc = new d.Document({ styles: { default: { document: { run: { font: 'Arial', size: 20 } } }, paragraphStyles: [{ id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { size: 28, bold: true, color: '7C2D12', font: 'Arial' }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 0 } }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: d.PageOrientation.LANDSCAPE }, margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } }, children: [
      new d.Paragraph({ children: [new d.TextRun({ text: 'BA Tester Assist · UAT results', bold: true, size: 36 })] }),
      new d.Paragraph({ spacing: { after: 200 }, children: [new d.TextRun({ text: `${p.cr} ${p.title}`.trim(), color: 'C2410C', size: 24, bold: true })] }),
      table(['Item', 'Detail'], summaryLines(p)), H('Test cases'), table(TC_HEAD.slice(0, 8), tcRows(p).map((r) => r.slice(0, 8))),
      H('Values not as expected'), ...(chRows(p, true).length ? [table(CH_HEAD, chRows(p, true).slice(0, 300))] : [new d.Paragraph('None. Every changed value is what the test cases expect.')]),
      new d.Paragraph({ spacing: { before: 200 }, children: [new d.TextRun({ text: 'Every changed value is in the CSV and Excel exports. Files and results are never stored by BA Tester Assist.', size: 16, color: '9A6B4F' })] }),
    ] }] });
  save(await d.Packer.toBlob(doc), base(p) + '.docx');
}
