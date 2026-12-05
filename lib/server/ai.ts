import { generateText } from 'ai';
import { google } from '@ai-sdk/google';

const off = () => process.env.AI_DISABLED === '1';
// Vercel AI Gateway (Claude models). On Vercel it signs in with the deployment's own token.
const gateway = () => !!(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL);
// Google Gemini, with the owner's own key from Google AI Studio.
export const geminiReady = () => !!process.env.GOOGLE_GENERATIVE_AI_API_KEY && !off();

// Aanya's chat can use Gemini or the gateway. Drafting test cases from an uploaded HLD never goes to Gemini's free tier,
// because Google may use free-tier content to improve its products and the app promises files are never used to train AI.
export const aiReady = () => !off() && (geminiReady() || gateway());
// Only when the gateway has been paid for (a key, or AI_DRAFT_GATEWAY=1 once a card is on the Vercel account).
export const draftReady = () => !off() && !!(process.env.AI_GATEWAY_API_KEY || process.env.AI_DRAFT_GATEWAY === '1');

export const MODEL_DRAFT = process.env.AI_MODEL_DRAFT || 'anthropic/claude-sonnet-5';
export const MODEL_CHAT = process.env.AI_MODEL_CHAT || 'anthropic/claude-haiku-5.5';
const GEMINI = (process.env.AI_MODEL_GEMINI || 'gemini-3.5-flash-lite,gemini-flash-lite-latest,gemini-flash-latest').split(',').map((s) => s.trim()).filter(Boolean);

export async function ask(model: string, system: string, prompt: string, maxOutputTokens = 4000) {
  const r = await generateText({ model, system, prompt, maxOutputTokens, temperature: 0.2 });
  return r.text;
}
/** Ask Gemini, trying the next model name if Google has retired one. */
export async function askGemini(system: string, prompt: string, maxOutputTokens = 1500) {
  let last: unknown;
  for (const m of GEMINI) {
    try { const r = await generateText({ model: google(m), system, prompt, maxOutputTokens, temperature: 0.3 }); if (r.text) return r.text; }
    catch (e) { last = e; if (!/not found|404|not supported|unknown model|no longer available|deprecated/i.test(String((e as Error)?.message))) break; }
  }
  throw last instanceof Error ? last : new Error('Gemini did not answer.');
}
export function json<T>(text: string): T {
  const s = text.replace(/^```(?:json)?\s*/m, '').replace(/```\s*$/m, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  return JSON.parse(s.slice(a, b + 1)) as T;
}
