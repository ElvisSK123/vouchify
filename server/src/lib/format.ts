export const voucherRef = (n: number) => `JV-${String(n).padStart(4, '0')}`;

export const money = (v: unknown) =>
  Number(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const dmy = (d: Date | string | null | undefined) => {
  if (!d) return '';
  const x = new Date(d);
  return `${String(x.getUTCDate()).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')}/${x.getUTCFullYear()}`;
};

export const paymentModeLabels = {
  CHEQUE: { en: 'Cheque' },
  BANK_TRANSFER: { en: 'Bank Transfer' },
  MOBILE_MONEY: { en: 'Mobile Money' },
  CASH: { en: 'Cash' },
} as const;

export const round2 = (n: number) => Math.round(n * 100) / 100;
