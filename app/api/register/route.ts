import { NextResponse } from 'next/server';
import { getUser, putUser } from '@/lib/server/store';
import { phoneKey } from '@/lib/server/pin';

const clean = (v: unknown, n = 120) => String(v ?? '').trim().slice(0, n);
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const name = clean(b.name), email = clean(b.email).toLowerCase(), phone = clean(b.phone, 20).replace(/\D/g, ''), cc = clean(b.cc, 6) || '+91';
    const missing = [!name && 'name', !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && 'a valid email', phone.length < 6 && 'WhatsApp number', !b.consent && 'consent'].filter(Boolean);
    if (missing.length) return NextResponse.json({ ok: false, error: 'Please add ' + missing.join(', ') + '.' }, { status: 400 });
    const key = phoneKey(cc, phone);
    if (await getUser(key)) return NextResponse.json({ ok: false, error: 'This WhatsApp number is already registered. Please sign in.', exists: true }, { status: 409 });
    const user = { name, email, cc, phone, consent_at: new Date().toISOString(), registered_at: new Date().toISOString() };
    await putUser(key, user);
    return NextResponse.json({ ok: true, user: { name, email, cc, phone } });
  } catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}
