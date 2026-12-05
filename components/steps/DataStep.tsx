'use client';
import { useEffect, useRef, useState } from 'react';
import type { Shared } from '../App';
import { checkFile, compareFiles } from '@/lib/client/runner';
import { layoutById, UAT15 } from '@/lib/engine/layout';
import type { FileReport } from '@/lib/engine/types';
import { sampleFile } from '@/lib/samples';

const fmt = (n: number) => n.toLocaleString('en-IN');
const FORMATS = { uat15: 'Excel or CSV with the 15 columns of your UAT table: CIN, ACCOUNT_NO, REPO_DT, BRAND, PRODUCT, ACCT_OPEN_DT, DT_ACCT_CLO, CURR_BAL, ACCT_STAT, IND_SETGS, REPMT_PRD, MTHLY_PYMT, FLAG_SETGS, ORIG_DFLT_BAL and DFLT_STS_F_ST, one row per account. Column order does not matter. Dates can be YYYY-MM-DD, DD/MM/YYYY or real Excel dates; blank means no date. For files above 1 lakh rows, CSV is fastest.', reg2007: 'Excel or CSV. All 19 columns of the Regulatory 2007 layout, a HEADER row with the file date, a TRAILER row with the record count, dates as DDMMCCYY, one row per account.' } as const;
function template(id: 'uat15' | 'reg2007') {
  if (id === 'uat15') { const lines = [UAT15.columns.join(','), '1234567890,40021100000012,2026-11-30,NABL,credit card,2019-03-15,,2450.00,0,,0.00,120.00,,0.00,', '1234567891,40021100000019,2026-11-30,NABL,unsecured loans,2018-06-01,,0.00,8,,36.00,250.00,,1890.50,2026-11-30'];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'BA_Tester_Assist_UAT_table_template.csv'; a.click(); return; }
  const L = layoutById('reg2007');
  const lines = [L.columns.join(','), ['HEADER', '', '30112026', '', '', '', '', '', '', '', 'YOUR FILE NAME', '', '', '', '', '', '', '', ''].join(','), ['TEST0000001', '05', '15032019', '00000000', '120', '0', '2450', '', '0', '', 'SAMPLE', 'Asha', '12 Sample Road', 'ZZ1 4BB', '5000', '01011985', '00000000', '0', '0'].join(','), ['TRAILER', '1', '', '', '', '', '2450', '', '', '', '', '', '', '', '', '', '', '', ''].join(',')];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'BA_Tester_Assist_template.csv'; a.click();
}
type Slot = 'a' | 'b';
export default function DataStep(s: Shared) {
  const [prog, setProg] = useState<Record<string, { p: number; rows: number } | null>>({ a: null, b: null, run: null });
  const [running, setRunning] = useState(false); const [err, setErr] = useState(''); const [over, setOver] = useState<Slot | ''>('');
  const ins = { a: useRef<HTMLInputElement>(null), b: useRef<HTMLInputElement>(null) };
  const filesRef = useRef(s.files); filesRef.current = s.files; const repRef = useRef(s.reports); repRef.current = s.reports;
  const lay = s.draft?.layout || 'uat15'; const FORMAT = FORMATS[lay]; const L = layoutById(lay);
  const ok = (r: FileReport | null) => !!r && r.errors.length === 0 && r.layout === lay;
  const both = ok(s.reports.a) && ok(s.reports.b);
  const pick = async (slot: Slot, file: File) => {
    if (!/\.(csv|txt|xlsx|xlsm|xls)$/i.test(file.name)) { setErr('Please use Excel (.xlsx) or CSV.'); return; }
    setErr(''); s.setResult(null);
    s.setFiles({ ...filesRef.current, [slot]: file }); s.setReports({ ...repRef.current, [slot]: null });
    try {
      const r = await checkFile(slot, file, (_ph, p, rows) => setProg((x) => ({ ...x, [slot]: { p, rows } })));
      if (r.columnsOk && r.layout !== lay) r.errors.unshift(`This file is in the ${layoutById(r.layout).name} layout, but your test cases are written for the ${L.name} layout.`);
      setProg((x) => ({ ...x, [slot]: null })); s.setReports({ ...repRef.current, [slot]: r });
    } catch (e) { setProg((x) => ({ ...x, [slot]: null })); setErr((e as Error).message); }
  };
  // A sample HLD brings its own pre-change and post-change files: attach them automatically.
  const isSample = !!s.sample && s.sample === s.draft?.cr;
  const [loadingSample, setLoadingSample] = useState(false);
  const attachSample = async () => {
    if (!s.sample) return; setLoadingSample(true);
    try { const a = await sampleFile(s.sample, 'a'); await pick('a', a); const b = await sampleFile(s.sample, 'b'); await pick('b', b); }
    catch { setErr('Could not load the sample files. Please try again, or add your own.'); }
    setLoadingSample(false);
  };
  const auto = useRef(false);
  useEffect(() => { if (isSample && !auto.current && !s.files.a && !s.files.b) { auto.current = true; attachSample(); } }, [isSample]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async () => {
    if (!both || !s.files.a || !s.files.b || !s.draft) return;
    setRunning(true); setErr('');
    try {
      const t0 = Date.now();
      const out = await compareFiles(s.files.a, s.files.b, s.draft.tests, (ph, p, rows) => setProg((x) => ({ ...x, run: { p: ph === 'a' ? p / 2 : ph === 'b' ? 0.5 + p / 2 : 1, rows } })));
      s.setResult({ ...out.result, ms: Date.now() - t0 }); s.toast('Compared ' + fmt(out.result.recordsA) + ' BAU and ' + fmt(out.result.recordsB) + ' post-change records.'); s.go('summary');
    } catch (e) { setErr((e as Error).message); }
    setRunning(false); setProg((x) => ({ ...x, run: null }));
  };

  useEffect(() => {
    const ra = s.reports.a, rb = s.reports.b; const anyErr = [ra, rb].find((r) => r && r.errors.length);
    s.guide({
      message: running ? `Comparing now. ${prog.run ? fmt(prog.run.rows) + ' rows read.' : ''}`
        : anyErr ? `${anyErr.name} does not match the format: ${anyErr.errors[0]} Fix it and upload again.`
        : both ? `Both files passed the format check: ${fmt(ra!.rows)} BAU and ${fmt(rb!.rows)} post-change records. Ready to compare.`
        : ra && !rb ? `BAU file checked: ${fmt(ra.rows)} records. Now add the post-change file.`
        : `Now add your two UAT files: the BAU file from production and the post-change file from the new build.`,
      next: both && !running ? 'Say compare, or tap Compare and see results.' : !both ? 'Drop them in the boxes, or say upload BAU file.' : '',
      sugg: both ? ['compare', 'what format do you need?'] : ['what format do you need?', 'download the template', 'is my data safe?'],
      context: { bau: ra ? { name: ra.name, rows: ra.rows, errors: ra.errors, warnings: ra.warnings, date: ra.headerDate } : null, post: rb ? { name: rb.name, rows: rb.rows, errors: rb.errors, warnings: rb.warnings } : null, tests: s.draft?.tests.length },
      acts: [
        { id: 'compare', label: 'Compare the two files', w: ['compare', 'run', 'see the results', 'summary', 'next', 'continue', 'go ahead'], say: both ? 'Comparing both files now.' : 'Both files must pass the format check first.', run: () => run() },
        { id: 'upload_bau', label: 'Choose the BAU file', w: ['bau', 'pre change', 'before', 'first file', 'prod file'], say: 'Choose the BAU file.', run: () => ins.a.current?.click() },
        { id: 'upload_post', label: 'Choose the post-change file', w: ['post change', 'after', 'second file', 'new build'], say: 'Choose the post-change file.', run: () => ins.b.current?.click() },
        { id: 'format', label: 'Explain the file format', w: ['format', 'columns', 'which file', 'what file', 'layout', 'requirement'], say: FORMAT },
        { id: 'template', label: 'Download the template', w: ['template'], say: lay === 'uat15' ? 'Downloading the CSV template with the 15 columns and two example rows.' : 'Downloading the CSV template with all 19 columns, a HEADER and a TRAILER.', run: () => template(lay) },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.reports, running, prog.run?.rows, both]);

  const box = (slot: Slot, title: string, hint: string) => {
    const r = s.reports[slot]; const f = s.files[slot]; const p = prog[slot];
    return (
      <div className={'drop' + (over === slot ? ' over' : '')} style={{ alignItems: 'stretch', textAlign: 'left' }} onDragOver={(e) => { e.preventDefault(); setOver(slot); }} onDragLeave={() => setOver('')} onDrop={(e) => { e.preventDefault(); setOver(''); const x = e.dataTransfer.files[0]; if (x) pick(slot, x); }}>
        <div className="row spread"><span className="eyebrow">{title}</span>{r && <span className={'pill ' + (r.errors.length ? 'bad' : 'good')}>{r.errors.length ? 'Format issue' : '✓ Format OK'}</span>}</div>
        {!f && <><b style={{ fontSize: 17 }}>Drop the {hint} here</b><span className="note">Excel (.xlsx) or CSV · 🔒 read in your browser, never stored</span></>}
        {f && <b className="mono" style={{ fontSize: 14, wordBreak: 'break-all' }}>{f.name}</b>}
        {p && <><div className="bar"><i style={{ width: Math.round(p.p * 100) + '%' }} /></div><span className="note">Checked {fmt(p.rows)} rows…</span></>}
        {r && !p && (<div style={{ display: 'grid', gap: 4, fontSize: 14 }}>
          <span>{fmt(r.rows)} records · {r.layout === 'uat15' ? 'reporting date' : 'file date'} {r.headerDate ? (r.layout === 'uat15' ? r.headerDate.split('-').reverse().join('/') : `${r.headerDate.slice(0, 2)}/${r.headerDate.slice(2, 4)}/${r.headerDate.slice(4)}`) : '—'}</span>
          {r.errors.map((x) => <span key={x} className="err">✕ {x}</span>)}
          {r.warnings.map((x) => <span key={x} style={{ color: '#B45309', fontWeight: 600 }}>! {x}</span>)}
        </div>)}
        <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => ins[slot].current?.click()}>{f ? 'Replace file' : 'Choose file'}</button>
        <input ref={ins[slot]} type="file" accept=".csv,.txt,.xlsx,.xlsm,.xls" hidden onChange={(e) => { const x = e.target.files?.[0]; if (x) pick(slot, x); e.target.value = ''; }} />
      </div>);
  };
  return (
    <>
      <div className="rise"><span className="eyebrow">Step 3 of 6 · {s.draft?.cr || 'Your change'}</span><h1 className="h1">Add your BAU and post-change files</h1>
        <span className="pill good" style={{ marginTop: 8 }}>🔒 Never stored. Files are read in your browser for the analysis, then discarded.</span></div>
      {isSample && <div className="card rise row sample-note"><span>📎 Sample <b>{s.sample}</b>: {loadingSample ? 'attaching its pre-change and post-change files…' : 'its own pre-change and post-change files are attached. You can replace either with your own.'}</span>{!loadingSample && (s.files.a?.name !== `${s.sample}_BAU.csv` || s.files.b?.name !== `${s.sample}_post_change.csv`) && <button className="btn sm ghost" onClick={attachSample}>Re-attach sample files</button>}</div>}
      <div className="grid2 rise">{box('a', 'Pre-change · BAU (A)', 'BAU file')}{box('b', 'Post-change (B)', 'post-change file')}</div>
      <div className="card rise" style={{ display: 'grid', gap: 8 }}>
        <b>What Aanya needs</b><span className="note">{FORMAT}</span>
        <div className="row"><button className="chip" onClick={() => template(lay)}>⬇ Download template</button><span className="note mono" style={{ fontSize: 11.5 }}>{L.columns.join(' · ')}</span></div>
      </div>
      {err && <span className="err" role="alert">{err}</span>}
      {prog.run && <div className="card"><b>Comparing…</b><div className="bar" style={{ marginTop: 10 }}><i style={{ width: Math.round(prog.run.p * 100) + '%' }} /></div><span className="note">{fmt(prog.run.rows)} rows read</span></div>}
      <div className="row spread"><button className="btn ghost small" onClick={() => s.go('tests')}>← Test cases</button><button className="btn" disabled={!both || running} onClick={run}>{running ? 'Comparing…' : 'Compare and see results →'}</button></div>
    </>
  );
}
