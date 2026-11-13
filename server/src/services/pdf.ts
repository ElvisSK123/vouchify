import fs from 'node:fs';
import PDFDocument from 'pdfkit';
import { env } from '../lib/env.js';
import { dmy, money, paymentModeLabels, voucherRef } from '../lib/format.js';
import { totals, type FullVoucher } from './voucherService.js';

/** Fonts that can render the Chinese half of the bilingual labels. */
const FONT_CANDIDATES: { regular: string; bold: string; family?: string; boldFamily?: string }[] = [
  ...(env.cjkFont ? [{ regular: env.cjkFont, bold: env.cjkFont }] : []),
  { regular: 'C:/Windows/Fonts/msyh.ttc', bold: 'C:/Windows/Fonts/msyhbd.ttc', family: 'MicrosoftYaHei', boldFamily: 'MicrosoftYaHei-Bold' },
  { regular: 'C:/Windows/Fonts/simsun.ttc', bold: 'C:/Windows/Fonts/simsun.ttc', family: 'SimSun', boldFamily: 'SimSun' },
  { regular: '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', bold: '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', family: 'NotoSansCJKsc-Regular', boldFamily: 'NotoSansCJKsc-Bold' },
  { regular: '/System/Library/Fonts/PingFang.ttc', bold: '/System/Library/Fonts/PingFang.ttc', family: 'PingFangSC-Regular', boldFamily: 'PingFangSC-Semibold' },
];

export function setupFonts(doc: PDFKit.PDFDocument) {
  for (const f of FONT_CANDIDATES) {
    if (!fs.existsSync(f.regular) || !fs.existsSync(f.bold)) continue;
    try {
      doc.registerFont('R', f.regular, f.family as string);
      doc.registerFont('B', f.bold, f.boldFamily as string);
      doc.font('R');
      return true;
    } catch {
      /* try next */
    }
  }
  doc.registerFont('R', 'Helvetica');
  doc.registerFont('B', 'Helvetica-Bold');
  return false;
}

const INK = '#111827';
const MUTED = '#6b7280';
const LINE = '#374151';
const FILL = '#f3f4f6';

interface CellOpts {
  bold?: boolean;
  size?: number;
  align?: 'left' | 'center' | 'right';
  fill?: string;
  color?: string;
  border?: boolean;
}

