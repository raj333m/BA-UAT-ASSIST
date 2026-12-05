// Validates a UAT file while streaming it: detects the layout from the headings, normalises values
// (dates, decimals, codes) so formatting alone never counts as a change, and reports problems.
import { dateNum, decimalText, detectLayout, isoDate, UAT15, type Layout } from './layout.ts';
import type { FileReport } from './types.ts';

const MAX_EXAMPLES = 5;
export class FileChecker {
  report: FileReport; layout: Layout = UAT15; private map: number[] = []; private seen = new Set<string>(); private started = false;
  private ex: Record<string, { n: number; samples: string[] }> = {};
  constructor(name: string) {
    this.report = { name, rows: 0, columnsOk: false, columnIssues: [], headerDate: null, trailerCount: null, badDates: [], badDateCount: 0, duplicates: 0, errors: [], warnings: [], layout: '' };
  }
  private note(kind: string, sample: string) { const e = (this.ex[kind] ||= { n: 0, samples: [] }); e.n++; if (e.samples.length < 3) e.samples.push(sample); }
  /** Returns the data row in layout order (normalised), or null for headings / HEADER / TRAILER / blank lines. */
  row(cells: string[]): string[] | null {
    const r = cells.map((c) => (c == null ? '' : String(c)));
    if (!this.started) {
      this.started = true;
      const d = detectLayout(r); this.layout = d.layout; this.map = d.map; this.report.layout = d.layout.id;
      const missing = d.layout.columns.filter((_, i) => d.map[i] < 0);
      const known = new Set(d.layout.columns.map((c) => c.toLowerCase()));
      const extra = r.map((c) => c.trim()).filter((c) => c && !known.has(c.toLowerCase().replace(/\s+/g, '_')));
      if (missing.length) this.report.columnIssues.push('Missing column' + (missing.length > 1 ? 's' : '') + ': ' + missing.join(', '));
      if (extra.length) this.report.warnings.push('Extra column' + (extra.length > 1 ? 's' : '') + ' ignored: ' + extra.join(', '));
      this.report.columnsOk = missing.length === 0;
      return null;
    }
    if (r.every((c) => !c.trim())) return null;
    const first = (r[0] || '').trim().toUpperCase();
    if (first === 'HEADER') { this.report.headerDate = (r[2] || '').trim() || null; return null; }
    if (first === 'TRAILER') { const v = Number((r[1] || '').trim()); this.report.trailerCount = Number.isFinite(v) ? v : null; return null; }
    this.report.rows++;
    if (!this.report.columnsOk) return null;
    const L = this.layout;
    const row = this.map.map((j) => (j >= 0 ? (r[j] ?? '').trim() : ''));
    for (let i = 0; i < L.cols.length; i++) {
      const c = L.cols[i]; let v = row[i];
      if (c.type === 'date') {
        if (L.dateStyle === 'ddmmccyy') { if (/^\d{1,7}$/.test(v)) v = v === '0' ? '00000000' : v.padStart(8, '0'); if (v && v !== '00000000' && dateNum(v) === null) { this.report.badDateCount++; if (this.report.badDates.length < MAX_EXAMPLES) this.report.badDates.push({ account: row[L.keyIndex], field: c.name, value: v }); } }
        else { if (v === '00000000' || /^0{4}-0{2}-0{2}/.test(v)) v = ''; const n = dateNum(v); if (v && n === null) { this.report.badDateCount++; if (this.report.badDates.length < MAX_EXAMPLES) this.report.badDates.push({ account: row[L.keyIndex], field: c.name, value: v }); } else v = isoDate(n); }
      } else if (c.type === 'decimal') { const t = decimalText(v); if (t === null) this.note('Not a number in ' + c.name, row[L.keyIndex] + ' = "' + v + '"'); else v = t; }
      else if (c.type === 'int' && L.id === 'uat15') { if (v && !/^-?\d+(\.0+)?$/.test(v)) this.note('Not a whole number in ' + c.name, row[L.keyIndex] + ' = "' + v + '"'); else if (v) v = String(parseInt(v, 10)); }
      else if (c.type === 'id' && L.id === 'uat15') { v = v.replace(/\.0+$/, ''); if (/e\+/i.test(v)) this.note(c.name + ' shown in scientific notation', row[L.keyIndex] + ' = "' + v + '"'); }
      if (L.id === 'uat15' && c.values) {
        const ok = c.values.some((x) => x.toLowerCase() === v.toLowerCase());
        if (!ok) this.note('Unexpected value in ' + c.name, row[L.keyIndex] + ' = "' + v + '"'); else if (c.type === 'code') v = c.values.find((x) => x.toLowerCase() === v.toLowerCase())!;
      }
      row[i] = v;
    }
    if (L.id === 'reg2007') { const t = L.index['account_type']; if (/^\d$/.test(row[t])) row[t] = '0' + row[t]; }
    if (L.id === 'uat15') {
      if (!/^\d{14}$/.test(row[L.index.ACCOUNT_NO])) this.note('ACCOUNT_NO is not 14 digits', row[L.index.ACCOUNT_NO] || '(blank)');
      if (!/^\d{10}$/.test(row[L.index.CIN])) this.note('CIN is not 10 digits', row[L.keyIndex] + ' CIN = "' + row[L.index.CIN] + '"');
      if (!this.report.headerDate && row[L.index.REPO_DT]) this.report.headerDate = row[L.index.REPO_DT];
    }
    const key = row[L.keyIndex];
    if (!key) { this.note('Blank ' + L.key, 'row ' + this.report.rows); return null; }
    if (this.seen.has(key)) this.report.duplicates++; else this.seen.add(key);
    return row;
  }
  finish(): FileReport {
    const r = this.report; const L = this.layout; this.seen.clear();
    if (!r.columnsOk) r.errors.push(...r.columnIssues);
    if (L.headerTrailer && r.columnsOk) {
      if (r.headerDate === null) r.errors.push('No HEADER row with the file date.'); else if (dateNum(r.headerDate) === null) r.errors.push('HEADER file date "' + r.headerDate + '" is not a DDMMCCYY date.');
      if (r.trailerCount === null) r.errors.push('No TRAILER row with the record count.');
    }
    if (r.trailerCount !== null && r.trailerCount !== r.rows) r.warnings.push(`TRAILER says ${r.trailerCount.toLocaleString('en-IN')} records but the file has ${r.rows.toLocaleString('en-IN')}.`);
    if (r.badDateCount) r.errors.push(`${r.badDateCount.toLocaleString('en-IN')} date value${r.badDateCount > 1 ? 's are' : ' is'} not a valid date, for example ${r.badDates[0].account} ${r.badDates[0].field} = "${r.badDates[0].value}".`);
    for (const [k, e] of Object.entries(this.ex)) {
      const msg = `${k}: ${e.n.toLocaleString('en-IN')} row${e.n > 1 ? 's' : ''}, for example ${e.samples.join('; ')}.`;
      if (/^Not a|Blank/.test(k)) r.errors.push(msg); else r.warnings.push(msg);
    }
    if (r.duplicates) r.warnings.push(`${r.duplicates.toLocaleString('en-IN')} duplicate ${L.key} value${r.duplicates > 1 ? 's' : ''}.`);
    if (!r.rows && r.columnsOk) r.errors.push('The file has no account rows.');
    return r;
  }
}
