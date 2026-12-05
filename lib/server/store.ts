// The only data this app keeps: registrations and feedback.
// Production: Upstash Redis (Vercel Storage). Local without Redis: a JSON file in .data/ (git-ignored).
import { promises as fs } from 'node:fs';
import path from 'node:path';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const storeKind = URL_ && TOKEN ? 'redis' : process.env.VERCEL ? 'none' : 'local-file';

async function redis(cmd: (string | number)[]) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd), cache: 'no-store' });
  const j = await r.json(); if (j.error) throw new Error(j.error); return j.result;
}
const FILE = path.join(process.cwd(), '.data', 'store.json');
async function readLocal(): Promise<{ users: Record<string, string>; feedback: string[] }> {
  try { return JSON.parse(await fs.readFile(FILE, 'utf8')); } catch { return { users: {}, feedback: [] }; }
}
async function writeLocal(d: { users: Record<string, string>; feedback: string[] }) { await fs.mkdir(path.dirname(FILE), { recursive: true }); await fs.writeFile(FILE, JSON.stringify(d, null, 1)); }
function need() { if (storeKind === 'none') throw new Error('Database not connected. Connect an Upstash Redis store to this Vercel project.'); }

export async function getUser(phoneKey: string): Promise<Record<string, unknown> | null> {
  need();
  const raw = storeKind === 'redis' ? await redis(['HGET', 'bauat:users', phoneKey]) : (await readLocal()).users[phoneKey];
  return raw ? JSON.parse(raw) : null;
}
export async function putUser(phoneKey: string, user: Record<string, unknown>) {
  need(); const v = JSON.stringify(user);
  if (storeKind === 'redis') { await redis(['HSET', 'bauat:users', phoneKey, v]); return; }
  const d = await readLocal(); d.users[phoneKey] = v; await writeLocal(d);
}
export async function addFeedback(fb: Record<string, unknown>) {
  need(); const v = JSON.stringify(fb);
  if (storeKind === 'redis') { await redis(['RPUSH', 'bauat:feedback', v]); return; }
  const d = await readLocal(); d.feedback.push(v); await writeLocal(d);
}
export async function listAll() {
  need();
  if (storeKind === 'redis') {
    const h = (await redis(['HGETALL', 'bauat:users'])) as string[]; const users: Record<string, unknown>[] = [];
    for (let i = 0; i < h.length; i += 2) users.push(JSON.parse(h[i + 1]));
    const fb = ((await redis(['LRANGE', 'bauat:feedback', 0, -1])) as string[]).map((x) => JSON.parse(x));
    return { users, feedback: fb };
  }
  const d = await readLocal();
  return { users: Object.values(d.users).map((x) => JSON.parse(x)), feedback: d.feedback.map((x) => JSON.parse(x)) };
}