export function renderVoucherPages(doc: PDFKit.PDFDocument, vouchers: FullVoucher[], cjk: boolean, companyName: string) {
  // English only: the Chinese labels are no longer printed
  const L = (en: string) => en;
  const M = 32; // margin
  const W = doc.page.width - M * 2;

  const textH = (s: string, w: number, o: CellOpts) =>
    doc.font(o.bold ? 'B' : 'R').fontSize(o.size ?? 8).heightOfString(s || ' ', { width: w - 8 });

  const cell = (x: number, y: number, w: number, h: number, s: string, o: CellOpts = {}) => {
    if (o.fill) doc.rect(x, y, w, h).fill(o.fill);
    if (o.border !== false) doc.lineWidth(0.6).strokeColor(LINE).rect(x, y, w, h).stroke();
    const th = textH(s, w, o);
    doc
      .fillColor(o.color ?? INK)
      .font(o.bold ? 'B' : 'R')
      .fontSize(o.size ?? 8)
      .text(s ?? '', x + 4, y + Math.max(3, (h - th) / 2), { width: w - 8, align: o.align ?? 'left' });
  };

  /** Draws a row of cells with a shared height that fits the tallest text. */
  const row = (y: number, cols: { w: number; s: string; o?: CellOpts }[], minH = 18) => {
    const h = Math.max(minH, ...cols.map((c) => textH(c.s, c.w, c.o ?? {}) + 8));
    let x = M;
    for (const c of cols) {
      cell(x, y, c.w, h, c.s, c.o);
      x += c.w;
    }
    return y + h;
  };

  vouchers.forEach((v, index) => {
    if (index > 0) doc.addPage();
    const t = totals(v.lines);

    // Watermark for vouchers that are not approved yet
    if (!['APPROVED', 'PAID'].includes(v.status)) {
      doc.save();
      doc.rotate(-35, { origin: [doc.page.width / 2, doc.page.height / 2] });
      doc.font('B').fontSize(90).fillColor('#e5e7eb').opacity(0.7)
        .text(v.status, 0, doc.page.height / 2 - 50, { width: doc.page.width, align: 'center' });
      doc.restore();
      doc.opacity(1);
    }

    let y = M;
    doc.fillColor(INK).font('B').fontSize(16).text(companyName, M, y, { width: W, align: 'center' });
    y += 22;
    doc.font('B').fontSize(11).text(L('Journal Voucher and Payment Application'), M, y, { width: W, align: 'center' });
    y += 22;

    // Header block
    y = row(y, [
      { w: W * 0.28, s: `${L('Date')}: ${dmy(v.date)}`, o: { bold: true } },
      { w: W * 0.42, s: `${L('Project')}: ${v.project.name}`, o: { bold: true } },
      { w: W * 0.3, s: `${L('Voucher Number')}: ${v.number}`, o: { bold: true, align: 'right' } },
    ], 22);

    // Payment mode tick boxes
    y += 8;
    doc.font('B').fontSize(8.5).fillColor(INK).text(`${L('Payment Mode')}:`, M, y);
    doc.font('R').fontSize(7).fillColor(MUTED).text(L('Tick a box where applicable'), M, y + 12);
    const modes = Object.entries(paymentModeLabels) as [keyof typeof paymentModeLabels, { en: string }][];
    const mw = W / modes.length;
    const my = y + 26;
    modes.forEach(([key, lbl], i) => {
      const x = M + i * mw;
      doc.lineWidth(0.8).strokeColor(LINE).rect(x, my, 10, 10).stroke();
      if (v.paymentMode === key) {
        doc.lineWidth(1.6).strokeColor(INK).moveTo(x + 2, my + 5).lineTo(x + 4.5, my + 8).lineTo(x + 9, my + 1).stroke();
      }
      doc.fillColor(INK).font(v.paymentMode === key ? 'B' : 'R').fontSize(8)
        .text(lbl.en, x + 14, my + 0.5, { width: mw - 16, lineBreak: false });
    });
    y = my + 22;

    // Pay to supplier
    const sideW = 78;
    const labelW = (W - sideW) * 0.42;
    const valueW = W - sideW - labelW;
    const supplier: [string, string][] = [
      [L('Company name'), v.companyName ?? ''],
      [L('Bank Account name'), v.bankAccountName ?? ''],
      [L('Bank account number'), v.bankAccountNumber ?? ''],
      [L('Invoice Number'), v.invoiceNumber ?? ''],
      [L('Amount to pay in figures'), `${money(v.amount)} ${v.currency}`],
      [L('Amount to pay in words'), v.amountInWords ?? ''],
      [L('Currency'), v.currency],
      [L('Details on invoice'), v.invoiceDetails ?? ''],
    ];
    const blockTop = y;
    for (const [label, value] of supplier) {
      const h = Math.max(17, textH(value, valueW, {}) + 8, textH(label, labelW, {}) + 8);
      cell(M + sideW, y, labelW, h, label, { fill: FILL });
      cell(M + sideW + labelW, y, valueW, h, value, { bold: label.startsWith('Amount to pay in figures') });
      y += h;
    }
    cell(M, blockTop, sideW, y - blockTop, L('PAY TO SUPPLIER'), { bold: true, align: 'center', fill: FILL });

    // Journal lines
    y += 12;
    const cw = [W * 0.13, W * 0.25, W * 0.32, W * 0.15, W * 0.15];
    y = row(y, [
      { w: cw[0], s: L('Code account'), o: { bold: true, fill: FILL } },
      { w: cw[1], s: L('Code Name'), o: { bold: true, fill: FILL } },
      { w: cw[2], s: L('Narration'), o: { bold: true, fill: FILL } },
      { w: cw[3], s: L('Debit'), o: { bold: true, fill: FILL, align: 'right' } },
      { w: cw[4], s: L('Credit'), o: { bold: true, fill: FILL, align: 'right' } },
    ]);
    for (const l of v.lines) {
      y = row(y, [
        { w: cw[0], s: l.accountCode },
        { w: cw[1], s: l.accountName },
        { w: cw[2], s: l.narration ?? '' },
        { w: cw[3], s: Number(l.debit) ? money(l.debit) : '', o: { align: 'right' } },
        { w: cw[4], s: Number(l.credit) ? money(l.credit) : '', o: { align: 'right' } },
      ]);
    }
    y = row(y, [
      { w: cw[0] + cw[1], s: '', o: { fill: FILL } },
      { w: cw[2], s: L('Total'), o: { bold: true, align: 'right', fill: FILL } },
      { w: cw[3], s: money(t.debit), o: { bold: true, align: 'right', fill: FILL } },
      { w: cw[4], s: money(t.credit), o: { bold: true, align: 'right', fill: FILL } },
    ]);
    if (!t.balanced) {
      doc.font('B').fontSize(7.5).fillColor('#b91c1c').text(`Not balanced: difference ${money(t.difference)}`, M, y + 3);
      y += 12;
    }

    // Signatures
    y += 14;
    if (y > doc.page.height - 200) {
      doc.addPage();
      y = M;
    }
    const sw = W / 4;
    const signers = [
      { title: L('Director of Department'), name: v.directorName, date: '' },
      { title: L('Project Manager'), name: v.projectManagerName, date: '' },
      { title: L('Financial Manager'), name: v.financeManagerName, date: '' },
      { title: L('Payee / Beneficiary receiving the money'), name: v.payeeName, date: dmy(v.receiptDate) },
    ];
    y = row(y, signers.map((s) => ({ w: sw, s: s.title, o: { bold: true, fill: FILL, size: 7.5 } })), 26);
    y = row(y, signers.map((s) => ({ w: sw, s: `${L('Name')}: ${s.name ?? ''}`, o: { size: 7.5 } })), 20);
    y = row(y, signers.map(() => ({ w: sw, s: `${L('Signature')}:`, o: { size: 7.5 } })), 34);
    y = row(y, signers.map((s, i) => ({ w: sw, s: `${i === 3 ? L('Receipt Date') : L('Date')}: ${s.date}`, o: { size: 7.5 } })), 20);

    // Managing director
    y += 14;
    const mdX = M + W / 2 - sw / 2;
    const mdRows = [
      { s: L('Managing Director'), o: { bold: true, fill: FILL, size: 7.5 } as CellOpts, h: 20 },
      { s: `${L('Name')}: ${v.managingDirectorName ?? ''}`, o: { size: 7.5 } as CellOpts, h: 20 },
      { s: `${L('Signature')}:`, o: { size: 7.5 } as CellOpts, h: 30 },
      { s: `${L('Date')}:`, o: { size: 7.5 } as CellOpts, h: 20 },
    ];
    for (const r of mdRows) {
      cell(mdX, y, sw, r.h, r.s, r.o);
      y += r.h;
    }

    // Footer (drawn inside the bottom margin, so lift the margin to stop PDFKit adding a page)
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font('R').fontSize(6.5).fillColor(MUTED).text(
      `${voucherRef(v.number)} · Status: ${v.status} · Prepared by ${v.createdBy.name} · Generated ${new Date().toLocaleString('en-GB')} by Vouchify`,
      M, doc.page.height - M + 8, { width: W, align: 'center', lineBreak: false },
    );
    doc.page.margins.bottom = bottom;
  });
}

export function voucherPdf(vouchers: FullVoucher[], companyName: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 32, info: { Title: vouchers.length === 1 ? voucherRef(vouchers[0].number) : 'Vouchers', Author: companyName } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const cjk = setupFonts(doc);
    renderVoucherPages(doc, vouchers, cjk, companyName);
    doc.end();
  });
}
