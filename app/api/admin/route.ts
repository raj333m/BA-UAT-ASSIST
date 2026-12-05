// Admin export of registrations and feedback. Protected by the ADMIN_KEY environment variable.
import { NextResponse } from 'next/server';
import { listAll } from '@/lib/server/store';
const csv = (rows: Record<string, unknown>[]) => {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((c) => c !== 'pin');
  const esc = (v: unknown) => { const s = Array.isArray(v) ? v.join('; ') : v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
};
export async function GET(req: Request) {
  const u = new URL(req.url); const key = u.searchParams.get('key') || req.headers.get('x-admin-key') || '';
  if (!process.env.ADMIN_KEY || key !== process.env.ADMIN_KEY) return NextResponse.json({ ok: false, error: 'Not allowed.' }, { status: 401 });
  try {
    const { users, feedback } = await listAll();
    const safe = users.map((x) => { const { pin, ...rest } = x as Record<string, unknown>; void pin; return rest; });
    const what = u.searchParams.get('csv');
    if (what === 'users') return new NextResponse(csv(safe), { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="registrations.csv"' } });
    if (what === 'feedback') return new NextResponse(csv(feedback as Record<string, unknown>[]), { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="feedback.csv"' } });
    return NextResponse.json({ ok: true, registrations: safe.length, feedback: feedback.length, users: safe, feedbackRows: feedback });
  } catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}
