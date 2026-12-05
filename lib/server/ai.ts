import { generateText } from 'ai';
// On Vercel the AI Gateway signs in with the deployment's own OIDC token; locally it needs AI_GATEWAY_API_KEY.
export const aiReady = () => !!(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL) && process.env.AI_DISABLED !== '1';
export const MODEL_DRAFT = process.env.AI_MODEL_DRAFT || 'anthropic/claude-sonnet-5';
export const MODEL_CHAT = process.env.AI_MODEL_CHAT || 'anthropic/claude-haiku-5.5';
export async function ask(model: string, system: string, prompt: string, maxOutputTokens = 4000) {
  const r = await generateText({ model, system, prompt, maxOutputTokens, temperature: 0.2 });
  return r.text;
}
export function json<T>(text: string): T {
  const s = text.replace(/^```(?:json)?\s*/m, '').replace(/```\s*$/m, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  return JSON.parse(s.slice(a, b + 1)) as T;
}
