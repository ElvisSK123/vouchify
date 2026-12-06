import * as XLSX from 'xlsx';
import { round2 } from '../lib/format.js';
import { amountToWords } from '../lib/numberToWords.js';
import { currencyInText, normalizeCurrency } from '../lib/currencies.js';
import { currencyCode, translateAccount, translateParty, translatePeriod, translatePreparer, translateStatus, translateText } from './translate.js';
import {
  fmt, norm, parseAmount, serialToDate, text, toIsoDate,
  rowCurrency, type BatchResult, type ColumnUse, type LineColumn, type ParseOptions, type Txn, type VoucherDetail,
} from './sheetUtils.js';
import { balanceOneSided, describeLayout, detectLayout, extraColumns, extraLayout, isTotalRow, mergeTwoRowHeading, parseGenericSheet, type Overrides } from './genericSheet.js';

export type {
  BatchEntry, BatchResult, BatchStatus, BatchVoucher, LineColumn, RowIssue, SheetLayout, VoucherDetail,
} from './sheetUtils.js';

type Field =
  | 'nr' | 'date' | 'ref' | 'code' | 'name' | 'supplier' | 'details' | 'mode' | 'debit' | 'credit'
  | 'project' | 'invoice' | 'bankName' | 'bankNumber' | 'currency';

