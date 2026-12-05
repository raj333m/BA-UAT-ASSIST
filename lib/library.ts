// Built-in test cases for the sample changes. Used when the AI is not connected, and as worked examples for the AI.
import type { TestCase } from './engine/types.ts';
import { LIBRARY_UAT15 } from './library_uat15.ts';
const T = (id: string, scenario: string, field: string, applies_when: string, accepted_values: string, when: string, expect: string, kind: TestCase['kind'] = 'row'): TestCase =>
  ({ id, scenario, field, applies_when, accepted_values, when, expect, kind, source: 'AI · HLD + spec', approved: true });
const SAME = (id: string, n: string) => T(id, 'Same accounts in both files', 'account_number', 'All accounts', 'A − B = 0 and B − A = 0', 'true', 'true', 'presence');

const REG: Record<string, { title: string; vars: string[]; tests: TestCase[] }> = {
  'CR-2026-101': { title: 'Default date and original default balance', vars: ['close_date', 'original_default_balance'], tests: [
    T('TC-01', 'Defaulted accounts carry a default date', 'close_date', 'account_status = 8', 'Valid date DDMMCCYY, not 00000000', "A.account_status == 8", 'isDate(B.close_date)'),
    T('TC-02', 'Defaulted accounts carry the original default balance', 'original_default_balance', 'account_status = 8', 'Whole number above 0', "A.account_status == 8", 'isWhole(B.original_default_balance) && num(B.original_default_balance) > 0'),
    T('TC-03', 'Non-default accounts are unchanged', 'close_date, original_default_balance', 'account_status is not 8', 'Same as BAU', "A.account_status != 8", "same('close_date', 'original_default_balance')"),
    SAME('TC-04', ''),
  ] },
  'CR-2026-201': { title: 'Days past due aligned to arrears status', vars: ['days_past_due'], tests: [
    T('TC-01', 'Up-to-date accounts report zero days past due', 'days_past_due', 'account_status = 0', '0', 'A.account_status == 0', 'B.days_past_due == 0'),
    T('TC-02', 'Accounts in arrears report days in the right band', 'days_past_due', 'account_status 1 to 6', 'From 30 × status to 30 × status + 29', 'between(A.account_status, 1, 6)', 'between(B.days_past_due, 30 * num(A.account_status), 30 * num(A.account_status) + 29)'),
    T('TC-03', 'Defaulted accounts report 180 days or more', 'days_past_due', 'account_status = 8', '180 or more', 'A.account_status == 8', 'num(B.days_past_due) >= 180'),
    T('TC-04', 'No other field changes', 'All other 18 fields', 'All accounts', 'Same as BAU', 'true', "sameExcept('days_past_due')"),
    SAME('TC-05', ''),
  ] },
  'CR-2026-202': { title: 'Postcode standardisation', vars: ['postcode'], tests: [
    T('TC-01', 'Postcodes are upper case with one space before the last three characters', 'postcode', 'BAU postcode not blank', 'Format like ZZ1 4BB', '!blank(A.postcode)', "matches(B.postcode, '[A-Z0-9]{2,4} [0-9][A-Z]{2}')"),
    T('TC-02', 'Postcode content is unchanged apart from case and spacing', 'postcode', 'BAU postcode not blank', 'Same characters as BAU, ignoring case and spaces', '!blank(A.postcode)', 'upper(nospace(B.postcode)) == upper(nospace(A.postcode))'),
    T('TC-03', 'Blank postcodes stay blank', 'postcode', 'BAU postcode blank', 'Blank', 'blank(A.postcode)', "B.postcode == ''"),
    T('TC-04', 'No other field changes', 'All other 18 fields', 'All accounts', 'Same as BAU', 'true', "sameExcept('postcode')"),
    SAME('TC-05', ''),
  ] },
  'CR-2026-203': { title: 'Arrangement to pay: flag, payment and term', vars: ['flag', 'monthly_payment', 'repayment_period'], tests: [
    T('TC-01', 'Accounts on a new arrangement carry flag A', 'flag', 'monthly_payment lower than BAU and BAU flag is not D', 'A', "num(B.monthly_payment) < num(A.monthly_payment) && A.flag != 'D'", "B.flag == 'A'"),
    T('TC-02', 'Accounts without a new arrangement keep their flag', 'flag', 'monthly_payment not lower than BAU', 'Same as BAU', 'num(B.monthly_payment) >= num(A.monthly_payment)', 'B.flag == A.flag'),
    T('TC-03', 'Arrears status is not changed', 'account_status', 'All accounts', 'Same as BAU', 'true', 'B.account_status == A.account_status'),
    T('TC-04', 'Flag A appears only on accounts in arrears', 'flag', 'Post-change flag = A', 'account_status 1 to 6', "B.flag == 'A'", 'between(B.account_status, 1, 6)'),
    T('TC-05', 'Deceased customers keep flag D', 'flag', 'BAU flag = D', 'D', "A.flag == 'D'", "B.flag == 'D'"),
    T('TC-06', 'Arranged payment is above zero and below the old payment', 'monthly_payment', 'monthly_payment changed', 'Whole number from 1 to BAU payment − 1', "changed('monthly_payment')", 'isWhole(B.monthly_payment) && between(B.monthly_payment, 1, num(A.monthly_payment) - 1)'),
    T('TC-07', 'Repayment period is recalculated for the new payment', 'repayment_period', 'monthly_payment lower than BAU', 'Balance ÷ payment, rounded up, at most 999', 'num(B.monthly_payment) < num(A.monthly_payment)', 'num(B.monthly_payment) > 0 && num(B.repayment_period) == min(999, ceil(num(B.current_balance) / num(B.monthly_payment)))'),
    T('TC-08', 'No other field changes', 'All other 16 fields', 'All accounts', 'Same as BAU', 'true', "sameExcept('flag', 'monthly_payment', 'repayment_period')"),
    SAME('TC-09', ''),
  ] },
  'CR-2026-204': { title: 'Default reporting rebuild with 6-year purge', vars: ['close_date', 'original_default_balance', 'default_satisfaction_date'], tests: [
    T('TC-01', 'Defaults carry a default date', 'close_date', 'account_status = 8', 'Valid date DDMMCCYY, not 00000000', 'B.account_status == 8', 'isDate(B.close_date)'),
    T('TC-02', 'Default date is not in the future', 'close_date', 'account_status = 8 with a valid close_date', 'On or before the file date', 'B.account_status == 8 && isDate(B.close_date)', 'date(B.close_date) <= FILE_DATE'),
    T('TC-03', 'Defaults carry the original default balance', 'original_default_balance', 'account_status = 8', 'Whole number above 0', 'B.account_status == 8', 'isWhole(B.original_default_balance) && num(B.original_default_balance) > 0'),
    T('TC-04', 'Original default balance is at least the current balance', 'original_default_balance', 'account_status = 8', 'At least current_balance', 'B.account_status == 8', 'num(B.original_default_balance) >= num(B.current_balance)'),
    T('TC-05', 'Satisfied defaults carry a satisfaction date on or after the default date', 'default_satisfaction_date', 'account_status = 8, current_balance = 0, valid close_date', 'Valid date from close_date to the file date', 'B.account_status == 8 && B.current_balance == 0 && isDate(B.close_date)', 'isDate(B.default_satisfaction_date) && date(B.default_satisfaction_date) >= date(B.close_date) && date(B.default_satisfaction_date) <= FILE_DATE'),
    T('TC-06', 'Unsatisfied defaults have no satisfaction date', 'default_satisfaction_date', 'account_status = 8, current_balance above 0', '00000000', 'B.account_status == 8 && num(B.current_balance) > 0', "B.default_satisfaction_date == '00000000'"),
    T('TC-07', 'Non-default accounts are unchanged', 'All 19 fields', 'account_status is not 8', 'Same as BAU', 'A.account_status != 8', 'sameExcept()'),
    T('TC-08', 'Only defaults older than 6 years are dropped (A − B)', 'account_number', 'In BAU, not in post-change', 'BAU status 8 with close_date before 30/11/2020', 'true', 'A.account_status == 8 && isDate(A.close_date) && date(A.close_date) < FILE_DATE - 60000', 'a_only'),
    T('TC-09', 'No new accounts appear (B − A)', 'account_number', 'In post-change, not in BAU', 'None', 'true', 'false', 'b_only'),
    T('TC-10', 'Trailer count matches the data rows', 'TRAILER', 'Both files', 'Record count = number of data rows', 'true', 'FILE.trailer_count == FILE.rows', 'file'),
  ] },
  'CR-2026-205': { title: 'Revolving credit limits and credit balance indicator', vars: ['credit_limit', 'credit_balance_ind'], tests: [
    T('TC-01', 'Credit cards have a credit limit', 'credit_limit', 'account_type = 05', 'Whole number above 0', "A.account_type == '05'", 'isWhole(B.credit_limit) && num(B.credit_limit) > 0'),
    T('TC-02', 'Current accounts report the arranged overdraft', 'credit_limit', 'account_type = 15', 'Whole number from 0 to 25,000', "A.account_type == '15'", 'isWhole(B.credit_limit) && between(B.credit_limit, 0, 25000)'),
    T('TC-03', 'Loans and mortgages have no credit limit', 'credit_limit', 'account_type 02 or 30', '0', "inList(A.account_type, '02', '30')", 'B.credit_limit == 0'),
    T('TC-04', 'Accounts in credit are flagged', 'credit_balance_ind', 'current_balance below 0', 'Y', 'num(B.current_balance) < 0', "B.credit_balance_ind == 'Y'"),
    T('TC-05', 'Accounts not in credit are not flagged', 'credit_balance_ind', 'current_balance 0 or above', 'Blank', 'num(B.current_balance) >= 0', "B.credit_balance_ind == ''"),
    T('TC-06', 'Balances are not changed', 'current_balance', 'All accounts', 'Same as BAU', 'true', 'B.current_balance == A.current_balance'),
    T('TC-07', 'No other field changes', 'All other 17 fields', 'All accounts', 'Same as BAU', 'true', "sameExcept('credit_limit', 'credit_balance_ind')"),
    SAME('TC-08', ''),
  ] },
};
export const LIBRARY: Record<string, { title: string; vars: string[]; layout: 'uat15' | 'reg2007'; tests: TestCase[] }> = {
  ...Object.fromEntries(Object.entries(REG).map(([k, v]) => [k, { ...v, layout: 'reg2007' as const }])), ...LIBRARY_UAT15,
};
export function findLibrary(text: string) {
  const m = String(text).match(/CR-\d{4}-\d{3}/g) || [];
  for (const id of m) if (LIBRARY[id]) return { id, ...LIBRARY[id] };
  return null;
}
