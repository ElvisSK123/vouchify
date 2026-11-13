/**
 * Sample data for the landing page demonstrations. It is illustrative only: nothing on the landing page
 * reads or processes real files.
 */

export const NAVY = '#142238'
export const COBALT = '#3267D6'
export const PAPER = '#F8F9F7'

export type Row = { date: string; ref: string; description: string; debit?: number; credit?: number; currency: string }

export const SHEET_FILE = 'March_2026_payments.xlsx'

export const ROWS: Row[] = [
  { date: '02/03/2026', ref: 'PV-101', description: 'Cement, Kigali Hardware', debit: 2_400_000, currency: 'RWF' },
  { date: '02/03/2026', ref: 'PV-101', description: 'Bank of Kigali', credit: 2_400_000, currency: 'RWF' },
  { date: '04/03/2026', ref: 'PV-102', description: 'Site security, March', debit: 850_000, currency: 'RWF' },
  { date: '04/03/2026', ref: 'PV-102', description: 'Petty cash', credit: 850_000, currency: 'RWF' },
  { date: '06/03/2026', ref: 'PV-103', description: 'Diesel for trucks', debit: 1_180_500, currency: 'RWF' },
  { date: '06/03/2026', ref: 'PV-103', description: 'Equity Bank', credit: 1_180_500, currency: 'RWF' },
  { date: '09/03/2026', ref: 'PV-104', description: 'Electricity, REG', debit: 1_250_000, currency: 'RWF' },
  { date: '09/03/2026', ref: 'PV-104', description: 'Bank of Kigali', credit: 1_200_000, currency: 'RWF' },
]

export type VoucherCard = {
  no: number
  ref: string
  date: string
  payee: string
  description: string
  amount: number
  words: string
  debit: number
  credit: number
  review?: boolean
}

export const VOUCHERS: VoucherCard[] = [
  { no: 1, ref: 'PV-101', date: '02/03/2026', payee: 'Kigali Hardware', description: 'Cement for site works', amount: 2_400_000, words: 'Two million four hundred thousand Rwandan Francs only', debit: 2_400_000, credit: 2_400_000 },
  { no: 2, ref: 'PV-102', date: '04/03/2026', payee: 'Guardian Security', description: 'Site security, March', amount: 850_000, words: 'Eight hundred fifty thousand Rwandan Francs only', debit: 850_000, credit: 850_000 },
  { no: 3, ref: 'PV-103', date: '06/03/2026', payee: 'Engen Rwanda', description: 'Diesel for trucks', amount: 1_180_500, words: 'One million one hundred eighty thousand five hundred Rwandan Francs only', debit: 1_180_500, credit: 1_180_500 },
  { no: 4, ref: 'PV-104', date: '09/03/2026', payee: 'Rwanda Energy Group', description: 'Electricity, February', amount: 1_200_000, words: 'One million two hundred thousand Rwandan Francs only', debit: 1_250_000, credit: 1_200_000, review: true },
  { no: 5, ref: 'PV-105', date: '11/03/2026', payee: 'MTN Rwanda', description: 'Site internet, March', amount: 96_000, words: 'Ninety-six thousand Rwandan Francs only', debit: 96_000, credit: 96_000 },
  { no: 6, ref: 'PV-106', date: '12/03/2026', payee: 'Rubis Energy', description: 'Generator fuel', amount: 455_200, words: 'Four hundred fifty-five thousand two hundred Rwandan Francs only', debit: 455_200, credit: 455_200 },
]

export const TOTAL_VOUCHERS = 12

export const amount = (n?: number) => (n === undefined ? '' : n.toLocaleString('en-US'))
