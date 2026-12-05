// Compares the BAU file (A) with the post-change file (B) and runs every approved test case.
// Memory: A is kept as a map of account → row; B is streamed row by row.
import { compile, RuleError, type Ctx } from './expr.ts';
import { dateNum, UAT15, type Layout } from './layout.ts';
import type { Change, CompareResult, TcResult, TestCase } from './types.ts';

const MAX_CHANGES = 2_000_000, MAX_FAILING = 5000;

type Compiled = TestCase & { whenFn: (c: Ctx) => unknown; expectFn: (c: Ctx) => unknown; covers: Set<string>; failed: number; checked: number; failing: string[]; failSet: Set<string> };

export function compileTests(tcs: TestCase[], layout: Layout = UAT15) {
  const COL_INDEX = layout.index;
  const errors: string[] = []; const out: Compiled[] = [];
  for (const t of tcs) {
    try {
      const w = compile(t.when || 'true', layout); const e = compile(t.expect || 'true', layout);
      const named = String(t.field || '').split(/[,;/ ]+/).map((s) => s.trim()).map((s) => (COL_INDEX[s] ?? COL_INDEX[s.toLowerCase()]) === undefined ? '' : layout.columns[COL_INDEX[s] ?? COL_INDEX[s.toLowerCase()]]).filter(Boolean);
      // a test covers the fields its expectation reads on B (plus fields named in the field column)
      const covers = new Set<string>(named.length ? named : e.fields);
      if (/sameExcept\(/.test(t.expect)) e.fields.forEach((f) => covers.add(f));
      out.push({ ...t, whenFn: w.fn, expectFn: e.fn, covers, failed: 0, checked: 0, failing: [], failSet: new Set() });
    } catch (err) { errors.push(t.id + ': ' + (err instanceof RuleError ? err.message : String(err))); }
  }
  return { tests: out, errors };
}

export class Comparer {
  private A = new Map<string, string[]>();
  private tests: Compiled[];
  private bSeen = 0; private both = 0; private valuesChanged = 0;
  private bMinusA: string[] = []; private changes: Change[] = []; private truncated = false;
  private byField: Record<string, number> = {}; private counts = { e: 0, u: 0, n: 0 };
  private fileDate = 0; private t0 = Date.now();
  meta: { a: { rows: number; trailer_count: number | null; header_date: string | null }; b: { rows: number; trailer_count: number | null; header_date: string | null } } = { a: { rows: 0, trailer_count: null, header_date: null }, b: { rows: 0, trailer_count: null, header_date: null } };

  private L: Layout;
  // reconciliation tallies: counts by status and product, balance totals (in pence, to avoid rounding drift)
  private dimIdx: [string, string, number][] = []; private sumIdx: [string, number][] = [];
  private tally: Record<string, Record<string, [number, number]>> = {}; private sums: Record<string, [number, number]> = {};
  private count(row: string[], side: 0 | 1) {
    for (const [f, , i] of this.dimIdx) { const v = row[i] === '' || row[i] == null ? '(blank)' : row[i]; const t = (this.tally[f] ||= {}); (t[v] ||= [0, 0])[side]++; }
    for (const [f, i] of this.sumIdx) { const n = Number(row[i]); if (Number.isFinite(n)) (this.sums[f] ||= [0, 0])[side] += Math.round(n * 100); }
  }
  constructor(tests: TestCase[], layout: Layout = UAT15) {
    this.L = layout;
    const dims: [string, string][] = layout.id === 'uat15' ? [['ACCT_STAT', 'Accounts by status'], ['PRODUCT', 'Accounts by product']] : [['account_status', 'Accounts by status'], ['account_type', 'Accounts by account type']];
    this.dimIdx = dims.filter(([f]) => f in layout.index).map(([f, l]) => [f, l, layout.index[f]]);
    const sums = layout.id === 'uat15' ? ['CURR_BAL', 'ORIG_DFLT_BAL'] : ['current_balance', 'original_default_balance'];
    this.sumIdx = sums.filter((f) => f in layout.index).map((f) => [f, layout.index[f]]);
    const c = compileTests(tests.filter((t) => t.approved !== false), layout);
    if (c.errors.length) throw new RuleError(c.errors.join('\n'));
    this.tests = c.tests;
  }
  setFileDate(d: string | null) { this.fileDate = dateNum(d) ?? 0; }
  addA(row: string[]) { this.A.set(row[this.L.keyIndex], row); this.meta.a.rows++; this.count(row, 0); }

  private fail(t: Compiled, acc: string) { t.failed++; if (t.failing.length < MAX_FAILING) t.failing.push(acc); t.failSet.add(acc); }

  addB(b: string[]) {
    this.meta.b.rows++; this.count(b, 1);
    const acc = b[this.L.keyIndex]; const a = this.A.get(acc);
    if (!a) {
      this.bMinusA.push(acc);
      const ctx: Ctx = { a: null, b, fileDate: this.fileDate };
      for (const t of this.tests) if (t.kind === 'b_only' && t.whenFn(ctx)) { t.checked++; if (!t.expectFn(ctx)) this.fail(t, acc); }
      return;
    }
    this.A.delete(acc); this.both++;
    const ctx: Ctx = { a, b, fileDate: this.fileDate };
    const applied: Compiled[] = []; const failedHere: Compiled[] = [];
    for (const t of this.tests) {
      if (t.kind !== 'row') continue;
      if (!t.whenFn(ctx)) continue;
      t.checked++; applied.push(t);
      if (!t.expectFn(ctx)) { this.fail(t, acc); failedHere.push(t); }
    }
    // every changed value, plus the fields of failing tests even when unchanged
    const seen = new Set<string>();
    const COLUMNS = this.L.columns, COL_INDEX = this.L.index;
    for (let i = 0; i < COLUMNS.length; i++) {
      if (i === this.L.keyIndex || a[i] === b[i]) continue;
      const f = COLUMNS[i]; seen.add(f); this.valuesChanged++; this.byField[f] = (this.byField[f] || 0) + 1;
      this.push(acc, f, a[i], b[i], applied, failedHere);
    }
    for (const t of failedHere) for (const f of t.covers) if (!seen.has(f) && t.covers.size <= 3) { seen.add(f); this.push(acc, f, a[COL_INDEX[f]], b[COL_INDEX[f]], applied, failedHere); }
  }

  private push(acc: string, f: string, av: string, bv: string, applied: Compiled[], failedHere: Compiled[]) {
    const cov = applied.filter((t) => t.covers.has(f));
    const bad = failedHere.filter((t) => t.covers.has(f));
    const status: Change[5] = bad.length ? 'u' : cov.length ? 'e' : 'n';
    this.counts[status]++;
    if (this.changes.length >= MAX_CHANGES) { this.truncated = true; return; }
    const t = bad[0] || cov[0];
    const why = status === 'u'
      ? `${t.id} expects ${t.accepted_values} when ${t.applies_when}. Found ${f} = ${bv || 'blank'}${av !== bv ? ` (BAU ${av || 'blank'})` : ' (unchanged from BAU)'}.`
      : status === 'e' ? `As ${t.id} expects: ${t.accepted_values}.`
      : 'No approved test case covers this field. Check whether the change should touch it.';
    this.changes.push([acc, f, av, bv, (bad.length ? bad : cov).map((x) => x.id).join(', '), status, why]);
  }

  finish(): CompareResult {
    const aMinusB = [...this.A.keys()];
    for (const acc of aMinusB) {
      const ctx: Ctx = { a: this.A.get(acc)!, b: null, fileDate: this.fileDate };
      for (const t of this.tests) if (t.kind === 'a_only' && t.whenFn(ctx)) { t.checked++; if (!t.expectFn(ctx)) this.fail(t, acc); }
    }
    for (const t of this.tests) {
      if (t.kind === 'presence') { t.checked = this.meta.a.rows + this.bMinusA.length; for (const x of aMinusB.concat(this.bMinusA)) this.fail(t, x); }
      if (t.kind === 'file') for (const [label, m] of [['BAU file', this.meta.a], ['post-change file', this.meta.b]] as const) {
        const ctx: Ctx = { a: null, b: null, fileDate: this.fileDate, file: { rows: m.rows, trailer_count: m.trailer_count, header_date: m.header_date } };
        t.checked++; if (!t.expectFn(ctx)) this.fail(t, label);
      }
    }
    const tc: TcResult[] = this.tests.map((t) => ({ id: t.id, checked: t.checked, failed: t.failed, failing: t.failing, pass: t.failed === 0 }));
    const bad = new Set<string>(); this.tests.forEach((t) => t.failSet.forEach((x) => bad.add(x)));
    return {
      recordsA: this.meta.a.rows, recordsB: this.meta.b.rows, both: this.both, aMinusB, bMinusA: this.bMinusA,
      valuesChanged: this.valuesChanged, tc, changes: this.changes, changesTruncated: this.truncated, counts: this.counts, byField: this.byField,
      verdict: tc.every((t) => t.pass) ? 'fit' : 'not_fit', accountsNotAsExpected: bad.size, fileDate: this.meta.a.header_date, ms: Date.now() - this.t0, layout: this.L.id, key: this.L.key,
      recon: {
        dims: this.dimIdx.map(([f, label]) => ({ field: f, label, rows: Object.entries(this.tally[f] || {}).sort((x, y) => (isNaN(+x[0]) || isNaN(+y[0]) ? x[0].localeCompare(y[0]) : +x[0] - +y[0])).map(([v, [a, b]]) => [v, a, b] as [string, number, number]) })),
        sums: this.sumIdx.map(([f]) => [f, (this.sums[f]?.[0] ?? 0) / 100, (this.sums[f]?.[1] ?? 0) / 100] as [string, number, number]),
      },
    };
  }
}
