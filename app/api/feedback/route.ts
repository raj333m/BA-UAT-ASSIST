import { NextResponse } from 'next/server';
import { addFeedback } from '@/lib/server/store';
const clean = (v: unknown, n = 2000) => String(v ?? '').trim().slice(0, n);
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const fb = { at: new Date().toISOString(), name: clean(b.name, 120), phone: clean(b.phone, 30), rating: Number(b.rating) || null, nps: Number.isFinite(Number(b.nps)) ? Number(b.nps) : null,
      used: Array.isArray(b.used) ? b.used.slice(0, 10).map((x: unknown) => clean(x, 60)) : [], liked: Array.isArray(b.liked) ? b.liked.slice(0, 10).map((x: unknown) => clean(x, 60)) : [],
      liked_text: clean(b.likedText), improve: Array.isArray(b.improve) ? b.improve.slice(0, 10).map((x: unknown) => clean(x, 60)) : [], improve_text: clean(b.improveText), contact_ok: !!b.contact };
    await addFeedback(fb);
    return NextResponse.json({ ok: true });
  } catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}
