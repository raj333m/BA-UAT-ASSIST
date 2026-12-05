'use client';
import { useState } from 'react';
type Row = Record<string, unknown>;
export default function Admin() {
  const [key, setKey] = useState(''); const [d, setD] = useState<{ users: Row[]; feedbackRows: Row[] } | null>(null); const [err, setErr] = useState('');
  const load = async () => { setErr(''); const r = await fetch('/api/admin?key=' + encodeURIComponent(key)).then((x) => x.json()); if (!r.ok) { setErr(r.error); return; } setD(r); };
  const T = ({ rows }: { rows: Row[] }) => { const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))]; return (<div className="card" style={{ padding: 0, overflow: 'auto' }}><table className="table"><thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{Array.isArray(r[c]) ? (r[c] as string[]).join(', ') : String(r[c] ?? '')}</td>)}</tr>)}</tbody></table></div>); };
  return (<main className="page" style={{ maxWidth: 1200 }}>
    <h1 className="h1">Admin · registrations and feedback</h1>
    <div className="row"><input className="input" style={{ maxWidth: 320, paddingRight: 14 }} type="password" placeholder="Admin key" value={key} onChange={(e) => setKey(e.target.value)} /><button className="btn" onClick={load}>Open</button></div>
    {err && <span className="err">{err}</span>}
    {d && <>
      <div className="row spread"><h2>Registrations ({d.users.length})</h2><a className="btn ghost small" href={'/api/admin?csv=users&key=' + encodeURIComponent(key)}>Download CSV</a></div><T rows={d.users} />
      <div className="row spread"><h2>Feedback ({d.feedbackRows.length})</h2><a className="btn ghost small" href={'/api/admin?csv=feedback&key=' + encodeURIComponent(key)}>Download CSV</a></div><T rows={d.feedbackRows} />
    </>}
  </main>);
}
