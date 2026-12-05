'use client';
import { useEffect, useMemo, useState } from 'react';
import type { Shared } from '../App';
import Exports, { EXPORTS, pack } from './Exports';
import { MicIcon } from '../Mic';
import { spoken, useDictation } from '@/lib/client/voice';
const fmt = (n: number) => n.toLocaleString('en-IN');
const PAGE = 50;
const LBL = { e: 'As expected', u: 'Not as expected', n: 'Not covered' } as const;
export default function Details(s: Shared) {
  const r = s.result!; const tests = (s.draft?.tests || []).filter((t) => t.approved !== false);
  const [st, setSt] = useState<'all' | 'u' | 'e' | 'n'>(r.counts.u ? 'u' : 'all'); const [tc, setTc] = useState('all'); const [q, setQ] = useState(''); const [pg, setPg] = useState(0);
  const dict = useDictation();
  const qn = q.toUpperCase().replace(/\s+/g, '');
  const hits = useMemo(() => r.changes.filter((c) => (st === 'all' || c[5] === st) && (tc === 'all' || c[4].split(', ').includes(tc)) && (!qn || c[0].includes(qn) || c[1].toUpperCase().includes(qn))), [r, st, tc, qn]);
  const pages = Math.max(1, Math.ceil(hits.length / PAGE)); const p = Math.min(pg, pages - 1); const view = hits.slice(p * PAGE, p * PAGE + PAGE);
  const aOnly = tests.find((t) => t.kind === 'a_only'); const bOnly = tests.find((t) => t.kind === 'b_only'); const pres = tests.find((t) => t.kind === 'presence');
  const tcRes = (id: string) => r.tc.find((x) => x.id === id);
  const accountQ = (t: string) => { const w = t.replace(/^.*?(find|search|look up|account)\s+/, ''); const d = spoken(w); return d || w.trim().toUpperCase(); };
  const ex = (r.changes.find((c) => c[5] === 'u') || r.changes[0] || ['0000'])[0].slice(-4);
  useEffect(() => {
    s.guide({
      message: r.counts.u ? `These are the ${fmt(r.counts.u)} values that are not what the test cases expect, each with the reason. Filter, search an account, or export.` : `Every changed value is what the test cases expect. A − B is ${fmt(r.aMinusB.length)} and B − A is ${fmt(r.bMinusA.length)}.`,
      next: `Say find account ${ex}, show TC-02, or next page.`,
      sugg: ['show only the misses', 'find account ' + ex, 'export as Excel'],
      context: { aMinusB: r.aMinusB.length, bMinusA: r.bMinusA.length, aMinusBSample: r.aMinusB.slice(0, 10), bMinusASample: r.bMinusA.slice(0, 10), notExpected: r.changes.filter((c) => c[5] === 'u').slice(0, 25).map((c) => `${c[0]} ${c[1]} ${c[2]}→${c[3]} ${c[4]}: ${c[6]}`), showing: { status: st, tc, q, page: p + 1, pages } },
      acts: [
        { id: 'misses', label: 'Show only values not as expected', w: ['not as expected', 'misses', 'failures', 'failed', 'problems', 'errors'], say: 'Showing the ' + fmt(r.counts.u) + ' values that are not as expected.', run: () => { setSt('u'); setPg(0); } },
        { id: 'passes', label: 'Show only values as expected', w: ['as expected', 'passed', 'passes', 'good ones'], say: 'Showing the values that changed as expected.', run: () => { setSt('e'); setPg(0); } },
        { id: 'all', label: 'Show every changed value', w: ['show all', 'everything', 'clear filter', 'reset'], say: 'Showing every changed value.', run: () => { setSt('all'); setTc('all'); setQ(''); setPg(0); } },
        { id: 'tc', label: 'Filter by a test case', w: ['tc', 'test case'], say: (t) => { const m = t.match(/(?:tc|test case)\s*0?(\d+)/); if (!m) return 'Say a test case, for example show TC-01.'; const id = 'TC-' + m[1].padStart(2, '0'); setTc(id); setPg(0); return 'Showing the values checked by ' + id + '.'; } },
        { id: 'find', label: 'Find an account', w: ['find', 'search', 'look up', 'account'], say: (t) => { const x = accountQ(t); setQ(x); setPg(0); return x ? 'Searching for ' + x + '.' : 'Say the account number.'; } },
        { id: 'next', label: 'Next page', w: ['next page', 'more rows', 'show more'], say: 'Next page.', run: () => setPg((x) => Math.min(pages - 1, x + 1)) },
        { id: 'prev', label: 'Previous page', w: ['previous page', 'go back a page'], say: 'Previous page.', run: () => setPg((x) => Math.max(0, x - 1)) },
        { id: 'amb', label: 'Explain A minus B and B minus A', w: ['a minus b', 'b minus a', 'missing', 'extra', 'dropped', 'added'], say: `A − B has ${fmt(r.aMinusB.length)} accounts that are only in the BAU file. B − A has ${fmt(r.bMinusA.length)} accounts that are only in the post-change file.` + (r.aMinusB.length || r.bMinusA.length ? ' The cards above say which test case allows them and which do not.' : ' The change did not drop or add any account.') },
        ...(['csv', 'excel', 'pdf', 'word'] as const).map((k) => ({ id: 'export_' + k, label: 'Export as ' + k, w: k === 'excel' ? ['excel', 'xlsx'] : k === 'word' ? ['word', 'docx'] : [k], say: 'Exporting as ' + k.toUpperCase() + '.', run: () => { EXPORTS[k](pack(s)); } })),
        { id: 'feedback', label: 'Give feedback', w: ['feedback', 'finish', 'done'], say: 'Thank you! Opening feedback.', run: () => s.go('feedback') },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, st, tc, q, p, pages]);

  const recCard = (title: string, list: string[], t: typeof aOnly) => { const res = t ? tcRes(t.id) : pres ? tcRes(pres.id) : undefined; const bad = res ? new Set(res.failing) : new Set<string>(); return (
    <div className="card" style={{ display: 'grid', gap: 8 }}>
      <div className="row spread"><b>{title}</b><span className={'pill ' + (list.length && bad.size ? 'bad' : 'good')}>{fmt(list.length)} account{list.length === 1 ? '' : 's'}</span></div>
      <span className="note">{!list.length ? 'None. No account was ' + (title.startsWith('A') ? 'dropped by' : 'added by') + ' the change.' : t ? `${t.id}: ${t.accepted_values}. ${fmt(list.filter((x) => bad.has(x)).length)} not allowed, ${fmt(list.filter((x) => !bad.has(x)).length)} allowed.` : 'No test case allows ' + (title.startsWith('A') ? 'dropping' : 'adding') + ' accounts, so each of these is a defect.'}</span>
      {list.length > 0 && <div className="row" style={{ gap: 6 }}>{list.slice(0, 24).map((x) => <span key={x} className={'pill mono ' + (bad.has(x) || !t ? 'bad' : 'grey')}>{x}</span>)}{list.length > 24 && <span className="note">+ {fmt(list.length - 24)} more in the export</span>}</div>}
    </div>); };
  return (
    <>
      <div className="row spread rise" style={{ alignItems: 'flex-end' }}>
        <div><span className="eyebrow">Step 5 of 6 · {s.draft?.cr}</span><h1 className="h1">Detailed analysis</h1><p className="sub">Every changed value, A next to B, with the test case and why.</p></div>
        <Exports {...s} />
      </div>
      <section className="kpis rise">{[[fmt(r.both), 'accounts in both', 'var(--accent)'], [fmt(r.valuesChanged), 'values changed', 'var(--accent2)'], [fmt(r.counts.e), 'as expected', 'var(--good)'], [fmt(r.counts.u), 'not as expected', 'var(--bad)'], [fmt(r.counts.n), 'not covered', '#64748B']].map(([v, k, c]) => <div key={k} className="kpi" style={{ borderTopColor: c }}><b>{v}</b><span>{k}</span></div>)}</section>
      <section className="grid2 rise">{recCard('A − B · only in the BAU file', r.aMinusB, aOnly)}{recCard('B − A · only in the post-change file', r.bMinusA, bOnly)}</section>
      <section className="rise" style={{ display: 'grid', gap: 10 }}>
        <b style={{ fontSize: 18 }}>Test cases</b>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 10 }}>{r.tc.map((x) => { const t = tests.find((y) => y.id === x.id); return (
          <button key={x.id} type="button" className="card" onClick={() => { setTc(x.id); setPg(0); }} style={{ textAlign: 'left', padding: 16, border: '1px solid ' + (tc === x.id ? 'var(--accent)' : 'transparent'), display: 'grid', gap: 6 }}>
            <div className="row spread"><b>{x.id}</b><span className={'pill ' + (x.pass ? 'good' : 'bad')}>{x.pass ? 'Pass' : 'Fail ' + fmt(x.failed)}</span></div>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{t?.scenario}</span><span className="note">{t?.applies_when} → {t?.accepted_values} · checked {fmt(x.checked)}</span>
            {x.failing.length > 0 && <div className="row" style={{ gap: 5 }}>{x.failing.slice(0, 6).map((a) => <span key={a} className="pill bad mono">{a}</span>)}{x.failed > 6 && <span className="note">+{fmt(x.failed - 6)}</span>}</div>}
          </button>); })}</div>
      </section>
      <section className="rise" style={{ display: 'grid', gap: 10 }}>
        <b style={{ fontSize: 18 }}>Changes and why</b>
        <div className="row">
          <span className="field" style={{ maxWidth: 320 }}><input className="input" type="search" aria-label="Search account or field" placeholder="Search account or field, or tap the mic" value={q} onChange={(e) => { setQ(e.target.value); setPg(0); }} />
            <button type="button" className={'mic' + (dict.on === 'q' ? ' on' : '')} aria-label="Say an account number" onClick={() => dict.start('q', (t) => { setQ(accountQ(t.toLowerCase())); setPg(0); })}><MicIcon /></button></span>
          {([['all', 'All ' + fmt(r.changes.length)], ['u', 'Not as expected ' + fmt(r.counts.u)], ['e', 'As expected ' + fmt(r.counts.e)], ['n', 'Not covered ' + fmt(r.counts.n)]] as const).map(([k, l]) => <button key={k} className="chip" aria-pressed={st === k} onClick={() => { setSt(k); setPg(0); }}>{l}</button>)}
          <select className="input" aria-label="Filter by test case" style={{ width: 170, minHeight: 38, paddingRight: 10 }} value={tc} onChange={(e) => { setTc(e.target.value); setPg(0); }}><option value="all">All test cases</option>{r.tc.map((x) => <option key={x.id} value={x.id}>{x.id}</option>)}</select>
        </div>
        <div className="card" style={{ padding: 0, overflow: 'auto' }}>
          <table className="table resp"><thead><tr><th>Account · field</th><th>A (BAU) → B (post-change)</th><th>Test case</th><th>Result and why</th></tr></thead>
            <tbody>{view.map((c, i) => (<tr key={c[0] + c[1] + i} style={{ background: c[5] === 'u' ? '#FFFBFB' : undefined }}>
              <td data-l="Account · field"><b>{c[0]}</b><div className="mono" style={{ fontSize: 12.5, color: 'var(--muted)' }}>{c[1]}</div></td>
              <td data-l="A → B" className="mono ab"><span style={{ color: 'var(--faint)', textDecoration: c[2] !== c[3] ? 'line-through' : undefined }}>{c[2] || '∅'}</span> <b style={{ color: 'var(--deep)' }}>→</b> <b>{c[3] || '∅'}</b></td>
              <td data-l="Test case" style={{ fontWeight: 700, fontSize: 13 }}>{c[4] || '—'}</td>
              <td data-l="Result"><span className={'pill ' + (c[5] === 'u' ? 'bad' : c[5] === 'e' ? 'good' : 'grey')}>{LBL[c[5]]}</span><div style={{ fontSize: 13.5, marginTop: 6, color: c[5] === 'u' ? 'var(--badInk)' : '#3B4A54', lineHeight: 1.5 }}>{c[6]}</div></td>
            </tr>))}</tbody></table>
          {!view.length && <p className="note" style={{ padding: 20 }}>No changes match. Clear the search or filters.</p>}
          <div className="row spread" style={{ padding: '12px 16px', background: 'var(--soft2)' }}>
            <span className="note" style={{ fontWeight: 700 }}>{hits.length ? `Showing ${fmt(p * PAGE + 1)}–${fmt(p * PAGE + view.length)} of ${fmt(hits.length)}` : ''}{r.changesTruncated ? ' · list capped at 20 lakh; exports hold every record' : ''}</span>
            <span className="row" style={{ gap: 8 }}><button className="chip" disabled={p === 0} onClick={() => setPg(p - 1)} aria-label="Previous page">‹</button><b style={{ fontSize: 13 }}>Page {p + 1} of {fmt(pages)}</b><button className="chip" disabled={p >= pages - 1} onClick={() => setPg(p + 1)} aria-label="Next page">›</button></span>
          </div>
        </div>
        <span className="note">⚡ Compared {fmt(r.recordsA + r.recordsB)} records in {(r.ms / 1000).toFixed(1)} seconds, in your browser.</span>
      </section>
      <div className="row spread"><button className="btn ghost small" onClick={() => s.go('summary')}>← Summary</button><button className="btn" onClick={() => s.go('feedback')}>Next: feedback →</button></div>
    </>
  );
}
