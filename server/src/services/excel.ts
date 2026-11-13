import ExcelJS from 'exceljs';
import { dmy, paymentModeLabels, voucherRef } from '../lib/format.js';
import type { FullVoucher } from './voucherService.js';

const thin = { style: 'thin' as const, color: { argb: 'FF374151' } };
const box: Partial<ExcelJS.Borders> = { top: thin, left: thin, bottom: thin, right: thin };
const grey: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
const NUM = '#,##0.00';

function sheetName(v: FullVoucher, used: Set<string>) {
  let base = `${voucherRef(v.number)} ${v.project.name}`.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim();
  let name = base;
  let i = 2;
  while (used.has(name)) name = `${base.slice(0, 28)} ${i++}`;
  used.add(name);
  return name;
}

/**
 * Writes one voucher using the same layout as the STECOL template sheet
 * ("Journal Voucher and Payment Application").
 */
function writeVoucherSheet(ws: ExcelJS.Worksheet, v: FullVoucher, companyName: string) {
  ws.columns = [{ width: 30 }, { width: 18 }, { width: 40 }, { width: 25 }, { width: 18 }];
  ws.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } };

  const set = (addr: string, value: ExcelJS.CellValue, style: Partial<ExcelJS.Style> = {}) => {
    const c = ws.getCell(addr);
    c.value = value;
    Object.assign(c, style);
    return c;
  };

  ws.mergeCells('A2:E2');
  set('A2', companyName, { font: { bold: true, size: 16 }, alignment: { horizontal: 'center' } });
  ws.mergeCells('A4:E4');
  set('A4', 'Journal Voucher and Payment Application', { font: { bold: true, size: 12 }, alignment: { horizontal: 'center' } });
  ws.mergeCells('B5:E5');
  set('B5', `DATE : ${dmy(v.date)}`, { font: { bold: true }, alignment: { horizontal: 'center' } });
  ws.mergeCells('A6:C6');
  set('A6', `Project:  ${v.project.name}`, { font: { bold: true } });
  ws.mergeCells('D8:E8');
  set('D8', `Voucher Number : ${v.number}`, { font: { bold: true } });
  set('A9', 'Payment Mode : ', { font: { bold: true } });
  set('B10', 'Tick a box where applicable', { font: { italic: true, color: { argb: 'FF6B7280' } } });

  const modes = ['CHEQUE', 'BANK_TRANSFER', 'MOBILE_MONEY', 'CASH'] as const;
  const modeTitles = { CHEQUE: 'CHEQUE', BANK_TRANSFER: 'Bank Transfer', MOBILE_MONEY: 'Mobile Money', CASH: 'Cash' };
  modes.forEach((m, i) => {
    const r = 11 + i;
    set(`A${r}`, modeTitles[m], { border: box });
    set(`B${r}`, v.paymentMode === m ? '✓' : '', { border: box, alignment: { horizontal: 'center' }, font: { bold: true, size: 12 } });
  });

  // Pay to supplier (rows 19-26, label in C, value merged D:E)
  set('C19', 'Company  name:', { border: box, fill: grey });
  ws.mergeCells('D19:E19');
  set('D19', v.companyName ?? '', { border: box });
  ws.mergeCells('B20:B26');
  set('B20', 'PAY TO SUPPLIER', { border: box, fill: grey, font: { bold: true }, alignment: { vertical: 'middle', horizontal: 'center', wrapText: true } });
  const supplier: [string, ExcelJS.CellValue, Partial<ExcelJS.Style>?][] = [
    ['Bank Account name :', v.bankAccountName ?? ''],
    ['Bank account number :', v.bankAccountNumber ?? ''],
    ['Invoice  Number', v.invoiceNumber ?? ''],
    ['Amount to pay in  figures', Number(v.amount), { numFmt: NUM, font: { bold: true } }],
    ['Amount to pay in  words', v.amountInWords ?? ''],
    ['Currency', v.currency],
    ['Details  on invoice', v.invoiceDetails ?? ''],
  ];
  supplier.forEach(([label, value, style], i) => {
    const r = 20 + i;
    set(`C${r}`, label, { border: box, fill: grey });
    ws.mergeCells(`D${r}:E${r}`);
    set(`D${r}`, value, { border: box, alignment: { wrapText: true, horizontal: 'left' }, ...(style ?? {}) });
  });

  // Journal lines
  const head = 27;
  const heads = [' Code  account', 'Code Name', 'Narration', 'Debit', 'Credit'];
  heads.forEach((h, i) => set(`${'ABCDE'[i]}${head}`, h, { border: box, fill: grey, font: { bold: true } }));
  const first = head + 1;
  v.lines.forEach((l, i) => {
    const r = first + i;
    const code = /^\d+$/.test(l.accountCode) ? Number(l.accountCode) : l.accountCode;
    set(`A${r}`, code, { border: box, alignment: { horizontal: 'left' } });
    set(`B${r}`, l.accountName, { border: box, alignment: { wrapText: true } });
    set(`C${r}`, l.narration ?? '', { border: box, alignment: { wrapText: true } });
    set(`D${r}`, Number(l.debit) || null, { border: box, numFmt: NUM });
    set(`E${r}`, Number(l.credit) || null, { border: box, numFmt: NUM });
  });
  const last = first + v.lines.length - 1;
  const totalRow = last + 1;
  const debit = v.lines.reduce((s, l) => s + Number(l.debit), 0);
  const credit = v.lines.reduce((s, l) => s + Number(l.credit), 0);
  ['A', 'B'].forEach((c) => set(`${c}${totalRow}`, '', { border: box, fill: grey }));
  set(`C${totalRow}`, 'Total', { border: box, fill: grey, font: { bold: true }, alignment: { horizontal: 'right' } });
  set(`D${totalRow}`, { formula: `SUM(D${first}:D${last})`, result: debit }, { border: box, fill: grey, numFmt: NUM, font: { bold: true } });
  set(`E${totalRow}`, { formula: `SUM(E${first}:E${last})`, result: credit }, { border: box, fill: grey, numFmt: NUM, font: { bold: true } });

  // Signatures
  const s = totalRow + 3;
  const signers = [
    ['Director of Department', v.directorName],
    ['Project Manager', v.projectManagerName],
    ['Financial Manager', v.financeManagerName],
    ['Payee / Beneficiary receiving the money', v.payeeName],
  ] as const;
  signers.forEach(([title, name], i) => {
    const col = 'ABCD'[i];
    const payee = i === 3;
    set(`${col}${s}`, title, { border: box, fill: grey, font: { bold: true }, alignment: { wrapText: true, vertical: 'middle' } });
    set(`${col}${s + 1}`, `${payee ? 'Name:' : 'Name'} ${name ?? ''}`, { border: box });
    set(`${col}${s + 2}`, payee ? 'Signature:' : 'Signature', { border: box });
    set(`${col}${s + 3}`, payee ? `Receipt Date: ${dmy(v.receiptDate)}` : 'Date', { border: box });
  });
  ws.getRow(s).height = 32;
  ws.getRow(s + 2).height = 30;

  const md = s + 7;
  set(`C${md}`, 'Managing Director', { border: box, fill: grey, font: { bold: true } });
  set(`C${md + 1}`, `Name ${v.managingDirectorName ?? ''}`, { border: box });
  set(`C${md + 2}`, 'Signature', { border: box });
  set(`C${md + 3}`, 'Date', { border: box });
  ws.getRow(md + 2).height = 30;

  set(`A${md + 6}`, `${voucherRef(v.number)} · Status: ${v.status} · Prepared by ${v.createdBy.name}`, { font: { italic: true, size: 8, color: { argb: 'FF6B7280' } } });
}

