import * as XLSX from 'xlsx';
import { currencyInText, normalizeCurrency, stripCurrency } from '../lib/currencies.js';

/** Shared types and cell helpers for every Excel layout the batch reader understands. */

export type BatchStatus = 'Balanced' | 'Unbalanced' | 'Needs Review';

export interface BatchEntry {
  row: number;
  nr: string;
  code: string;
  name: string;
  narration: string;
  debit: number | null;
  credit: number | null;
  extra?: Record<string, string>;
  /** Set only on vouchers that pay several suppliers: shown in its own "Supplier / Company name" column */
  supplier?: string;
}

export interface LineColumn {
  key: string;
  label: string;
  zh: string;
  align: 'left' | 'right';
  weight: number;
}

export interface VoucherDetail {
  label: string;
  zh: string;
  value: string;
}

export interface BatchVoucher {
  key: string;
  /** Short running number of the voucher in this file: 1, 2, 3 … */
  no: number;
  ref: string;
  date: string | null;
  rawDate: string;
  supplier: string;
  paymentMode: string;
  paymentModeRaw: string;
  project: string;
  invoiceNumber: string;
  bankAccountName: string;
  bankAccountNumber: string;
  currency: string;
  entries: BatchEntry[];
  totalDebit: number;
  totalCredit: number;
  difference: number;
  amount: number;
  amountInWords: string;
  status: BatchStatus;
  issues: string[];
  fileName: string;
  description: string;
  details: VoucherDetail[];
  lineColumns: LineColumn[];
  originalAmount: string;
}

export interface RowIssue {
  sheet: string;
  row: number;
  ref: string;
  problem: string;
  excluded: boolean;
}

/** What each column of a sheet was understood as. Sent to the browser so people can correct it. */
export type ColumnRole =
  | 'ref' | 'date' | 'debit' | 'credit' | 'amount' | 'dc' | 'code' | 'name' | 'narration' | 'supplier'
  | 'mode' | 'project' | 'invoice' | 'bankName' | 'bankNumber' | 'currency' | 'nr'
  /** "Credit account" next to an account column and one amount: each row is a debit line plus a credit line */
  | 'creditName'
  /** VAT amount of the row (an invoice register): becomes its own VAT line */
  | 'vat';
export type ColumnUse = ColumnRole | 'detail' | 'skip';

export interface SheetColumn {
  index: number;
  header: string;
  use: ColumnUse;
  sample: string;
}

export interface SheetLayout {
  sheet: string;
  format: 'standard' | 'erp' | 'generic' | 'unreadable';
  headerRow: number;
  columns: SheetColumn[];
}

export interface BatchResult {
  file: string;
  sheets: string[];
  transactionCount: number;
  missingColumns: string[];
  missingOptional: string[];
  rowIssues: RowIssue[];
  vouchers: BatchVoucher[];
  layouts: SheetLayout[];
  /** File-level information, e.g. "voucher numbers were assigned automatically" */
  notes: string[];
  /** Currency used when a row gives none, and the one forced on every voucher (if chosen) */
  currency: { default: string; forced: string | null; used: string[] };
  /** Decisions the person can make about this file (shown as choices instead of notes); absent when not needed */
  choices?: Choices;
}

/** How rows of a sheet without a voucher-number column become vouchers */
export type Grouping = 'auto' | 'row' | 'date' | 'supplier' | 'all';
export interface AccountChoice { code: string; name: string }

export interface Choices {
  /** A sheet has no voucher-number column */
  grouping?: { value: Grouping; sheets: string[] };
  /** A sheet has no account column: the account given to its lines (null = use the supplier or description) */
  lineAccount?: { value: AccountChoice | null; sheets: string[] };
  /** Balancing lines were added: the account they use (null = "Payment" / "Receipt", to be chosen later) */
  paidFrom?: { value: AccountChoice | null; count: number };
}

export interface ParseOptions {
  /** Used when the file does not say (normally the company's currency) */
  defaultCurrency?: string;
  /** Print every voucher in this currency, whatever the file says */
  currency?: string;
  grouping?: Grouping;
  lineAccount?: AccountChoice | null;
  paidFrom?: AccountChoice | null;
}

/** Describes a non-core column carried into the voucher as a detail or extra table column. */
export interface ExtraMeta {
  key: string;
  label: string;
  zh: string;
  numeric: boolean;
}

