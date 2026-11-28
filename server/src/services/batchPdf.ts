import PDFDocument from 'pdfkit';
import { dmy } from '../lib/format.js';
import { setupFonts } from './pdf.js';
import { englishOnly } from './translate.js';
import type { BatchVoucher } from './batchVouchers.js';

const INK = '#111827';
const MUTED = '#6b7280';
const LINE = '#374151';
const FILL = '#f3f4f6';
const M = 36;

export const amountText = (n: number | null) =>
  n === null ? '' : n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

type Cell = { w: number; s: string; bold?: boolean; fill?: boolean; align?: 'left' | 'right' | 'center' };

/**
 * A voucher that only just overflows one page (e.g. the Total row alone on page 2) is printed slightly
 * tighter so it stays on one page. Longer vouchers keep the normal size and continue on more pages.
 */
export async function batchVoucherPdf(v: BatchVoucher, companyName: string): Promise<Buffer> {
  const normal = await renderBatchVoucherPdf(v, companyName, false);
  if (normal.pages === 1) return normal.buffer;
  const compact = await renderBatchVoucherPdf(v, companyName, true);
  return compact.pages === 1 ? compact.buffer : normal.buffer;
}

function renderBatchVoucherPdf(v: BatchVoucher, companyName: string, compact: boolean): Promise<{ buffer: Buffer; pages: number }> {
  return new Promise((resolve, reject) => {
    let pages = 1;
    const full = (v.details?.length ?? 0) > 0 || (v.lineColumns?.length ?? 0) > 0;
    const doc = new PDFDocument({ size: 'A4', layout: full ? 'landscape' : 'portrait', margin: M, bufferPages: true, info: { Title: v.no ? `Voucher No. ${v.no} (${v.ref})` : `Voucher ${v.ref}`, Author: companyName } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve({ buffer: Buffer.concat(chunks), pages }));
    doc.on('error', reject);

    const cjk = setupFonts(doc);
    // English only: Chinese labels are left out and any Chinese left in a value is translated or removed
    const L = (en: string, _zh?: string) => englishOnly(en);
    void cjk;
    const W = doc.page.width - M * 2;
    const bottom = doc.page.height - M - 18;
    const size = full ? 7.5 : compact ? 7.8 : 8.5;
    const pad = full ? 4 : compact ? 3.5 : 5;

    const height = (c: Cell) => doc.font(c.bold ? 'B' : 'R').fontSize(size).heightOfString(englishOnly(c.s) || ' ', { width: c.w - pad * 2 }) + pad * 2;
    const drawRow = (y: number, cells: Cell[], minH = full || compact ? 17 : 20) => {
      const h = Math.max(minH, ...cells.map(height));
      let x = M;
      for (const c of cells) {
        if (c.fill) doc.rect(x, y, c.w, h).fill(FILL);
        doc.lineWidth(0.6).strokeColor(LINE).rect(x, y, c.w, h).stroke();
        const th = height(c) - pad * 2;
        doc.fillColor(INK).font(c.bold ? 'B' : 'R').fontSize(size)
          .text(englishOnly(c.s), x + pad, y + Math.max(pad, (h - th) / 2), { width: c.w - pad * 2, align: c.align ?? 'left' });
        x += c.w;
      }
      return y + h;
    };

    let y = M;
    // Voucher number (Order Nr) in the upper right corner
    if (v.no) doc.fillColor(INK).font('R').fontSize(9).text(String(v.no), M, y - 14, { width: W, align: 'right', lineBreak: false });
    doc.fillColor(INK).font('B').fontSize(full ? 15 : 17).text(englishOnly(companyName), M, y, { width: W, align: 'center' });
    y += full ? 20 : 24;
    doc.font('B').fontSize(full ? 10.5 : 11.5).text(L('Journal Voucher and Payment Application', '记账凭证及付款申请单'), M, y, { width: W, align: 'center' });
    y += full ? 18 : 26;

    const header: [string, string][] = [
      [L('Date', '日期'), v.date ? dmy(v.date) : v.rawDate],
      [L('Voucher Number', '凭证编号'), v.ref],
      ...(v.project ? [[L('Project', '项目'), v.project] as [string, string]] : []),
      ...(v.paymentMode ? [[L('Payment Mode', '付款方式'), v.paymentMode] as [string, string]] : []),
      ...(v.details ?? []).map((d) => [L(d.label, d.zh), d.value] as [string, string]),
    ];
    const perRow = full ? 4 : 2;
    const lw = W * (full ? 0.1 : 0.24);
    const vw = W / perRow - lw;
    for (let i = 0; i < header.length; i += perRow) {
      const group = header.slice(i, i + perRow);
      const cells: Cell[] = group.flatMap(([label, value], j) => [
        { w: lw, s: label, bold: true, fill: true },
        { w: j === group.length - 1 ? W - (lw + vw) * (group.length - 1) - lw : vw, s: value },
      ]);
      y = drawRow(y, cells);
    }

    y += full ? 8 : 12;
    // Several suppliers: no Supplier / Company name box here, each line shows its own supplier in the table
    const perLineSupplier = v.entries.some((e) => e.supplier);
    const supplier: [string, string, boolean?][] = [
      ...(perLineSupplier ? [] : [[L('Supplier / Company name', '公司名称'), v.supplier, true] as [string, string, boolean]]),
      ...(v.description ? [[L('Description', '摘要'), v.description] as [string, string]] : []),
      ...(v.invoiceNumber ? [[L('Invoice Number', '发票号码'), v.invoiceNumber] as [string, string]] : []),
      ...(v.bankAccountName ? [[L('Bank Account name', '银行账户名称'), v.bankAccountName] as [string, string]] : []),
      ...(v.bankAccountNumber ? [[L('Bank account number', '银行账号'), v.bankAccountNumber] as [string, string]] : []),
      [L('Amount to pay in figures', '应付金额（数字）'), `${amountText(v.amount)} ${v.currency}`, true],
      ...(v.originalAmount ? [[L('Amount in original currency', '原币金额'), v.originalAmount, true] as [string, string, boolean]] : []),
      [L('Amount to pay in words', '应付金额（大写）'), v.amountInWords],
      [L('Currency', '货币'), v.currency],
    ];
    if (full) {
      const wordsRow = supplier.find(([l]) => l.startsWith('Amount to pay in words'))!;
      const paired = supplier.filter((r) => r !== wordsRow);
      const pl = W * 0.14;
      const pv = W / 2 - pl;
      for (let i = 0; i < paired.length; i += 2) {
        const group = paired.slice(i, i + 2);
        y = drawRow(y, group.flatMap(([label, value, bold], j) => [
          { w: pl, s: label, bold: true, fill: true },
          { w: group.length === 1 && j === 0 ? W - pl : pv, s: value, bold },
        ]));
      }
      y = drawRow(y, [{ w: pl, s: wordsRow[0], bold: true, fill: true }, { w: W - pl, s: wordsRow[1] }]);
    } else {
      const sl = W * 0.36;
      for (const [label, value, bold] of supplier) {
        y = drawRow(y, [{ w: sl, s: label, bold: true, fill: true }, { w: W - sl, s: value, bold }]);
      }
    }

    y += full ? 10 : 14;
    const extra = v.lineColumns ?? [];
    const textCols = extra.filter((c) => c.align === 'left');
    const numCols = extra.filter((c) => c.align === 'right');
    type Col = { label: string; weight: number; align: 'left' | 'right'; value: (e: BatchVoucher['entries'][number]) => string };
    // Vouchers paying several suppliers get a Supplier / Company name column (narrower code columns make room)
    const bySupplier = !full && perLineSupplier;
    const cols: Col[] = [
      { label: L('Code Account', '代码账户'), weight: full ? 8 : bySupplier ? 12 : 16, align: 'left', value: (e) => e.code },
      { label: L('Code Name', '代号'), weight: full ? 21 : bySupplier ? 16 : 22, align: 'left', value: (e) => e.name },
      ...(bySupplier ? [{ label: L('Supplier / Company name', '公司名称'), weight: 24, align: 'left' as const, value: (e: BatchVoucher['entries'][number]) => e.supplier ?? '' }] : []),
      { label: L('Narration', '摘要'), weight: full ? 20 : bySupplier ? 22 : 32, align: 'left', value: (e) => e.narration },
      ...textCols.map((c) => ({ label: L(c.label, c.zh), weight: c.weight, align: c.align, value: (e: BatchVoucher['entries'][number]) => e.extra?.[c.key] ?? '' })),
      { label: L(`Debit${full ? ` ${v.currency}` : ''}`, '借方'), weight: full ? 9 : bySupplier ? 13 : 15, align: 'right', value: (e) => amountText(e.debit) },
      { label: L(`Credit${full ? ` ${v.currency}` : ''}`, '贷方'), weight: full ? 9 : bySupplier ? 13 : 15, align: 'right', value: (e) => amountText(e.credit) },
      ...numCols.map((c) => ({ label: L(c.label, c.zh), weight: c.weight, align: c.align, value: (e: BatchVoucher['entries'][number]) => e.extra?.[c.key] ?? '' })),
    ];
    const totalWeight = cols.reduce((s, c) => s + c.weight, 0);
    const widths = cols.map((c) => (W * c.weight) / totalWeight);
    const debitIndex = cols.findIndex((c) => c.label.startsWith('Debit'));

    const tableHeader = (top: number) => drawRow(top, cols.map((c, i) => ({ w: widths[i], s: c.label, bold: true, fill: true, align: c.align })));
    const ensureRoom = (cells: Cell[]) => {
      const h = Math.max(17, ...cells.map(height));
      if (y + h <= bottom) return;
      doc.addPage();
      y = M;
      doc.fillColor(INK).font('B').fontSize(10).text(`${companyName} · ${L('Voucher Number', '凭证编号')}: ${v.ref} (continued)`, M, y, { width: W });
      y += 20;
      y = tableHeader(y);
    };

    y = tableHeader(y);
    for (const e of v.entries) {
      const cells: Cell[] = cols.map((c, i) => ({ w: widths[i], s: c.value(e), align: c.align }));
      ensureRoom(cells);
      y = drawRow(y, cells);
    }
    const before = widths.slice(0, debitIndex).reduce((s, w) => s + w, 0);
    const after = widths.slice(debitIndex + 2).reduce((s, w) => s + w, 0);
    const totalCells: Cell[] = [
      { w: before, s: L('Total', '合计'), bold: true, fill: true, align: 'right' },
      { w: widths[debitIndex], s: amountText(v.totalDebit), bold: true, fill: true, align: 'right' },
      { w: widths[debitIndex + 1], s: amountText(v.totalCredit), bold: true, fill: true, align: 'right' },
      ...(after > 0 ? [{ w: after, s: '', fill: true }] : []),
    ];
    ensureRoom(totalCells);
    y = drawRow(y, totalCells, 20);
    if (v.difference !== 0) {
      doc.font('B').fontSize(8.5).fillColor('#b91c1c').text(`Not balanced: difference ${amountText(v.difference)} ${v.currency}`, M, y + 5, { width: W });
    }

    const range = doc.bufferedPageRange();
    pages = range.count;
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const keep = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.font('R').fontSize(7.5).fillColor(MUTED).text(
        range.count > 1 ? `${companyName} · Page ${i + 1} of ${range.count}` : companyName,
        M, doc.page.height - M + 6, { width: W, align: 'center', lineBreak: false },
      );
      doc.page.margins.bottom = keep;
    }
    doc.end();
  });
}
