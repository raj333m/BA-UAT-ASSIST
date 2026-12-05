'use client';
import { useEffect } from 'react';
import type { Shared } from '../App';
import Exports, { EXPORTS, pack } from './Exports';
import Recon from './Recon';
const fmt = (n: number) => n.toLocaleString('en-IN');
export default function Summary(s: Shared) {
  const r = s.result!; const tests = (s.draft?.tests || []).filter((t) => t.approved !== false);
  const pass = r.tc.filter((t) => t.pass).length; const fit = r.verdict === 'fit';
  const failing = r.tc.filter((t) => !t.pass);
  const fields = Object.entries(r.byField).sort((a, b) => b[1] - a[1]); const maxF = Math.max(1, ...fields.map((f) => f[1]));
  const why = failing.map((t) => { const tc = tests.find((x) => x.id === t.id); return `${t.id} (${tc?.scenario}) failed on ${fmt(t.failed)} ${t.failed === 1 ? 'account' : 'accounts'}${t.failing.length ? ', for example ' + t.failing.slice(0, 2).join(' and ') : ''}`; });
  useEffect(() => {
    s.guide({
      message: fit ? `Fit for go-live. All ${r.tc.length} test cases passed across ${fmt(r.recordsA)} BAU records and ${fmt(r.valuesChanged)} changed values.` : `Not fit for go-live yet. ${pass} of ${r.tc.length} test cases pass. ${fmt(r.accountsNotAsExpected)} ${r.accountsNotAsExpected === 1 ? 'account is' : 'accounts are'} not as expected.`,
      next: 'Say show the details, or export as Excel.',
      sugg: fit ? ['show the details', 'export as PDF', 'give feedback'] : ['why did it fail?', 'show the details', 'export as Excel'],
      ask: fit ? null : { q: 'Shall I walk you through the failures?', opts: [{ label: 'Yes, walk me through', say: why.join('. ') + '. The details page shows every account and why.' }, { label: 'Show the details', say: 'Opening the detailed analysis.', run: () => s.go('details') }] },
      context: { verdict: fit ? 'fit' : 'not fit', records: { bau: r.recordsA, post: r.recordsB, both: r.both, aMinusB: r.aMinusB.length, bMinusA: r.bMinusA.length }, valuesChanged: r.valuesChanged, counts: r.counts, tests: r.tc.map((t) => { const tc = tests.find((x) => x.id === t.id); return `${t.id} ${tc?.scenario}: ${t.pass ? 'pass' : 'FAIL ' + t.failed + ' e.g. ' + t.failing.slice(0, 5).join(' ')}`; }), byField: r.byField },
      acts: [
        { id: 'why', label: 'Explain why it failed', w: ['why', 'what failed', 'defect', 'missed', 'problem', 'fail', 'wrong'], say: failing.length ? why.join('. ') + '.' : 'Nothing failed. Every test case passed.' },
        { id: 'details', label: 'Open the detailed analysis', w: ['detail', 'drill', 'a minus b', 'deep dive', 'next', 'continue'], say: 'Opening the detailed analysis.', run: () => s.go('details') },
        { id: 'go_live', label: 'Give the go-live verdict', w: ['go live', 'verdict', 'can we', 'ready', 'sign off'], say: fit ? 'Yes. Every test case passed, so it is fit for go-live.' : `Not yet. ${pass} of ${r.tc.length} test cases pass. Fix the failing ones and rerun.` },
        ...(['csv', 'excel', 'pdf', 'word'] as const).map((k) => ({ id: 'export_' + k, label: 'Export as ' + k, w: k === 'excel' ? ['excel', 'xlsx', 'spreadsheet'] : k === 'word' ? ['word', 'docx'] : [k], say: 'Exporting as ' + k.toUpperCase() + '.', run: () => { EXPORTS[k](pack(s)); } })),
        { id: 'feedback', label: 'Give feedback', w: ['feedback'], say: 'Opening feedback.', run: () => s.go('feedback') },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);
  return (
    <>
      <div className="row spread rise" style={{ alignItems: 'flex-end' }}>
        <div><span className="eyebrow">Step 4 of 6 · {s.draft?.cr}</span><h1 className="h1">Summary</h1><p className="sub">BAU file (A) vs post-change file (B) · {fmt(r.recordsA)} accounts · compared in {(r.ms / 1000).toFixed(1)} s</p><p className="note basis">📎 Based only on: {s.hld?.name ? <b>{s.hld.name}</b> : 'test cases you entered'} · pre-change <b>{s.files.a?.name}</b> · post-change <b>{s.files.b?.name}</b> · checked against the 2007 specification layout.</p></div>
        <Exports {...s} />
      </div>
      <section className="card rise row" style={{ borderLeft: '8px solid ' + (fit ? 'var(--good)' : 'var(--bad)'), gap: 20 }}>
        <div style={{ width: 60, height: 60, borderRadius: 18, background: fit ? 'var(--good)' : 'var(--bad)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 30, fontWeight: 900 }}>{fit ? '✓' : '!'}</div>
        <div style={{ flex: '1 1 300px' }}><span className="eyebrow" style={{ color: fit ? 'var(--goodInk)' : 'var(--badInk)' }}>Go-live verdict</span><div className="display" style={{ fontSize: 28, fontWeight: 700 }}>{fit ? 'Fit for go-live' : 'Not fit for go-live yet'}</div>
          <span className="sub">{pass} of {r.tc.length} test cases pass · {fmt(r.accountsNotAsExpected)} account{r.accountsNotAsExpected === 1 ? '' : 's'} not as expected</span></div>
        <button className="btn" onClick={() => s.go('details')}>See detailed analysis →</button>
      </section>
      <section className="kpis k3 rise">
        {[[fmt(r.recordsA), 'BAU records (A)', 'var(--accent)'], [fmt(r.recordsB), 'post-change records (B)', 'var(--accent2)'], [fmt(r.valuesChanged), 'values changed', 'var(--accent)'], [fmt(r.counts.e), 'as expected', 'var(--good)'], [fmt(r.counts.u), 'not as expected', 'var(--bad)'], [fmt(r.aMinusB.length) + ' / ' + fmt(r.bMinusA.length), 'A − B / B − A', '#64748B']].map(([v, k, c]) => <div key={k} className="kpi" style={{ borderTopColor: c }}><b>{v}</b><span>{k}</span></div>)}
      </section>
      <Recon r={r} />
      <section className="card rise" style={{ display: 'grid', gap: 12 }}>
        <b style={{ fontSize: 18 }}>Test cases</b>
        {r.tc.map((t) => { const tc = tests.find((x) => x.id === t.id); const pct = t.checked ? Math.round(((t.checked - t.failed) / t.checked) * 1000) / 10 : 100; return (
          <div key={t.id} className="tcrow">
            <b className="tc-id">{t.id}</b><div className="tc-main"><div style={{ fontSize: 14, fontWeight: 600 }}>{tc?.scenario}</div><div className="bar" style={{ marginTop: 6 }}><i style={{ width: pct + '%', background: t.pass ? 'var(--good)' : 'var(--bad)' }} /></div></div>
            <span className="note tc-n">{fmt(t.checked - t.failed)} / {fmt(t.checked)}</span><span className={'tc-res pill ' + (t.pass ? 'good' : 'bad')}>{t.pass ? 'Pass' : 'Fail ' + fmt(t.failed)}</span>
          </div>); })}
      </section>
      {fields.length > 0 && <section className="card rise" style={{ display: 'grid', gap: 10 }}>
        <b style={{ fontSize: 18 }}>Where the values changed</b>
        {fields.slice(0, 10).map(([f, n]) => <div key={f} className="fieldrow"><span className="mono" style={{ fontSize: 13 }}>{f}</span><div className="bar"><i style={{ width: (n / maxF) * 100 + '%' }} /></div><span className="note">{fmt(n)}</span></div>)}
      </section>}
      <div className="row spread"><button className="btn ghost small" onClick={() => s.go('data')}>← Data</button><button className="btn" onClick={() => s.go('details')}>Detailed analysis →</button></div>
    </>
  );
}
