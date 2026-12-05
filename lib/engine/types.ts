export type TcKind = 'row' | 'a_only' | 'b_only' | 'presence' | 'file';
export type TestCase = {
  id: string; scenario: string; field: string; applies_when: string; accepted_values: string;
  kind: TcKind; when: string; expect: string; source?: string; approved?: boolean;
};
export type FileReport = {
  name: string; rows: number; columnsOk: boolean; columnIssues: string[]; headerDate: string | null; trailerCount: number | null;
  badDates: { account: string; field: string; value: string }[]; badDateCount: number; duplicates: number; errors: string[]; warnings: string[]; layout: string;
};
export type TcResult = { id: string; checked: number; failed: number; failing: string[]; pass: boolean };
export type Change = [account: string, field: string, a: string, b: string, tcs: string, status: 'e' | 'u' | 'n', why: string];
export type CompareResult = {
  recordsA: number; recordsB: number; both: number; aMinusB: string[]; bMinusA: string[];
  valuesChanged: number; tc: TcResult[]; changes: Change[]; changesTruncated: boolean;
  counts: { e: number; u: number; n: number }; byField: Record<string, number>; verdict: 'fit' | 'not_fit';
  accountsNotAsExpected: number; fileDate: string | null; ms: number; layout: string; key: string;
  recon?: Recon;
};
/** Pre vs post reconciliation: account counts by status and product, and balance totals. */
export type Recon = { dims: { field: string; label: string; rows: [string, number, number][] }[]; sums: [string, number, number][] };
