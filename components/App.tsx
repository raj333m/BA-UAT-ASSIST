'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Aanya, { type Act, type Ask } from './Aanya';
import Home from './steps/Home';
import Hld from './steps/Hld';
import Tests from './steps/Tests';
import DataStep from './steps/DataStep';
import Summary from './steps/Summary';
import Details from './steps/Details';
import Feedback from './steps/Feedback';
import type { CompareResult, FileReport, TestCase } from '@/lib/engine/types';

export type User = { name: string; email: string; cc: string; phone: string };
export type Step = 'home' | 'hld' | 'tests' | 'data' | 'summary' | 'details' | 'feedback';
export type Draft = { cr: string; title: string; vars: string[]; tests: TestCase[]; source: 'ai' | 'library' | 'manual'; layout: 'uat15' | 'reg2007' };
export type Guide = { message: string; next?: string; ask?: Ask; sugg?: string[]; acts?: Act[]; context?: Record<string, unknown>; pose?: 'namaste' | ''; onDone?: () => void };
export type Shared = {
  user: User | null; setUser: (u: User | null) => void; go: (s: Step) => void; step: Step;
  hld: { name: string; text: string } | null; setHld: (h: { name: string; text: string } | null) => void;
  draft: Draft | null; setDraft: (d: Draft | null) => void; finalised: boolean; setFinalised: (b: boolean) => void;
  files: { a: File | null; b: File | null }; setFiles: (f: { a: File | null; b: File | null }) => void;
  sample: string | null; setSample: (s: string | null) => void;
  reports: { a: FileReport | null; b: FileReport | null }; setReports: (r: { a: FileReport | null; b: FileReport | null }) => void;
  result: CompareResult | null; setResult: (r: CompareResult | null) => void;
  guide: (g: Guide) => void; toast: (t: string) => void; theme: string; setTheme: (t: string) => void;
};
const ORDER: Step[] = ['home', 'hld', 'tests', 'data', 'summary', 'details', 'feedback'];

