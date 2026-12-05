// File layouts the app understands. A file's layout is detected from its column headings.
export type ColType = 'id' | 'date' | 'decimal' | 'int' | 'text' | 'code';
export type Col = { name: string; type: ColType; desc: string; values?: string[] };
export type Layout = {
  id: 'uat15' | 'reg2007'; name: string; cols: Col[]; columns: string[]; key: string; keyIndex: number; index: Record<string, number>;
  dateCols: string[]; headerTrailer: boolean; dateStyle: 'iso' | 'ddmmccyy';
};
function make(id: Layout['id'], name: string, cols: Col[], key: string, headerTrailer: boolean, dateStyle: Layout['dateStyle']): Layout {
  const columns = cols.map((c) => c.name); const index: Record<string, number> = {};
  columns.forEach((c, i) => { index[c] = i; index[c.toLowerCase()] = i; });
  return { id, name, cols, columns, key, keyIndex: index[key], index, dateCols: cols.filter((c) => c.type === 'date').map((c) => c.name), headerTrailer, dateStyle };
}
export const PRODUCTS = ['current accounts', 'unsecured loans', 'mortgages', 'flexible', 'second', 'charge card', 'credit card', 'debt', 'basic bank', 'saving accounts'];
export const FLAGS = ['', 'Deceased', 'Gone Away', 'Arrangement', 'Partial Settlement'];
/** The bank's UAT table: 15 columns, one row per account, keyed on ACCOUNT_NO. */
export const UAT15 = make('uat15', 'UAT account table (15 columns)', [
  { name: 'CIN', type: 'id', desc: 'BIGINT, 10-digit Customer Identification Number' },
  { name: 'ACCOUNT_NO', type: 'id', desc: 'BIGINT, 14-digit customer account number; first 5 digits are the branch sort code' },
  { name: 'REPO_DT', type: 'date', desc: 'DATE, month-end processing (reporting) date' },
  { name: 'BRAND', type: 'text', desc: 'VARCHAR2(40), entity, for example NABL' },
  { name: 'PRODUCT', type: 'text', desc: 'VARCHAR2(40): ' + PRODUCTS.join(', '), values: PRODUCTS },
  { name: 'ACCT_OPEN_DT', type: 'date', desc: 'DATE, account opening date' },
  { name: 'DT_ACCT_CLO', type: 'date', desc: 'DATE, account closing date, blank while open' },
  { name: 'CURR_BAL', type: 'decimal', desc: 'DECIMAL(18,2), outstanding debt the customer owes the bank' },
  { name: 'ACCT_STAT', type: 'int', desc: '0-6 non-default (months in arrears), 8 default', values: ['0', '1', '2', '3', '4', '5', '6', '8'] },
  { name: 'IND_SETGS', type: 'code', desc: 'VARCHAR2(30) indicator: D = delete, I = address change since the last feed, blank otherwise', values: ['', 'D', 'I'] },
  { name: 'REPMT_PRD', type: 'decimal', desc: 'DECIMAL(18,2), repayment period in months' },
  { name: 'MTHLY_PYMT', type: 'decimal', desc: 'DECIMAL(18,2), monthly payment' },
  { name: 'FLAG_SETGS', type: 'code', desc: 'Flag: Deceased, Gone Away, Arrangement, Partial Settlement, or blank', values: FLAGS },
  { name: 'ORIG_DFLT_BAL', type: 'decimal', desc: 'DECIMAL(18,2), original default balance' },
  { name: 'DFLT_STS_F_ST', type: 'date', desc: 'DATE, default satisfaction date' },
], 'ACCOUNT_NO', false, 'iso');
/** The fictional Regulatory 2007 file layout used by the first sample pack. */
export const REG2007 = make('reg2007', 'Regulatory 2007 file (19 columns)', [
  ['account_number', 'id'], ['account_type', 'code'], ['start_date', 'date'], ['close_date', 'date'], ['monthly_payment', 'int'], ['repayment_period', 'int'], ['current_balance', 'int'],
  ['credit_balance_ind', 'code'], ['account_status', 'code'], ['flag', 'code'], ['surname', 'text'], ['forename', 'text'], ['address_line1', 'text'], ['postcode', 'text'], ['credit_limit', 'int'],
  ['date_of_birth', 'date'], ['default_satisfaction_date', 'date'], ['original_default_balance', 'int'], ['days_past_due', 'int'],
].map(([name, type]) => ({ name, type: type as ColType, desc: '' })), 'account_number', true, 'ddmmccyy');
export const LAYOUTS = [UAT15, REG2007];
export const layoutById = (id?: string) => LAYOUTS.find((l) => l.id === id) || UAT15;

/** Picks the layout whose columns best match a heading row. */
export function detectLayout(heading: string[]) {
  const got = heading.map((h) => String(h ?? '').trim().toLowerCase().replace(/\s+/g, '_'));
  let best = UAT15, bestHit = -1;
  for (const l of LAYOUTS) { const hit = l.columns.filter((c) => got.includes(c.toLowerCase())).length / l.columns.length; if (hit > bestHit) { bestHit = hit; best = l; } }
  return { layout: best, map: best.columns.map((c) => got.indexOf(c.toLowerCase())), score: bestHit };
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const MON: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const valid = (y: number, m: number, d: number) => y >= 1800 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
/** Any supported date text → yyyymmdd number, or null when blank / 00000000 / not a real date.
 *  Accepts YYYY-MM-DD (optionally with time), YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY, DD-MON-YYYY and DDMMCCYY. */
export function dateNum(s: unknown): number | null {
  const v = String(s ?? '').trim(); if (!v || v === '00000000') return null;
  let m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/); if (m) { const [y, mo, d] = [+m[1], +m[2], +m[3]]; return valid(y, mo, d) ? y * 10000 + mo * 100 + d : null; }
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ T].*)?$/); if (m) { const [d, mo, y] = [+m[1], +m[2], +m[3]]; return valid(y, mo, d) ? y * 10000 + mo * 100 + d : null; }
  m = v.match(/^(\d{1,2})[-/ ]([A-Za-z]{3})[A-Za-z]*[-/ ](\d{2,4})(?:[ T].*)?$/); if (m) { const mo = MON[m[2].toLowerCase()]; const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return mo && valid(y, mo, +m[1]) ? y * 10000 + mo * 100 + +m[1] : null; }
  m = v.match(/^(\d{2})(\d{2})(\d{4})$/); if (m) { const [d, mo, y] = [+m[1], +m[2], +m[3]]; return valid(y, mo, d) ? y * 10000 + mo * 100 + d : null; }
  return null;
}
export const isMonthEnd = (n: number | null) => { if (!n) return false; const y = Math.floor(n / 10000), m = Math.floor(n / 100) % 100, d = n % 100; return d === new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const monthEnd = (n: number | null) => { if (!n) return null; const y = Math.floor(n / 10000), m = Math.floor(n / 100) % 100; return y * 10000 + m * 100 + new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const isoDate = (n: number | null) => (n ? `${Math.floor(n / 10000)}-${pad(Math.floor(n / 100) % 100)}-${pad(n % 100)}` : '');
export function showDate(n: number | null) { if (!n) return '—'; const s = String(n); return `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}`; }
/** Canonical decimal text: "1,234.5" → "1234.50"; blank stays blank; null when not a number. */
export function decimalText(v: string): string | null {
  const t = v.replace(/,/g, '').trim(); if (!t) return ''; if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return null;
  return Number(t).toFixed(2);
}
// kept for the 19-column sample pack
export const COLUMNS = REG2007.columns; export const COL_INDEX = REG2007.index; export const DATE_COLUMNS = REG2007.dateCols;