export interface Txn extends BatchEntry {
  sheet: string;
  ref: string;
  date: string | null;
  rawDate: string;
  supplier: string;
  modeRaw: string;
  project: string;
  invoice: string;
  bankName: string;
  bankNumber: string;
  currency: string;
  problems: string[];
  description: string;
  groupKey: string;
  supplierRank: number;
  erp?: boolean;
  /** Extra columns of a standard or generic sheet (shared by all rows of the sheet) */
  meta?: ExtraMeta[];
  /** Row read by the any-layout reader */
  generic?: boolean;
  /** Line added by Vouchify to balance a one-sided voucher */
  synthetic?: boolean;
  /** From a statement or payment list: the line records one side only, the other side is implied */
  implied?: boolean;
}

export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const text = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '')).replace(/\s+/g, ' ').trim();

export function toIsoDate(v: unknown): string | null {
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = XLSX.SSF.parse_date_code(v);
    return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) {
    const [, d, mo, y] = m;
    return +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= 31 ? `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}` : null;
  }
  m = s.match(/^(\d{4})[/.年-](\d{1,2})[/.月-](\d{1,2})/);
  if (m) return +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m && +m[1] > 1990 && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return `${m[1]}-${m[2]}-${m[3]}`;
  // Month names: "09-Jan-2026", "9 January 2026", "Jan 9, 2026", "9 janv. 2026"
  const iso = (y: string, mo: number | undefined, d: string) =>
    mo && +d >= 1 && +d <= 31 ? `${y.length === 2 ? `20${y}` : y}-${String(mo).padStart(2, '0')}-${d.padStart(2, '0')}` : null;
  m = s.match(/^(\d{1,2})[\s/.-]+([a-zéû]{3,10})\.?[\s/.,-]+(\d{4}|\d{2})\b/i);
  if (m) return iso(m[3], monthNumber(m[2]), m[1]);
  m = s.match(/^([a-zéû]{3,10})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i);
  if (m) return iso(m[3], monthNumber(m[1]), m[2]);
  return null;
}

/** "Jan", "January", "janv", "février" -> 1, 2 ... ; unknown words -> undefined */
function monthNumber(word: string): number | undefined {
  const w = word.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  const months = [
    ['jan', 'janv'], ['feb', 'fev', 'fevr'], ['mar', 'mars'], ['apr', 'avr'], ['may', 'mai'], ['jun', 'juin'],
    ['jul', 'juil'], ['aug', 'aou', 'aout'], ['sep', 'sept'], ['oct'], ['nov'], ['dec'],
  ];
  const i = months.findIndex((names) => names.some((n) => w.startsWith(n)));
  return i >= 0 ? i + 1 : undefined;
}

export function serialToDate(v: unknown, withTime: boolean): string {
  if (typeof v !== 'number') {
    const iso = toIsoDate(v);
    return iso ? iso.split('-').reverse().join('/') : text(v);
  }
  const d = XLSX.SSF.parse_date_code(v);
  const date = `${String(d.d).padStart(2, '0')}/${String(d.m).padStart(2, '0')}/${d.y}`;
  return withTime ? `${date} ${String(d.H).padStart(2, '0')}:${String(d.M).padStart(2, '0')}` : date;
}

export function parseAmount(v: unknown): { value: number | null; error?: string } {
  if (v === null || v === undefined || String(v).trim() === '' || String(v).trim() === '-') return { value: null };
  if (typeof v === 'number') return Number.isFinite(v) ? { value: v } : { value: null, error: 'is not a number' };
  let t = stripCurrency(String(v)).replace(/[\s ']/g, '');
  // European style "1.200.000,50" -> "1200000.50"
  if (/^-?\(?\d{1,3}(\.\d{3})+(,\d+)?\)?$/.test(t) || /^-?\(?\d+,\d{1,2}\)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  const s = t
    .replace(/,/g, '')
    .replace(/^\((.*)\)$/, '-$1');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { value: null, error: `"${String(v).trim()}" is not a valid amount` };
  return { value: Number(s) };
}

/**
 * The currency of one row, from the most specific clue to the least:
 * Currency column -> currency written in the amount cell ("$1,200") -> amount column heading ("Debit (USD)") -> default.
 */
export function rowCurrency(currencyCell: unknown, amountCells: unknown[], headingCurrency: string | null, fallback: string): string {
  const cell = text(currencyCell);
  if (cell) return normalizeCurrency(cell) ?? (currencyInText(cell) || cell.toUpperCase().slice(0, 5));
  for (const a of amountCells) {
    if (typeof a === 'string' && a.trim()) {
      const c = currencyInText(a);
      if (c) return c;
    }
  }
  return headingCurrency ?? fallback;
}

/** Spreadsheet column letter for a 0-based index (0 → A, 26 → AA). */
export function columnLetter(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
