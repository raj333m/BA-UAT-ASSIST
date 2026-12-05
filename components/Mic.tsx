'use client';
export function MicIcon({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></svg>);
}
/** Text input with a dictation mic inside. */
export function VoiceInput({ value, onChange, onMic, listening, placeholder, type = 'text', label, inputMode }: { value: string; onChange: (v: string) => void; onMic: () => void; listening: boolean; placeholder?: string; type?: string; label: string; inputMode?: 'numeric' | 'email' | 'tel' | 'text' }) {
  return (
    <span className="field">
      <input className="input" aria-label={label} type={type} inputMode={inputMode} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className={'mic' + (listening ? ' on' : '')} onClick={onMic} aria-label={listening ? 'Stop dictating' : 'Dictate ' + label} title="Tap and speak"><MicIcon /></button>
    </span>
  );
}
