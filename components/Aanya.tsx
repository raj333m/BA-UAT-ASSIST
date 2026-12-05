'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AANYA_SVG, AANYA_CSS } from './art/aanya.svg';
import { MicIcon } from './Mic';
import { hush, listenOnce, speak, SpeechRec, stopListening } from '@/lib/client/voice';
import { faq } from '@/lib/client/faq';

export type Act = { id: string; label: string; w: string[]; say: string | ((t: string, raw: string) => string); run?: (t: string, raw: string) => void };
export type Ask = { q: string; opts: { label: string; say: string; run?: () => void }[] } | null;
type Props = { page: string; message: string; next?: string; ask?: Ask; sugg?: string[]; acts?: Act[]; context?: Record<string, unknown>; pose?: 'namaste' | ''; onDone?: () => void };

const greet = () => { let h = 12; try { h = +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()); } catch {} return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const ls = (k: string, d: string) => { try { return sessionStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch {} };

export default function Aanya({ page, message, next, ask, sugg = [], acts = [], context = {}, pose = '', onDone }: Props) {
  const doneRef = useRef(onDone); doneRef.current = onDone; const replyRef = useRef(''); const lineTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [quiet, setQuiet] = useState(false); const [voice, setVoice] = useState(true);
  const [reply, setReply] = useState(''); const [you, setYou] = useState('');
  const [listening, setListening] = useState(false); const [interim, setInterim] = useState(''); const [convo, setConvo] = useState(false);
  const [thinking, setThinking] = useState(false); const [ai, setAi] = useState(false); const [answered, setAnswered] = useState(false);
  const [typed, setTyped] = useState(''); const [hello, setHello] = useState(true); const [askText, setAskText] = useState(''); const [askOpen, setAskOpen] = useState(false); const [big, setBig] = useState(false); const [heard, setHeard] = useState(false); const askIn = useRef<HTMLInputElement>(null);
  const hold = useRef(0); const convoRef = useRef(false); const empty = useRef(0); const interacted = useRef(false);
  const actsRef = useRef(acts); actsRef.current = acts; const ctxRef = useRef(context); ctxRef.current = context;
  const quietRef = useRef(quiet); quietRef.current = quiet; const voiceRef = useRef(voice); voiceRef.current = voice;

  useEffect(() => { setQuiet(ls('bauat.quiet', '0') === '1'); setVoice(ls('bauat.voice', '1') === '1'); fetch('/api/ai/chat').then((r) => r.json()).then((j) => setAi(!!j.ai)).catch(() => {}); const t = setTimeout(() => setHello(false), 6000); return () => clearTimeout(t); }, []);
  const pending = !!ask && !answered && !reply;
  const shown = reply || message + (pending ? ' ' + ask!.q : '');
  replyRef.current = reply;

  const listenRef = useRef<() => void>(() => {});
  // when a page line has been said (or read, if the voice is off), tell the page so it can move on
  const finished = useCallback((text: string) => { if (!replyRef.current && shownRef.current === text) doneRef.current?.(); }, []);
  const say = useCallback((text: string) => {
    clearTimeout(lineTimer.current);
    if (!text) return;
    const readMs = Math.max(4200, 900 + text.length * 62);
    if (!voiceRef.current || quietRef.current || !interacted.current) { lineTimer.current = setTimeout(() => finished(text), readMs); if (convoRef.current) setTimeout(() => listenRef.current(), Math.min(6000, 600 + text.length * 28)); return; }
    let ended = false; const end = () => { if (ended) return; ended = true; clearTimeout(lineTimer.current); setTimeout(() => finished(text), 700); if (convoRef.current && !quietRef.current) setTimeout(() => listenRef.current(), 350); };
    lineTimer.current = setTimeout(end, readMs + 6000); // safety net if the browser never reports the end
    speak(text, end);
  }, [finished]);

  // typing effect + speech whenever what she says changes
  useEffect(() => {
    let i = 0; setTyped(''); const id = setInterval(() => { i += 2; setTyped(shown.slice(0, i)); if (i >= shown.length) clearInterval(id); }, 16);
    say(shown); return () => clearInterval(id);
  }, [shown, say]);
  const askOpenRef = useRef(false); askOpenRef.current = askOpen;
  useEffect(() => { if (Date.now() < hold.current || askOpenRef.current) return; setReply(''); setAnswered(false); }, [message, ask?.q]);
  useEffect(() => {
    const first = () => { setTimeout(() => setHeard(true), 400); if (interacted.current) return; interacted.current = true; if (voiceRef.current && !quietRef.current) sayRef.current(shownRef.current); };
    window.addEventListener('pointerdown', first, { once: true }); return () => window.removeEventListener('pointerdown', first);
  }, []);
  const shownRef = useRef(shown); shownRef.current = shown; const sayRef = useRef(say); sayRef.current = say;

  const understand = useCallback((raw: string): { say: string; run?: () => void; keep?: boolean } | null => {
    const t = ' ' + raw.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
    const hit = (w: string) => t.includes(' ' + w.trim());
    const score = (ws: string[], bonus: number) => ws.reduce((s, w) => s + (hit(w) ? w.trim().split(' ').length + bonus : 0), 0);
    let best: { say: string; run?: () => void; keep?: boolean } | null = null; let bs = 0;
    for (const a of actsRef.current) { const sc = score(a.w, 0.5); if (sc > bs) { bs = sc; best = { say: typeof a.say === 'function' ? '' : a.say, run: () => a.run?.(t, raw), keep: !a.run }; (best as any)._a = a; } }
    if (ask && !answered) ask.opts.forEach((o) => { const ws = o.label.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 1); const sc = ws.length && ws.every((w) => hit(w)) ? 2.2 : 0; if (sc > bs) { bs = sc; best = { say: o.say, run: () => { setAnswered(true); o.run?.(); }, keep: true }; } });
    const B: [string[], string, (() => void)?][] = [
      [['hello', 'hi ', 'hey', 'namaste', 'good morning', 'good afternoon', 'good evening'], greet() + '! Namaste, I am Aanya. Thank you for visiting BA Tester Assist. Ask me anything about the app, or ' + (next ? next.charAt(0).toLowerCase() + next.slice(1) : 'tell me what you would like to do.')],
      [['who are you', 'your name', 'are you real', 'are you ai'], 'I am Aanya, your UAT assistant. I read your design document, draft the test cases, compare your BAU and post-change files and explain every difference. Just talk to me.'],
      [['what can you do', 'help', 'how does this work', 'how does it work', 'what is this app'], 'Three inputs, three outputs. You give me your High-Level Design document, your pre-change file and your post-change file, in the format laid down in the app. I give you test cases, a summary and a detailed A versus B analysis, ready to export. ' + (next || '')],
      [['what next', 'whats next', 'what should i do', 'guide me', 'what now', 'next step'], message + ' ' + (next || '')],
      [['repeat', 'say again', 'pardon', 'come again'], message],
      [['secure', 'security', 'safe', 'privacy', 'stored', 'retain', 'save my data', 'confidential'], 'Your data is safe. Nothing you upload is stored, by the app or by me. I read your files in your own browser to build the analysis, you download it, and that is it. Only your registration and feedback are kept.'],
      [['how long', 'how much time', 'how fast'], 'Usually under 10 minutes from design document to sign-off ready results. Even 5 lakh records compare in seconds.'],
      [['price', 'cost', 'free', 'charge'], 'It is free while in preview.'],
      [['thank', 'great job', 'well done', 'awesome'], 'You are welcome! ' + (next || '')],
      [['stop listening', 'bye', 'goodbye', 'thats all', 'that is all'], 'Okay, I will stop listening. Tap to talk whenever you need me.', () => { convoRef.current = false; setConvo(false); }],
      [['be quiet', 'stop talking', 'pause', 'shut up', 'mute'], 'Pausing. Tap me to resume.', () => { setQuiet(true); lsSet('bauat.quiet', '1'); convoRef.current = false; setConvo(false); hush(); }],
    ];
    for (const [ws, s, run] of B) { const sc = score(ws, 0); if (sc > bs) { bs = sc; best = { say: s, run, keep: !run }; (best as any)._a = null; } }
    if (best && (best as any)._a && typeof (best as any)._a.say === 'function') { const a = (best as any)._a as Act; best.say = (a.say as (t: string, r: string) => string)(t, raw); best.run = a.run ? () => a.run!(t, raw) : undefined; }
    return bs > 0 ? best : null;
  }, [ask, answered, message, next]);

  const hear = useCallback(async (raw: string, asQuestion = false) => {
    const text = raw.trim(); if (!text) return; interacted.current = true; setHeard(true);
    setYou(text); setInterim('');
    const r = understand(text); const k = faq(text);
    const act = (x: NonNullable<typeof r>) => { hold.current = x.keep ? Date.now() + 14000 : 0; setReply(x.say || 'Done.'); if (x.run) setTimeout(() => { try { x.run!(); } catch {} }, 500); };
    const question = asQuestion || /\?|^(what|why|how|when|where|which|who|can|could|is|are|does|do|will|should|explain|tell)\b/i.test(text);
    if (r && r.run && !asQuestion && !(question && k && k.score >= 3)) { act(r); return; }
    if (asQuestion && k) { hold.current = Date.now() + 20000; setReply(k.answer); return; }
    if (ai) {
      setThinking(true); setReply('Let me think…');
      try {
        const res = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text, page, context: ctxRef.current, actions: actsRef.current.map((a) => ({ id: a.id, label: a.label })) }) });
        const j = await res.json();
        if (j.ok) { hold.current = Date.now() + 16000; setReply(j.say || 'Done.'); const a = actsRef.current.find((x) => x.id === j.action); if (a) setTimeout(() => { try { const t = ' ' + text.toLowerCase() + ' '; if (typeof a.say === 'function') a.say(t, text); a.run?.(t, text); } catch {} }, 600); setThinking(false); return; }
      } catch {}
      setThinking(false);
    }
    if (k) { hold.current = Date.now() + 20000; setReply(k.answer); return; }
    if (r) { act(r); return; }
    hold.current = Date.now() + 14000;
    setReply(`I heard "${text}". I can answer questions about this app, UAT, your test cases, the files, the results and data security. Try asking: what does this app do, or is my data safe?`);
  }, [understand, ai, page, sugg]);
  useEffect(() => { (window as any).__aanyaHear = hear; }, [hear]);

  const listen = useCallback(async () => {
    if (!SpeechRec()) { setReply('Voice listening is not available in this browser. Please open the site in Chrome or Edge, or simply type your question in the box below.'); convoRef.current = false; setConvo(false); return; }
    setListening(true); setInterim('');
    const r = await listenOnce((t) => setInterim(t));
    setListening(false);
    if (r.error === 'network' || r.error === 'start') { convoRef.current = false; setConvo(false); setReply('Voice listening is not available in this browser. Please open the site in Chrome or Edge, or simply type your question in the box below.'); return; }
    if (r.error === 'not-allowed' || r.error === 'service-not-allowed' || r.error === 'audio-capture') { convoRef.current = false; setConvo(false); setReply('I cannot reach your microphone. Allow the microphone for this site, or tap a suggestion below.'); return; }
    if (r.text) { empty.current = 0; hear(r.text); return; }
    empty.current++;
    if (convoRef.current && empty.current < 3) { setTimeout(() => listenRef.current(), 250); return; }
    if (convoRef.current) { convoRef.current = false; setConvo(false); setReply('I will wait here. Tap to talk when you are ready.'); }
  }, [hear]);
  listenRef.current = listen;

  // "Ask me": pauses the walkthrough and answers the visitor's own question. Closing it resumes the walkthrough.
  const openAsk = () => {
    interacted.current = true; setHeard(true); if (quiet) { setQuiet(false); lsSet('bauat.quiet', '0'); }
    if (askOpen) { stopListening(); setListening(false); setAskOpen(false); setYou(''); hold.current = 0; setReply(''); return; }
    hush(); setAskOpen(true); setYou(''); hold.current = Date.now() + 600000; setReply('Sure! What would you like to know? Type your question, or tap the mic and ask.');
    setTimeout(() => askIn.current?.focus(), 80);
  };
  const askByVoice = () => { interacted.current = true; setHeard(true); if (listening) { stopListening(); setListening(false); return; } convoRef.current = false; setConvo(false); hush(); listen(); };
  const toggleQuiet = () => { interacted.current = true; setHeard(true); const q = !quiet; setQuiet(q); lsSet('bauat.quiet', q ? '1' : '0'); if (q) { hush(); stopListening(); convoRef.current = false; setConvo(false); } else sayRef.current(shown); };
  const toggleVoice = () => { interacted.current = true; setHeard(true); const v = !voice; setVoice(v); voiceRef.current = v; lsSet('bauat.voice', v ? '1' : '0'); if (!v) hush(); else sayRef.current(shownRef.current); };
  const talkingNow = !quiet && typed.length < shown.length;

  useEffect(() => { if (typeof window !== 'undefined' && window.innerWidth < 1100) setBig(true); }, [page]);
  useEffect(() => {
    if (!big) return; let y0 = window.scrollY;
    const on = () => { if (window.innerWidth >= 1100) return; if (window.scrollY - y0 > 60) setBig(false); else if (window.scrollY < y0) y0 = window.scrollY; };
    window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on);
  }, [big]);
  return (
    <aside className={'aanya' + (big ? ' big' : '')} aria-label="Aanya, your assistant">
      <style>{AANYA_CSS + CSS}</style>
      <button type="button" className="aa-expand" onClick={() => setBig((b) => !b)} aria-expanded={big} aria-label={big ? 'Minimise Aanya' : 'Show Aanya'}>{big ? '▾ Minimise' : '▴'}</button>
      <div className="aa-bubble" role="status" aria-live="polite">
        {you && <span className="aa-you">🗣 “{you}”</span>}
        <span className="aa-msg">{quiet ? 'Paused. Tap me to resume.' : typed}{thinking && <span className="aa-dots">…</span>}</span>
        {listening && <span className="aa-hear"><i className="aa-wave" />{interim ? '“' + interim + '…”' : 'I am listening…'}</span>}
        {!reply && !pending && next && !quiet && <span className="aa-next">{next}</span>}
        {!quiet && pending && <div className="aa-answers">{ask!.opts.map((o) => <button key={o.label} type="button" onClick={() => { interacted.current = true; hush(); hear(o.label); }}>{o.label}</button>)}</div>}
        {!heard && voice && !quiet && <span className="aa-tap">🔊 Tap anywhere on the page to hear me</span>}
        {askOpen && <>
          <form className="aa-ask" onSubmit={(e) => { e.preventDefault(); const v = askText.trim(); if (!v) return; setAskText(''); hush(); hear(v); }}>
            <input ref={askIn} aria-label="Your question for Aanya" placeholder="Type your question…" value={askText} onChange={(e) => setAskText(e.target.value)} />
            <button type="button" className={'aa-askmic' + (listening ? ' on' : '')} aria-label={listening ? 'Stop listening' : 'Ask by voice'} onClick={askByVoice}><MicIcon size={14} /></button>
            <button type="submit" aria-label="Send question" disabled={!askText.trim()}>➤</button>
          </form>
          <div className="aa-qs">{(QS[page] || QS.home).map((q) => <button key={q} type="button" onClick={() => { hush(); hear(q, true); }}>{q}</button>)}</div>
        </>}
      </div>
      <div className="aa-figure">
        {/* same layout on every page: actions or answers on the left, quick questions on the right */}
        <div className="aa-side l">{!quiet && (pending
          ? <><span className="aa-head">Your answer</span>{ask!.opts.map((o, k) => <button key={o.label} type="button" className="ans" style={{ animationDelay: k * 0.5 + 's' }} onClick={() => { interacted.current = true; hush(); hear(o.label); }}>{o.label}</button>)}</>
          : sugg.filter((c) => !c.trim().endsWith('?')).length > 0 && <><span className="aa-head">Try</span>{sugg.filter((c) => !c.trim().endsWith('?')).slice(0, 3).map((c, k) => <button key={c} type="button" style={{ animationDelay: k * 0.7 + 's' }} onClick={() => hear(c)}>{c}</button>)}</>)}</div>
        {!quiet && <div className="aa-side r"><span className="aa-head">Ask me</span>{(QS[page] || QS.home).map((q, i) => <button key={q} type="button" style={{ animationDelay: 0.35 + i * 0.7 + 's' }} onClick={() => { interacted.current = true; setHeard(true); hush(); hear(q, true); }}>{q}</button>)}</div>}
        <button type="button" onClick={toggleQuiet} className={'aa-btn ' + (hello || pose === 'namaste' ? 'namaste' : 'idle') + (talkingNow ? ' talking' : '')} aria-label={quiet ? 'Resume Aanya' : 'Pause Aanya'} title={quiet ? 'Tap to resume' : 'Tap me to pause'} dangerouslySetInnerHTML={{ __html: AANYA_SVG }} />
        <div className="aa-controls">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <button type="button" className={'aa-talk' + (askOpen ? ' on' : '')} onClick={openAsk} aria-expanded={askOpen} data-i={askOpen ? '✕' : '💬'}>{askOpen ? '✕ Done asking' : '💬 Ask me'}</button>
            <button type="button" className={'aa-voice' + (voice ? '' : ' off')} data-i={voice ? '🔊' : '🔇'} onClick={toggleVoice} aria-pressed={!voice} aria-label={voice ? 'Mute Aanya' : 'Unmute Aanya'}>{voice ? '🔊 Mute' : '🔇 Unmute'}</button>
          </div>
          <span className="aa-hint">{quiet ? 'Tap me to resume' : voice ? 'Tap me to pause' : 'Voice is off · text only'}{ai ? ' · AI on' : ''}</span>
        </div>
      </div>
    </aside>
  );
}
// Quick questions that fit each page
const QS: Record<string, string[]> = {
  home: ['What does this app do?', 'Is my data safe?', 'What is A minus B?'],
  hld: ['What is an HLD?', 'Which formats can I upload?', "I don't have an HLD"],
  tests: ['What does rule ready mean?', 'Can I upload my own test cases?', 'How do I edit a test case?'],
  data: ['Which columns do I need?', 'How many records can I compare?', 'What if my file is rejected?'],
  summary: ['What does the verdict mean?', 'What is reconciliation?', 'What is B minus A?'],
  details: ['Why is a value not as expected?', 'What does not covered mean?', 'How do I export the pack?'],
  feedback: ['Why give feedback?', 'Is my feedback stored?', 'How do I test another change?'],
};
const CSS = `
.aanya{position:fixed;z-index:50;right:20px;top:96px;width:356px;display:flex;gap:10px;align-items:flex-start;pointer-events:none}
.aanya *{pointer-events:auto}
.aa-bubble{flex:1;min-width:0;margin-top:40px;background:#fff;border-radius:18px 4px 18px 18px;box-shadow:0 14px 34px rgba(17,27,33,.16);padding:14px 16px;display:flex;flex-direction:column;gap:7px;max-height:300px;overflow-y:auto;overflow-x:hidden}
.aa-you{align-self:flex-end;max-width:100%;font-size:12px;color:var(--brown);background:var(--soft);border-radius:12px 12px 2px 12px;padding:5px 9px}
.aa-msg{font-size:14px;line-height:1.5;color:var(--ink)}.aa-next{font-size:12.5px;line-height:1.4;color:var(--muted)}
.aa-hear{display:flex;align-items:center;gap:6px;font-size:12.5px;font-style:italic;color:var(--deep)}
.aa-wave{display:inline-block;width:3px;height:10px;border-radius:2px;background:var(--accent);animation:wave .7s ease-in-out infinite}
.aa-dots{animation:blink 1s step-end infinite}
.aa-expand{display:none}
.aa-tap{align-self:flex-start;font-size:12px;font-weight:800;color:var(--deep);background:var(--soft);border-radius:999px;padding:4px 10px;animation:halo 1.8s ease-in-out infinite}

.aa-ask{display:flex;gap:6px;margin-top:2px;position:sticky;bottom:-4px;background:#fff;padding:4px 0 2px}.aa-ask input{flex:1;min-width:0;border:1px solid var(--line);border-radius:999px;padding:8px 12px;font-size:13px;background:var(--soft2,#FFF7ED);color:var(--ink)}.aa-ask input:focus{outline:2px solid var(--accent);outline-offset:1px}.aa-qs{display:flex;flex-wrap:wrap;gap:5px}.aa-qs button{border:1px solid var(--line);background:#fff;color:var(--brown);border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:600}
.aa-ask .aa-askmic{background:var(--soft);color:var(--deep)}.aa-ask .aa-askmic.on{background:var(--ink);color:#fff;animation:halo 1.6s ease-in-out infinite}
.aa-ask button{flex:none;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:999px;border:0;background:var(--accent);color:#fff;font-size:14px}.aa-ask button:disabled{opacity:.4}
.aa-figure{width:150px;flex:none;align-items:center;display:flex;flex-direction:column;align-items:center;gap:8px}
.aa-btn{border:0;padding:0;background:transparent}
.aa-controls{display:flex;flex-direction:column;align-items:center;gap:6px;width:150px}
.aa-talk{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:112px;border:0;border-radius:999px;background:var(--accent);color:#fff;font-weight:800;font-size:13px;padding:8px 12px;white-space:nowrap}
.aa-talk.on{background:var(--ink);animation:halo 1.6s ease-in-out infinite}
.aa-voice{border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:999px;padding:7px 11px;font-size:12.5px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.08)}.aa-voice.off{background:var(--ink);color:#fff;border-color:var(--ink)}
.aa-hint{text-align:center;font-size:11.5px;font-weight:600;color:var(--muted);background:rgba(255,255,255,.8);border-radius:999px;padding:3px 8px}
.aa-sugg{display:flex;flex-direction:column;align-items:center;gap:5px;width:150px}
.aa-head{font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--brown)}
.aa-sugg button{max-width:150px;border:1px solid var(--line);background:#fff;color:var(--brown);border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width:1099px){
.aanya{top:auto;bottom:10px;left:10px;right:10px;width:auto;align-items:center;gap:10px;background:#fff;border:1px solid var(--line);border-radius:20px;box-shadow:0 12px 30px rgba(17,27,33,.16);padding:8px 10px;max-width:760px;margin:0 auto}
.aa-figure{display:contents}
.aa-btn{order:1;flex:none;width:58px;height:84px;overflow:hidden;border-radius:14px;background:var(--soft)}
.aa-btn svg{width:58px!important;height:111px!important;margin-top:2px}
.aa-bubble{order:2;margin:0;box-shadow:none;padding:4px 2px;max-height:132px;border-radius:0;background:transparent}
.aa-msg{font-size:13.5px}.aa-next{font-size:12px}
.aa-controls{order:3;width:auto;flex:none}
.aa-sugg,.aa-hint,.aa-side{display:none!important}
}
@media (max-width:560px){.aa-talk,.aa-voice{font-size:0;gap:0;padding:9px;width:40px;height:40px;justify-content:center}.aa-talk{min-width:0}.aa-talk::before{font-size:17px;content:attr(data-i)}.aa-voice::before{font-size:16px;content:attr(data-i)}.aa-btn{width:48px;height:72px}.aa-btn svg{width:48px!important;height:92px!important}.aa-bubble{max-height:124px}}
@media (min-width:1100px){
.aanya{flex-direction:column;align-items:stretch;width:372px;gap:6px}
.aa-bubble{margin-top:0;max-height:230px;border-radius:18px 18px 18px 18px;position:relative}
.aa-bubble::after{content:"";position:absolute;bottom:-9px;left:50%;margin-left:-9px;border:9px solid transparent;border-bottom:0;border-top-color:#fff}
.aa-figure{width:100%;display:grid;grid-template-columns:minmax(0,1fr) 112px minmax(0,1fr);align-items:center;column-gap:6px;row-gap:8px}
.aa-side.l{grid-column:1;grid-row:1;align-items:flex-end}.aa-side.r{grid-column:3;grid-row:1;align-items:flex-start}
.aa-btn{grid-column:2;grid-row:1}
.aa-controls{grid-column:1 / -1;grid-row:2;width:auto}
.aa-qs{display:none}
}
.aa-side{display:flex;flex-direction:column;gap:8px}
.aa-side .aa-head{font-size:10px}
.aa-side button.ans{background:var(--accent);color:#fff;border-color:var(--accent)}
.aa-answers{display:none;flex-wrap:wrap;gap:6px}.aa-answers button{border:0;background:var(--accent);color:#fff;border-radius:999px;padding:6px 12px;font-size:12.5px;font-weight:700}
@media (max-width:1099px){.aa-answers{display:flex}}
.aa-side button{max-width:124px;border:1px solid var(--line);background:#fff;color:var(--brown);border-radius:16px;padding:7px 10px;font-size:12px;font-weight:700;line-height:1.25;text-align:left;box-shadow:0 6px 16px rgba(124,45,18,.12);animation:aaBob 3.6s ease-in-out infinite;transition:transform .15s,box-shadow .15s}
.aa-side.l button{border-radius:16px 16px 4px 16px}.aa-side.r button{border-radius:16px 16px 16px 4px;color:var(--deep)}
.aa-side button:hover{animation-play-state:paused;transform:scale(1.05);box-shadow:0 10px 22px rgba(234,88,12,.22);border-color:var(--accent)}
@keyframes aaBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@media (max-width:1099px){
.aa-expand{display:inline-flex;order:4;flex:none;align-items:center;justify-content:center;border:1px solid var(--line);background:#fff;color:var(--deep);border-radius:999px;width:34px;height:34px;font-size:15px;font-weight:800}
.aanya.big{flex-direction:column;align-items:stretch;gap:6px;padding:12px 12px 10px;max-height:calc(100vh - 76px);overflow-y:auto;background:linear-gradient(180deg,#fff 0%,var(--soft) 100%)}
.aanya.big .aa-expand{position:absolute;top:8px;right:10px;width:auto;height:28px;padding:0 10px;font-size:12px;z-index:2}
.aanya.big .aa-bubble{order:0;max-height:168px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:10px 12px;margin-top:26px}
.aanya.big .aa-msg{font-size:14px}
.aanya.big .aa-figure{width:100%;display:grid;grid-template-columns:minmax(0,1fr) 92px minmax(0,1fr);align-items:center;column-gap:6px;row-gap:8px}
.aanya.big .aa-side{display:flex!important;flex-direction:column;gap:6px}
.aanya.big .aa-side.l{grid-column:1;grid-row:1;align-items:flex-end}.aanya.big .aa-side.r{grid-column:3;grid-row:1;align-items:flex-start}
.aanya.big .aa-side button{max-width:124px;font-size:11.5px;padding:6px 9px}
.aanya.big .aa-btn{grid-column:2;grid-row:1;order:0;width:92px;height:auto;overflow:visible;background:transparent;border-radius:0}
.aanya.big .aa-btn svg{width:92px!important;height:176px!important;margin:0}
.aanya.big .aa-controls{grid-column:1 / -1;grid-row:2;order:0;width:auto;justify-self:center;align-items:center}
.aanya.big .aa-answers{display:none}
.aanya.big .aa-talk,.aanya.big .aa-voice{font-size:13px;width:auto;height:auto;padding:8px 16px}
.aanya.big .aa-talk::before,.aanya.big .aa-voice::before{content:none}
}
`;
