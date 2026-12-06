/**
 * Sample sheets in the many layouts companies actually use (made-up data).
 * Used by the format tests: every layout here must turn into correct, balanced vouchers.
 */
import * as XLSX from 'xlsx';

export interface Fixture {
  name: string;
  /** One array of rows per sheet */
  sheets: Record<string, unknown[][]>;
  /** What a good result looks like */
  expect: {
    vouchers: number;
    balanced?: boolean;
    totalDebit?: number;
    firstSupplier?: string;
    firstDate?: string;
    /** Lines of the first voucher: [account name (start of it), debit, credit] */
    firstLines?: [string, number | null, number | null][];
    /** The sample is meant to raise a review warning (e.g. a voucher number used twice on one sheet) */
    reviewExpected?: boolean;
  };
}

export const FIXTURES: Fixture[] = [
  {
    name: '1. Bank statement (withdrawals / deposits / balance)',
    sheets: { Statement: [
      ['BANK OF KIGALI - ACCOUNT STATEMENT'], ['Account: 0001234'], [],
      ['Date', 'Description', 'Withdrawals', 'Deposits', 'Balance'],
      ['02/01/2026', 'Fuel - Alpha Fuel Ltd', '150,000', '', '850,000'],
      ['03/01/2026', 'Client payment', '', '500,000', '1,350,000'],
      ['05/01/2026', 'Bank charges', '2,500', '', '1,347,500'],
    ] },
    // money out: the description is the expense (debit) and the bank side is the payment (credit)
    expect: { vouchers: 3, balanced: true, firstDate: '2026-01-02', firstLines: [['Fuel - Alpha Fuel Ltd', 150000, null], ['Payment', null, 150000]] },
  },
  {
    name: '2. Payment list (one amount column)',
    sheets: { Payments: [
      ['No', 'Date', 'Payee', 'Description', 'Amount (RWF)'],
      [1, '2026-01-09', 'Alpha Fuel Ltd', 'Fuel', 101136],
      [2, '2026-01-09', 'Beta Supplies Ltd', 'Cement', 250000],
    ] },
    expect: { vouchers: 2, balanced: true, firstSupplier: 'Alpha Fuel Ltd', firstLines: [['Alpha Fuel Ltd', 101136, null], ['Payment', null, 101136]] },
  },
  {
    name: '3. Journal with one amount column and a Dr/Cr column',
    sheets: { Journal: [
      ['JV No', 'Date', 'Account', 'Narration', 'Dr/Cr', 'Amount'],
      ['JV-1', '09/01/2026', 'Fuel expense', 'Fuel for trucks', 'Dr', 50000],
      ['JV-1', '09/01/2026', 'Bank', 'Fuel for trucks', 'Cr', 50000],
    ] },
    expect: { vouchers: 1, balanced: true, totalDebit: 50000 },
  },
  {
    name: '4. French journal',
    sheets: { Journal: [
      ['N° pièce', 'Date', 'Compte', 'Libellé', 'Débit', 'Crédit'],
      ['P-12', '09/01/2026', '601', 'Achat carburant', '42 373,50', ''],
      ['P-12', '09/01/2026', '512', 'Banque', '', '42 373,50'],
    ] },
    expect: { vouchers: 1, balanced: true, totalDebit: 42373.5 },
  },
  {
    name: '5. Chinese journal',
    sheets: { 凭证: [
      ['凭证号', '日期', '科目', '摘要', '借方', '贷方'],
      ['记-5', '2026-01-09', '管理费用', '办公用品', 3000, ''],
      ['记-5', '2026-01-09', '银行存款', '办公用品', '', 3000],
    ] },
    expect: { vouchers: 1, balanced: true },
  },
  {
    name: '6. Two-row heading ("Amount" over "Debit | Credit")',
    sheets: { Sheet1: [
      ['Ref', 'Date', 'Account', 'Details', 'Amount', ''],
      ['', '', '', '', 'Debit', 'Credit'],
      ['V1', '09/01/2026', 'Fuel', 'Fuel run', 1000, ''],
      ['V1', '09/01/2026', 'Bank', 'Fuel run', '', 1000],
    ] },
    expect: { vouchers: 1, balanced: true, totalDebit: 1000, firstLines: [['Fuel', 1000, null], ['Bank', null, 1000]] },
  },
  {
    name: '7. Unusual heading names (Txn Date, Narrative, Paid Out, Paid In)',
    sheets: { Sheet1: [
      ['Txn Date', 'Narrative', 'Paid Out', 'Paid In'],
      ['09-Jan-2026', 'Water bill', '12,000', ''],
      ['10-Jan-2026', 'Refund', '', '5,000'],
    ] },
    expect: { vouchers: 2, balanced: true, firstDate: '2026-01-09', firstLines: [['Water bill', 12000, null], ['Payment', null, 12000]] },
  },
  {
    name: '8. Mixed date styles',
    sheets: { Sheet1: [
      ['Voucher', 'Date', 'Account', 'Debit', 'Credit'],
      ['A', '2026/01/09', 'Fuel', 100, ''], ['A', '2026/01/09', 'Bank', '', 100],
      ['B', '9 Jan 2026', 'Fuel', 200, ''], ['B', '9 Jan 2026', 'Bank', '', 200],
      ['C', '09.01.2026', 'Fuel', 300, ''], ['C', '09.01.2026', 'Bank', '', 300],
    ] },
    expect: { vouchers: 3, balanced: true, firstDate: '2026-01-09' },
  },
  {
    name: '8b. Month-name dates on every voucher',
    sheets: { Sheet1: [
      ['Voucher', 'Date', 'Account', 'Debit', 'Credit'],
      ['B', '9 Jan 2026', 'Fuel', 200, ''], ['B', '9 Jan 2026', 'Bank', '', 200],
      ['C', 'Jan 10, 2026', 'Fuel', 300, ''], ['C', 'Jan 10, 2026', 'Bank', '', 300],
    ] },
    expect: { vouchers: 2, balanced: true, firstDate: '2026-01-09' },
  },
  {
    name: '9. Amount styles (RWF 1,234 · (500) negative)',
    sheets: { Sheet1: [
      ['Date', 'Payee', 'Amount'],
      ['09/01/2026', 'Alpha Fuel Ltd', 'RWF 1,234'],
      ['10/01/2026', 'Refund from Beta', '(500)'],
    ] },
    expect: { vouchers: 2, balanced: true },
  },
  {
    name: '10. Debit account / Credit account / Amount (one row = one entry)',
    sheets: { Sheet1: [
      ['Date', 'Ref', 'Debit Account', 'Credit Account', 'Description', 'Amount'],
      ['09/01/2026', 'J1', 'Fuel expense', 'Bank of Kigali', 'Fuel', 50000],
      ['10/01/2026', 'J2', 'Office supplies', 'Cash', 'Paper', 8000],
    ] },
    expect: { vouchers: 2, balanced: true, totalDebit: 50000, firstLines: [['Fuel expense', 50000, null], ['Bank of Kigali', null, 50000]] },
  },
  {
    name: '11. Invoice register (Net / VAT / Total)',
    sheets: { Sheet1: [
      ['Date', 'Supplier', 'Invoice No', 'Description', 'Net Amount', 'VAT', 'Total'],
      ['09/01/2026', 'Alpha Fuel Ltd', 'INV-77', 'Fuel', 100000, 18000, 118000],
      ['10/01/2026', 'Beta Supplies Ltd', 'INV-78', 'Cement', 50000, 9000, 59000],
    ] },
    expect: { vouchers: 2, balanced: true, totalDebit: 118000, firstSupplier: 'Alpha Fuel Ltd', firstLines: [['Alpha Fuel Ltd', 100000, null], ['VAT', 18000, null], ['Payment', null, 118000]] },
  },
  {
    name: '12. Mobile money statement (MoMo)',
    sheets: { Sheet1: [
      ['Transaction Id', 'Date', 'From', 'To', 'Amount', 'Fee', 'Balance'],
      ['TX1001', '2026-01-09 10:22', 'Company', 'KAGABO JONAS', -20000, 100, 480000],
      ['TX1002', '2026-01-09 14:01', 'Client X', 'Company', 75000, 0, 555000],
    ] },
    // money out of the wallet to KAGABO JONAS: expense (debit) paid by mobile money (credit)
    expect: { vouchers: 2, balanced: true, firstSupplier: 'KAGABO JONAS', firstDate: '2026-01-09', firstLines: [['KAGABO JONAS', 20000, null], ['Payment', null, 20000]] },
  },
  {
    name: '13. Expense claims',
    sheets: { Claims: [
      ['Date', 'Employee', 'Category', 'Project', 'Amount'],
      ['09/01/2026', 'J. Mugisha', 'Transport', 'MUVUMBA', 15000],
      ['09/01/2026', 'A. Uwase', 'Meals', 'MUVUMBA', 8000],
    ] },
    expect: { vouchers: 2, balanced: true, firstSupplier: 'J. Mugisha', firstLines: [['Transport', 15000, null], ['Payment', null, 15000]] },
  },
  {
    name: '14. Headings on row 6 with totals and blank rows',
    sheets: { Sheet1: [
      ['DEMO CONSTRUCTION LTD'], ['PAYMENTS - JANUARY 2026 - MUVUMBA PROJECT'], [], ['Prepared by finance'], [],
      ['Ref', 'Date', 'Code', 'Account', 'Supplier', 'Debit', 'Credit'],
      ['32', '09/01/2026', '60103000', 'Fuel oil', 'Alpha Fuel Ltd', 1000, ''],
      [],
      ['32', '09/01/2026', '56010000', 'Bank', '', '', 1000],
      ['Total', '', '', '', '', 1000, 1000],
    ] },
    expect: { vouchers: 1, balanced: true, totalDebit: 1000 },
  },
  {
    name: '15. One sheet per month',
    sheets: {
      January: [['Ref', 'Date', 'Account', 'Debit', 'Credit'], ['1', '09/01/2026', 'Fuel', 100, ''], ['1', '09/01/2026', 'Bank', '', 100]],
      February: [['Ref', 'Date', 'Account', 'Debit', 'Credit'], ['1', '09/02/2026', 'Fuel', 200, ''], ['1', '09/02/2026', 'Bank', '', 200]],
    },
    expect: { vouchers: 2, balanced: true },
  },
  {
    name: '16. Headings in capitals with extra spaces and typos',
    sheets: { Sheet1: [
      ['  REF VOUCHER ', ' DATE', 'CODE ', 'ACOUNT NAME', 'SUPPLIER NAME', ' DEBIT ', 'CREDIT  '],
      ['7', '09/01/2026', '60103000', 'Fuel oil', 'Alpha Fuel Ltd', '5,000', ''],
      ['7', '09/01/2026', '56010000', 'Bank', 'Alpha Fuel Ltd', '', '5,000'],
    ] },
    expect: { vouchers: 1, balanced: true, totalDebit: 5000 },
  },
  // ---- guards: things that already worked must keep working
  {
    name: '17. Supplier called "TOTAL RWANDA" is real data, not a totals row',
    sheets: { Sheet1: [
      ['Supplier', 'Date', 'Description', 'Amount'],
      ['TOTAL RWANDA', '09/01/2026', 'Diesel', 60000],
      ['Total', '', '', 60000],
    ] },
    expect: { vouchers: 1, balanced: true, firstSupplier: 'TOTAL RWANDA', firstLines: [['TOTAL RWANDA', 60000, null], ['Payment', null, 60000]] },
  },
  {
    name: '18. Amount includes VAT (gross) with a VAT column',
    sheets: { Sheet1: [
      ['Date', 'Supplier', 'Amount (incl. VAT)', 'VAT'],
      ['09/01/2026', 'Alpha Fuel Ltd', 118000, 18000],
    ] },
    expect: { vouchers: 1, balanced: true, firstLines: [['Alpha Fuel Ltd', 100000, null], ['VAT', 18000, null], ['Payment', null, 118000]] },
  },
  {
    name: '19. Standard template: one voucher paying several suppliers',
    sheets: { Sheet1: [
      ['NR', 'DATE', 'REF VOUCHER', 'PROJECT', 'Code', 'Number of code', 'SUPPLIERS', 'DETAILS', 'mode of PYT', 'D', 'C'],
      [1, '09/01/2026', '32', 'MUVUMBA PROJECT', 60103000, 'FUEL OIL', 'Alpha Fuel Ltd', 'FUEL1', 'BK', 1000, ''],
      [1, '09/01/2026', '32', 'MUVUMBA PROJECT', 43520000, 'VAT LOCAL INPUTS', 'Alpha Fuel Ltd', 'FUEL1', 'BK', 180, ''],
      [1, '09/01/2026', '32', 'MUVUMBA PROJECT', 60103000, 'FUEL OIL', 'Beta Petroleum Ltd', 'FUEL2', 'BK', 500, ''],
      [1, '09/01/2026', '32', 'MUVUMBA PROJECT', 54010000, 'Related party', '', '', '', '', 1680],
    ] },
    expect: { vouchers: 1, balanced: true, totalDebit: 1680 },
  },
  {
    name: '20. Standard template: two suppliers share a number but each balances on its own',
    sheets: { Sheet1: [
      ['REF VOUCHER', 'DATE', 'Code', 'Number of code', 'SUPPLIERS', 'D', 'C'],
      ['9', '02/01/2026', 1, 'Fuel', 'A Ltd', 100, ''], ['9', '02/01/2026', 2, 'Bank', 'A Ltd', '', 100],
      ['9', '02/01/2026', 1, 'Fuel', 'B Ltd', 50, ''], ['9', '02/01/2026', 2, 'Bank', 'B Ltd', '', 50],
    ] },
    expect: { vouchers: 2, balanced: true, reviewExpected: true },
  },
];

export function fixtureBuffer(f: Fixture): Buffer {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(f.sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
