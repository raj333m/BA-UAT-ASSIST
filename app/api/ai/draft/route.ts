// Drafts executable test cases from the HLD text. The HLD is sent to the model once and never stored.
import { NextResponse } from 'next/server';
import { draftReady as aiReady, ask, json, MODEL_DRAFT } from '@/lib/server/ai';
import { compile } from '@/lib/engine/expr.ts';
import { layoutById, UAT15 } from '@/lib/engine/layout.ts';
import { LIBRARY } from '@/lib/library.ts';
import type { TestCase } from '@/lib/engine/types.ts';

export const maxDuration = 60;
const SPEC = {
  uat15: 'Bank UAT account table (one row per account, matched on ACCOUNT_NO). Columns:\n' + UAT15.cols.map((c) => `- ${c.name}: ${c.desc}`).join('\n') + '\nDates are compared as dates; blank means no date. Decimals compare as numbers (100 = 100.00). REPO_DT is the month-end reporting date of the file.',
  reg2007: `Regulatory 2007 file layout (19 columns, one row per account, keyed on account_number):
account_number, account_type (02 loan, 05 credit card, 15 current account, 30 mortgage), start_date, close_date (DDMMCCYY; for defaults it is the default date),
monthly_payment, repayment_period, current_balance (negative = in credit), credit_balance_ind (Y or blank), account_status (0 up to date, 1-6 arrears, 8 default),
flag (A arrangement, D deceased, G gone away, blank), surname, forename, address_line1, postcode, credit_limit, date_of_birth, default_satisfaction_date,
original_default_balance, days_past_due. Dates are DDMMCCYY and 00000000 means no date. Files have HEADER and TRAILER rows.`,
};
const DSL = `Rule language (JavaScript-like, one expression):
- A.<FIELD> = BAU value, B.<FIELD> = post-change value. FILE_DATE = file date as number yyyymmdd.
- Operators: == != < <= > >= && || ! + - * / and ( ) and cond ? x : y. Numbers compare numerically.
- Functions: num(x), isWhole(x), isNumber(x), date(x) (to yyyymmdd number or null), isDate(x), isMonthEnd(x), monthEnd(x), sameDate(x, y), blank(x), blankOrZero(x),
  upper(x), lower(x), trim(x), nospace(x), len(x), matches(x, 'regex'), inList(x, 'a', 'b'), between(x, lo, hi), ceil, floor, round, min, max, abs,
  changed('FIELD'), same('F1','F2') (these fields equal in A and B), sameExcept('F1','F2') (all OTHER fields equal; sameExcept() = all fields equal).
Test case kinds: "row" (accounts in both files; when = which rows it applies to, expect = must be true),
"a_only" (accounts only in BAU, A − B; expect says when dropping is allowed), "b_only" (only in post-change, B − A; expect false = none allowed),
"presence" (A − B and B − A must both be empty; when/expect "true"), "file" (FILE.rows, FILE.trailer_count, FILE.header_date per file).`;
const example = (id: string) => JSON.stringify({ cr: id, title: LIBRARY[id].title, impacted_variables: LIBRARY[id].vars, tests: LIBRARY[id].tests.map(({ source, approved, ...t }) => (void source, void approved, t)) });
const system = (lay: 'uat15' | 'reg2007') => `You are Aanya, a senior UK regulatory-reporting business analyst. From a High-Level Design you draft UAT test cases that a rules engine will execute against a BAU file (A) and a post-change file (B).
${SPEC[lay]}
${DSL}
Write test cases that cover every business rule and acceptance criterion in the HLD, one rule per test case, in plain business English for scenario, applies_when and accepted_values. Use the exact column names above.
Always add a regression test "No other field changes" using sameExcept(<impacted fields>), unless the HLD already covers it. Unless the HLD says accounts are added or removed, add a "Same accounts in both files" presence test.
If the HLD removes accounts, use an a_only test for which removals are allowed and a b_only test that no accounts are added.
Number tests TC-01, TC-02, … Answer with JSON only, no prose, in exactly this shape (worked example for another HLD):
${example(lay === 'uat15' ? 'CR-2026-304' : 'CR-2026-203')}`;

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const text = String(b.text || '').slice(0, 60000);
  const lay: 'uat15' | 'reg2007' = /\baccount_status\b|Regulatory 2007 layout|19-column/i.test(text) && !/ACCT_STAT/.test(text) ? 'reg2007' : 'uat15'; const L = layoutById(lay);
  if (!aiReady()) return NextResponse.json({ ok: false, ai: false, error: 'AI is not connected.' }, { status: 200 });
  try {
    let prompt = (b.mode === 'translate' ? 'Turn these BA-written test cases into executable rules. Keep ids and wording; fill kind, when and expect. Test cases:\n' + JSON.stringify(b.tests) + '\n\nHLD for context:\n' : 'HLD:\n') + text;
    for (let attempt = 0; attempt < 2; attempt++) {
      const out = json<{ cr?: string; title?: string; impacted_variables?: string[]; tests: TestCase[] }>(await ask(MODEL_DRAFT, system(lay), prompt, 6000));
      const errors: string[] = [];
      const tests = (out.tests || []).map((t, i) => {
        const tc: TestCase = { id: t.id || `TC-${String(i + 1).padStart(2, '0')}`, scenario: t.scenario || '', field: t.field || '', applies_when: t.applies_when || 'All accounts', accepted_values: t.accepted_values || '', kind: (['row', 'a_only', 'b_only', 'presence', 'file'].includes(t.kind) ? t.kind : 'row') as TestCase['kind'], when: t.when || 'true', expect: t.expect || 'true', source: 'AI · HLD + spec', approved: true };
        try { compile(tc.when, L); compile(tc.expect, L); } catch (e) { errors.push(`${tc.id}: ${(e as Error).message}`); }
        return tc;
      });
      if (!errors.length && tests.length) {
        const vars = (out.impacted_variables || []).map((v) => L.columns[L.index[v] ?? L.index[String(v).toLowerCase()]]).filter(Boolean);
        return NextResponse.json({ ok: true, ai: true, cr: out.cr || '', title: out.title || '', vars, tests, layout: lay });
      }
      prompt += '\n\nYour previous answer had rules the engine cannot run:\n' + errors.join('\n') + '\nFix them and answer with the full JSON again.';
    }
    return NextResponse.json({ ok: false, ai: true, error: 'The AI could not produce runnable rules. Try again.' }, { status: 502 });
  } catch (e) { return NextResponse.json({ ok: false, ai: true, error: (e as Error).message }, { status: 500 }); }
}
