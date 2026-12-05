import { NextResponse } from 'next/server';
import { getUser } from '@/lib/server/store';
import { phoneKey } from '@/lib/server/pin';
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const u = await getUser(phoneKey(b.cc, b.phone));
    const email = String(b.email ?? '').trim().toLowerCase();
    if (!u || !email || String(u.email).toLowerCase() !== email) return NextResponse.json({ ok: false, error: 'That WhatsApp number and email do not match our records. Check them, or register free.' }, { status: 401 });
    return NextResponse.json({ ok: true, user: { name: u.name, email: u.email, cc: u.cc, phone: u.phone } });
  } catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}
