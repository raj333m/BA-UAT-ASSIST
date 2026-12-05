import { NextResponse } from 'next/server';
import { getUser } from '@/lib/server/store';
import { checkPin, phoneKey } from '@/lib/server/pin';
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const u = await getUser(phoneKey(b.cc, b.phone));
    if (!u || !checkPin(String(b.pin ?? ''), String(u.pin))) return NextResponse.json({ ok: false, error: 'That WhatsApp number and PIN do not match. Try again, or message the admin to reset your PIN.' }, { status: 401 });
    return NextResponse.json({ ok: true, user: { name: u.name, email: u.email, cc: u.cc, phone: u.phone } });
  } catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}
