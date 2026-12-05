/// <reference lib="webworker" />
// Runs in the background: reads the files, checks the layout and compares them. Nothing leaves the browser.
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { FileChecker } from '../engine/check.ts';
import { Comparer } from '../engine/compare.ts';
import type { TestCase } from '../engine/types.ts';

const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
const isExcel = (f: File) => /\.(xlsx|xlsm|xls)$/i.test(f.name);
const p2 = (n: number) => String(n).padStart(2, '0');
// Excel cells: real dates become YYYY-MM-DD, big whole numbers keep every digit
function cell(c: unknown): string {
  if (c instanceof Date) { const d = new Date(c.getTime() + 12 * 3600e3); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }
  if (typeof c === 'number') return Number.isInteger(c) ? BigInt(Math.round(c)).toString() : String(c);
  return String(c ?? '');
}

async function readRows(file: File, onRow: (r: string[]) => void, onProgress: (p: number, rows: number) => void) {
  let n = 0;
  if (isExcel(file)) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', dense: true, cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
    for (const r of rows) { onRow(r.map(cell)); if (++n % 20000 === 0) onProgress(n / rows.length, n); }
    onProgress(1, n); return;
  }
  await new Promise<void>((res, rej) => {
    Papa.parse<string[]>(file, {
      skipEmptyLines: true, chunkSize: 4 * 1024 * 1024,
      chunk: (ch) => { for (const r of ch.data) { onRow(r); n++; } onProgress(Math.min(1, (ch.meta.cursor || 0) / file.size), n); },
      complete: () => res(), error: (e) => rej(e),
    });
  });
  onProgress(1, n);
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data as { type: 'check'; slot: 'a' | 'b'; file: File } | { type: 'compare'; a: File; b: File; tests: TestCase[] };
  try {
    if (m.type === 'check') {
      const c = new FileChecker(m.file.name);
      await readRows(m.file, (r) => { c.row(r); }, (p, rows) => post({ type: 'progress', slot: m.slot, phase: 'check', p, rows }));
      post({ type: 'checked', slot: m.slot, report: c.finish() });
      return;
    }
    let cmp: Comparer | null = null;
    const ca = new FileChecker(m.a.name), cb = new FileChecker(m.b.name);
    await readRows(m.a, (r) => { const x = ca.row(r); if (x) { cmp ||= new Comparer(m.tests, ca.layout); cmp.addA(x); } }, (p, rows) => post({ type: 'progress', phase: 'a', p, rows }));
    const ra = ca.finish(); if (!cmp) cmp = new Comparer(m.tests, ca.layout);
    const c = cmp as Comparer; c.meta.a.trailer_count = ra.trailerCount; c.meta.a.header_date = ra.headerDate; c.setFileDate(ra.headerDate);
    await readRows(m.b, (r) => { const x = cb.row(r); if (x) { if (cb.layout.id !== ca.layout.id) throw new Error('The two files use different layouts.'); c.addB(x); } }, (p, rows) => post({ type: 'progress', phase: 'b', p, rows }));
    const rb = cb.finish(); c.meta.b.trailer_count = rb.trailerCount; c.meta.b.header_date = rb.headerDate;
    post({ type: 'progress', phase: 'finish', p: 1, rows: rb.rows });
    post({ type: 'result', result: c.finish(), reports: { a: ra, b: rb } });
  } catch (err) { post({ type: 'error', error: (err as Error).message }); }
};
