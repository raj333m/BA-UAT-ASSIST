'use client';
import { useEffect, useRef, useState } from 'react';
import type { Shared } from '../App';
import { hldSummary, hldText } from '@/lib/client/hld';
import { findLibrary } from '@/lib/library';

const STEPS = ['Reading the document', 'Finding the change and impacted fields', 'Matching business rules to the specification', 'Drafting executable test cases'];
import { SAMPLES, sampleFile, sampleUrl } from '@/lib/samples';

export default function Hld(s: Shared) {
  const [phase, setPhase] = useState<'idle' | 'reading' | 'done' | 'error'>(s.draft ? 'done' : 'idle');
  const [at, setAt] = useState(0); const [err, setErr] = useState(''); const [over, setOver] = useState(false);
  const [info, setInfo] = useState<{ cr: string; rules: number; words: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const read = async (file: File) => {
    setErr(''); setPhase('reading'); setAt(0);
    const tick = setInterval(() => setAt((x) => Math.min(x + 1, 3)), 1400);
    try {
      if (!/\.(docx|pdf|txt|md)$/i.test(file.name)) throw new Error('Please upload the HLD as Word (.docx), PDF, or text.');
      const text = await hldText(file); if (text.trim().length < 80) throw new Error('This file has almost no text. Is it a scanned image?');
      const sum = hldSummary(text); setInfo(sum); s.setHld({ name: file.name, text });
      let draft = null as Shared['draft'];
      const r = await fetch('/api/ai/draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }).then((x) => x.json()).catch(() => ({ ok: false, ai: false }));
      if (r.ok) draft = { cr: r.cr || sum.cr, title: r.title || '', vars: r.vars || [], tests: r.tests, source: 'ai', layout: r.layout || 'uat15' };
      else { const lib = findLibrary(text); if (lib) draft = { cr: lib.id, title: lib.title, vars: lib.vars, tests: lib.tests.map((t) => ({ ...t, source: 'Sample library' })), source: 'library', layout: lib.layout }; }
      clearInterval(tick); setAt(4);
      if (!draft) { setPhase('error'); setErr(r.ai === false ? 'Automatic drafting for your own HLDs is coming soon. For now, add your test cases on the next step: type them, speak them, or upload them from Excel or CSV.' : 'I could not draft test cases from this HLD this time. You can add them yourself on the next step: type them, speak them, or upload them from Excel or CSV.'); s.setDraft({ cr: sum.cr, title: '', vars: [], tests: [], source: 'manual', layout: /account_status|Regulatory 2007 layout/.test(text) ? 'reg2007' : 'uat15' }); return; }
      s.setDraft(draft); s.setFinalised(false); s.setResult(null); setPhase('done');
    } catch (e) { clearInterval(tick); setPhase('error'); setErr((e as Error).message); }
  };

  useEffect(() => {
    const d = s.draft;
    s.guide(phase === 'reading' ? { message: 'Reading your HLD now. ' + STEPS[Math.min(at, 3)] + '…', sugg: ['is my data safe?'] }
      : phase === 'done' && d ? { message: `Your HLD is read. I drafted ${d.tests.length} test cases for ${d.cr || 'this change'}${d.vars.length ? ', covering ' + d.vars.join(', ') : ''}.`, next: 'Say review the test cases, or tap Review.', sugg: ['review the test cases', 'how many test cases?', 'upload another HLD'],
          ask: { q: 'Shall I explain how I chose them?', opts: [{ label: 'Yes, explain', say: 'I read every business rule and acceptance criterion, matched each one to the impacted fields in the Regulatory 2007 layout, and wrote one test case per rule. I also added a check that nothing else changed and that no accounts were added or dropped.' }, { label: 'No, show me', say: 'Opening your test cases.', run: () => s.go('tests') }] },
          acts: [{ id: 'review', label: 'Review the test cases', w: ['review', 'test case', 'next', 'continue', 'proceed', 'show me'], say: 'Opening your test cases.', run: () => s.go('tests') }, { id: 'again', label: 'Upload another HLD', w: ['another', 'upload again', 'different hld', 'new hld'], say: 'Sure. Choose the HLD file.', run: () => input.current?.click() }], context: { hld: s.hld?.name, cr: d.cr, tests: d.tests.map((t) => t.id + ' ' + t.scenario) } }
      : phase === 'error' ? { message: err, next: s.draft ? 'Say write them myself, or upload another HLD.' : 'Upload the HLD again.', acts: [{ id: 'manual', label: 'Write the test cases yourself', w: ['myself', 'manual', 'write them', 'next'], say: 'Opening the test case editor.', run: () => s.go('tests') }, { id: 'upload', label: 'Upload an HLD', w: ['upload', 'choose', 'browse', 'another'], say: 'Choose the HLD file.', run: () => input.current?.click() }] }
      : { message: `Hi ${s.user?.name.split(' ')[0] || ''}! Upload your High-Level Design. I will read it and draft the test cases.`, next: 'Word, PDF or text. Drop it in the box, or say upload my HLD.', sugg: ['upload my HLD', 'what is an HLD?', 'is my data safe?'],
          ask: { q: 'Which kind of change are you testing today?', opts: [{ label: 'Data fix', say: 'Got it. For data fixes I focus on the corrected fields and check nothing else moved.' }, { label: 'New variable', say: 'Great. For a new variable I check it is populated with valid values on every account it applies to.' }, { label: 'Rule change', say: 'Understood. For rule changes I test every condition in the new rule, and the accounts it must not touch.' }] },
          acts: [{ id: 'upload', label: 'Upload the HLD', w: ['upload', 'hld', 'design document', 'choose file', 'browse'], say: 'Choose your HLD file.', run: () => input.current?.click() }, { id: 'what_hld', label: 'Explain HLD', w: ['what is an hld', 'what is hld', 'high level design'], say: 'The High-Level Design is the change document: purpose, current process, the change, impacted fields and business rules. I draft the test cases from it.' }] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, at, err, s.draft]);

  return (
    <>
      <div className="rise"><span className="eyebrow">Step 1 of 6</span><h1 className="h1">Upload your High-Level Design</h1><p className="sub">Aanya reads it in your browser and drafts the test cases. 🔒 Never stored.</p></div>
      <div className={'drop rise' + (over ? ' over' : '')} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) { s.setSample(null); read(f); } }}>
        <div style={{ fontSize: 40 }}>📄</div>
        <b style={{ fontSize: 18 }}>Drop the HLD here</b><span className="note">Word (.docx), PDF or text</span>
        <button className="btn" onClick={() => input.current?.click()} disabled={phase === 'reading'}>Choose file</button>
        <input ref={input} type="file" accept=".docx,.pdf,.txt,.md" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { s.setSample(null); read(f); } e.target.value = ''; }} />
      </div>
      {phase !== 'reading' && (
        <section className="card rise samples">
          <div><b style={{ fontSize: 17 }}>No HLD to hand? Try a sample</b><div className="note">Built from the business change list in the bank's 15-column UAT table. Each sample comes with its own pre-change and post-change files, attached for you on step 3. Dummy data only.</div></div>
          <div className="sample-grid">
            {SAMPLES.map((x) => (
              <div key={x.cr} className={'sample' + (s.sample === x.cr ? ' on' : '')}>
                <span className="mono sample-cr">{x.cr}</span>
                <b>{x.title}</b>
                <span className="note">{x.what}</span>
                <span className="sample-meta">{x.tests} test cases · {x.records} accounts</span>
                <div className="row" style={{ gap: 8, marginTop: 'auto' }}>
                  <button className="btn sm" onClick={async () => { try { s.setSample(x.cr); s.setFiles({ a: null, b: null }); s.setReports({ a: null, b: null }); await read(await sampleFile(x.cr, 'hld')); } catch { setPhase('error'); setErr('Could not load the sample. Please try again.'); } }}>{s.sample === x.cr ? '✓ Selected' : 'Use this HLD'}</button>
                  <a className="chip" href={sampleUrl(x.cr, 'hld')} download>Download</a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {phase === 'reading' && (<div className="card rise" style={{ display: 'grid', gap: 12 }}>
        <b>{s.hld?.name || 'Reading…'}</b>
        {STEPS.map((t, i) => <div key={t} className="row" style={{ gap: 10 }}><span className={'pill ' + (i < at ? 'good' : i === at ? 'soft' : 'grey')}>{i < at ? '✓' : i === at ? '…' : '·'}</span><span style={{ fontWeight: i === at ? 700 : 500 }}>{t}</span></div>)}
        <div className="bar"><i style={{ width: Math.min(100, at * 25 + 10) + '%' }} /></div>
      </div>)}
      {phase === 'done' && s.draft && (<div className="card rise" style={{ display: 'grid', gap: 12 }}>
        <div className="row spread"><b style={{ fontSize: 18 }}>✅ {s.hld?.name}</b><span className={'pill ' + (s.draft.source === 'ai' ? 'good' : 'soft')}>{s.draft.source === 'ai' ? 'Drafted by AI' : 'Sample library'}</span></div>
        <div className="kpis">{[[s.draft.cr || '—', 'change'], [String(Math.max(info?.rules || 0, new Set(s.draft.tests.map((t) => t.field)).size) || '—'), 'business rules found'], [String(s.draft.tests.length), 'test cases drafted'], [String(s.draft.vars.length), 'impacted variables']].map(([v, k]) => <div key={k} className="kpi"><b>{v}</b><span>{k}</span></div>)}</div>
        {s.draft.vars.length > 0 && <div className="row">{s.draft.vars.map((v) => <span key={v} className="pill soft mono">{v}</span>)}</div>}
        <div className="row spread"><button className="btn ghost small" onClick={() => input.current?.click()}>Upload another HLD</button><button className="btn" onClick={() => s.go('tests')}>Review {s.draft.tests.length} test cases →</button></div>
      </div>)}
      {phase === 'error' && (<div className="card rise" style={{ display: 'grid', gap: 10 }}><span className="err">{err}</span>{s.draft && <button className="btn" onClick={() => s.go('tests')}>Write the test cases myself →</button>}</div>)}
    </>
  );
}
