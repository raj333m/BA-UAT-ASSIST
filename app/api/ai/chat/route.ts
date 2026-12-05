// Aanya's open conversation. Gets the user's words, what is on screen and the actions she may take.
import { NextResponse } from 'next/server';
import { aiReady, ask, askGemini, geminiReady, json, MODEL_CHAT } from '@/lib/server/ai';
import { KNOWLEDGE } from '@/lib/client/faq';
export const maxDuration = 30;
export async function GET() { return NextResponse.json({ ai: aiReady() }); }
export async function POST(req: Request) {
  if (!aiReady()) return NextResponse.json({ ok: false, ai: false }, { status: 200 });
  try {
    const b = await req.json();
    const actions = Array.isArray(b.actions) ? b.actions.slice(0, 40) : [];
    const system = `You are Aanya, the friendly voice assistant inside BA Tester Assist, a UAT checker for business analysts in UK regulatory credit reporting.
The app flow: register or sign in, upload the High-Level Design (HLD), review and finalise AI-drafted test cases, upload the BAU file and the post-change file (Excel or CSV in the bank's 15-column UAT table: CIN, ACCOUNT_NO, REPO_DT, BRAND, PRODUCT, ACCT_OPEN_DT, DT_ACCT_CLO, CURR_BAL, ACCT_STAT, IND_SETGS, REPMT_PRD, MTHLY_PYMT, FLAG_SETGS, ORIG_DFLT_BAL, DFLT_STS_F_ST; or the 19-column Regulatory 2007 sample layout), see the summary, see the detailed A versus B analysis with A − B, B − A and why each value changed, export as CSV, Excel, PDF or Word, then give feedback.
Basis rule: every result, number, account or verdict comes only from the analyst's uploaded HLD, pre-change file and post-change file, checked against the 2007 specification. Never invent or estimate results; if the screen context does not contain the figure, say where in the app to find it.
Data promise: files and results are never stored; only registration details (name, email, WhatsApp) and feedback are kept.
What you know about the app and the domain:
${KNOWLEDGE}
You are also an expert business analyst in UK banking, credit reporting, UAT, SQL and data testing: answer general BA and UAT questions helpfully too. If a greeting, greet back warmly by time of day.
Reply in 1 to 3 short spoken sentences, warm and clear, Indian English, no markdown. Use the screen context to answer precisely, with numbers when you have them. End with the next useful step when it helps.
If one of the available actions does what the user wants, include its id. Answer only with JSON: {"say": "...", "action": "<id or empty>"}.`;
    const prompt = `Screen: ${String(b.page || '')}\nContext: ${JSON.stringify(b.context || {}).slice(0, 6000)}\nAvailable actions: ${JSON.stringify(actions)}\nUser said: ${String(b.message || '').slice(0, 1000)}`;
    // Gemini only ever sees the visitor's question, the page name and the action list: never file data or results.
    const safePrompt = `Screen: ${String(b.page || '')}\nAvailable actions: ${JSON.stringify(actions)}\nUser said: ${String(b.message || '').slice(0, 1000)}`;
    const out = json<{ say: string; action?: string }>(geminiReady() ? await askGemini(system, safePrompt, 600) : await ask(MODEL_CHAT, system, prompt, 400));
    const ids = new Set(actions.map((a: { id: string }) => a.id));
    return NextResponse.json({ ok: true, say: String(out.say || '').slice(0, 600), action: ids.has(out.action) ? out.action : '' });
  } catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}