const MATCHERS: [Field, (h: string) => boolean][] = [
  ['bankNumber', (h) => /bank/.test(h) && /(number|no)\b/.test(h)],
  ['bankName', (h) => /bank/.test(h) && /name/.test(h)],
  ['invoice', (h) => /invoice/.test(h)],
  ['ref', (h) => /\bref\b|reference|voucher/.test(h)],
  ['date', (h) => /^date\b/.test(h)],
  ['name', (h) => /\bof code\b|code name|account name|^name$|^account$/.test(h)],
  ['code', (h) => /^(code|account code|code account|acc code|account no|account number)$/.test(h)],
  ['supplier', (h) => /^supplier|beneficiary|payee/.test(h)],
  ['details', (h) => /^(details?|narration|description|particulars)$/.test(h)],
  ['mode', (h) => /mode|payment method|\bpyt\b/.test(h)],
  ['debit', (h) => /^(d|dr|debit|debit amount)$/.test(h)],
  ['credit', (h) => /^(c|cr|credit|credit amount)$/.test(h)],
  ['project', (h) => /^project/.test(h)],
  ['currency', (h) => /^(currency|ccy)$/.test(h)],
  ['nr', (h) => /^(order )?(nr|no|n|number|#)$/.test(h)],
];

const REQUIRED: [Field, string][] = [['ref', 'REF VOUCHER'], ['date', 'DATE'], ['debit', 'Debit'], ['credit', 'Credit']];
const EXPECTED: [Field, string][] = [['code', 'Code'], ['name', 'Number of code'], ['supplier', 'SUPPLIERS'], ['details', 'DETAILS'], ['mode', 'Mode of PYT']];

function mapHeader(row: unknown[]) {
  const map: Partial<Record<Field, number>> = {};
  row.forEach((cell, i) => {
    const h = norm(cell);
    if (!h) return;
    const hit = MATCHERS.find(([f, test]) => map[f] === undefined && test(h));
    if (hit) map[hit[0]] = i;
  });
  row.forEach((cell, i) => {
    if (String(cell).trim() === 'NR') map.nr = i;
  });
  return map;
}

const FIELD_USE: Record<Field, ColumnUse> = {
  nr: 'nr', date: 'date', ref: 'ref', code: 'code', name: 'name', supplier: 'supplier', details: 'narration', mode: 'mode',
  debit: 'debit', credit: 'credit', project: 'project', invoice: 'invoice', bankName: 'bankName', bankNumber: 'bankNumber', currency: 'currency',
};

function standardUses(g: unknown[][], hr: number, map: Partial<Record<Field, number>>): ColumnUse[] {
  const width = Math.max(0, ...g.slice(hr, hr + 50).map((row) => row?.length ?? 0));
  const uses: ColumnUse[] = Array.from({ length: width }, () => 'detail');
  for (const [f, i] of Object.entries(map) as [Field, number][]) uses[i] = FIELD_USE[f];
  return uses;
}

function findHeader(g: unknown[][]) {
  let best = { row: -1, map: {} as Partial<Record<Field, number>>, score: 0 };
  for (let r = 0; r < Math.min(g.length, 40); r++) {
    const map = mapHeader(g[r] ?? []);
    const score = REQUIRED.filter(([f]) => map[f] !== undefined).length * 10 + Object.keys(map).length;
    if (score > best.score) best = { row: r, map, score };
  }
  return best;
}

const MODES: [RegExp, string][] = [
  [/^(bk|bank|bank transfer|transfer|virement)$/, 'Bank Transfer'],
  [/^equity( bank)?( transfer)?$/, 'Equity Bank Transfer'],
  [/^(cash|espece|especes)$/, 'Cash'],
  [/^(cheque|chq|check|cheque payment)$/, 'Cheque'],
  [/^(momo|mobile money|mobile|airtel money)$/, 'Mobile Money'],
];

export function paymentModeLabel(raw: string): string | null {
  const n = norm(raw);
  return MODES.find(([re]) => re.test(n))?.[1] ?? null;
}

function projectAbove(g: unknown[][], headerRow: number) {
  for (let r = 0; r < headerRow; r++) {
    for (const c of g[r] ?? []) {
      const s = text(c);
      if (/project/i.test(s)) return s.toUpperCase();
    }
  }
  return '';
}

/**
 * CSV files carry no encoding information. Try UTF-8 (with or without BOM) first, then the Chinese Windows
 * encoding GB18030, then Windows-1252 for French accents.
 */
function decodeCsv(buffer: Buffer): string {
  const tryDecode = (enc: string) => {
    try {
      return new TextDecoder(enc, { fatal: true }).decode(buffer).replace(/^﻿/, '');
    } catch {
      return null;
    }
  };
  const utf8 = tryDecode('utf-8');
  if (utf8 !== null) return utf8;
  const latin = new TextDecoder('windows-1252').decode(buffer);
  const gb = tryDecode('gb18030');
  if (gb === null) return latin;
  // French words look like "pièce" (accent between letters); Chinese text comes in runs of characters
  const frenchWords = (latin.match(/[a-z][à-ÿ][a-z]/gi) ?? []).length;
  const chineseRuns = (gb.match(/[一-鿿]{2,}/g) ?? []).length;
  return chineseRuns > frenchWords ? gb : latin;
}

/** "PAYMENTS MADE - MARCH 2026 - MUHANGA PROJECT" -> "MUHANGA PROJECT" */
function projectPart(title: string) {
  return title.split(/\s+[-–—|:]\s+|,/).find((p) => /project|projet|项目/i.test(p))?.trim() ?? title;
}

const ERP_REQUIRED =['凭证编号', '科目编码', '科目名称', '借方金额', '贷方金额'];
const INTERNAL_PARTY = /部$|项目|资金|虚拟|内部职工|公共项目|户IN|食堂|研发中心|试验室|中心$|关于|融资|研究/;

type ErpKind = 'text' | 'party' | 'date' | 'datetime' | 'amount' | 'rate' | 'qty' | 'currency' | 'period' | 'preparer' | 'status' | 'yesno' | 'flag' | 'ref' | 'unit';

interface ErpColumn {
  key: string;
  cn: string;
  label: string;
  kind: ErpKind;
  line?: boolean;
  weight?: number;
}

const ERP_COLUMNS: ErpColumn[] = [
  { key: 'unit', cn: '单位', label: 'Unit', kind: 'unit' },
  { key: 'period', cn: '会计账期', label: 'Accounting period', kind: 'period' },
  { key: 'voucherDate', cn: '制证日期', label: 'Voucher date', kind: 'date' },
  { key: 'businessDate', cn: '业务日期', label: 'Business date', kind: 'date' },
  { key: 'voucherNo', cn: '凭证编号', label: 'Voucher number', kind: 'ref' },
  { key: 'docNo', cn: '单据申请编号', label: 'Document application no.', kind: 'text' },
  { key: 'party', cn: '管理对象', label: 'Management object', kind: 'party', weight: 12 },
  { key: 'flag', cn: '主辅标志', label: 'Main / auxiliary', kind: 'flag', weight: 5 },
  { key: 'origDebit', cn: '原币借方金额', label: 'Original debit', kind: 'amount', line: true, weight: 9 },
  { key: 'origCredit', cn: '原币贷方金额', label: 'Original credit', kind: 'amount', line: true, weight: 9 },
  { key: 'origCurrency', cn: '原币币种', label: 'Original currency', kind: 'currency', weight: 6 },
  { key: 'rate', cn: '汇率', label: 'Exchange rate', kind: 'rate', weight: 7 },
  { key: 'qtyDebit', cn: '借方数量', label: 'Debit quantity', kind: 'qty', weight: 6 },
  { key: 'qtyCredit', cn: '贷方数量', label: 'Credit quantity', kind: 'qty', weight: 6 },
  { key: 'adjustment', cn: '调整期', label: 'Adjustment period', kind: 'yesno' },
  { key: 'preparer', cn: '制证人', label: 'Prepared by', kind: 'preparer' },
  { key: 'reversal', cn: '冲销', label: 'Reversal', kind: 'yesno' },
  { key: 'postingStatus', cn: '记账状态', label: 'Posting status', kind: 'status' },
  { key: 'lastProcessed', cn: '最后处理日期', label: 'Last processed', kind: 'datetime' },
  { key: 'baseCurrency', cn: '本位币币种', label: 'Base currency', kind: 'currency' },
];

function erpValue(kind: ErpKind, raw: unknown): string {
  const s = text(raw);
  if (s === '') return kind === 'yesno' ? 'No' : '';
  switch (kind) {
    case 'unit':
    case 'party': return translateParty(s);
    case 'date': return serialToDate(raw, false);
    case 'datetime': return serialToDate(raw, true);
    case 'amount':
    case 'qty': {
      const n = parseAmount(raw).value;
      return n === null ? s : n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
    }
    case 'rate': return typeof raw === 'number' ? String(raw) : s;
    case 'currency': return currencyCode(s);
    case 'period': return translatePeriod(s);
    case 'preparer': return translatePreparer(s);
    case 'status': return translateStatus(s);
    case 'yesno': return /^(是|yes|y|1|true)$/i.test(s) ? 'Yes' : /^(否|no|n|0|false)$/i.test(s) ? 'No' : translateText(s);
    case 'flag': return s === '主' ? 'Main' : s === '辅' ? 'Auxiliary' : translateText(s);
    case 'ref': return translateText(s);
    default: return translateText(s);
  }
}

function parseErpSheet(g: unknown[][], hr: number, sheet: string, result: BatchResult, txns: Txn[]) {
  const heads = (g[hr] ?? []).map(text);
  const col = (name: string) => heads.indexOf(name);
  const c = {
    unit: col('单位'), date: col('制证日期'), ref: col('凭证编号'), summary: col('总摘要'), narration: col('分录摘要'),
    code: col('科目编码'), name: col('科目名称'), party: col('管理对象'), debit: col('借方金额'), credit: col('贷方金额'),
    currency: col('本位币币种'),
  };
  const get = (row: unknown[], i: number) => (i < 0 ? '' : row[i]);
  const present = ERP_COLUMNS.filter((x) => col(x.cn) >= 0);

  for (let r = hr + 1; r < g.length; r++) {
    const row = g[r] ?? [];
    if (!row.some((x) => text(x) !== '')) continue;
    if (/^(合计|总计|total)$/i.test(text(row[0]))) continue;
    const excelRow = r + 1;
    const ref = text(get(row, c.ref)).replace(/^记账凭证\s*/, '');
    const debit = parseAmount(get(row, c.debit));
    const credit = parseAmount(get(row, c.credit));
    const rawDateCell = get(row, c.date);
    const date = toIsoDate(rawDateCell);
    const partyCn = text(get(row, c.party));
    const extra: Record<string, string> = {};
    for (const x of present) extra[x.key] = erpValue(x.kind, get(row, col(x.cn)));
    const t: Txn = {
      sheet,
      row: excelRow,
      nr: '',
      ref,
      date,
      rawDate: text(rawDateCell),
      code: text(get(row, c.code)),
      name: translateAccount(text(get(row, c.name))),
      narration: translateText(text(get(row, c.narration))),
      supplier: translateParty(partyCn),
      modeRaw: '',
      debit: debit.value,
      credit: credit.value,
      project: extra.unit ? extra.unit.toUpperCase() : '',
      invoice: '',
      bankName: '',
      bankNumber: '',
      currency: currencyCode(text(get(row, c.currency)) || '人民币'),
      problems: [],
      description: translateText(text(get(row, c.summary))),
      groupKey: [sheet, ref].join('|'),
      supplierRank: !partyCn ? 9 : INTERNAL_PARTY.test(partyCn) ? 5 : (credit.value ? 0 : 1),
      extra,
      erp: true,
    };
    result.transactionCount++;
    const flag = (problem: string, excluded = false) => {
      result.rowIssues.push({ sheet, row: excelRow, ref, problem, excluded });
      if (!excluded) t.problems.push(`Row ${excelRow}: ${problem}`);
    };
    if (!ref) {
      flag('Missing voucher number (凭证编号) — row not included in any voucher', true);
      continue;
    }
    if (!t.rawDate) flag('Missing date');
    else if (!date) flag(`Invalid date "${t.rawDate}"`);
    if (debit.error) flag(`Debit ${debit.error}`);
    if (credit.error) flag(`Credit ${credit.error}`);
    if (debit.value && credit.value) flag('Has both a debit and a credit amount');
    if (debit.value === null && credit.value === null && !debit.error && !credit.error) flag('No debit or credit amount');
    if (!t.code && !t.name) flag('Missing account code and account name');
    txns.push(t);
  }
}

function erpLayout(list: Txn[]): { details: VoucherDetail[]; lineColumns: LineColumn[] } {
  const details: VoucherDetail[] = [];
  const lineColumns: LineColumn[] = [];
  for (const x of ERP_COLUMNS) {
    if (!list.some((t) => t.extra && x.key in t.extra)) continue;
    const values = list.map((t) => t.extra?.[x.key] ?? '');
    const same = values.every((v) => v === values[0]);
    if (same && ['unit', 'voucherDate', 'voucherNo'].includes(x.key)) continue;
    if (same && !x.line) {
      details.push({ label: x.label, zh: x.cn, value: values[0] || '—' });
    } else if (values.some(Boolean)) {
      lineColumns.push({ key: x.key, label: x.label, zh: x.cn, align: ['amount', 'qty', 'rate'].includes(x.kind) ? 'right' : 'left', weight: x.weight ?? 8 });
    } else {
      details.push({ label: x.label, zh: x.cn, value: '—' });
    }
  }
  return { details, lineColumns };
}

function originalTotals(list: Txn[]): string {
  const sums = new Map<string, number>();
  for (const t of list) {
    const n = parseAmount((t.extra?.origCredit ?? '').replace(/,/g, '')).value;
    const cur = t.extra?.origCurrency;
    if (n == null || !cur) continue;
    sums.set(cur, round2((sums.get(cur) ?? 0) + n));
  }
  return [...sums].map(([cur, n]) => `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${cur}`).join(' + ');
}

/**
 * Reads every visible sheet. Known layouts (the STECOL template and the Chinese ERP export) are read as before;
 * any other layout is understood from its headings. `overrides` (heading -> use) lets people correct the matching.
 */
export function parseBatchWorkbook(buffer: Buffer, file: string, overrides?: Overrides, options: ParseOptions = {}): BatchResult {
  const defaultCurrency = normalizeCurrency(options.defaultCurrency) ?? 'RWF';
  const forced = normalizeCurrency(options.currency);
  const csv = /\.(csv|txt)$/i.test(file);
  const wb = csv ? XLSX.read(decodeCsv(buffer), { type: 'string', raw: true }) : XLSX.read(buffer, { type: 'buffer' });
  const result: BatchResult = { file, sheets: [], transactionCount: 0, missingColumns: [], missingOptional: [], rowIssues: [], vouchers: [], layouts: [], notes: [], currency: { default: defaultCurrency, forced, used: [] } };
  const custom = overrides && Object.keys(overrides).length ? overrides : undefined;
  let genericFailed = false;
  const txns: Txn[] = [];
  let bestMissing: string[] | null = null;

  wb.SheetNames.forEach((sheetName, si) => {
    if (wb.Workbook?.Sheets?.[si]?.Hidden) return;
    const g = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], { header: 1, raw: true, defval: '', blankrows: true });
    const erpHeader = g.slice(0, 10).findIndex((row) => ERP_REQUIRED.every((h) => (row ?? []).some((c) => text(c) === h)));
    if (erpHeader >= 0) {
      bestMissing = [];
      result.sheets.push(sheetName);
      const heads = (g[erpHeader] ?? []).map(text);
      const erpUse: Record<string, ColumnUse> = {
        凭证编号: 'ref', 制证日期: 'date', 科目编码: 'code', 科目名称: 'name', 分录摘要: 'narration', 借方金额: 'debit',
        贷方金额: 'credit', 管理对象: 'supplier', 单位: 'project', 本位币币种: 'currency',
      };
      result.layouts.push(describeLayout(sheetName, 'erp', g, { headerRow: erpHeader, uses: heads.map((h) => erpUse[h] ?? 'detail') }));
      parseErpSheet(g, erpHeader, sheetName, result, txns);
      return;
    }
    // "Amount" over "Debit | Credit": read the two heading rows as one
    mergeTwoRowHeading(g);
    const { row: hr, map } = findHeader(g);
    const missing = REQUIRED.filter(([f]) => map[f] === undefined).map(([, label]) => label);
    if (custom || hr < 0 || missing.length) {
      // Not the standard template (or the user corrected the matching): understand the columns from their headings
      const d = detectLayout(g, custom);
      const hasAmount = !!d && (['debit', 'credit', 'amount'] as const).some((r) => d.roles[r] !== undefined);
      if (d && hasAmount && parseGenericSheet(g, d, sheetName, result, txns, projectPart(projectAbove(g, d.headerRow)), defaultCurrency, options)) {
        bestMissing = [];
        result.sheets.push(sheetName);
        result.layouts.push(describeLayout(sheetName, 'generic', g, d));
        return;
      }
      if (g.some((row) => (row ?? []).some((c) => text(c) !== ''))) {
        // Without a recognised amount column the guess is unreliable: list the first real row of headings instead
        const firstRow = Math.max(0, g.findIndex((row) => (row ?? []).filter((c) => text(c) !== '').length >= 2));
        const headerRow = d && hasAmount ? d.headerRow : firstRow;
        const width = Math.max(0, ...g.slice(headerRow, headerRow + 50).map((row) => row?.length ?? 0));
        const uses = d && d.headerRow === headerRow ? d.uses : Array.from({ length: width }, (): ColumnUse => 'detail');
        result.layouts.push(describeLayout(sheetName, 'unreadable', g, { headerRow, uses }));
        genericFailed = true;
      }
      if (!bestMissing || missing.length < bestMissing.length) bestMissing = missing.length ? missing : REQUIRED.map(([, l]) => l);
      return;
    }
    bestMissing = [];
    result.sheets.push(sheetName);
    const uses = standardUses(g, hr, map);
    const extras = extraColumns(g, hr, uses);
    result.layouts.push(describeLayout(sheetName, 'standard', g, { headerRow: hr, uses }));
    for (const [f, label] of EXPECTED) if (map[f] === undefined && !result.missingOptional.includes(label)) result.missingOptional.push(label);
    const sheetProject = projectAbove(g, hr);
    const get = (row: unknown[], f: Field) => (map[f] === undefined ? '' : row[map[f]!]);
    const headingCurrency = (['debit', 'credit'] as const).map((f) => (map[f] === undefined ? null : currencyInText(text(g[hr]?.[map[f]!])))).find(Boolean) ?? null;

    for (let r = hr + 1; r < g.length; r++) {
      const row = g[r] ?? [];
      const fields: Field[] = ['ref', 'date', 'code', 'name', 'supplier', 'details', 'debit', 'credit'];
      if (fields.every((f) => text(get(row, f)) === '')) continue;
      // "Total" row at the end of the table (a row with a date is real data)
      if (isTotalRow(row, map.date)) continue;
      const excelRow = r + 1;
      const ref = text(get(row, 'ref'));
      const debit = parseAmount(get(row, 'debit'));
      const credit = parseAmount(get(row, 'credit'));
      const rawDateCell = get(row, 'date');
      const date = toIsoDate(rawDateCell);
      const t: Txn = {
        sheet: sheetName,
        row: excelRow,
        nr: text(get(row, 'nr')),
        ref,
        date,
        rawDate: text(rawDateCell),
        code: text(get(row, 'code')),
        name: text(get(row, 'name')),
        narration: text(get(row, 'details')),
        supplier: text(get(row, 'supplier')),
        modeRaw: text(get(row, 'mode')),
        debit: debit.value,
        credit: credit.value,
        project: text(get(row, 'project')).toUpperCase() || sheetProject,
        invoice: text(get(row, 'invoice')),
        bankName: text(get(row, 'bankName')),
        bankNumber: text(get(row, 'bankNumber')),
        currency: rowCurrency(get(row, 'currency'), [get(row, 'debit'), get(row, 'credit')], headingCurrency, defaultCurrency),
        problems: [],
        description: '',
        groupKey: '',
        supplierRank: 0,
        ...(extras.metas.length ? { extra: extras.read(row), meta: extras.metas } : {}),
      };
      t.groupKey = [sheetName, ref, date ?? t.rawDate, t.supplier.toUpperCase()].join('|');
      result.transactionCount++;
      const flag = (problem: string, excluded = false) => {
        result.rowIssues.push({ sheet: sheetName, row: excelRow, ref, problem, excluded });
        if (!excluded) t.problems.push(`Row ${excelRow}: ${problem}`);
      };

      if (!ref) {
        flag('Missing voucher reference — row not included in any voucher', true);
        continue;
      }
      if (!t.rawDate) flag('Missing date');
      else if (!date) flag(`Invalid date "${t.rawDate}"`);
      if (debit.error) flag(`Debit ${debit.error}`);
      if (credit.error) flag(`Credit ${credit.error}`);
      if ((debit.value ?? 0) < 0 || (credit.value ?? 0) < 0) flag('Negative amount');
      if (debit.value && credit.value) flag('Has both a debit and a credit amount');
      if (debit.value === null && credit.value === null && !debit.error && !credit.error) flag('No debit or credit amount');
      if (!t.code && !t.name) flag('Missing account code and account name');
      if (map.supplier !== undefined && !t.supplier) flag('Missing supplier');
      if (map.mode !== undefined) {
        if (!t.modeRaw) flag('Missing payment mode');
        else if (!paymentModeLabel(t.modeRaw)) flag(`Unknown payment mode "${t.modeRaw}"`);
      }
      txns.push(t);
    }
  });

  if (!result.sheets.length) {
    result.missingColumns = genericFailed ? ['An amount column (Debit and Credit, or Amount)'] : bestMissing ?? REQUIRED.map(([, l]) => l);
    return result;
  }

  // One voucher can pay several suppliers: one reference, one date and one balancing credit line
  // (e.g. a fuel run paid to 7 suppliers). Rows are grouped by reference + date first; that group is
  // kept whole when it balances as a whole but its per-supplier parts do not. Otherwise each supplier
  // stays its own voucher, as before (separate vouchers that happen to share a number, or one-sided lists).
  const push = (m: Map<string, Txn[]>, k: string, t: Txn) => {
    const list = m.get(k);
    if (list) list.push(t);
    else m.set(k, [t]);
  };
  const byRef = new Map<string, Txn[]>();
  for (const t of txns) push(byRef, t.erp ? t.groupKey : [t.sheet, t.ref, t.date ?? t.rawDate].join('|'), t);
  const balances = (l: Txn[]) => {
    const d = round2(l.reduce((s, t) => s + (t.debit ?? 0), 0));
    const c = round2(l.reduce((s, t) => s + (t.credit ?? 0), 0));
    return d > 0 && d === c;
  };
  const groups = new Map<string, Txn[]>();
  for (const [refKey, list] of byRef) {
    const bySupplier = new Map<string, Txn[]>();
    for (const t of list) push(bySupplier, t.groupKey, t);
    if (bySupplier.size > 1 && balances(list) && ![...bySupplier.values()].every(balances)) groups.set(refKey, list);
    else for (const [k, l] of bySupplier) groups.set(k, l);
  }

  // Vouchers sharing a number on the same sheet (another sheet, e.g. another month, may restart at 1)
  const refKey = (t: Txn) => `${t.sheet}|${t.ref}`;
  const perRef = new Map<string, number>();
  for (const list of groups.values()) perRef.set(refKey(list[0]), (perRef.get(refKey(list[0])) ?? 0) + 1);
  // Which voucher each Excel row belongs to, to tell a real interleaving from blank rows between lines
  const rowOwner = new Map<string, string>();
  for (const [key, list] of groups) for (const t of list) rowOwner.set(`${t.sheet}|${t.row}`, key);

  const usedNames = new Set<string>();
  const cleared = new Set<string>();
  const orderNos: (number | null)[] = [];
  let balancedOneSided = 0;
  for (const [key, list] of groups) {
    const first = list[0];
    const orderNo = Number(first.nr);
    const hasOrderNo = first.nr !== '' && Number.isInteger(orderNo) && orderNo > 0 && list.every((t) => t.nr === first.nr);
    orderNos.push(hasOrderNo ? orderNo : null);
    // Several suppliers paid in one voucher: each line gets a Supplier / Company name column, and the balancing line
    // (bank / related party) does not need its own supplier or payment mode
    const suppliers = [...new Map(list.filter((t) => t.supplier).map((t) => [t.supplier.toUpperCase(), t.supplier])).values()];
    const multiSupplier = !first.erp && suppliers.length > 1; // ERP exports already pick their main party
    // A bank or balancing line without its own supplier or payment mode is normal when another line has one:
    // such a gap is not a problem, neither on the voucher nor in the "rows to check" list
    const harmless = (p: string) => (suppliers.length > 0 && p.endsWith(': Missing supplier')) || (list.some((t) => t.modeRaw) && p.endsWith(': Missing payment mode'));
    for (const t of list) for (const p of t.problems) if (harmless(p)) cleared.add(`${t.sheet}|${t.row}|${p.replace(/^Row \d+: /, '')}`);
    const issues = list.flatMap((t) => t.problems).filter((p) => !harmless(p));
    const sharing = perRef.get(refKey(first))! - 1;
    if (sharing > 0) {
      issues.unshift(`Reference ${first.ref} is also used by ${sharing} other voucher${sharing > 1 ? 's' : ''} with a different date or supplier. Check it is not a duplicate or wrong reference.`);
    }
    // One Excel row can give several lines (a VAT line, a credit-account line), so repeated row numbers are fine
    // and blank rows in between are fine; only another voucher's rows in between are worth a warning
    const rows = [...new Set(list.map((t) => t.row))];
    const interleaved = rows.some((r, i) => i > 0 && Array.from({ length: r - rows[i - 1] - 1 }, (_, k) => rows[i - 1] + 1 + k)
      .some((between) => { const owner = rowOwner.get(`${first.sheet}|${between}`); return owner !== undefined && owner !== key; }));
    if (interleaved) {
      issues.push(`Rows are not next to each other in the file (rows ${rows.join(', ')}).`);
    }
    const modes = [...new Set(list.map((t) => t.modeRaw).filter(Boolean))];
    if (modes.length > 1) issues.push(`Different payment modes in one voucher: ${modes.join(', ')}.`);

    const pick = (f: (t: Txn) => string) => list.map(f).find(Boolean) ?? '';
    const modeRaw = modes[0] ?? '';
    const balancing = balanceOneSided(list, paymentModeLabel(modeRaw) ?? modeRaw, options.paidFrom);
    if (balancing) {
      list.push(balancing);
      balancedOneSided++;
    }
    const totalDebit = round2(list.reduce((s, t) => s + (t.debit ?? 0), 0));
    const totalCredit = round2(list.reduce((s, t) => s + (t.credit ?? 0), 0));
    const difference = round2(totalDebit - totalCredit);
    const currencies = [...new Set(list.filter((t) => !t.synthetic).map((t) => t.currency).filter(Boolean))];
    if (currencies.length > 1 && !forced) issues.push(`Lines are in different currencies (${currencies.join(', ')}). Check the amounts before printing.`);
    const currency = forced ?? (pick((t) => t.currency) || defaultCurrency);
    const extraView = !first.erp && first.meta?.length ? extraLayout(list) : null;

    const base = `Voucher_${first.ref.replace(/[^\w.-]+/g, '-')}`;
    let fileName = sharing > 0 ? `${base}_${first.date ?? 'no-date'}` : base;
    for (let n = 2; usedNames.has(fileName.toLowerCase()); n++) fileName = `${sharing > 0 ? `${base}_${first.date ?? 'no-date'}` : base}_${n}`;
    usedNames.add(fileName.toLowerCase());

    result.vouchers.push({
      key,
      no: result.vouchers.length + 1,
      ref: first.ref,
      date: first.date,
      rawDate: first.rawDate,
      // Several suppliers: list them all (each line's narration still says which supplier it is for)
      supplier: multiSupplier ? suppliers.join(', ') :[...list].sort((a, b) => a.supplierRank - b.supplierRank).find((t) => t.supplier)?.supplier ?? '',
      paymentMode: paymentModeLabel(modeRaw) ?? modeRaw,
      paymentModeRaw: modeRaw,
      project: pick((t) => t.project),
      invoiceNumber: pick((t) => t.invoice),
      bankAccountName: pick((t) => t.bankName),
      bankAccountNumber: pick((t) => t.bankNumber),
      currency,
      entries: extraView?.entries ?? list.map(({ row, nr, code, name, narration, debit, credit, extra, supplier }) => (first.erp ? { row, nr, code, name, narration, debit, credit, extra } : { row, nr, code, name, narration, debit, credit, ...(multiSupplier ? { supplier } : {}) })),
      ...(first.erp ? erpLayout(list) : extraView ? { details: extraView.details, lineColumns: extraView.lineColumns } : { details: [], lineColumns: [] }),
      originalAmount: first.erp ? originalTotals(list) : '',
      totalDebit,
      totalCredit,
      difference,
      amount: totalCredit,
      amountInWords: amountToWords(totalCredit, currency),
      status: issues.length ? 'Needs Review' : difference !== 0 ? 'Unbalanced' : 'Balanced',
      issues: difference !== 0 ? [`Not balanced: debit ${fmt(totalDebit)} vs credit ${fmt(totalCredit)} (difference ${fmt(difference)}).`, ...issues] : issues,
      fileName: `${fileName}.pdf`,
      description: pick((t) => t.description),
    });
  }
  // Number vouchers by the sheet's Order Nr when every voucher has its own; otherwise keep counting 1, 2, 3 ...
  if (orderNos.length && orderNos.every((n) => n !== null) && new Set(orderNos).size === orderNos.length) {
    result.vouchers.forEach((v, i) => (v.no = orderNos[i]!));
  }
  result.rowIssues = result.rowIssues.filter((i) => !cleared.has(`${i.sheet}|${i.row}|${i.problem}`));
  result.currency.used = [...new Set(result.vouchers.map((v) => v.currency))];
  // Balancing lines were added: offered as a choice of the account paid from (instead of a note)
  if (balancedOneSided) (result.choices ??= {}).paidFrom = { value: options.paidFrom ?? null, count: balancedOneSided };
  return result;
}