export default function App() {
  const [user, setUserS] = useState<User | null>(null); const [step, setStep] = useState<Step>('home');
  const [hld, setHld] = useState<{ name: string; text: string } | null>(null); const [draft, setDraft] = useState<Draft | null>(null);
  const [finalised, setFinalised] = useState(false); const [files, setFiles] = useState<{ a: File | null; b: File | null }>({ a: null, b: null }); const [sample, setSample] = useState<string | null>(null);
  const [reports, setReports] = useState<{ a: FileReport | null; b: FileReport | null }>({ a: null, b: null });
  const [result, setResult] = useState<CompareResult | null>(null); const [g, setG] = useState<Guide>({ message: '' });
  const [toastT, setToastT] = useState(''); const [theme, setThemeS] = useState('sunset');
  const tt = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    try { const u = localStorage.getItem('bauat.user'); if (u) { setUserS(JSON.parse(u)); setStep('hld'); } } catch {}
    try { const t = sessionStorage.getItem('bauat.theme'); if (t) setThemeS(t); } catch {}
  }, []);
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]);
  const setTheme = (t: string) => { setThemeS(t); try { sessionStorage.setItem('bauat.theme', t); } catch {} };
  const setUser = (u: User | null) => { setUserS(u); try { if (u) { localStorage.setItem('bauat.user', JSON.stringify(u)); localStorage.setItem('bauat.returning', '1'); } else localStorage.removeItem('bauat.user'); } catch {} };
  const toast = useCallback((t: string) => { setToastT(t); clearTimeout(tt.current); tt.current = setTimeout(() => setToastT(''), 3500); }, []);
  const unlocked = (s: Step) => { const i = ORDER.indexOf(s); if (i === 0) return true; if (!user) return false; if (i === 1) return true; if (i === 2) return !!draft; if (i === 3) return finalised; return !!result; };
  const go = useCallback((s: Step) => { setStep(s); window.scrollTo({ top: 0, behavior: 'smooth' }); }, []);
  // Log out = a completely fresh start, like a new visitor. Only a 'has an account' marker stays, so home offers Sign in first.
  const logout = () => { try { localStorage.removeItem('bauat.user'); localStorage.setItem('bauat.returning', '1'); sessionStorage.clear(); } catch {} window.location.replace('/'); };

  const shared: Shared = { user, setUser, go, step, hld, setHld, draft, setDraft, finalised, setFinalised, files, setFiles, sample, setSample, reports, setReports, result, setResult, guide: setG, toast, theme, setTheme };
  const cur: Step = unlocked(step) ? step : 'home';
  const common: Act[] = useMemo(() => [
    { id: 'theme_green', label: 'Switch to the green theme', w: ['green theme', 'green mode', 'whatsapp theme', 'make it green', 'switch theme'], say: 'Green theme on.', run: () => setTheme('green') },
    { id: 'theme_sunset', label: 'Switch to the sunset theme', w: ['sunset', 'sunrise', 'orange theme', 'light theme'], say: 'Back to the Sunset theme.', run: () => setTheme('sunset') },
    ...(user ? [{ id: 'logout', label: 'Log out', w: ['log out', 'logout', 'sign out', 'sign me out'], say: 'Logging you out. Nothing you loaded was kept.', run: () => logout() }] : []),
    ...ORDER.filter((s) => s !== cur && unlocked(s)).map((s) => ({ id: 'go_' + s, label: 'Open ' + s, w: ({ home: ['go home', 'home page'], hld: ['go to hld', 'upload hld page', 'design document page'], tests: ['go to test cases', 'open test cases', 'show test cases'], data: ['go to data', 'upload data', 'open data'], summary: ['go to summary', 'show summary', 'open summary', 'dashboard'], details: ['go to details', 'show details', 'detailed analysis', 'open details'], feedback: ['feedback', 'give feedback'] } as Record<Step, string[]>)[s], say: 'Opening ' + ({ home: 'home', hld: 'the design document step', tests: 'the test cases', data: 'the data upload', summary: 'the summary', details: 'the detailed analysis', feedback: 'feedback' } as Record<Step, string>)[s] + '.', run: () => go(s) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [user, cur, draft, finalised, result]);

  const Screen = { home: Home, hld: Hld, tests: Tests, data: DataStep, summary: Summary, details: Details, feedback: Feedback }[cur];
  return (
    <div className="shell withAanya" data-theme={theme}>
      <header className="top" style={{ marginRight: 0 }}>
        <div className="top-in">
          <button type="button" className="brand" onClick={() => go(user ? 'hld' : 'home')} aria-label="BA Tester Assist home">
            <span className="logo"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg></span>
            <span className="brandname">BA Tester <b>Assist</b></span>
          </button>
          <div className="top-right">
            {user && <span className="userchip">Hi, {user.name.split(' ')[0]}</span>}
            <div className="seg" role="group" aria-label="Theme">
              <button type="button" aria-pressed={theme === 'sunset'} aria-label="Sunset theme" onClick={() => setTheme('sunset')}>☀️<span className="seglbl"> Sunset</span></button>
              <button type="button" aria-pressed={theme === 'green'} onClick={() => setTheme('green')}><span className="dot" /><span className="seglbl">Green</span></button>
            </div>
            {user && <button type="button" className="logout" aria-label="Log out" onClick={logout}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></svg><span className="seglbl">Log out</span></button>}
          </div>
        </div>
      </header>
      <main className="page" key={cur}><div role="status" aria-live="polite" className={'notice' + (toastT ? ' on' : '')}>{toastT && <span>✓ {toastT}</span>}</div><Screen {...shared} /></main>
      <Aanya page={cur} message={g.message} next={g.next} ask={g.ask} sugg={g.sugg} acts={[...(g.acts || []), ...common]} context={g.context} pose={g.pose} onDone={g.onDone} />
    </div>
  );
}
