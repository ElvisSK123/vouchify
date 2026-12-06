/**
 * Reads a sheet in any column layout. Columns are recognised by their heading (English, French or Chinese)
 * and checked against their values; everything that is not a core voucher field is kept as an extra detail.
 */
import { englishOnly, hasChinese, translateAccount, translateParty, translateText } from './translate.js';
import { currencyInText } from '../lib/currencies.js';

// Chinese voucher types: 记 journal, 收 receipt, 付 payment, 转 transfer (现 = cash, 银 = bank)
const VOUCHER_TYPES: [RegExp, string][] = [
  [/^现收/, 'CR'], [/^现付/, 'CP'], [/^银收/, 'BR'], [/^银付/, 'BP'], [/^记/, 'JV'], [/^收/, 'RV'], [/^付/, 'PV'], [/^转/, 'TV'],
];

/** "记-5" -> "JV-5", "付字第12号" -> "PV-12"; any other Chinese is translated or removed. */
export function englishRef(raw: string): string {
  let s = raw.replace(/^记账凭证\s*/, '').trim();
  if (!hasChinese(s)) return s;
  for (const [re, code] of VOUCHER_TYPES) {
    if (re.test(s)) {
      const rest = s.replace(re, '').replace(/^字?\s*[-－—_#第\s]*/, '').replace(/号$/, '');
      s = rest ? `${code}-${rest}` : code;
      break;
    }
  }
  return hasChinese(s) ? englishOnly(s) : s;
}
import {
  columnLetter, parseAmount, rowCurrency, serialToDate, text, toIsoDate,
  type BatchEntry, type BatchResult, type ColumnRole, type ColumnUse, type ExtraMeta, type LineColumn,
  type AccountChoice, type ParseOptions, type SheetColumn, type SheetLayout, type Txn, type VoucherDetail,
} from './sheetUtils.js';

export type Overrides = Record<string, ColumnUse>;

/** Heading text as used for matching: lower case, accents removed, CJK kept. */
export const headKey = (v: unknown) =>
  String(v ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9㐀-鿿]+/g, ' ').trim();

/** Tried in order; each column takes the first role that matches and is still free. [role, match, exclude] */
const RULES: [ColumnRole, RegExp, RegExp?][] = [
  // "Debit account" / "Credit account" (one row = one double entry) come before the amount columns
  ['creditName', /\b(credit|cr)\b.*\b(account|acct|acc|ledger)\b|account credited|compte (a )?crediter|贷方科目/],
  ['name', /\b(debit|dr)\b.*\b(account|acct|acc|ledger)\b|account debited|compte (a )?debiter|借方科目/, /\b(no|number|num|code)\b/],
  ['bankNumber', /\bbank\b.*\b(account|acc|acct|no|number|num)\b|银行账号|银行帐号|^账号$|\biban\b|\brib\b/, /\bname\b/],
  ['bankName', /\bbank\b.*\bname\b|^bank$|开户行|开户银行|银行名称|^banque$/],
  ['invoice', /invoice|\bbill\b|facture|发票|\binv\b/],
  ['dc', /^(d c|dr cr|d or c|debit credit|debit or credit|sens|direction|借贷|借贷方向|方向|dc|type d c)$/],
  ['date', /date|日期|\bdated\b|^day$|^jour$|^时间$/, /update/],
  ['debit', /\b(debit|debits|dr|debiteur)\b|^d$|借方|^借$|收入|^in$|^inflow$|^receipts?$|deposit|money in|paid in|^entree/],
  ['credit', /\b(credit|credits|cr|crediteur)\b|^c$|贷方|^贷$|支出|^out$|^outflow$|^payments?$|withdraw|money out|paid out|^sortie/],
  // VAT of an invoice register; "Amount excl. VAT" / "Total incl. VAT" are amounts, not the VAT itself
  ['vat', /\b(vat|tva|tax|taxe)\b|增值税|税额/, /\b(excl|excluding|incl|including|ht|ttc|net|before|after|without|with|rate|number|no|id|tin|code)\b/],
  ['amount', /amount|montant|\bvalue\b|^total$|\bsum\b|金额|\bamt\b|^paid$|^cost$|^price$|^rwf$|^frw$|^usd$|^cny$/, /word|letter|大写|lettre/],
  ['narration', /desc|narration|narrative|detail|particular|memo|remark|comment|libelle|purpose|motif|摘要|备注|说明|用途|事由|^notes?$|^reason$/],
  ['ref', /\bref\b|reference|voucher|\bjv\b|journal|\bdoc\b|document|entry no|transaction (no|id|number)|\btxn\b|piece|凭证|单据|编号|批次|\bbatch\b|^pv$|^pv no|^num$|^trans$|^entry$|^je$|^jv no/],
  ['code', /code|\bgl\b|account (no|number|num)|acct (no|number)|acc no|\bcompte\b|编码|代码|科目号/, /\bname\b|of code|code name/],
  ['name', /account|\bacct\b|\bacc\b|ledger|科目|intitule|of code|code name|nature|category|categorie|expense type|type of expense|费用类别/],
  ['supplier', /supplier|vendor|payee|beneficiar|customer|client|party|fournisseur|paid to|pay to|供应商|往来|客户|收款人|收款单位|对象|tiers|company name|^company$|^name$|^names$|employee|^staff|claimant|recipient|receiver|employe|报销人/],
  ['mode', /\bmode\b|method|payment type|\bpyt\b|付款方式|结算方式|支付方式|moyen de paiement/],
  ['project', /project|\bsite\b|projet|项目/],
  ['currency', /currency|^ccy$|^cur$|devise|币种|货币/],
  ['nr', /^(nr|no|n|#|sn|s n|sr|sr no|s no|serial|serial no|seq|line|line no|序号|行号|item|n o|order nr|order no|order number)$/],
];

export const ROLE_LABELS: Record<ColumnRole, string> = {
  ref: 'Voucher number', date: 'Date', debit: 'Debit', credit: 'Credit', amount: 'Amount', dc: 'Debit / credit indicator',
  code: 'Account code', name: 'Account name', narration: 'Narration', supplier: 'Supplier / payee', mode: 'Payment mode',
  project: 'Project', invoice: 'Invoice number', bankName: 'Bank account name', bankNumber: 'Bank account number',
  currency: 'Currency', nr: 'Line number', creditName: 'Credit account', vat: 'VAT amount',
};

const DC_DEBIT = /^(d|dr|debit|debit|debiter|借|借方|\+|in|收)$/i;
const DC_CREDIT = /^(c|cr|credit|crediter|贷|贷方|-|out|付)$/i;
const TOTAL_ROW = /^(total|totals|grand total|sub ?total|sous ?total|合计|总计|小计|本页合计|累计|本月合计|本年累计)\b/i;

/**
 * A "Total" / "合计" row at the end of a table. A row with a date is real data, so a supplier such as
 * "TOTAL RWANDA" or "TotalEnergies" is never skipped by mistake.
 */
export function isTotalRow(row: unknown[], dateCol?: number) {
  if (!row.slice(0, 4).some((x) => TOTAL_ROW.test(text(x)))) return false;
  return dateCol === undefined || toIsoDate(row[dateCol]) === null;
}

/** Words that only ever appear in the second row of a two-row heading ("Amount" over "Debit | Credit") */
const SUB_HEADING = /\b(debit|credit|dr|cr|in|out|amount|montant|qty|quantity|rate|vat|tva|net|gross|total|rwf|usd|frw)\b|借|贷|金额/;

/**
 * Joins a two-row heading into one row, so "Amount" over "Debit | Credit" reads as "Amount Debit | Amount Credit".
 * The upper row is cleared and the joined heading takes the lower row's place, so Excel row numbers do not change.
 */
export function mergeTwoRowHeading(g: unknown[][]) {
  for (let r = 0; r < Math.min(g.length - 2, 40); r++) {
    const top = (g[r] ?? []).map(text);
    const sub = (g[r + 1] ?? []).map(text);
    const subCells = sub.filter(Boolean);
    if (top.filter(Boolean).length < 2 || subCells.length < 2) continue;
    if (subCells.some((c) => parseAmount(c).value !== null || toIsoDate(c) !== null)) continue;
    if (!subCells.every((c) => c.length <= 25 && SUB_HEADING.test(headKey(c)))) continue;
    // at least one sub-heading must sit under a blank (merged) cell of the upper row
    if (!sub.some((c, i) => c && !top[i])) continue;
    const width = Math.max(top.length, sub.length);
    const joined: string[] = [];
    let parent = '';
    for (let i = 0; i < width; i++) {
      if (top[i]) parent = top[i];
      joined.push(sub[i] ? `${top[i] || parent} ${sub[i]}`.trim() : top[i] ?? '');
    }
    g[r] = [];
    g[r + 1] = joined;
    return;
  }
}
const AMOUNT_ROLES: ColumnRole[] = ['debit', 'credit', 'amount'];
const MAX_LINE_COLUMNS = 5;
const autoCount = new WeakMap<BatchResult, number>();
const NR_HEAD = RULES.find(([r]) => r === 'nr')![1];

/** First role whose heading pattern matches, is still free, and fits the column's values. */
function guessRole(head: string, taken: Set<ColumnRole>, values: unknown[]): ColumnRole | null {
  if (!head) return null;
  for (const [role, re, not] of RULES) {
    if (!taken.has(role) && re.test(head) && !(not && not.test(head)) && valuesFit(role, values)) return role;
  }
  return null;
}

/** Share of non-empty values that pass a test; 1 when the column is empty. */
function share(values: unknown[], ok: (v: unknown) => boolean) {
  const filled = values.filter((v) => text(v) !== '');
  return filled.length ? filled.filter(ok).length / filled.length : 1;
}
const isAmount = (v: unknown) => parseAmount(v).value !== null;
const isDate = (v: unknown) => toIsoDate(v) !== null;
const isDc = (v: unknown) => DC_DEBIT.test(text(v)) || DC_CREDIT.test(text(v));

/** Checks a guessed role against the column's values, so a "Type" column of words is never read as amounts. */
function valuesFit(role: ColumnRole, values: unknown[]) {
  if (AMOUNT_ROLES.includes(role) || role === 'vat') return share(values, isAmount) >= 0.8;
  if (role === 'date') return share(values, isDate) >= 0.6;
  if (role === 'dc') return share(values, isDc) >= 0.8;
  return true;
}

interface Detected {
  headerRow: number;
  roles: Partial<Record<ColumnRole, number>>;
  uses: ColumnUse[];
  score: number;
}

function detectRow(g: unknown[][], r: number, overrides?: Overrides): Detected {
  const header = (g[r] ?? []).map(text);
  const body = g.slice(r + 1, r + 201);
  const width = Math.max(header.length, ...body.slice(0, 50).map((row) => row?.length ?? 0));
  const roles: Partial<Record<ColumnRole, number>> = {};
  const uses: ColumnUse[] = Array.from({ length: width }, () => 'detail');
  const taken = new Set<ColumnRole>();
  const forced = new Set<number>();

  if (overrides) {
    Array.from({ length: width }, (_, i) => header[i] ?? '').forEach((h, i) => {
      const o = overrides[h.trim() || `Column ${columnLetter(i)}`];
      if (!o) return;
      forced.add(i);
      uses[i] = o;
      if (o !== 'detail' && o !== 'skip' && !taken.has(o)) {
        roles[o] = i;
        taken.add(o);
      } else if (o !== 'detail' && o !== 'skip') uses[i] = 'detail';
    });
  }
  header.forEach((h, i) => {
    if (forced.has(i)) return;
    const role = guessRole(headKey(h), taken, body.map((row) => row?.[i]));
    if (role) {
      roles[role] = i;
      uses[i] = role;
      taken.add(role);
    }
  });
  // A single amount column next to separate debit/credit columns is only a detail
  if (roles.amount !== undefined && roles.debit !== undefined && roles.credit !== undefined && !forced.has(roles.amount)) {
    uses[roles.amount] = 'detail';
    delete roles.amount;
  }
  const filled = header.filter(Boolean).length;
  const hasAmount = AMOUNT_ROLES.some((x) => roles[x] !== undefined);
  const score = filled < 2 ? 0 : Object.keys(roles).length + (hasAmount ? 6 : 0) + (roles.date !== undefined ? 2 : 0) + (roles.ref !== undefined ? 2 : 0);
  return { headerRow: r, roles, uses, score };
}

/** Finds the heading row (within the first 40 rows) whose columns make the most sense. */
export function detectLayout(g: unknown[][], overrides?: Overrides): Detected | null {
  let best: Detected | null = null;
  for (let r = 0; r < Math.min(g.length, 40); r++) {
    if (!(g[r] ?? []).some((c) => text(c) !== '')) continue;
    const d = detectRow(g, r, overrides);
    if (!best || d.score > best.score) best = d;
  }
  return best && best.score > 0 ? best : null;
}

export function describeLayout(sheet: string, format: SheetLayout['format'], g: unknown[][], d: { headerRow: number; uses: ColumnUse[] }): SheetLayout {
  const header = (g[d.headerRow] ?? []).map(text);
  const body = g.slice(d.headerRow + 1, d.headerRow + 50);
  const columns: SheetColumn[] = [];
  d.uses.forEach((use, index) => {
    const raw = body.map((row) => row?.[index]).find((v) => text(v) !== '');
    const sample = use === 'date' && raw !== undefined ? serialToDate(raw, false) : text(raw);
    if (!header[index] && !sample) return;
    columns.push({ index, header: header[index] || `Column ${columnLetter(index)}`, use, sample: sample.slice(0, 60) });
  });
  return { sheet, format, headerRow: d.headerRow + 1, columns };
}

/** Formats an extra column's value for printing. */
function extraValue(raw: unknown, meta: ExtraMeta, isDateCol: boolean): string {
  const s = text(raw);
  if (!s) return '';
  if (isDateCol) return typeof raw === 'number' || toIsoDate(raw) ? serialToDate(raw, typeof raw === 'number' && raw % 1 > 0.0001) : s;
  if (meta.numeric) {
    const n = parseAmount(raw).value;
    return n === null ? s : n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  }
  return hasChinese(s) ? translateText(s) : s;
}

/** Builds the extra-column descriptions for a sheet: every used column that is not a core field and has data. */
export function extraColumns(g: unknown[][], headerRow: number, uses: ColumnUse[]) {
  const header = (g[headerRow] ?? []).map(text);
  const body = g.slice(headerRow + 1);
  const metas: { index: number; meta: ExtraMeta; isDate: boolean }[] = [];
  uses.forEach((use, index) => {
    if (use !== 'detail') return;
    const values = body.map((row) => row?.[index]);
    if (!values.some((v) => text(v) !== '')) return;
    // A second running-number column (Nr, No, #, 序号 ...) only counts rows, so it is not worth printing
    if (NR_HEAD.test(headKey(header[index]))) return;
    const raw = header[index] || `Column ${columnLetter(index)}`;
    const zh = hasChinese(raw) ? raw : '';
    const label = zh ? translateText(raw) : raw;
    const idLike = /\b(no|number|num|code|id|tin|phone|tel|account|acc|ref)\b|编号|号码|电话|账号/.test(headKey(raw));
    const dateCol = /date|日期/.test(headKey(raw)) && share(values, isDate) >= 0.6;
    const numeric = !dateCol && !idLike && share(values, isAmount) === 1;
    metas.push({ index, isDate: dateCol, meta: { key: `c${index}`, label, zh, numeric } });
  });
  return {
    metas: metas.map((m) => m.meta),
    read: (row: unknown[]) => Object.fromEntries(metas.map((m) => [m.meta.key, extraValue(row[m.index], m.meta, m.isDate)])),
  };
}

/**
 * Turns the extra columns of one voucher into header details (same value on every line) and
 * table columns (values that differ per line). Columns beyond what fits on the page are written into the narration.
 */
export function extraLayout(list: Txn[]): { details: VoucherDetail[]; lineColumns: LineColumn[]; entries: BatchEntry[] } {
  const metas = list[0]?.meta ?? [];
  const details: VoucherDetail[] = [];
  const lineColumns: LineColumn[] = [];
  const overflow: ExtraMeta[] = [];
  for (const m of metas) {
    const values = list.filter((t) => !t.synthetic).map((t) => t.extra?.[m.key] ?? '');
    if (!values.some(Boolean)) continue;
    if (values.every((v) => v === values[0])) details.push({ label: m.label, zh: m.zh, value: values[0] });
    else if (lineColumns.length < MAX_LINE_COLUMNS) {
      lineColumns.push({ key: m.key, label: m.label, zh: m.zh, align: m.numeric ? 'right' : 'left', weight: Math.min(12, Math.max(7, m.label.length * 0.6)) });
    } else overflow.push(m);
  }
  const keep = new Set(lineColumns.map((c) => c.key));
  const entries = list.map(({ row, nr, code, name, narration, debit, credit, extra }) => {
    const more = overflow.map((m) => (extra?.[m.key] ? `${m.label}: ${extra[m.key]}` : '')).filter(Boolean).join(' · ');
    const lineExtra = extra ? Object.fromEntries(Object.entries(extra).filter(([k]) => keep.has(k))) : undefined;
    return { row, nr, code, name, narration: [narration, more].filter(Boolean).join(' — '), debit, credit, ...(lineExtra && Object.keys(lineExtra).length ? { extra: lineExtra } : {}) };
  });
  return { details, lineColumns, entries };
}

const translate = (s: string, fn: (x: string) => string) => (hasChinese(s) ? fn(s) : s);

/** Reads the rows of a sheet in any layout. Returns false when the sheet has no amount column. */
export function parseGenericSheet(
  g: unknown[][], d: Detected, sheet: string, result: BatchResult, txns: Txn[], projectFromTitle: string, defaultCurrency: string,
  opts: Pick<ParseOptions, 'grouping' | 'lineAccount'> = {},
) {
  const { roles, headerRow } = d;
  const heads = (g[headerRow] ?? []).map(text);
  const headingCurrency = (['debit', 'credit', 'amount'] as const).map((r) => (roles[r] === undefined ? null : currencyInText(heads[roles[r]!]))).find(Boolean) ?? null;
  const col = (row: unknown[], r: ColumnRole) => (roles[r] === undefined ? '' : row[roles[r]!]);
  const extras = extraColumns(g, headerRow, d.uses);
  const doubleEntry = roles.creditName !== undefined && roles.amount !== undefined && roles.debit === undefined && roles.credit === undefined;
  const twoSided = roles.debit !== undefined || roles.credit !== undefined || roles.dc !== undefined || doubleEntry;
  const hasRef = roles.ref !== undefined;
  const hasAccount = roles.code !== undefined || roles.name !== undefined;
  // A bank / mobile-money statement or cash book records the movement of ONE account (money in, money out),
  // usually with a running balance. Each row's line is then the other side: money out is an expense (debit)
  // and the statement's own account (the bank) is the balancing payment line.
  const headOf = (r: ColumnRole) => (roles[r] === undefined ? '' : headKey(heads[roles[r]!]));
  const CASH_HEADS = /withdraw|deposit|money (in|out)|paid (in|out)|inflow|outflow|^receipts?$|^payments?$|收入|支出|^in$|^out$|entree|sortie|retrait|versement/;
  const statement = !hasAccount && !doubleEntry && (
    heads.some((h) => /\b(balance|solde)\b|余额/.test(headKey(h))) || CASH_HEADS.test(headOf('debit')) || CASH_HEADS.test(headOf('credit'))
  );
  // "From" / "To" columns of a statement name the other party (who paid us / whom we paid)
  const headIndex = (re: RegExp) => heads.findIndex((h) => re.test(headKey(h)));
  const fromCol = roles.supplier === undefined ? headIndex(/^(from|sender|payer|paid by|de)$/) : -1;
  const toCol = roles.supplier === undefined ? headIndex(/^(to|recipient|receiver|a)$/) : -1;
  const amountIsGross = roles.amount !== undefined && /\b(total|gross|incl|including|ttc)\b/.test(headOf('amount'));
  const startCount = txns.length;
  let carry = { ref: '', date: '' as unknown };
  let auto = 0;
  let running = 0;
  let open = false;
  // Automatic numbers run on across sheets so they never repeat within one file
  const base = autoCount.get(result) ?? 0;
  const nextAuto = () => String(base + ++auto);
  let current = '';

  for (let r = headerRow + 1; r < g.length; r++) {
    const row = g[r] ?? [];
    if (!row.some((x) => text(x) !== '')) continue;
    if (isTotalRow(row, roles.date)) continue;
    const excelRow = r + 1;

    // Amounts
    let debit = parseAmount(col(row, 'debit'));
    let credit = parseAmount(col(row, 'credit'));
    if (roles.amount !== undefined && roles.debit === undefined && roles.credit === undefined) {
      const amt = parseAmount(col(row, 'amount'));
      const side = text(col(row, 'dc'));
      const none = { value: null };
      if (roles.dc !== undefined && DC_CREDIT.test(side)) [debit, credit] = [none, amt.value !== null ? { value: Math.abs(amt.value) } : amt];
      else if (roles.dc !== undefined && DC_DEBIT.test(side)) [debit, credit] = [amt.value !== null ? { value: Math.abs(amt.value) } : amt, none];
      else if ((amt.value ?? 0) < 0) [debit, credit] = [none, { value: -amt.value! }];
      else [debit, credit] = [amt, none];
    }
    // VAT of an invoice register: the amount column may be the total including VAT
    const vat = roles.vat !== undefined && roles.amount !== undefined ? parseAmount(col(row, 'vat')).value : null;
    if (vat && amountIsGross) {
      if (debit.value !== null) debit = { value: Math.round((debit.value - vat) * 100) / 100 };
      else if (credit.value !== null) credit = { value: Math.round((credit.value - vat) * 100) / 100 };
    }
    if (statement) [debit, credit] = [credit, debit];
    const core = ['ref', 'date', 'code', 'name', 'narration', 'supplier'] as ColumnRole[];
    if (debit.value === null && credit.value === null && !debit.error && !credit.error && core.every((c) => text(col(row, c)) === '')) continue;

    // Merged cells: a blank voucher number or date continues the row above
    let ref = englishRef(text(col(row, 'ref')));
    let rawDateCell = col(row, 'date');
    const continuing = hasRef ? !ref || ref === carry.ref : twoSided && open;
    if (hasRef && !ref) ref = carry.ref;
    else if (!hasRef) {
      if (twoSided) {
        if (!open) current = nextAuto();
        ref = current;
      } else ref = nextAuto();
    }
    if (continuing && text(rawDateCell) === '') rawDateCell = carry.date;
    carry = { ref, date: rawDateCell };

    const date = toIsoDate(rawDateCell);
    const extra = extras.read(row);
    const t: Txn = {
      sheet,
      row: excelRow,
      nr: text(col(row, 'nr')),
      ref,
      date,
      rawDate: typeof rawDateCell === 'number' ? serialToDate(rawDateCell, false) : text(rawDateCell),
      code: text(col(row, 'code')),
      name: translate(text(col(row, 'name')), translateAccount),
      narration: translate(text(col(row, 'narration')), translateText),
      supplier: translate(text(
        roles.supplier !== undefined ? col(row, 'supplier')
          : debit.value !== null && toCol >= 0 ? row[toCol]
            : credit.value !== null && fromCol >= 0 ? row[fromCol] : '',
      ), translateParty),
      modeRaw: text(col(row, 'mode')),
      debit: debit.value,
      credit: credit.value,
      project: translate(text(col(row, 'project')), translateParty).toUpperCase() || projectFromTitle,
      invoice: text(col(row, 'invoice')),
      bankName: text(col(row, 'bankName')),
      bankNumber: text(col(row, 'bankNumber')),
      currency: rowCurrency(col(row, 'currency'), [col(row, 'debit'), col(row, 'credit'), col(row, 'amount')], headingCurrency, defaultCurrency),
      problems: [],
      description: '',
      groupKey: [sheet, ref].join('|'),
      supplierRank: credit.value ? 0 : 1,
      extra,
      meta: extras.metas,
      generic: true,
    };
    if (!t.name && !hasAccount) t.name = t.supplier || t.narration;
    result.transactionCount++;
    const flag = (problem: string, excluded = false) => {
      result.rowIssues.push({ sheet, row: excelRow, ref: hasRef ? ref : '', problem, excluded });
      if (!excluded) t.problems.push(`Row ${excelRow}: ${problem}`);
    };
    if (hasRef && !ref) {
      flag('Missing voucher number — row not included in any voucher', true);
      continue;
    }
    if (roles.date !== undefined) {
      if (!t.rawDate) flag('Missing date');
      else if (!date) flag(`Invalid date "${t.rawDate}"`);
    }
    if (debit.error) flag(`${roles.amount !== undefined ? 'Amount' : 'Debit'} ${debit.error}`);
    if (credit.error) flag(`Credit ${credit.error}`);
    if ((debit.value ?? 0) < 0 || (credit.value ?? 0) < 0) flag('Negative amount');
    if (debit.value && credit.value) flag('Has both a debit and a credit amount');
    if (debit.value === null && credit.value === null && !debit.error && !credit.error) flag('No amount');
    if (hasAccount && !t.code && !t.name) flag('Missing account code and account name');
    txns.push(t);
    const rowLines = [t];

    // "Debit account / Credit account / Amount": the same row also gives the credit line
    if (doubleEntry && t.debit) {
      const creditName = translate(text(col(row, 'creditName')), translateAccount);
      if (!creditName) flag('Missing credit account');
      rowLines.push({ ...t, code: '', name: creditName, debit: null, credit: t.debit, problems: [], supplierRank: 0 });
    }
    // Invoice register: the VAT becomes its own line on the same side as the amount
    if (vat && (t.debit || t.credit)) {
      rowLines.push({
        ...t, code: '', name: t.debit ? 'VAT input' : 'VAT output', debit: t.debit ? vat : null, credit: t.debit ? null : vat, problems: [],
      });
    }
    txns.push(...rowLines.slice(1));

    if (!hasRef && twoSided) {
      running += rowLines.reduce((s, x) => s + (x.debit ?? 0) - (x.credit ?? 0), 0);
      open = Math.abs(running) >= 0.005;
      if (!open) running = 0;
    }
  }

  const added = txns.length - startCount;
  const mine = txns.slice(startCount);
  // Lines of a statement or payment list record one side only; the other side (bank, cash …) is implied
  if (!hasAccount) for (const t of mine) t.implied = true;

  if (added && !hasRef) {
    // Numbers vouchers 1, 2, 3 … by a grouping key (all lines from one Excel row always stay together)
    const renumber = (keyOf: (t: Txn) => string) => {
      const numbers = new Map<string, string>();
      auto = 0;
      for (const t of mine) {
        const k = keyOf(t);
        if (!numbers.has(k)) numbers.set(k, nextAuto());
        t.ref = numbers.get(k)!;
        t.groupKey = [sheet, t.ref].join('|');
      }
    };
    const grouping = opts.grouping ?? 'auto';
    if (grouping === 'row') renumber((t) => String(t.row));
    else if (grouping === 'date') renumber((t) => t.date ?? t.rawDate);
    else if (grouping === 'supplier') renumber((t) => t.supplier.trim().toUpperCase());
    else if (grouping === 'all') renumber(() => 'all');
    else if (twoSided) {
      // Automatic: rows are grouped wherever debits and credits balance. A statement (money in / out per row)
      // never balances, so then each row becomes its own voucher instead.
      const sums = new Map<string, number>();
      for (const t of mine) sums.set(t.ref, (sums.get(t.ref) ?? 0) + (t.debit ?? 0) - (t.credit ?? 0));
      const inBalanced = mine.filter((t) => Math.abs(sums.get(t.ref)!) < 0.005).length;
      if (inBalanced < mine.length / 2) renumber((t) => String(t.row));
    }
    const c = (result.choices ??= {});
    c.grouping = { value: grouping, sheets: [...(c.grouping?.sheets ?? []), sheet] };
  }
  autoCount.set(result, base + auto);

  if (added && !hasAccount) {
    // The account chosen for these lines (VAT lines keep their own name)
    const chosen = opts.lineAccount;
    if (chosen) for (const t of mine) if (!/^VAT (input|output)$/.test(t.name)) { t.code = chosen.code; t.name = chosen.name; }
    const c = (result.choices ??= {});
    c.lineAccount = { value: chosen ?? null, sheets: [...(c.lineAccount?.sheets ?? []), sheet] };
  }
  return added > 0;
}

/**
 * A voucher whose other side is not in the file (a payment list, a statement) gets a balancing line so it can be
 * printed and signed: the account money was paid from (or received into), when chosen, else "Payment" / "Receipt".
 * Returns null when nothing is needed.
 */
export function balanceOneSided(list: Txn[], modeLabel: string, paidFrom?: AccountChoice | null): Txn | null {
  const debit = list.reduce((s, t) => s + (t.debit ?? 0), 0);
  const credit = list.reduce((s, t) => s + (t.credit ?? 0), 0);
  if (!list.every((t) => t.generic)) return null;
  // One side only; or, for lines that only ever record one side (statement / payment list), any difference
  const oneSided = !(debit > 0 && credit > 0) && !(debit === 0 && credit === 0);
  const implied = list.every((t) => t.implied) && Math.abs(debit - credit) >= 0.005;
  if (!oneSided && !implied) return null;
  const last = list[list.length - 1];
  const amount = Math.round(Math.abs(debit - credit) * 100) / 100;
  const paying = debit > credit;
  const kind = paying ? `Payment${modeLabel ? ` (${modeLabel})` : ''}` : 'Receipt';
  return {
    ...last,
    nr: '',
    // the bank / cash side is not for any one supplier
    supplier: '',
    code: paidFrom?.code ?? '',
    name: paidFrom?.name ?? kind,
    narration: paidFrom ? kind : 'Balancing line added by Vouchify (the other side is not in the file)',
    debit: paying ? null : amount,
    credit: paying ? amount : null,
    extra: {},
    problems: [],
    synthetic: true,
  };
}
