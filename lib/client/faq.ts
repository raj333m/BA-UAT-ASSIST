// Aanya's built-in knowledge. Lets her answer common questions well even when the AI is not switched on.
// Each entry: the ideas a question is about (keywords, with synonyms) and her spoken answer.
type Entry = { k: string[]; a: string };

const KB: Entry[] = [
  // About the app
  { k: ['what app', 'what is this', 'what does app', 'what do you do', 'what can you do', 'purpose', 'about app', 'explain app', 'tell me about', 'overview', 'ba tester assist', 'how work', 'how does it work'],
    a: 'BA Tester Assist does your UAT checking for a regulatory reporting change. You give me three things: your High-Level Design document, your pre-change file and your post-change file, in the format laid down in the app. I give you three things back: test cases drafted from the HLD, a summary dashboard with a go-live verdict, and a detailed A versus B analysis that explains every changed value. Usually in about 10 minutes.' },
  { k: ['problem', 'why need', 'why use', 'benefit', 'value', 'save time', 'manual', 'pain'],
    a: 'Normally a BA spends days on UAT: writing test cases from the design document, comparing the BAU and post-change files row by row in Excel, then building dashboards for sign-off. I do all three in minutes, check every single record instead of a sample, and explain each difference in plain English.' },
  { k: ['steps', 'process', 'flow', 'journey', 'stages', 'how start', 'get started', 'begin', 'first step'],
    a: 'There are six simple steps. One, upload your HLD. Two, review and approve the test cases I draft. Three, upload the BAU file and the post-change file. Four, see the summary and the go-live verdict. Five, open the detailed analysis. Six, export it and share your feedback.' },
  { k: ['who made', 'who built', 'who created', 'developer', 'owner', 'company'],
    a: 'BA Tester Assist was designed by a business analyst for business analysts working on banking and regulatory reporting UAT.' },

  // Security
  { k: ['secure', 'security', 'safe', 'privacy', 'private', 'stored', 'store', 'save data', 'keep data', 'confidential', 'gdpr', 'leak', 'server', 'upload data where', 'train ai'],
    a: 'Your data is safe with me. Your files are read only inside your own browser. They are never sent to our servers, never saved, and never used to train any AI. You download the results yourself. We keep only your name, email, WhatsApp number and feedback.' },
  { k: ['real data', 'customer data', 'production data', 'live data', 'masked', 'dummy data'],
    a: 'Please use dummy or masked UAT data, never real customer data. The files never leave your browser, but masking is still good practice under bank data policies.' },

  // HLD
  { k: ['hld', 'high level design', 'design document', 'what is hld', 'which document', 'upload hld', 'hld format', 'which formats can i upload', 'formats can i upload', 'formats'],
    a: 'The HLD is the High-Level Design for the change: what is changing, which fields are impacted and the business rules. Upload it as Word, PDF or text. I read the rules and turn each one into a test case with the field, when it applies and the accepted values.' },
  { k: ['dont have an hld', 'i dont have an hld', 'no hld', 'without hld', 'dont have hld', 'sample hld', 'sample', 'example hld', 'demo', 'manual test case', 'write test cases myself'],
    a: 'No HLD? No problem. On step 1, pick one of the three sample HLDs. Each comes with its own pre-change and post-change files, which I attach for you on step 3. Or add your own test cases by typing, by voice, or from Excel or CSV.' },

  // Test cases
  { k: ['test case', 'test cases', 'tc', 'scenario', 'how test cases', 'draft test cases', 'edit test case', 'approve'],
    a: 'Each test case has a scenario, the field it checks, when it applies, and the accepted values. I draft them from your HLD. You can edit any cell by voice or keyboard, add or delete test cases, untick the ones you do not want, then finalise. Only approved test cases are used in the comparison.' },
  { k: ['rule', 'rule ready', 'need a rule', 'formula', 'logic'],
    a: 'Behind every test case is a rule I can check automatically, for example: account status is 8 and current balance is 0, then the satisfaction date must be a month-end date. Rule ready means I can check it. If a test case needs a rule, tap ask Aanya to write it.' },
  { k: ['upload test cases', 'own test cases', 'import test cases', 'excel test cases'],
    a: 'Yes, you can upload your own test cases from Excel or CSV on the test cases page. Use the columns: test case, scenario, field, applies when, and accepted values.' },

  // Files and layout
  { k: ['file format', 'which file', 'csv', 'excel', 'xlsx', 'file type', 'upload file', 'data file', 'template'],
    a: 'Upload the BAU file and the post-change file as Excel or CSV. Both must use the same layout. On the data page you can download a ready template with the right columns.' },
  { k: ['layout', 'columns', 'fields', 'table', 'uat table', 'structure', '15 columns', 'column names'],
    a: 'The UAT table has 15 columns: CIN, account number, reporting date, brand, product, account open date, account closed date, current balance, account status, settlement indicator, repayment period, monthly payment, settlement flag, original default balance, and default satisfaction date. I also understand the 19-column Regulatory 2007 layout, and I detect which one you uploaded automatically.' },
  { k: ['how many records', 'record limit', 'big file', 'large file', 'lakh', 'million', 'rows', 'size limit', 'how fast', 'how long', 'speed', 'performance', 'time take'],
    a: 'Large files are fine. I have compared 5 lakh records in each file in a few seconds, right inside the browser. A full UAT from HLD to sign-off results usually takes about 10 minutes.' },
  { k: ['bau', 'pre change', 'before file', 'file a', 'baseline'],
    a: 'The BAU file, also called file A, is the output before the change, from the current production logic. I compare it with the post-change file to see exactly what the change did.' },
  { k: ['post change', 'after file', 'file b', 'new file'],
    a: 'The post-change file, also called file B, is the output after the change is applied. Every difference from the BAU file is checked against your test cases.' },
  { k: ['wrong format', 'error', 'format error', 'missing column', 'bad date', 'not accepted', 'file rejected', 'file is rejected', 'rejected'],
    a: 'If a file has a missing column, a bad date or a value that is not a number, I tell you exactly which row and column, so you can fix it and upload again. Warnings like duplicate accounts are shown but do not stop the check.' },

  // Results
  { k: ['a minus b', 'a - b', 'only in bau', 'missing account', 'dropped account', 'a b'],
    a: 'A minus B are accounts that are in the BAU file but missing from the post-change file. In regulatory reporting a dropped account is usually a problem, so I always list them separately.' },
  { k: ['b minus a', 'b - a', 'only in post', 'new account', 'extra account', 'added account'],
    a: 'B minus A are accounts that appear only in the post-change file. They could be expected new accounts, or a sign that the change created records it should not.' },
  { k: ['summary', 'dashboard', 'verdict', 'go live', 'fit for go live', 'sign off', 'pass', 'fail'],
    a: 'The summary shows the go-live verdict, how many test cases passed, records in each file, values changed, and how many are as expected or not as expected. Fit for go-live means every test case passed and nothing unexpected changed.' },
  { k: ['detailed', 'details', 'detail analysis', 'why changed', 'explain difference', 'not as expected', 'as expected', 'not covered'],
    a: 'The detailed analysis lists every changed value: the account, the field, the BAU value, the post-change value, which test case covers it and why it is as expected or not. Not covered means a value changed that no test case talks about, which is worth a look.' },
  { k: ['export to excel', 'export excel', 'excel export', 'export as', 'export', 'download', 'pdf', 'word', 'docx', 'report', 'share results', 'workbook', 'sheets', 'tabs'],
    a: 'You can export as CSV, Excel, PDF or Word. The Excel file is one workbook with four tabs: the HLD, the test cases, the summary, and the detailed results including A minus B and B minus A.' },

  { k: ['reconciliation', 'reconcile', 'volume reconciliation', 'total accounts', 'balance totals', 'account totals'],
    a: 'Reconciliation compares the pre-change and post-change files as a whole: total accounts in each file, accounts in both, A minus B and B minus A, accounts by status and by product, and the balance totals. The volume check confirms that accounts in both plus those in only one file add up to each file total. A difference is expected only where the HLD changes that field.' },
  { k: ['test another change', 'another change', 'start again', 'new change', 'next change'],
    a: 'To test another change, tap Test another change after your feedback, or tap the BA Tester Assist logo at the top. Then upload the next HLD or pick a sample. Nothing from the previous change is kept.' },
  { k: ['why give feedback', 'feedback stored', 'is my feedback stored'],
    a: 'Your feedback helps us improve BA Tester Assist. Only your rating and comments are kept with your registration. Your files and results are never stored.' },
  { k: ['edit a test case', 'edit test case', 'change a test case', 'how do i edit'],
    a: 'Tap any cell of a test case and type, or tap its mic and speak. You can add a test case, delete one, or untick it so it is not used. When they look right, tap Finalise test cases.' },
  // Domain rules for the current changes
  { k: ['default satisfaction', 'satisfaction date', 'dflt sts', 'satisfied'],
    a: 'For the default satisfaction date: it should be populated only when the account status is 8, default, and the current balance is 0, and it must be a month-end date.' },
  { k: ['original default balance', 'orig dflt bal', 'default balance'],
    a: 'The original default balance should be blank or 0 for accounts in arrears, statuses 1 to 6, and for cured accounts. It is kept for High Balance Defaults, which are status 8 with a balance above 100, and for Low Balance Defaults, which are reported as status 0 with a balance of up to and including 100.' },
  { k: ['high balance default', 'low balance default', 'above 100', 'below 100', 'segment'],
    a: 'A High Balance Default has an original default balance above 100 and is reported as status 8. A Low Balance Default has an original default balance of up to and including 100, so exactly 100 is a Low Balance Default, and it is reported as status 0.' },
  { k: ['closure', 'close account', 'closed date', 'dt acct clo', 'account closed', 'month end close'],
    a: 'An account with status 0 to 6 can close only when its balance reaches 0. The closure date is the month end of the month in which the balance became 0, including for balances that reached 0 in earlier months.' },
  { k: ['month end', 'month-end', 'last day'],
    a: 'A month-end date is the last calendar day of the month, like 31 January, 28 or 29 February, or 30 April. I check it for every account automatically.' },
  { k: ['account status', 'acct stat', 'status 8', 'status code', 'default status'],
    a: 'Account status 8 means default. Statuses 0 to 6 are the up-to-date and arrears statuses, which are non-default.' },

  // UAT knowledge
  { k: ['what is uat', 'uat', 'user acceptance'],
    a: 'UAT, user acceptance testing, is where the business checks that a change behaves as designed before go-live. For a reporting change, that means comparing the output before and after the change against the business rules.' },
  { k: ['regulatory reporting', 'cra', 'credit reference', 'ccds', 'credit report'],
    a: 'Credit reporting sends each account\'s status, balance and dates to credit reference agencies every month. Because lenders rely on it, every change must be tested carefully, which is exactly what I help with.' },

  // Account and app
  { k: ['register', 'sign up', 'create account', 'registration', 'join'],
    a: 'Registration is free and quick: just your name, email and WhatsApp number. Tap Register free, or just tell me your details.' },
  { k: ['sign in', 'login', 'log in', 'forgot'],
    a: 'To sign in, use the WhatsApp number and email you registered with. Tap Sign in, or just say sign me in.' },
  { k: ['price', 'cost', 'free', 'charge', 'pay', 'subscription'],
    a: 'Registration is free.' },
  { k: ['feedback', 'suggestion', 'complaint', 'improve'],
    a: 'I would love your feedback! After the results, open the feedback step and tell me what worked and what to improve. You can speak it too.' },
  { k: ['voice', 'speak', 'microphone', 'mic', 'listen', 'cannot hear', 'not listening', 'talk to you'],
    a: 'Tap Tap to talk and speak, or type your question in the box. Voice listening works best in Chrome or Edge, and the browser will ask you to allow the microphone once. To silence me, tap Mute.' },
  { k: ['theme', 'green', 'sunset', 'colour', 'color', 'dark'],
    a: 'You can switch between the Sunset and Green themes using the switch at the top right.' },
  { k: ['who are you', 'your name', 'are you ai', 'are you real', 'aanya', 'are you human', 'robot'],
    a: 'I am Aanya, your UAT assistant inside BA Tester Assist. I read your HLD, draft test cases, compare your files and explain every difference. Ask me anything, by voice or by typing.' },
];

