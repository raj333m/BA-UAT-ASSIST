'use client';
import { useState } from 'react';
import type { Shared } from '../App';
import { exportCsv, exportDocx, exportPdf, exportXlsx, type Pack } from '@/lib/client/exports';
export const pack = (s: Shared): Pack => ({ cr: s.draft?.cr || '', title: s.draft?.title || '', user: s.user?.name || '', result: s.result!, tests: s.draft?.tests || [], fileA: s.files.a?.name || '', fileB: s.files.b?.name || '', hld: s.hld });
export const EXPORTS = { csv: exportCsv, excel: exportXlsx, pdf: exportPdf, word: exportDocx } as const;
export default function Exports(s: Shared) {
  const [busy, setBusy] = useState('');
  const go = async (k: keyof typeof EXPORTS) => { setBusy(k); try { await EXPORTS[k](pack(s)); s.toast('Downloaded as ' + k.toUpperCase() + '.'); } catch (e) { s.toast('Export failed: ' + (e as Error).message); } setBusy(''); };
  return (<div role="group" aria-label="Download" className="row">
    {([['csv', 'CSV', '#F1F5F9', '#334155', 'CSV'], ['excel', 'Excel', '#DCFCE7', '#166534', 'XLSX'], ['pdf', 'PDF', '#FFE4E6', '#9F1239', 'PDF'], ['word', 'Word', '#DBEAFE', '#1E40AF', 'DOCX']] as const).map(([k, l, bg, ink, tag]) => (
      <button key={k} className="btn ghost small" disabled={!!busy} onClick={() => go(k)}><span style={{ fontSize: 10.5, fontWeight: 800, padding: '3px 6px', borderRadius: 6, background: bg, color: ink }}>{tag}</span>{busy === k ? 'Preparing…' : l}</button>))}
  </div>);
}
