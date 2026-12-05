// Generated from the HLDs for the bank's 15-column table (CR-2026-301 to 304).
import type { TestCase } from './engine/types.ts';
const T = (id: string, scenario: string, field: string, applies_when: string, accepted_values: string, kind: TestCase['kind'], when: string, expect: string): TestCase => ({ id, scenario, field, applies_when, accepted_values, kind, when, expect, source: 'Sample library', approved: true });
export const LIBRARY_UAT15: Record<string, { title: string; vars: string[]; layout: 'uat15'; tests: TestCase[] }> = {
  "CR-2026-301": { title: "Default satisfaction date at month end for settled defaults", vars: ["DFLT_STS_F_ST"], layout: 'uat15', tests: [
    T("TC-01", "Settled defaults carry a default satisfaction date", "DFLT_STS_F_ST", "ACCT_STAT = 8 and CURR_BAL = 0", "A valid date", "row", "B.ACCT_STAT == 8 && num(B.CURR_BAL) == 0", "isDate(B.DFLT_STS_F_ST)"),
    T("TC-02", "The default satisfaction date is a month-end date", "DFLT_STS_F_ST", "ACCT_STAT = 8, CURR_BAL = 0 and a date is present", "Last day of a month", "row", "B.ACCT_STAT == 8 && num(B.CURR_BAL) == 0 && isDate(B.DFLT_STS_F_ST)", "isMonthEnd(B.DFLT_STS_F_ST)"),
    T("TC-03", "The default satisfaction date is not after the reporting date", "DFLT_STS_F_ST", "A satisfaction date is present", "On or before REPO_DT", "row", "isDate(B.DFLT_STS_F_ST)", "date(B.DFLT_STS_F_ST) <= date(B.REPO_DT)"),
    T("TC-04", "Defaults still owing have no satisfaction date", "DFLT_STS_F_ST", "ACCT_STAT = 8 and CURR_BAL is not 0", "Blank", "row", "B.ACCT_STAT == 8 && num(B.CURR_BAL) != 0", "blank(B.DFLT_STS_F_ST)"),
    T("TC-05", "Non-default accounts have no satisfaction date", "DFLT_STS_F_ST", "ACCT_STAT 0 to 6", "Blank", "row", "between(B.ACCT_STAT, 0, 6)", "blank(B.DFLT_STS_F_ST)"),
    T("TC-06", "No other field changes", "All other fields", "All accounts", "Same as BAU", "row", "true", "sameExcept('DFLT_STS_F_ST')"),
    T("TC-07", "Same accounts in both files", "ACCOUNT_NO", "All accounts", "A − B = 0 and B − A = 0", "presence", "true", "true"),
  ] },
  "CR-2026-302": { title: "Original default balance and high/low balance defaults", vars: ["ORIG_DFLT_BAL"], layout: 'uat15', tests: [
    T("TC-01", "Non-default accounts report no original default balance", "ORIG_DFLT_BAL", "ACCT_STAT 0 to 6", "Blank or 0.00", "row", "between(B.ACCT_STAT, 0, 6)", "blankOrZero(B.ORIG_DFLT_BAL)"),
    T("TC-02", "Arrears status is not changed", "ACCT_STAT", "All accounts", "Same as BAU", "row", "true", "B.ACCT_STAT == A.ACCT_STAT"),
    T("TC-03", "High balance defaults keep their original default balance", "ORIG_DFLT_BAL", "ACCT_STAT = 8 and BAU ORIG_DFLT_BAL above 100", "Same as BAU", "row", "B.ACCT_STAT == 8 && num(A.ORIG_DFLT_BAL) > 100", "B.ORIG_DFLT_BAL == A.ORIG_DFLT_BAL"),
    T("TC-04", "Low balance defaults keep their original default balance", "ORIG_DFLT_BAL", "ACCT_STAT = 8 and BAU ORIG_DFLT_BAL above 0 and below 100", "Same as BAU", "row", "B.ACCT_STAT == 8 && num(A.ORIG_DFLT_BAL) > 0 && num(A.ORIG_DFLT_BAL) < 100", "B.ORIG_DFLT_BAL == A.ORIG_DFLT_BAL"),
    T("TC-05", "Every default is a high or a low balance default", "ORIG_DFLT_BAL", "ACCT_STAT = 8", "Above 0 and not exactly 100", "row", "B.ACCT_STAT == 8", "num(B.ORIG_DFLT_BAL) > 0 && num(B.ORIG_DFLT_BAL) != 100"),
    T("TC-06", "No other field changes", "All other fields", "All accounts", "Same as BAU", "row", "true", "sameExcept('ORIG_DFLT_BAL')"),
    T("TC-07", "Same accounts in both files", "ACCOUNT_NO", "All accounts", "A − B = 0 and B − A = 0", "presence", "true", "true"),
  ] },
  "CR-2026-303": { title: "Account closure only at zero balance, at month end", vars: ["DT_ACCT_CLO"], layout: 'uat15', tests: [
    T("TC-01", "Closed non-default accounts have a zero balance", "CURR_BAL", "ACCT_STAT 0 to 6 and DT_ACCT_CLO present", "0.00", "row", "between(B.ACCT_STAT, 0, 6) && isDate(B.DT_ACCT_CLO)", "num(B.CURR_BAL) == 0"),
    T("TC-02", "The closure date is a month-end date", "DT_ACCT_CLO", "ACCT_STAT 0 to 6 and DT_ACCT_CLO present", "Last day of a month", "row", "between(B.ACCT_STAT, 0, 6) && isDate(B.DT_ACCT_CLO)", "isMonthEnd(B.DT_ACCT_CLO)"),
    T("TC-03", "The closure date is not after the reporting date", "DT_ACCT_CLO", "DT_ACCT_CLO present", "On or before REPO_DT", "row", "isDate(B.DT_ACCT_CLO)", "date(B.DT_ACCT_CLO) <= date(B.REPO_DT)"),
    T("TC-04", "Non-default accounts with a balance stay open", "DT_ACCT_CLO", "ACCT_STAT 0 to 6 and CURR_BAL is not 0", "Blank", "row", "between(B.ACCT_STAT, 0, 6) && num(B.CURR_BAL) != 0", "blank(B.DT_ACCT_CLO)"),
    T("TC-05", "Default accounts keep their closure date", "DT_ACCT_CLO", "ACCT_STAT = 8", "Same as BAU", "row", "B.ACCT_STAT == 8", "B.DT_ACCT_CLO == A.DT_ACCT_CLO"),
    T("TC-06", "No other field changes", "All other fields", "All accounts", "Same as BAU", "row", "true", "sameExcept('DT_ACCT_CLO')"),
    T("TC-07", "Same accounts in both files", "ACCOUNT_NO", "All accounts", "A − B = 0 and B − A = 0", "presence", "true", "true"),
  ] },
  "CR-2026-304": { title: "Default and closure reporting changes (all rules together)", vars: ["DFLT_STS_F_ST", "ORIG_DFLT_BAL", "DT_ACCT_CLO"], layout: 'uat15', tests: [
    T("TC-01", "Settled defaults carry a default satisfaction date", "DFLT_STS_F_ST", "ACCT_STAT = 8 and CURR_BAL = 0", "A valid date", "row", "B.ACCT_STAT == 8 && num(B.CURR_BAL) == 0", "isDate(B.DFLT_STS_F_ST)"),
    T("TC-02", "The default satisfaction date is a month-end date", "DFLT_STS_F_ST", "ACCT_STAT = 8, CURR_BAL = 0 and a date is present", "Last day of a month", "row", "B.ACCT_STAT == 8 && num(B.CURR_BAL) == 0 && isDate(B.DFLT_STS_F_ST)", "isMonthEnd(B.DFLT_STS_F_ST)"),
    T("TC-03", "The default satisfaction date is not after the reporting date", "DFLT_STS_F_ST", "A satisfaction date is present", "On or before REPO_DT", "row", "isDate(B.DFLT_STS_F_ST)", "date(B.DFLT_STS_F_ST) <= date(B.REPO_DT)"),
    T("TC-04", "Defaults still owing have no satisfaction date", "DFLT_STS_F_ST", "ACCT_STAT = 8 and CURR_BAL is not 0", "Blank", "row", "B.ACCT_STAT == 8 && num(B.CURR_BAL) != 0", "blank(B.DFLT_STS_F_ST)"),
    T("TC-05", "Non-default accounts have no satisfaction date", "DFLT_STS_F_ST", "ACCT_STAT 0 to 6", "Blank", "row", "between(B.ACCT_STAT, 0, 6)", "blank(B.DFLT_STS_F_ST)"),
    T("TC-06", "Non-default accounts report no original default balance", "ORIG_DFLT_BAL", "ACCT_STAT 0 to 6", "Blank or 0.00", "row", "between(B.ACCT_STAT, 0, 6)", "blankOrZero(B.ORIG_DFLT_BAL)"),
    T("TC-07", "High balance defaults keep their original default balance", "ORIG_DFLT_BAL", "ACCT_STAT = 8 and BAU ORIG_DFLT_BAL above 100", "Same as BAU", "row", "B.ACCT_STAT == 8 && num(A.ORIG_DFLT_BAL) > 100", "B.ORIG_DFLT_BAL == A.ORIG_DFLT_BAL"),
    T("TC-08", "Low balance defaults keep their original default balance", "ORIG_DFLT_BAL", "ACCT_STAT = 8 and BAU ORIG_DFLT_BAL above 0 and below 100", "Same as BAU", "row", "B.ACCT_STAT == 8 && num(A.ORIG_DFLT_BAL) > 0 && num(A.ORIG_DFLT_BAL) < 100", "B.ORIG_DFLT_BAL == A.ORIG_DFLT_BAL"),
    T("TC-09", "Closed non-default accounts have a zero balance", "CURR_BAL", "ACCT_STAT 0 to 6 and DT_ACCT_CLO present", "0.00", "row", "between(B.ACCT_STAT, 0, 6) && isDate(B.DT_ACCT_CLO)", "num(B.CURR_BAL) == 0"),
    T("TC-10", "The closure date is a month-end date", "DT_ACCT_CLO", "ACCT_STAT 0 to 6 and DT_ACCT_CLO present", "Last day of a month", "row", "between(B.ACCT_STAT, 0, 6) && isDate(B.DT_ACCT_CLO)", "isMonthEnd(B.DT_ACCT_CLO)"),
    T("TC-11", "The closure date is not after the reporting date", "DT_ACCT_CLO", "DT_ACCT_CLO present", "On or before REPO_DT", "row", "isDate(B.DT_ACCT_CLO)", "date(B.DT_ACCT_CLO) <= date(B.REPO_DT)"),
    T("TC-12", "Non-default accounts with a balance stay open", "DT_ACCT_CLO", "ACCT_STAT 0 to 6 and CURR_BAL is not 0", "Blank", "row", "between(B.ACCT_STAT, 0, 6) && num(B.CURR_BAL) != 0", "blank(B.DT_ACCT_CLO)"),
    T("TC-13", "Default accounts keep their closure date", "DT_ACCT_CLO", "ACCT_STAT = 8", "Same as BAU", "row", "B.ACCT_STAT == 8", "B.DT_ACCT_CLO == A.DT_ACCT_CLO"),
    T("TC-14", "Same accounts in both files", "ACCOUNT_NO", "All accounts", "A − B = 0 and B − A = 0", "presence", "true", "true"),
    T("TC-15", "No other field changes", "All other fields", "All accounts", "Same as BAU", "row", "true", "sameExcept('DFLT_STS_F_ST', 'ORIG_DFLT_BAL', 'DT_ACCT_CLO')"),
  ] },
};