const STOP = new Set('a an the is are am was were be to of in on for and or i me my you your it this that do does did can could would should please tell about what how why when where which who will with show give explain mean means'.split(' '));
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, '');
const words = (t: string) => t.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
const flat = (t: string) => ' ' + words(t).join(' ') + ' ';

export function faq(question: string): { answer: string; score: number } | null {
  const q = flat(question); const qs = new Set(words(question).filter((w) => !STOP.has(w)).map(stem));
  let best: { answer: string; score: number } | null = null;
  for (const e of KB) {
    let sc = 0;
    for (const k of e.k) {
      const kw = words(k);
      if (q.includes(' ' + kw.join(' ') + ' ')) { sc += 1 + kw.length * 1.5; continue; } // whole phrase
      const core = kw.filter((w) => !STOP.has(w)).map(stem); if (!core.length) continue;
      const hit = core.filter((w) => qs.has(w)).length;
      if (hit === core.length) sc += core.length; else if (hit) sc += hit * 0.4;
    }
    if (!best || sc > best.score) best = { answer: e.a, score: sc };
  }
  return best && best.score >= 1.2 ? best : null;
}

// Everything Aanya knows, as plain text, for the AI to ground its answers on.
export const KNOWLEDGE = KB.map((e) => '- ' + e.a).join('\n');
