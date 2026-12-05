'use client';
import type { CompareResult } from '@/lib/engine/types';

const fmt = (n: number) => n.toLocaleString('en-IN');
const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const diff = (a: number, b: number, m = false) => { const d = m ? Math.round((b - a) * 100) / 100 : b - a; if (d === 0) return '0'; return (d > 0 ? '+' : d < 0 ? '−' : '') + (m ? money(Math.abs(d)) : fmt(Math.abs(d))); };

/** Volume reconciliation rows, shared by the screen and every export. */
export function volumeRows(r: CompareResult): [string, string, string, string][] {
  const okA = r.both + r.aMinusB.length === r.recordsA, okB = r.both + r.bMinusA.length === r.recordsB;
  return [
    ['Total accounts', fmt(r.recordsA), fmt(r.recordsB), diff(r.recordsA, r.recordsB)],
    ['Accounts in both files', fmt(r.both), fmt(r.both), '0'],
    ['Only in pre-change (A − B)', fmt(r.aMinusB.length), '—', r.aMinusB.length ? 'Dropped' : '0'],
    ['Only in post-change (B − A)', '—', fmt(r.bMinusA.length), r.bMinusA.length ? 'Added' : '0'],
    ['Check: both + only in one file = total', okA ? '✓ Agrees' : '✗ Does not agree', okB ? '✓ Agrees' : '✗ Does not agree', ''],
  ];
}
export function dimRows(rows: [string, number, number][]) { return rows.map(([v, a, b]) => [v, fmt(a), fmt(b), diff(a, b)] as [string, string, string, string]); }
export function sumRows(r: CompareResult) { return (r.recon?.sums || []).map(([f, a, b]) => [f, money(a), money(b), diff(a, b, true)] as [string, string, string, string]); }

function Table({ title, head, rows, note, wide }: { title: string; head: string[]; rows: string[][]; note?: string; wide?: boolean }) {
  return (
    <div className={'recon-t' + (wide ? ' wide' : '')}>
      <b>{title}</b>
      <div className="recon-scroll"><table className="table">
        <thead><tr>{head.map((h, i) => <th key={i} style={{ textAlign: i ? 'right' : 'left' }}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((rw, i) => <tr key={i}>{rw.map((c, j) => <td key={j} className={j ? 'mono' : ''} style={{ textAlign: j ? 'right' : 'left', fontWeight: j === 3 && c && c !== '0' ? 800 : undefined, color: c.startsWith('✗') ? 'var(--badInk)' : c.startsWith('✓') ? 'var(--goodInk, #166534)' : j === 3 && c && c !== '0' && c !== '' ? 'var(--deep)' : undefined }}>{c}</td>)}</tr>)}</tbody>
      </table></div>
      {note && <span className="note">{note}</span>}
    </div>
  );
}

export default function Recon({ r }: { r: CompareResult }) {
  const head = ['', 'Pre (A)', 'Post (B)', 'Difference'];
  return (
    <section className="card rise" style={{ display: 'grid', gap: 16 }}>
      <div><b style={{ fontSize: 18 }}>Reconciliation</b><div className="note">Pre-change vs post-change: volumes, accounts and balances.</div></div>
      <div className="recon-grid">
        <Table wide title="Volume reconciliation" head={head} rows={volumeRows(r)} />
        {(r.recon?.sums.length ?? 0) > 0 && <Table wide title="Balance totals" head={head} rows={sumRows(r)} note="A change in totals is expected only where the HLD changes that field." />}
        {r.recon?.dims.map((d) => <Table key={d.field} title={`${d.label} (${d.field})`} head={head} rows={dimRows(d.rows)} />)}
      </div>
    </section>
  );
}
