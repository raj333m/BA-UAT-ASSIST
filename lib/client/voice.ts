'use client';
// Speech in and out. Uses the browser's own speech services (Chrome / Edge work best).
import { useCallback, useRef, useState } from 'react';

type SR = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null };
export const SpeechRec = (): (new () => SR) | null => (typeof window === 'undefined' ? null : ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null));

let current: SR | null = null;
export function stopListening() { try { current?.abort(); } catch {} current = null; }

/** Listen once. onText gets interim and final text. Resolves with the final text ('' if nothing). */
export function listenOnce(onText: (t: string, final: boolean) => void): Promise<{ text: string; error?: string }> {
  return new Promise((resolve) => {
    const C = SpeechRec(); if (!C) return resolve({ text: '', error: 'unsupported' });
    stopListening(); try { window.speechSynthesis?.cancel(); } catch {}
    const r = new C(); current = r; r.lang = 'en-IN'; r.interimResults = true; r.continuous = false;
    let fin = '', err = '';
    r.onresult = (e) => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; const isFinal = e.results[e.results.length - 1].isFinal; if (isFinal) fin = t; onText(t, isFinal); };
    r.onerror = (e) => { err = e.error || 'error'; };
    r.onend = () => { if (current === r) current = null; resolve({ text: fin.trim(), error: err || undefined }); };
    try { r.start(); } catch { resolve({ text: '', error: 'start' }); }
  });
}

// Aanya always speaks in a female voice. A male voice is never used: if the browser has no
// female voice, she stays text-only rather than switch.
const FEMALE = /heera|neerja|swara|veena|kalpana|zira|aria|jenny|sonia|libby|hazel|susan|catherine|natasha|clara|emma|ava|samantha|karen|moira|tessa|fiona|serena|victoria|allison|female|woman|kajal|aditi|raveena|lekha|google uk english female|google hindi|google हिन्दी/i;
const MALE = /\b(ravi|prabhat|david|mark|guy|george|ryan|james|daniel|rishi|alex|fred|thomas|oliver|arthur|aaron|christopher|eric|roger|steffan|william|liam|male|man)\b/i;
let voices: SpeechSynthesisVoice[] = [];
let ready: Promise<void> | null = null;
function loadVoices(): Promise<void> {
  if (voices.length) return Promise.resolve();
  if (!ready) ready = new Promise((res) => {
    const s = window.speechSynthesis; const got = () => { voices = s.getVoices(); if (voices.length) res(); };
    got(); if (voices.length) return;
    s.addEventListener?.('voiceschanged', got); setTimeout(() => { voices = s.getVoices(); res(); }, 2000);
  });
  return ready;
}
export function femaleVoice(): SpeechSynthesisVoice | null {
  const ok = voices.filter((v) => FEMALE.test(v.name) && !MALE.test(v.name));
  const by = (re: RegExp) => ok.find((v) => re.test(v.lang));
  return by(/en-IN/i) || by(/en-GB/i) || by(/en-(US|AU|IE|CA)/i) || by(/^en/i) || null;
}
let token = 0;
export function speak(text: string, onEnd?: () => void) {
  if (typeof window === 'undefined' || !window.speechSynthesis) { onEnd?.(); return; }
  const mine = ++token;
  try { window.speechSynthesis.cancel(); } catch {}
  loadVoices().then(() => {
    if (mine !== token) return; // a newer line has started
    try {
      const v = femaleVoice();
      // Android often lists voices without names; its standard English (India) voice is female, so use it rather than stay silent.
      const android = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
      if (!v && !android) { onEnd?.(); return; } // no female voice on this device: text only
      const u = new SpeechSynthesisUtterance(text.replace(/[•·]/g, ',').replace(/A − B/g, 'A minus B').replace(/B − A/g, 'B minus A').replace(/TC-0?(\d+)/g, 'T C $1'));
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN';
      u.rate = 1.02; u.pitch = v ? 1.08 : 1.12;
      u.onend = () => onEnd?.(); u.onerror = () => onEnd?.();
      window.speechSynthesis.speak(u);
    } catch { onEnd?.(); }
  });
}
export function hush() { token++; try { window.speechSynthesis?.cancel(); } catch {} }

