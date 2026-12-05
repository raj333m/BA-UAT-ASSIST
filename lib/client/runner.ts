'use client';
import type { CompareResult, FileReport, TestCase } from '../engine/types';
let w: Worker | null = null;
function worker() { if (!w) w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); return w; }
type Prog = (phase: string, p: number, rows: number) => void;
export function checkFile(slot: 'a' | 'b', file: File, onProg: Prog): Promise<FileReport> {
  return new Promise((res, rej) => {
    const wk = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    wk.onmessage = (e) => { const m = e.data; if (m.type === 'progress') onProg(m.phase, m.p, m.rows); if (m.type === 'checked') { res(m.report); wk.terminate(); } if (m.type === 'error') { rej(new Error(m.error)); wk.terminate(); } };
    wk.postMessage({ type: 'check', slot, file });
  });
}
export function compareFiles(a: File, b: File, tests: TestCase[], onProg: Prog): Promise<{ result: CompareResult; reports: { a: FileReport; b: FileReport } }> {
  return new Promise((res, rej) => {
    const wk = worker();
    wk.onmessage = (e) => { const m = e.data; if (m.type === 'progress') onProg(m.phase, m.p, m.rows); if (m.type === 'result') res({ result: m.result, reports: m.reports }); if (m.type === 'error') rej(new Error(m.error)); };
    wk.postMessage({ type: 'compare', a, b, tests });
  });
}
