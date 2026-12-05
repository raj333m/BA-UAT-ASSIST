'use client';
import { useEffect, useState } from 'react';
import type { Shared } from '../App';
import { MicIcon } from '../Mic';
import { useDictation } from '@/lib/client/voice';

const FACES = [['😞', 'Poor'], ['😕', 'Okay'], ['🙂', 'Good'], ['😀', 'Very good'], ['🤩', 'Excellent']];
const USED = ['HLD to test cases', 'BAU vs post-change compare', 'Summary', 'Detailed analysis', 'Exports', 'Talking to Aanya'];
const LIKED = ['Saves time', 'Clear results', 'Talking to Aanya', 'No typing', 'Data never stored', 'Looks great'];
const IMPROVE = ['More file formats', 'Faster', 'Clearer wording', 'More test cases', 'Mobile view', 'Something else'];
type FB = { rating: number; used: string[]; liked: string[]; likedText: string; improve: string[]; improveText: string; nps: number | null; contact: boolean };
const STEPS = ['rate', 'used', 'liked', 'improve', 'nps', 'send', 'thanks'] as const;

export default function Feedback(s: Shared) {
  const [i, setI] = useState(0); const [fb, setFb] = useState<FB>({ rating: 0, used: [], liked: [], likedText: '', improve: [], improveText: '', nps: null, contact: true });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const dict = useDictation();
  const step = STEPS[i]; const next = () => setI((x) => Math.min(STEPS.length - 1, x + 1)); const back = () => setI((x) => Math.max(0, x - 1));
  const tog = (k: 'used' | 'liked' | 'improve', v: string) => setFb((f) => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] }));
  const send = async () => {
    setBusy(true); setErr('');
    const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...fb, name: s.user?.name, phone: s.user ? s.user.cc + s.user.phone : '' }) }).then((x) => x.json()).catch(() => ({ ok: false, error: 'Network error.' }));
    setBusy(false); if (!r.ok) { setErr(r.error || 'Could not send.'); return; } setI(6);
  };
  useEffect(() => {
    const MSG: Record<string, string> = { rate: 'How was your experience today?', used: 'Which parts did you use?', liked: 'What did you like? Tap the chips, or tap the mic and just say it.', improve: 'What should we improve?', nps: 'From 0 to 10, how likely are you to recommend BA Tester Assist to a fellow BA?', send: 'Ready to send? Only your feedback and name are kept.', thanks: 'Thank you! Your feedback makes me better. Come back for your next change.' };
    s.guide({ message: MSG[step], next: step === 'thanks' ? 'Say start again to test another change.' : 'Say next, back or skip.', sugg: step === 'rate' ? ['it was excellent', 'it was good'] : step === 'nps' ? ['I would recommend 9', 'next'] : step === 'thanks' ? ['start again', 'log out'] : ['next', 'skip'],
      acts: [
        ...FACES.map(([, l], k) => ({ id: 'rate' + (k + 1), label: 'Rate ' + l, w: k === 4 ? ['excellent', 'amazing', 'love', 'brilliant', 'five', 'perfect'] : k === 3 ? ['very good', 'four', 'liked it'] : k === 2 ? ['good', 'nice', 'three'] : k === 1 ? ['okay', 'ok ', 'average', 'fine', 'two'] : ['poor', 'bad', 'one star', 'terrible'], say: 'Thank you! ' + (k >= 3 ? 'Wonderful.' : 'Tell me what to improve.'), run: () => { setFb((f) => ({ ...f, rating: k + 1 })); setI(1); } })),
        { id: 'nps', label: 'Give a 0 to 10 score', w: ['recommend', 'score', 'out of ten', 'out of 10'], say: (t) => { const m = t.match(/\b(10|[0-9])\b/); if (!m) return 'From 0 to 10, how likely are you to recommend it?'; setFb((f) => ({ ...f, nps: +m[1] })); setI(5); return 'Recorded ' + m[1] + ' out of 10.'; } },
        { id: 'next', label: 'Next', w: ['next', 'continue'], say: 'Next.', run: () => next() }, { id: 'back', label: 'Back', w: ['back', 'previous'], say: 'Going back.', run: () => back() }, { id: 'skip', label: 'Skip', w: ['skip'], say: 'Skipped.', run: () => next() },
        { id: 'send', label: 'Send feedback', w: ['send', 'submit'], say: 'Sending your feedback.', run: () => send() },
        { id: 'again', label: 'Start again with a new change', w: ['start again', 'new change', 'another change'], say: 'Let us test your next change.', run: () => { s.setHld(null); s.setDraft(null); s.setFinalised(false); s.setResult(null); s.setFiles({ a: null, b: null }); s.setReports({ a: null, b: null }); s.go('hld'); } },
      ] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, fb]);
  const chips = (k: 'used' | 'liked' | 'improve', list: string[]) => <div className="row" style={{ justifyContent: 'center' }}>{list.map((x) => <button key={x} className="chip" aria-pressed={fb[k].includes(x)} onClick={() => tog(k, x)}>{x}</button>)}</div>;
  const talk = (k: 'likedText' | 'improveText') => (<span className="field" style={{ width: '100%' }}><textarea className="input" style={{ minHeight: 90, padding: 12, paddingRight: 50 }} aria-label="Tell us more" placeholder="Tap the mic and just say it, or type" value={fb[k]} onChange={(e) => setFb((f) => ({ ...f, [k]: e.target.value }))} /><button type="button" className={'mic' + (dict.on === k ? ' on' : '')} style={{ top: 26 }} aria-label="Dictate" onClick={() => dict.start(k, (t) => setFb((f) => ({ ...f, [k]: t })))}><MicIcon /></button></span>);
  return (
    <>
      <div className="rise"><span className="eyebrow">Step 6 of 6</span><h1 className="h1">Your feedback</h1></div>
      <div className="bar"><i style={{ width: Math.round((i / 6) * 100) + '%' }} /></div>
      <section className="card rise" key={step} style={{ display: 'grid', gap: 18, justifyItems: 'center', textAlign: 'center', padding: 30 }}>
        {step === 'rate' && <><h2 style={{ fontSize: 26 }}>How was BA Tester Assist today?</h2><div className="row" style={{ justifyContent: 'center', gap: 14 }}>{FACES.map(([f, l], k) => <button key={l} className="chip" aria-pressed={fb.rating === k + 1} style={{ flexDirection: 'column', minHeight: 90, minWidth: 90, fontSize: 34, borderRadius: 18 }} onClick={() => { setFb((x) => ({ ...x, rating: k + 1 })); setTimeout(next, 350); }}>{f}<span style={{ fontSize: 12 }}>{l}</span></button>)}</div></>}
        {step === 'used' && <><h2 style={{ fontSize: 26 }}>Which parts did you use?</h2>{chips('used', USED)}</>}
        {step === 'liked' && <><h2 style={{ fontSize: 26 }}>What did you like?</h2>{chips('liked', LIKED)}{talk('likedText')}</>}
        {step === 'improve' && <><h2 style={{ fontSize: 26 }}>What should we improve?</h2>{chips('improve', IMPROVE)}{talk('improveText')}</>}
        {step === 'nps' && <><h2 style={{ fontSize: 26 }}>How likely are you to recommend it to a fellow BA?</h2><div className="row" style={{ justifyContent: 'center', gap: 6 }}>{Array.from({ length: 11 }, (_, n) => <button key={n} className="chip" aria-pressed={fb.nps === n} style={{ minWidth: 44, justifyContent: 'center' }} onClick={() => { setFb((x) => ({ ...x, nps: n })); setTimeout(next, 350); }}>{n}</button>)}</div><span className="note">0 = not at all · 10 = definitely</span></>}
        {step === 'send' && <><h2 style={{ fontSize: 26 }}>Ready to send?</h2><span className="sub">Rating {fb.rating || '—'} of 5 · score {fb.nps ?? '—'} of 10 · {fb.used.length + fb.liked.length + fb.improve.length} choices</span>
          <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={fb.contact} onChange={(e) => setFb((f) => ({ ...f, contact: e.target.checked }))} />You may contact me on WhatsApp about this feedback</label>
          {err && <span className="err">{err}</span>}<button className="btn" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send feedback'}</button></>}
        {step === 'thanks' && <><div style={{ fontSize: 60 }}>🎉</div><h2 style={{ fontSize: 28 }}>Thank you!</h2><span className="sub">Your feedback is saved. Your files and results were never stored.</span><button className="btn" onClick={() => { s.setHld(null); s.setDraft(null); s.setFinalised(false); s.setResult(null); s.setFiles({ a: null, b: null }); s.setReports({ a: null, b: null }); s.go('hld'); }}>Test another change</button></>}
      </section>
      {step !== 'thanks' && <div className="row spread"><button className="btn ghost small" onClick={() => (i ? back() : s.go('details'))}>← Back</button><div className="row"><button className="btn ghost small" onClick={next}>Skip</button>{step !== 'send' && <button className="btn small" onClick={next}>Next →</button>}</div></div>}
    </>
  );
}
