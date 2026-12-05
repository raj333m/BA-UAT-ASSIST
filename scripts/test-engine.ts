// Runs the engine on the sample pack and compares with the independently built answer keys.
import fs from 'node:fs';
import Papa from 'papaparse';
import { FileChecker } from '../lib/engine/check.ts';
import { Comparer } from '../lib/engine/compare.ts';
import { LIBRARY } from '../lib/library.ts';

const LIB = process.env.LIB || '/home/claude/library_v2';
const KEYCHECK = (process.env.STRICT_CHANGED ?? '1') === '1';
const KEY = JSON.parse(fs.readFileSync(LIB + '/results.json', 'utf8'));
function read(path: string, onRow: (r: string[]) => void) {
  return new Promise<void>((res, rej) => {
    (Papa.parse as any)(fs.createReadStream(path), { skipEmptyLines: true, step: (x: Papa.ParseStepResult<string[]>) => onRow(x.data), complete: () => res(), error: rej });
  });
}
let allOk = true;
for (const cid of Object.keys(KEY)) {
  const t0 = Date.now();
  const ca = new FileChecker('A'), cb = new FileChecker('B');
  let cmp: Comparer | null = null;
  await read(`${LIB}/${cid}/${cid}_BAU.csv`, (r) => { const x = ca.row(r); if (x) { cmp ||= new Comparer(LIBRARY[cid].tests, ca.layout); cmp.addA(x); } });
  if (!cmp) throw new Error('no rows');
  const ra = ca.finish(); (cmp as Comparer).meta.a.trailer_count = ra.trailerCount; (cmp as Comparer).meta.a.header_date = ra.headerDate; (cmp as Comparer).setFileDate(ra.headerDate);
  await read(`${LIB}/${cid}/${cid}_post_change.csv`, (r) => { const x = cb.row(r); if (x) cmp!.addB(x); });
  const rb = cb.finish(); (cmp as Comparer).meta.b.trailer_count = rb.trailerCount; (cmp as Comparer).meta.b.header_date = rb.headerDate;
  const res = (cmp as Comparer).finish(); const k = KEY[cid];
  const issues: string[] = [];
  if (ra.errors.length || rb.errors.length) issues.push('format errors: ' + ra.errors.concat(rb.errors).join('; '));
  if (res.aMinusB.length !== k.a_minus_b.length) issues.push(`A-B ${res.aMinusB.length} vs ${k.a_minus_b.length}`);
  if (res.bMinusA.length !== k.b_minus_a.length) issues.push(`B-A ${res.bMinusA.length} vs ${k.b_minus_a.length}`);
  if (KEYCHECK && res.valuesChanged !== k.values_changed) issues.push(`changed ${res.valuesChanged} vs ${k.values_changed}`);
  for (const t of res.tc) {
    const e = k.tc[t.id]; if (!e) { issues.push('no key for ' + t.id); continue; }
    const got = [...t.failing].sort().join(','), exp = [...e.failed].sort().join(',');
    if (got !== exp || t.checked !== e.checked) issues.push(`${t.id}: checked ${t.checked}/${e.checked}, failing [${got}] vs [${exp}]`);
  }
  const verdict = res.verdict === 'fit' ? 'Fit for go-live' : 'Not fit for go-live';
  if (verdict !== k.verdict) issues.push('verdict ' + verdict);
  console.log(`${cid}  ${res.recordsA.toLocaleString('en-IN')} vs ${res.recordsB.toLocaleString('en-IN')}  ${res.tc.filter((t) => t.pass).length}/${res.tc.length} pass  ${verdict}  changes listed ${res.changes.length.toLocaleString('en-IN')} (e ${res.counts.e} u ${res.counts.u} n ${res.counts.n})  ${Date.now() - t0} ms  ${issues.length ? 'MISMATCH\n   ' + issues.join('\n   ') : 'MATCHES ANSWER KEY'}`);
  if (issues.length) allOk = false;
}
// the wrong-format file must be rejected
const cw = new FileChecker('wrong'); if (fs.existsSync(`${LIB}/CR-2026-201/CR-2026-201_post_change_WRONG_FORMAT.csv`)) await read(`${LIB}/CR-2026-201/CR-2026-201_post_change_WRONG_FORMAT.csv`, (r) => { cw.row(r); });
if (fs.existsSync(`${LIB}/CR-2026-201/CR-2026-201_post_change_WRONG_FORMAT.csv`)) { const rw = cw.finish(); console.log('WRONG_FORMAT errors:', rw.errors); if (!rw.errors.length) allOk = false; }
console.log(allOk ? 'ALL OK' : 'SOME CHECKS FAILED');