export async function vouchersWorkbook(vouchers: FullVoucher[], companyName: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Vouchify';
  wb.company = companyName;
  wb.created = new Date();
  const used = new Set<string>();
  for (const v of vouchers) writeVoucherSheet(wb.addWorksheet(sheetName(v, used)), v, companyName);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Flat register: one row per journal line, plus a summary sheet. */
export async function registerWorkbook(vouchers: FullVoucher[], companyName: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Vouchify';
  wb.company = companyName;

  const sum = wb.addWorksheet('Summary', { views: [{ state: 'frozen', ySplit: 1 }] });
  sum.columns = [
    { header: 'Voucher No.', key: 'number', width: 12 },
    { header: 'Date', key: 'date', width: 12, style: { numFmt: 'dd/mm/yyyy' } },
    { header: 'Project', key: 'project', width: 26 },
    { header: 'Payment Mode', key: 'mode', width: 15 },
    { header: 'Company / Payee', key: 'company', width: 28 },
    { header: 'Invoice No.', key: 'invoice', width: 16 },
    { header: 'Currency', key: 'currency', width: 9 },
    { header: 'Amount', key: 'amount', width: 16, style: { numFmt: NUM } },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Prepared by', key: 'by', width: 20 },
  ];
  for (const v of vouchers) {
    sum.addRow({
      number: v.number, date: v.date, project: v.project.name, mode: paymentModeLabels[v.paymentMode].en,
      company: v.companyName, invoice: v.invoiceNumber, currency: v.currency, amount: Number(v.amount), status: v.status, by: v.createdBy.name,
    });
  }
  const totalRow = sum.addRow({ company: 'Total', amount: { formula: `SUM(H2:H${vouchers.length + 1})`, result: vouchers.reduce((s, v) => s + Number(v.amount), 0) } });
  totalRow.font = { bold: true };

  const lines = wb.addWorksheet('Journal lines', { views: [{ state: 'frozen', ySplit: 1 }] });
  lines.columns = [
    { header: 'Voucher No.', key: 'number', width: 12 },
    { header: 'Date', key: 'date', width: 12, style: { numFmt: 'dd/mm/yyyy' } },
    { header: 'Project', key: 'project', width: 26 },
    { header: 'Account Code', key: 'code', width: 14 },
    { header: 'Account Name', key: 'name', width: 30 },
    { header: 'Narration', key: 'narration', width: 40 },
    { header: 'Debit', key: 'debit', width: 15, style: { numFmt: NUM } },
    { header: 'Credit', key: 'credit', width: 15, style: { numFmt: NUM } },
    { header: 'Status', key: 'status', width: 12 },
  ];
  for (const v of vouchers) {
    for (const l of v.lines) {
      lines.addRow({ number: v.number, date: v.date, project: v.project.name, code: l.accountCode, name: l.accountName, narration: l.narration, debit: Number(l.debit) || null, credit: Number(l.credit) || null, status: v.status });
    }
  }

  for (const ws of [sum, lines]) {
    const h = ws.getRow(1);
    h.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