const U: Record<string, number> = { zero: 0, oh: 0, o: 0, one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
/** "nine eight double seven" → "9877"; "twelve" → "12". */
export function spoken(s: string) {
  const w = String(s || '').toLowerCase().replace(/[-,.]/g, ' ').split(/\s+/).filter(Boolean); let out = '', rep = 1;
  for (let i = 0; i < w.length; i++) {
    const x = w[i]; if (x === 'double') { rep = 2; continue; } if (x === 'triple') { rep = 3; continue; }
    let d = /^\d+$/.test(x) ? x : x in U ? String(U[x]) : null;
    if (d === null) { rep = 1; continue; }
    if (U[x] >= 20 && U[x] % 10 === 0 && (w[i + 1] || '') in U && U[w[i + 1]] > 0 && U[w[i + 1]] < 10) { d = String(U[x] + U[w[i + 1]]); i++; }
    out += d.repeat(rep); rep = 1;
  }
  return out;
}
export function norm(kind: string, raw: string) {
  const s = String(raw || '').trim();
  if (kind === 'email') return s.toLowerCase().replace(/\s+at the rate( of)?\s+|\s+at\s+/g, '@').replace(/\s+dot\s+/g, '.').replace(/\s*underscore\s*/g, '_').replace(/\s*(hyphen|dash)\s*/g, '-').replace(/\s+/g, '').replace(/[.,]+$/, '');
  if (kind === 'phone') return spoken(s).slice(0, 15);
  if (kind === 'pin') return spoken(s).slice(0, 4);
  if (kind === 'num') { const n = spoken(s); return n ? String(Math.min(60, parseInt(n, 10))) : ''; }
  if (kind === 'name') return s.replace(/^(my name is|name is|i am|i'm|this is|call me)\s+/i, '').replace(/[.,]+$/, '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  const t = s.replace(/[.]+$/, ''); return t.charAt(0).toUpperCase() + t.slice(1);
}
/** Pulls registration details out of one sentence. */
export function fillFrom(raw: string): Record<string, string> {
  const s = ' ' + String(raw || '').toLowerCase().replace(/[,;]/g, ' , ') + ' ';
  const cut = '(?=\\s+(?:and\\s+)?(?:my|email|e-mail|whatsapp|phone|mobile|pin|total|ba|sql|regulatory)\\b|\\s,|$)';
  const grab = (re: string) => { const m = s.match(new RegExp(re + '\\s+(.+?)' + cut)); return m ? m[1].trim() : ''; };
  const F: [string, string, string][] = [['name', '(?:my name is|name is|i am|call me)', 'name'], ['email', 'e-?mail(?: id| address)?(?: is)?', 'email'], ['phone', '(?:whatsapp|phone|mobile)(?: number)?(?: is)?', 'phone'], ['pin', '\\bpin(?: is| will be| should be)?', 'pin'],
    ['exTot', 'total(?: experience)?(?: is| of)?', 'num'], ['exBa', '\\bba(?: experience)?(?: is| of)?', 'num'], ['exSql', 'sql(?: experience)?(?: is| of)?', 'num'], ['exReg', 'regulatory(?: experience)?(?: is| of)?', 'num']];
  const out: Record<string, string> = {};
  for (const [k, re, kind] of F) { const v = grab(re); if (!v) continue; const n = norm(kind, v); if (n) out[k] = n; }
  return out;
}

/** A dictation button state for one field. */
export function useDictation() {
  const [on, setOn] = useState<string>(''); const [msg, setMsg] = useState('');
  const busy = useRef(false);
  const start = useCallback(async (key: string, put: (t: string) => void) => {
    if (on === key) { stopListening(); setOn(''); return; }
    if (!SpeechRec()) { setMsg('Voice typing is not supported in this browser. Chrome or Edge works best, or type instead.'); return; }
    busy.current = true; setOn(key); setMsg('');
    const r = await listenOnce((t) => put(t));
    busy.current = false; setOn('');
    if (r.error === 'not-allowed' || r.error === 'service-not-allowed') setMsg('Microphone blocked. Allow it for this site, or type instead.');
  }, [on]);
  return { on, msg, start };
}
