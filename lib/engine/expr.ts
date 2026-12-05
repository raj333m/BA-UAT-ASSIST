// A small, safe rule language for test cases. Parsed with jsep; never uses eval.
// Rows: A.<field> (BAU) and B.<field> (post-change). File checks: FILE.rows, FILE.trailer_count, FILE.header_date.
import jsep from 'jsep';
import { dateNum, isMonthEnd, monthEnd, UAT15, type Layout } from './layout.ts';

export type Ctx = { a: string[] | null; b: string[] | null; file?: Record<string, number | string | null>; fileDate: number };
type Fn = (c: Ctx) => unknown;

const isNumLike = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v)));
const toNum = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
const eq = (x: unknown, y: unknown) => {
  if (x === null || y === null) return x === y;
  if (typeof x === 'number' || typeof y === 'number') return isNumLike(x) && isNumLike(y) && toNum(x) === toNum(y);
  if (typeof x === 'boolean' || typeof y === 'boolean') return x === y;
  return String(x ?? '') === String(y ?? '');
};
const cmp = (x: unknown, y: unknown) => {
  if (isNumLike(x) && isNumLike(y)) return toNum(x) - toNum(y);
  if (x === null || y === null || x === undefined || y === undefined) return NaN;
  return String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
};
const str = (v: unknown) => String(v ?? '');

const FUNCS: Record<string, (...a: unknown[]) => unknown> = {
  num: (x) => toNum(x),
  isNumber: (x) => isNumLike(x),
  isWhole: (x) => isNumLike(x) && Number.isInteger(toNum(x)),
  date: (x) => dateNum(x),
  isDate: (x) => dateNum(x) !== null,
  isMonthEnd: (x) => isMonthEnd(dateNum(x)),
  monthEnd: (x) => monthEnd(dateNum(x)),
  blankOrZero: (x) => str(x).trim() === '' || (isNumLike(x) && toNum(x) === 0),
  sameDate: (x, y) => { const d = (v: unknown) => (typeof v === 'number' && v > 18000000 && v < 30000000 ? v : dateNum(v as never)); return d(x) !== null && d(x) === d(y); },
  blank: (x) => str(x).trim() === '',
  upper: (x) => str(x).toUpperCase(),
  lower: (x) => str(x).toLowerCase(),
  trim: (x) => str(x).trim(),
  nospace: (x) => str(x).replace(/\s+/g, ''),
  len: (x) => str(x).length,
  matches: (x, re) => new RegExp('^(?:' + str(re) + ')$').test(str(x)),
  inList: (x, ...vals) => vals.some((v) => eq(x, v)),
  between: (x, lo, hi) => isNumLike(x) && toNum(x) >= toNum(lo) && toNum(x) <= toNum(hi),
  ceil: (x) => Math.ceil(toNum(x)), floor: (x) => Math.floor(toNum(x)), round: (x) => Math.round(toNum(x)),
  min: (...x) => Math.min(...x.map(toNum)), max: (...x) => Math.max(...x.map(toNum)), abs: (x) => Math.abs(toNum(x)),
};

export class RuleError extends Error {}

