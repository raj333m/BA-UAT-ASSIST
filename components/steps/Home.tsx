'use client';
import { useEffect, useMemo, useState } from 'react';
import type { Shared } from '../App';
import { SCENES, SCENE_CSS } from '../art/scenes';
import { VoiceInput } from '../Mic';
import { fillFrom, norm, useDictation } from '@/lib/client/voice';

const greetWord = () => { let h = 12; try { h = +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()); } catch {} return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
// Aanya's welcome: greet and thank, the problem, then the solution. Each line waits until she has finished the previous one.
const STORY = [
  { line: 'Welcome to BA Tester Assist 🙏', scene: 0, say: () => `${greetWord()}! Namaste, I am Aanya. Thank you for visiting BA Tester Assist.`, pose: 'namaste' as const },
  { line: 'Still busy writing UAT test cases?', scene: 0, say: () => 'Let me ask you something. How many hours do you spend writing test cases from a design document?' },
  { line: 'Comparing BAU vs post-change by hand?', scene: 1, say: () => 'And then comparing the BAU file with the post-change file, row by row?' },
  { line: 'Building dashboards at midnight? 😩', scene: 2, say: () => 'And building the dashboards and the detailed analysis for sign-off?' },
  { line: 'Not anymore. Aanya does it in minutes.', scene: 3, say: () => 'Not anymore. Give me your High-Level Design and the two files. I draft the test cases, compare every record and explain every difference, in about 10 minutes.' },
  { line: 'Not anymore. Aanya does it in minutes.', scene: 3, say: () => 'And your files are never stored. Tap Register free, or just say register me, and let us test your first change together.' },
];
const SECURITY = 'Your data is safe with me. Your files are read only inside your own browser. They are never sent to our servers, never saved, and never used to train any AI. You download the results yourself. We keep only your registration details and feedback.';
const CODES = [['+91', '🇮🇳'], ['+44', '🇬🇧'], ['+1', '🇺🇸'], ['+971', '🇦🇪'], ['+65', '🇸🇬'], ['+61', '🇦🇺']];
type F = Record<string, string>;

function Jumble({ text, k }: { text: string; k: number }) {
  // letters fly in one by one, but each word stays whole so a line never breaks inside a word
  const words = useMemo(() => { let i = 0; return text.split(' ').map((w) => Array.from(w).map((c) => { const n = i++; return { c, dx: ((n * 37 + k * 11) % 120) - 60, dy: ((n * 53 + k * 7) % 80) - 40, r: ((n * 29) % 60) - 30, d: (n * 0.018).toFixed(3) }; })); }, [text, k]);
  return (<h1 className="display" aria-label={text} style={{ fontSize: 'clamp(30px,4.4vw,52px)', fontWeight: 700, lineHeight: 1.12, minHeight: '1.2em' }}>
    {words.map((w, wi) => (<span key={k + '-w' + wi} aria-hidden="true" style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
      {w.map((p, i) => <span key={i} className="jl" style={{ ['--dx' as string]: p.dx + 'px', ['--dy' as string]: p.dy + 'px', ['--r' as string]: p.r + 'deg', animationDelay: p.d + 's' }}>{p.c}</span>)}
      {wi < words.length - 1 && <span style={{ display: 'inline-block', width: '0.28em' }} />}
    </span>))}
  </h1>);
}

