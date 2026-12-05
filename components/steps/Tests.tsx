'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Shared } from '../App';
import { MicIcon } from '../Mic';
import { compile } from '@/lib/engine/expr';
import { layoutById, type Layout } from '@/lib/engine/layout';
import type { TestCase } from '@/lib/engine/types';
import { norm, useDictation } from '@/lib/client/voice';

const FIELDS: [keyof TestCase, string][] = [['scenario', 'Scenario'], ['field', 'Field'], ['applies_when', 'Applies when'], ['accepted_values', 'Accepted values']];
const ruleErr = (t: TestCase, L?: Layout) => { try { compile(t.when || 'true', L); compile(t.expect || 'true', L); return t.kind !== 'presence' && t.kind !== 'b_only' && (!t.expect || t.expect === 'true') ? 'No rule yet' : ''; } catch (e) { return (e as Error).message; } };
const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

export default function Tests(s: Shared) {
  // Older browsers cannot size a text box to its content: grow each one to fit its text.
  useEffect(() => { if (typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content')) return; document.querySelectorAll<HTMLTextAreaElement>('textarea.grow').forEach((el) => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; }); });
  const d = s.draft!; const tests = d.tests; const L = layoutById(d.layout); const ruleE = (t: TestCase) => ruleErr(t, L);
  const [q, setQ] = useState(''); const [tf, setTf] = useState<'all' | 'on' | 'off' | 'ba' | 'bad'>('all'); const [open, setOpen] = useState<string>('');
  const [busy, setBusy] = useState(''); const dict = useDictation(); const up = useRef<HTMLInputElement>(null);
  const setTests = (t: TestCase[]) => { s.setDraft({ ...d, tests: t }); s.setFinalised(false); };
  const upd = (id: string, patch: Partial<TestCase>) => setTests(tests.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const nextId = () => 'TC-' + String(tests.reduce((m, t) => Math.max(m, parseInt(t.id.replace(/\D/g, ''), 10) || 0), 0) + 1).padStart(2, '0');
  const add = () => { const id = nextId(); setTests([...tests, { id, scenario: '', field: '', applies_when: 'All accounts', accepted_values: '', kind: 'row', when: 'true', expect: 'true', source: 'Added by you', approved: true }]); setOpen(id); return id; };
  const del = (id: string) => setTests(tests.filter((t) => t.id !== id));
  const approved = tests.filter((t) => t.approved !== false);
  const bad = approved.filter((t) => ruleE(t));
  const canFinal = approved.length > 0 && bad.length === 0;
  const finalise = () => { if (!canFinal) return false; s.setFinalised(true); s.toast(approved.length + ' test cases finalised. Data upload unlocked.'); s.go('data'); return true; };
  const writeRules = async (ids: string[]) => {
    setBusy('Aanya is writing the rules…');
    const r = await fetch('/api/ai/draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'translate', text: s.hld?.text || '', tests: tests.filter((t) => ids.includes(t.id)).map(({ id, scenario, field, applies_when, accepted_values }) => ({ id, scenario, field, applies_when, accepted_values })) }) }).then((x) => x.json()).catch(() => ({ ok: false }));
    setBusy('');
    if (!r.ok) { s.toast(r.ai === false ? 'AI is not connected. Open “Rule” to write it yourself.' : 'Could not write the rules. Try again.'); return; }
    const by = new Map<string, TestCase>(r.tests.map((t: TestCase) => [t.id, t]));
    setTests(tests.map((t) => { const x = by.get(t.id); return x ? { ...t, kind: x.kind, when: x.when, expect: x.expect } : t; }));
  };
  const upload = async (file: File) => {
    const XLSX = await import('xlsx'); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false });
    const key = (r: Record<string, string>, ...ks: string[]) => { for (const k of Object.keys(r)) if (ks.includes(k.trim().toLowerCase().replace(/\s+/g, '_'))) return String(r[k]).trim(); return ''; };
    const got: TestCase[] = rows.map((r, i) => ({ id: key(r, 'test_case_id', 'id', 'test_case') || 'TC-' + String(i + 1).padStart(2, '0'), scenario: key(r, 'scenario', 'description'), field: key(r, 'field', 'fields'), applies_when: key(r, 'applies_when', 'when_text', 'condition') || 'All accounts', accepted_values: key(r, 'accepted_values', 'expected'), kind: (key(r, 'kind') || 'row') as TestCase['kind'], when: key(r, 'when', 'rule_when') || 'true', expect: key(r, 'expect', 'rule', 'rule_expect') || 'true', source: 'Uploaded by you', approved: true })).filter((t) => t.scenario);
    if (!got.length) { s.toast('No test cases found. Columns: test_case_id, scenario, field, applies_when, accepted_values.'); return; }
    // keep rules the library already knows for the same ids and wording
    const lib = new Map(tests.map((t) => [t.id + '|' + t.scenario.toLowerCase(), t]));
    const merged = got.map((t) => { const k = lib.get(t.id + '|' + t.scenario.toLowerCase()); return k && t.expect === 'true' ? { ...t, kind: k.kind, when: k.when, expect: k.expect } : t; });
    s.setDraft({ ...d, tests: merged, source: 'manual' }); s.setFinalised(false); s.toast(merged.length + ' test cases loaded from ' + file.name + '.');
    const missing = merged.filter((t) => ruleE(t)).map((t) => t.id); if (missing.length) writeRules(missing);
  };

  const shown = useMemo(() => tests.filter((t) => { const hay = [t.id, t.scenario, t.field, t.applies_when, t.accepted_values].join(' ').toLowerCase().replace(/_/g, ' '); return (!q || hay.includes(q.toLowerCase().replace(/_/g, ' '))) && (tf === 'all' || (tf === 'on' ? t.approved !== false : tf === 'off' ? t.approved === false : tf === 'ba' ? /you/i.test(t.source || '') : !!ruleE(t))); }), [tests, q, tf]);

  useEffect(() => {
    const pick = (t: string) => { const m = t.match(/(?:tc|test case)\s*-?\s*0?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)/); return m ? 'TC-' + String(NUM[m[1]] || +m[1]).padStart(2, '0') : ''; };
    s.guide({
      message: s.finalised ? `Finalised: ${approved.length} test cases. Data upload is unlocked.` : bad.length ? `${bad.length} test case${bad.length > 1 ? 's need' : ' needs'} a rule before I can run ${bad.length > 1 ? 'them' : 'it'}. Open Rule, or ${'say write the rules'}.` : `I drafted ${tests.length} test cases${d.cr ? ' for ' + d.cr : ''}. Edit any cell by voice or keyboard, add or delete, then finalise.`,
      next: s.finalised ? 'Say upload data.' : 'Say finalise when they look right.',
      sugg: s.finalised ? ['upload data', 'add a test case'] : ['finalise', 'set TC-02 scenario to …', 'approve all'],
      context: { cr: d.cr, tests: tests.map((t) => `${t.id}: ${t.scenario} | ${t.field} | when ${t.applies_when} | accept ${t.accepted_values}${t.approved === false ? ' (unticked)' : ''}`) },
      acts: [
        { id: 'finalise', label: 'Finalise the test cases', w: ['finalise', 'finalize', 'confirm', 'looks good', 'all good', 'lock', 'go ahead'], say: () => (canFinal ? 'Finalising ' + approved.length + ' test cases. Data upload is unlocked.' : bad.length ? bad.map((t) => t.id).join(', ') + ' still need a rule.' : 'Tick at least one test case first.'), run: () => finalise() },
        { id: 'approve_all', label: 'Approve all test cases', w: ['approve all', 'tick all', 'select all'], say: 'All test cases approved.', run: () => setTests(tests.map((t) => ({ ...t, approved: true }))) },
        { id: 'add', label: 'Add a test case', w: ['add', 'new test', 'another test', 'one more'], say: 'Added a new test case at the end. Tell me its scenario, for example set ' + nextId() + ' scenario to closed accounts keep their close date.', run: () => add() },
        { id: 'delete', label: 'Delete a test case', w: ['delete', 'remove', 'drop'], say: (t) => { const id = pick(t); return id && tests.some((x) => x.id === id) ? 'Deleted ' + id + '.' : 'Which one? Say delete test case 2, for example.'; }, run: (t) => { const id = pick(t); if (id) del(id); } },
        { id: 'untick', label: 'Untick a test case', w: ['untick', 'exclude', 'skip test'], say: (t) => (pick(t) ? 'Unticked ' + pick(t) + '. It will not run.' : 'Which test case?'), run: (t) => { const id = pick(t); if (id) upd(id, { approved: false }); } },
        { id: 'edit', label: 'Change a cell of a test case', w: ['scenario', 'accepted value', 'accepted values', 'applies when', 'field', 'set tc', 'change tc', 'update tc', 'edit tc'], say: (t, raw) => {
            const id = pick(t); const fm = raw.toLowerCase().match(/(scenario|accepted values?|applies when|field)\s+(?:to|is|as|should be|=)?\s*(.+)$/);
            if (!id || !fm || !tests.some((x) => x.id === id)) return 'Tell me which test case and what to change. For example: set TC-02 accepted values to whole number above zero.';
            const k = /accepted/.test(fm[1]) ? 'accepted_values' : /field/.test(fm[1]) ? 'field' : /when/.test(fm[1]) ? 'applies_when' : 'scenario';
            const v = norm('text', raw.slice(raw.toLowerCase().indexOf(fm[2])));
            upd(id, { [k]: k === 'field' ? v.toLowerCase().replace(/\s+/g, '_') : v } as Partial<TestCase>); return 'Updated ' + id + '. ' + (k === 'scenario' ? 'Scenario' : k.replace('_', ' ')) + ' is now ' + v + '.'; } },
        { id: 'write_rules', label: 'Write rules for test cases without one', w: ['write the rules', 'write rules', 'fix the rules'], say: bad.length ? 'Writing rules for ' + bad.map((t) => t.id).join(', ') + '.' : 'Every test case already has a rule.', run: () => { if (bad.length) writeRules(bad.map((t) => t.id)); } },
        { id: 'search', label: 'Search test cases', w: ['search', 'find', 'filter'], say: (t) => { const x = t.replace(/^.*?(search for|search|find|filter)\s+/, '').replace(/test cases?( for| about)?\s*/, '').trim(); setQ(x); return x ? 'Showing test cases about ' + x + '.' : 'What should I look for?'; } },
        { id: 'show_all', label: 'Show all test cases', w: ['show all', 'clear search', 'all test cases'], say: 'Showing all test cases.', run: () => { setQ(''); setTf('all'); } },
        { id: 'upload_data', label: 'Go to data upload', w: ['upload data', 'next', 'continue', 'proceed', 'uat data'], say: s.finalised ? 'Opening the data upload.' : 'Finalise the test cases first. Say finalise.', run: () => { if (s.finalised) s.go('data'); } },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tests, s.finalised, q]);

  return (
    <>
      <div className="row spread rise" style={{ alignItems: 'flex-end' }}>
        <div><span className="eyebrow">Step 2 of 6 · {d.cr || 'Your change'}</span><h1 className="h1">Test cases</h1><p className="sub">{d.source === 'ai' ? 'Drafted by Aanya from your HLD and the specification.' : d.source === 'library' ? 'From the sample library for this change.' : 'Write or upload your own.'} Edit anything.</p></div>
        <div className="row"><button className="btn ghost small" onClick={() => up.current?.click()}>⬆ Upload my own · Excel / CSV</button><button className="btn ghost small" onClick={() => add()}>+ Add test case</button>
          <input ref={up} type="file" accept=".csv,.xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} /></div>
      </div>
      {d.vars.length > 0 && <div className="card rise row" style={{ padding: 16 }}>✨ <span>Impacted variables:</span>{d.vars.map((v) => <span key={v} className="pill soft mono">{v}</span>)}</div>}
      <div className="row rise">
        <span className="field searchbox"><input className="input" type="search" aria-label="Search test cases" placeholder="Search test cases, or tap the mic" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className={'mic' + (dict.on === 'q' ? ' on' : '')} aria-label="Say what to search for" onClick={() => dict.start('q', (t) => setQ(t.replace(/[.]+$/, '')))}><MicIcon /></button></span>
        {([['all', 'All ' + tests.length], ['on', 'Approved ' + approved.length], ['off', 'Unticked ' + (tests.length - approved.length)], ['ba', 'Added by you'], ['bad', 'Need a rule ' + bad.length]] as const).map(([k, l]) => <button key={k} className="chip" aria-pressed={tf === k} onClick={() => setTf(k)}>{l}</button>)}
        <button className="btn ghost small" style={{ marginLeft: 'auto', borderColor: 'var(--good)', color: 'var(--goodInk)' }} onClick={() => setTests(tests.map((t) => ({ ...t, approved: true })))}>✓ Approve all</button>
      </div>
      <span className="note">Showing {shown.length} of {tests.length} test cases{busy ? ' · ' + busy : ''}</span>
      {dict.msg && <span className="err">{dict.msg}</span>}
      <section style={{ display: 'grid', gap: 12 }}>
        {shown.map((t) => { const e = ruleE(t); const on = t.approved !== false; return (
          <div key={t.id} className="card" style={{ padding: 16, border: '1px solid ' + (e && on ? 'var(--bad)' : 'var(--line)'), opacity: on ? 1 : 0.6, display: 'grid', gap: 10 }}>
            <div className="tcard">
              <input type="checkbox" aria-label={'Approve ' + t.id} checked={on} onChange={(x) => upd(t.id, { approved: x.target.checked })} style={{ width: 22, height: 22, marginTop: 22, accentColor: 'var(--accent)' }} />
              <div className="tcard-id"><b style={{ fontSize: 17 }}>{t.id}</b><div style={{ fontSize: 11, fontWeight: 700, color: 'var(--deep)' }}>{t.source}</div></div>
              <div className="tcard-fields">
                {FIELDS.map(([k, l]) => (<label key={k} style={{ display: 'grid', gap: 4, gridColumn: k === 'scenario' ? '1 / -1' : undefined }}><span className="label" style={{ fontSize: 10.5 }}>{l}</span>
                  <span className="field"><textarea rows={1} className={'input grow' + (k === 'field' ? ' mono' : '')} value={String(t[k] ?? '')} onChange={(x) => upd(t.id, { [k]: x.target.value } as Partial<TestCase>)} />
                  <button type="button" className={'mic' + (dict.on === t.id + k ? ' on' : '')} style={{ width: 28, height: 28 }} aria-label={'Dictate ' + t.id + ' ' + l} onClick={() => dict.start(t.id + k, (v) => upd(t.id, { [k]: k === 'field' ? v.toLowerCase().replace(/\s+/g, '_') : norm('text', v) } as Partial<TestCase>))}><MicIcon size={13} /></button></span></label>))}
              </div>
              <button className="chip tcard-del" style={{ color: 'var(--badInk)', borderColor: '#FECDD3' }} aria-label={'Delete ' + t.id} onClick={() => del(t.id)}>🗑</button>
            </div>
            <div className="row tcard-foot">
              <button className="chip" onClick={() => setOpen(open === t.id ? '' : t.id)}>{open === t.id ? '▾' : '▸'} Rule</button>
              {e ? <span className="pill bad">{e.length > 80 ? e.slice(0, 80) + '…' : e}</span> : <span className="pill good">Rule ready</span>}
              {e && <button className="chip" onClick={() => writeRules([t.id])}>✨ Ask Aanya to write it</button>}
            </div>
            {open === t.id && (<div className="grid2" style={{ paddingLeft: 130 }}>
              <label style={{ display: 'grid', gap: 4 }}><span className="label">Applies to (when)</span><input className="input mono" style={{ fontSize: 12.5, paddingRight: 12 }} value={t.when} onChange={(x) => upd(t.id, { when: x.target.value })} /></label>
              <label style={{ display: 'grid', gap: 4 }}><span className="label">Must be true (expect)</span><input className="input mono" style={{ fontSize: 12.5, paddingRight: 12 }} value={t.expect} onChange={(x) => upd(t.id, { expect: x.target.value })} /></label>
              <label style={{ display: 'grid', gap: 4 }}><span className="label">Checks</span><select className="input" value={t.kind} onChange={(x) => upd(t.id, { kind: x.target.value as TestCase['kind'] })}><option value="row">Accounts in both files</option><option value="a_only">Accounts only in BAU (A − B)</option><option value="b_only">Accounts only in post-change (B − A)</option><option value="presence">Same accounts in both</option><option value="file">File header and trailer</option></select></label>
              <span className="note" style={{ alignSelf: 'end' }}>A.FIELD is BAU, B.FIELD is post-change. Example: B.ACCT_STAT == 8 && num(B.CURR_BAL) == 0 → isMonthEnd(B.DFLT_STS_F_ST)</span>
            </div>)}
          </div>); })}
      </section>
      <div className="row spread rise"><span><b>{approved.length}</b> of {tests.length} test cases approved</span><button className="btn" disabled={!canFinal} onClick={finalise}>Finalise test cases →</button></div>
    </>
  );
}