/** Compile a rule to a function. Throws RuleError with a readable message. */
export function compile(src: string, layout: Layout = UAT15): { fn: Fn; fields: string[] } {
  const COL_INDEX = layout.index; const COLUMNS = layout.columns;
  const text = String(src ?? '').trim();
  if (!text || text.toLowerCase() === 'true') return { fn: () => true, fields: [] };
  let ast: jsep.Expression;
  try { ast = jsep(text); } catch (e) { throw new RuleError('Cannot read rule "' + text + '": ' + (e as Error).message); }
  const fields = new Set<string>();
  const walk = (n: jsep.Expression): Fn => {
    switch (n.type) {
      case 'Literal': { const v = (n as jsep.Literal).value; return () => v; }
      case 'Identifier': {
        const name = (n as jsep.Identifier).name;
        if (name === 'FILE_DATE') return (c) => c.fileDate;
        if (name === 'true') return () => true;
        if (name === 'false') return () => false;
        if (name === 'null') return () => null;
        throw new RuleError('Unknown name "' + name + '". Use A.<field>, B.<field> or FILE_DATE.');
      }
      case 'MemberExpression': {
        const m = n as jsep.MemberExpression;
        const obj = m.object.type === 'Identifier' ? (m.object as jsep.Identifier).name : '';
        const prop = m.computed ? String((m.property as jsep.Literal).value) : (m.property as jsep.Identifier).name;
        if (obj === 'A' || obj === 'B') {
          const i = COL_INDEX[prop] ?? COL_INDEX[prop.toLowerCase()];
          if (i === undefined) throw new RuleError('Unknown field "' + prop + '". Fields: ' + COLUMNS.join(', '));
          fields.add(COLUMNS[i]);
          return obj === 'A' ? (c) => (c.a ? c.a[i] : null) : (c) => (c.b ? c.b[i] : null);
        }
        if (obj === 'FILE') return (c) => (c.file ? c.file[prop] ?? null : null);
        throw new RuleError('Only A.<field>, B.<field> and FILE.<item> are allowed.');
      }
      case 'UnaryExpression': {
        const u = n as jsep.UnaryExpression; const f = walk(u.argument);
        if (u.operator === '!') return (c) => !f(c);
        if (u.operator === '-') return (c) => -toNum(f(c));
        throw new RuleError('Operator ' + u.operator + ' is not allowed.');
      }
      case 'BinaryExpression': {
        const b = n as jsep.BinaryExpression; const l = walk(b.left), r = walk(b.right);
        switch (b.operator) {
          case '&&': return (c) => !!l(c) && !!r(c);
          case '||': return (c) => !!l(c) || !!r(c);
          case '==': case '===': return (c) => eq(l(c), r(c));
          case '!=': case '!==': return (c) => !eq(l(c), r(c));
          case '<': return (c) => cmp(l(c), r(c)) < 0;
          case '<=': return (c) => cmp(l(c), r(c)) <= 0;
          case '>': return (c) => cmp(l(c), r(c)) > 0;
          case '>=': return (c) => cmp(l(c), r(c)) >= 0;
          case '+': return (c) => { const x = l(c), y = r(c); return isNumLike(x) && isNumLike(y) ? toNum(x) + toNum(y) : str(x) + str(y); };
          case '-': return (c) => toNum(l(c)) - toNum(r(c));
          case '*': return (c) => toNum(l(c)) * toNum(r(c));
          case '/': return (c) => toNum(l(c)) / toNum(r(c));
          case '%': return (c) => toNum(l(c)) % toNum(r(c));
        }
        throw new RuleError('Operator ' + b.operator + ' is not allowed.');
      }
      case 'ConditionalExpression': {
        const t = n as jsep.ConditionalExpression; const q = walk(t.test), a = walk(t.consequent), z = walk(t.alternate);
        return (c) => (q(c) ? a(c) : z(c));
      }
      case 'ArrayExpression': {
        const els = (n as jsep.ArrayExpression).elements.map((e) => walk(e as jsep.Expression));
        return (c) => els.map((f) => f(c));
      }
      case 'Compound': throw new RuleError('Write one expression per rule.');
      case 'CallExpression': {
        const call = n as jsep.CallExpression;
        const name = call.callee.type === 'Identifier' ? (call.callee as jsep.Identifier).name : '';
        if (name === 'sameExcept' || name === 'same' || name === 'changed') {
          const list = call.arguments.map((a) => { if (a.type !== 'Literal') throw new RuleError(name + '() takes field names in quotes.'); const raw = String((a as jsep.Literal).value); const k = COL_INDEX[raw] ?? COL_INDEX[raw.toLowerCase()]; if (k === undefined) throw new RuleError('Unknown field "' + raw + '".'); return COLUMNS[k]; });
          if (name === 'changed') { const i = COL_INDEX[list[0]]; fields.add(list[0]); return (c) => !!c.a && !!c.b && c.a[i] !== c.b[i]; }
          const idx = name === 'same' ? list.map((f) => COL_INDEX[f]) : COLUMNS.map((_, i) => i).filter((i) => !list.includes(COLUMNS[i]));
          (name === 'same' ? list : COLUMNS.filter((f) => !list.includes(f))).forEach((f) => fields.add(f));
          return (c) => !!c.a && !!c.b && idx.every((i) => c.a![i] === c.b![i]);
        }
        const fn = FUNCS[name];
        if (!fn) throw new RuleError('Unknown function "' + name + '". Allowed: ' + Object.keys(FUNCS).concat('sameExcept', 'same', 'changed').join(', '));
        const args = call.arguments.map((a) => walk(a as jsep.Expression));
        return (c) => fn(...args.map((f) => f(c)));
      }
    }
    throw new RuleError('This part of the rule is not supported: ' + n.type);
  };
  const fn = walk(ast);
  return { fn, fields: [...fields] };
}