export default function Home(s: Shared) {
  const [beat, setBeat] = useState(0); const [sheet, setSheet] = useState<'' | 'reg' | 'in'>(''); const [f, setF] = useState<F>({ cc: '+91' });
  const [agree, setAgree] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const dict = useDictation();
  const st = STORY[beat]; const [security, setSecurity] = useState(false);
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  const mic = (k: string, kind: string) => dict.start(k, (t) => set(k, norm(kind, t)));
  const need = (list: [string, string][]) => list.filter(([k]) => !f[k]).map(([, l]) => l);

  const register = async (agreed = agree) => {
    const miss = need([['name', 'name'], ['email', 'email'], ['phone', 'WhatsApp number'], ['pin', '4-digit PIN']]);
    if (miss.length) { setErr('Please add your ' + miss.join(', ') + '.'); return 'I still need your ' + miss.join(', ') + '. Just say it, or tap the mic in the field.'; }
    if (!agreed) { setErr('Please tick the consent.'); return 'Say I agree to accept the consent, then register me.'; }
    setBusy(true); setErr('');
    const r = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, consent: true }) }).then((x) => x.json()).catch(() => ({ ok: false, error: 'Network error. Try again.' }));
    setBusy(false);
    if (!r.ok) { setErr(r.error); if (r.exists) setSheet('in'); return r.error; }
    s.setUser(r.user); setSheet(''); s.toast('Welcome, ' + r.user.name.split(' ')[0] + '!'); s.go('hld');
    return 'You are registered, ' + r.user.name.split(' ')[0] + '! Now upload your HLD.';
  };
  const signIn = async () => {
    if (!f.phone || !f.pin) { setErr('Add your WhatsApp number and PIN.'); return 'Tell me your ' + (!f.phone ? 'WhatsApp number' : 'PIN') + ', then say sign me in.'; }
    setBusy(true); setErr('');
    const r = await fetch('/api/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }).then((x) => x.json()).catch(() => ({ ok: false, error: 'Network error. Try again.' }));
    setBusy(false);
    if (!r.ok) { setErr(r.error); return r.error; }
    s.setUser(r.user); setSheet(''); s.toast('Welcome back, ' + r.user.name.split(' ')[0] + '!'); s.go('hld');
    return 'Welcome back! Upload your HLD to start.';
  };

  useEffect(() => {
    const fill = { id: 'fill', label: 'Fill in registration details from what the user said', w: ['my name', 'name is', 'call me', 'email', 'whatsapp', 'phone', 'mobile', 'number is', 'pin', 'experience', 'years'],
      say: (_t: string, raw: string) => { if (!sheet) setSheet('reg'); const got = fillFrom(raw); setF((x) => ({ ...x, ...got })); const keys = Object.keys(got); const nice: F = { name: 'name', email: 'email', phone: 'WhatsApp number', pin: 'PIN', exTot: 'total experience', exBa: 'BA experience', exSql: 'SQL experience', exReg: 'regulatory experience' };
        const merged = { ...f, ...got }; const left = [['name', 'name'], ['email', 'email'], ['phone', 'WhatsApp number'], ['pin', 'PIN']].filter(([k]) => !merged[k]).map(([, l]) => l);
        return keys.length ? 'Got your ' + keys.map((k) => nice[k]).join(', ') + '. ' + (sheet === 'in' ? 'Say sign me in.' : left.length ? 'Now tell me your ' + left[0] + '.' : 'Say I agree, then register me.') : 'Tell me like this: my name is Priya Sharma, my email is priya at gmail dot com.'; } };
    const acts = [
      fill,
      { id: 'open_register', label: 'Open registration', w: ['sign up', 'register', 'new user', 'create account', 'get started', 'join'], say: 'Lovely! No typing needed. Tell me your name, email, WhatsApp number and a 4-digit PIN.', run: () => { setSheet('reg'); setErr(''); } },
      { id: 'agree', label: 'Tick the consent', w: ['i agree', 'agree', 'accept', 'consent'], say: 'Consent ticked. Say register me to finish.', run: () => setAgree(true) },
      { id: 'register', label: 'Submit registration', w: ['register me', 'submit', 'create my account', 'finish registration', 'i agree register'],
        say: (t: string) => { if (!sheet) { setSheet('reg'); return 'Lovely! No typing needed. Tell me your name, email, WhatsApp number and a 4-digit PIN.'; } const miss = need([['name', 'name'], ['email', 'email'], ['phone', 'WhatsApp number'], ['pin', '4-digit PIN']]); if (miss.length) return 'Almost there. I still need your ' + miss.join(', ') + '. Just say it, or tap the mic in the field.'; if (!agree && !/agree|accept|consent/.test(t)) return 'Say I agree to accept the consent, then register me.'; return 'Registering you now.'; },
        run: (t: string) => { if (!sheet) return; const miss = need([['name', 'name'], ['email', 'email'], ['phone', 'WhatsApp number'], ['pin', '4-digit PIN']]); const ag = agree || /agree|accept|consent/.test(t); if (miss.length || !ag) return; setAgree(true); register(true); } },
      { id: 'sign_in', label: 'Sign in', w: ['sign in', 'signin', 'log in', 'login', 'existing user', 'sign me in'], say: () => (sheet !== 'in' ? 'Sure. Tell me your WhatsApp number and PIN.' : !f.phone || !f.pin ? 'Tell me your ' + (!f.phone ? 'WhatsApp number' : 'PIN') + ', then say sign me in.' : 'Signing you in.'), run: () => { if (sheet !== 'in') { setSheet('in'); setErr(''); } else if (f.phone && f.pin) signIn(); } },
      { id: 'close', label: 'Close the form', w: ['close', 'cancel'], say: 'Closed.', run: () => setSheet('') },
    ];
    s.guide(sheet === 'reg' ? { message: 'No typing needed. Just tell me your details. For example: my name is Priya Sharma, my email is priya at gmail dot com, my WhatsApp is 98765 43210, PIN 4321.', next: 'Or tap the mic inside any field. Then say I agree, and register me.', sugg: ['my name is Priya Sharma', 'my email is priya at gmail dot com', 'I agree, register me'], acts }
      : sheet === 'in' ? { message: 'Welcome back! Tell me your WhatsApp number and PIN, then say sign me in.', next: 'Or tap the mic inside a field.', sugg: ['my WhatsApp is 98765 43210', 'my PIN is 4321', 'sign me in'], acts }
      : security ? { message: SECURITY, next: 'Ready? Tap Register free, or just say register me.', sugg: ['register me', 'sign in', 'what does the app do?'], acts, context: { topic: 'data security' } }
      : { message: st.say(), pose: st.pose || '', next: beat >= 4 ? 'Tap Register free, or just say register me.' : '', sugg: ['register me', 'sign in', 'is my data safe?'], acts, onDone: () => setBeat((b) => Math.min(STORY.length - 1, b + 1)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, beat, f, agree, security]);

  return (
    <>
      <style>{SCENE_CSS}</style>
      <section className="rise" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 14, paddingTop: 10 }}>
        <Jumble text={st.line} k={Math.min(beat, 4)} />
        <p className="sub" style={{ fontSize: 17, margin: 0 }}>HLD in. Test cases, summary and detailed analysis out. <b>In about 10 minutes.</b></p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={() => { setSheet('reg'); setErr(''); }}>Register free</button>
          <button className="btn ghost" onClick={() => { setSheet('in'); setErr(''); }}>Sign in</button>
        </div>
        <button type="button" className="card floatcard" onClick={() => setSecurity(true)} style={{ textAlign: 'left', maxWidth: 560, width: '100%', border: '2px solid #BBF7D0', cursor: 'pointer', padding: '14px 18px' }}>
          <div className="row" style={{ gap: 10, marginBottom: 8 }}><span style={{ width: 34, height: 34, borderRadius: 12, background: '#DCFCE7', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><span className="lockjig">🔒</span></span><b style={{ fontSize: 16 }}>Worried about data security? Don&apos;t be.</b></div>
          <div style={{ display: 'grid', gap: 5, fontSize: 14, color: '#334155' }}>
            <span>✓ Your files and results are never stored, by the app or the AI.</span>
            <span>✓ You get the analysis, summary and detailed, to download as CSV, Excel, PDF or Word.</span>
            <span>✓ Only your registration details and feedback are kept. Nothing else.</span>
          </div>
        </button>
      </section>
      <section className="card rise" aria-label="What Aanya does" style={{ padding: 0, overflow: 'hidden', position: 'relative', height: 330 }}>
        {SCENES.map((svg, i) => <div key={i} style={{ position: 'absolute', inset: 0, opacity: st.scene === i ? 1 : 0, transition: 'opacity .6s' }} dangerouslySetInnerHTML={{ __html: svg }} />)}
      </section>
      <section className="kpis rise">
        {[['📝', 'Test cases drafted from your HLD'], ['🔍', 'BAU vs post-change compared'], ['📊', 'Summary dashboard'], ['🧾', 'Detailed A − B, B − A and why']].map(([i, t]) => <div key={t} className="kpi"><b>{i}</b><span>{t}</span></div>)}
      </section>

      {sheet && (
        <div className="sheet-back" onClick={(e) => { if (e.target === e.currentTarget) setSheet(''); }}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={sheet === 'reg' ? 'Register' : 'Sign in'}>
            <div className="row spread"><h2 style={{ fontSize: 26 }}>{sheet === 'reg' ? 'Register free' : 'Welcome back'}</h2><button className="chip" onClick={() => setSheet('')} aria-label="Close">✕</button></div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--brown)', background: 'var(--soft)', borderRadius: 12, padding: '9px 12px' }}>🎤 No typing needed. Tap the mic in a field, or tell Aanya everything at once.</div>
            {dict.msg && <span className="err">{dict.msg}</span>}
            {sheet === 'reg' && <>
              <span className="label">Full name</span><VoiceInput label="Full name" value={f.name || ''} onChange={(v) => set('name', v)} onMic={() => mic('name', 'name')} listening={dict.on === 'name'} placeholder="As you'd like Aanya to call you" />
              <span className="label">Email</span><VoiceInput label="Email" type="email" inputMode="email" value={f.email || ''} onChange={(v) => set('email', v)} onMic={() => mic('email', 'email')} listening={dict.on === 'email'} placeholder="you@example.com" />
            </>}
            <span className="label">WhatsApp number</span>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <select className="input" aria-label="Country code" style={{ width: 110, paddingRight: 8 }} value={f.cc} onChange={(e) => set('cc', e.target.value)}>{CODES.map(([c, fl]) => <option key={c} value={c}>{fl} {c}</option>)}</select>
              <VoiceInput label="WhatsApp number" type="tel" inputMode="tel" value={f.phone || ''} onChange={(v) => set('phone', v.replace(/[^\d ]/g, ''))} onMic={() => mic('phone', 'phone')} listening={dict.on === 'phone'} placeholder="98765 43210" />
            </div>
            <span className="label">4-digit PIN</span><VoiceInput label="PIN" type="password" inputMode="numeric" value={f.pin || ''} onChange={(v) => set('pin', v.replace(/\D/g, '').slice(0, 4))} onMic={() => mic('pin', 'pin')} listening={dict.on === 'pin'} placeholder="••••" />
            {sheet === 'reg' && <>
              <span className="label">Experience in years (optional)</span>
              <div className="grid2">{[['exTot', 'Total'], ['exBa', 'Business analysis'], ['exSql', 'SQL'], ['exReg', 'Regulatory reporting']].map(([k, l]) => <VoiceInput key={k} label={l + ' experience'} inputMode="numeric" value={f[k] || ''} onChange={(v) => set(k, v.replace(/\D/g, '').slice(0, 2))} onMic={() => mic(k, 'num')} listening={dict.on === k} placeholder={l} />)}</div>
              <label className="row" style={{ alignItems: 'flex-start', gap: 10, fontSize: 13.5, color: 'var(--muted)', flexWrap: 'nowrap' }}><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18 }} />I agree that only my registration details (name, email, WhatsApp, experience) are stored and visible to the admin. My files and results are never stored. I&apos;ll only upload dummy or masked UAT data.</label>
            </>}
            {err && <span className="err" role="alert">{err}</span>}
            <button className="btn" disabled={busy} onClick={() => (sheet === 'reg' ? register() : signIn())}>{busy ? 'Please wait…' : sheet === 'reg' ? 'Register & test my first change' : 'Sign in'}</button>
            {sheet === 'in' ? <span className="note">Forgot your PIN? Message the admin and it will be reset. New here? <a href="#" onClick={(e) => { e.preventDefault(); setSheet('reg'); }}>Register free</a></span> : <span className="note">Already registered? <a href="#" onClick={(e) => { e.preventDefault(); setSheet('in'); }}>Sign in</a></span>}
          </div>
        </div>
      )}
    </>
  );
}
