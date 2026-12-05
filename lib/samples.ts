// Sample HLDs built from the business change list, each with its own pre-change and post-change files (dummy data).
export type Sample = { cr: string; title: string; what: string; records: string; tests: number };
export const SAMPLES: Sample[] = [
  { cr: 'CR-2026-301', title: 'Default satisfaction date', what: 'Populated only for status 8 at zero balance, as a month-end date.', records: '6,000', tests: 7 },
  { cr: 'CR-2026-302', title: 'Original default balance and balance segments', what: 'Blank/0 for arrears; High Balance Default above 100 (status 8); Low Balance Default up to 100 (status 0).', records: '8,000', tests: 8 },
  { cr: 'CR-2026-303', title: 'Account closure', what: 'Close only at zero balance (status 0–6), on the month end of the month the balance became 0.', records: '5,000', tests: 8 },
  { cr: 'CR-2026-304', title: 'All default and closure changes together', what: 'Every rule above in one release, plus account volume checks.', records: '10,000', tests: 17 },
];
export const sampleUrl = (cr: string, kind: 'hld' | 'a' | 'b') => `/samples/${cr}/` + (kind === 'hld' ? `HLD_${cr}.docx` : `${cr}_${kind === 'a' ? 'BAU' : 'post_change'}.csv`);
export async function sampleFile(cr: string, kind: 'hld' | 'a' | 'b'): Promise<File> {
  const url = sampleUrl(cr, kind); const r = await fetch(url); if (!r.ok) throw new Error('Could not load the sample file.');
  const b = await r.blob(); return new File([b], url.split('/').pop()!, { type: kind === 'hld' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'text/csv' });
}
