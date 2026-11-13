/**
 * Currencies Vouchify understands: ISO code, name used in "amount in words", and the words, symbols and
 * Chinese / French names people type in Excel. Any other 3-letter code is still accepted as-is.
 */
export interface Currency {
  code: string;
  name: string;
  major: string;
  minor: string;
  /** Number of decimals usually shown (0 for JPY, KRW …) */
  decimals?: number;
}

export const CURRENCIES: Currency[] = [
  { code: 'RWF', name: 'Rwandan Franc', major: 'Rwandan Francs', minor: 'cents' },
  { code: 'USD', name: 'US Dollar', major: 'US Dollars', minor: 'cents' },
  { code: 'EUR', name: 'Euro', major: 'Euros', minor: 'cents' },
  { code: 'GBP', name: 'British Pound', major: 'Pounds Sterling', minor: 'pence' },
  { code: 'CNY', name: 'Chinese Yuan', major: 'Chinese Yuan', minor: 'fen' },
  { code: 'KES', name: 'Kenyan Shilling', major: 'Kenyan Shillings', minor: 'cents' },
  { code: 'UGX', name: 'Ugandan Shilling', major: 'Ugandan Shillings', minor: 'cents', decimals: 0 },
  { code: 'TZS', name: 'Tanzanian Shilling', major: 'Tanzanian Shillings', minor: 'cents' },
  { code: 'BIF', name: 'Burundian Franc', major: 'Burundian Francs', minor: 'centimes', decimals: 0 },
  { code: 'CDF', name: 'Congolese Franc', major: 'Congolese Francs', minor: 'centimes' },
  { code: 'SSP', name: 'South Sudanese Pound', major: 'South Sudanese Pounds', minor: 'piasters' },
  { code: 'ETB', name: 'Ethiopian Birr', major: 'Ethiopian Birr', minor: 'santim' },
  { code: 'SOS', name: 'Somali Shilling', major: 'Somali Shillings', minor: 'cents' },
  { code: 'DJF', name: 'Djiboutian Franc', major: 'Djiboutian Francs', minor: 'centimes', decimals: 0 },
  { code: 'ZAR', name: 'South African Rand', major: 'South African Rand', minor: 'cents' },
  { code: 'NGN', name: 'Nigerian Naira', major: 'Nigerian Naira', minor: 'kobo' },
  { code: 'GHS', name: 'Ghanaian Cedi', major: 'Ghanaian Cedis', minor: 'pesewas' },
  { code: 'XOF', name: 'West African CFA Franc', major: 'CFA Francs (BCEAO)', minor: 'centimes', decimals: 0 },
  { code: 'XAF', name: 'Central African CFA Franc', major: 'CFA Francs (BEAC)', minor: 'centimes', decimals: 0 },
  { code: 'MAD', name: 'Moroccan Dirham', major: 'Moroccan Dirhams', minor: 'centimes' },
  { code: 'EGP', name: 'Egyptian Pound', major: 'Egyptian Pounds', minor: 'piasters' },
  { code: 'ZMW', name: 'Zambian Kwacha', major: 'Zambian Kwacha', minor: 'ngwee' },
  { code: 'MWK', name: 'Malawian Kwacha', major: 'Malawian Kwacha', minor: 'tambala' },
  { code: 'MZN', name: 'Mozambican Metical', major: 'Mozambican Meticais', minor: 'centavos' },
  { code: 'AOA', name: 'Angolan Kwanza', major: 'Angolan Kwanzas', minor: 'centimos' },
  { code: 'BWP', name: 'Botswana Pula', major: 'Botswana Pula', minor: 'thebe' },
  { code: 'NAD', name: 'Namibian Dollar', major: 'Namibian Dollars', minor: 'cents' },
  { code: 'MUR', name: 'Mauritian Rupee', major: 'Mauritian Rupees', minor: 'cents' },
  { code: 'SDG', name: 'Sudanese Pound', major: 'Sudanese Pounds', minor: 'piasters' },
  { code: 'AED', name: 'UAE Dirham', major: 'UAE Dirhams', minor: 'fils' },
  { code: 'SAR', name: 'Saudi Riyal', major: 'Saudi Riyals', minor: 'halalas' },
  { code: 'QAR', name: 'Qatari Riyal', major: 'Qatari Riyals', minor: 'dirhams' },
  { code: 'KWD', name: 'Kuwaiti Dinar', major: 'Kuwaiti Dinars', minor: 'fils' },
  { code: 'INR', name: 'Indian Rupee', major: 'Indian Rupees', minor: 'paise' },
  { code: 'PKR', name: 'Pakistani Rupee', major: 'Pakistani Rupees', minor: 'paisa' },
  { code: 'BDT', name: 'Bangladeshi Taka', major: 'Bangladeshi Taka', minor: 'poisha' },
  { code: 'JPY', name: 'Japanese Yen', major: 'Japanese Yen', minor: 'sen', decimals: 0 },
  { code: 'KRW', name: 'South Korean Won', major: 'South Korean Won', minor: 'jeon', decimals: 0 },
  { code: 'HKD', name: 'Hong Kong Dollar', major: 'Hong Kong Dollars', minor: 'cents' },
  { code: 'SGD', name: 'Singapore Dollar', major: 'Singapore Dollars', minor: 'cents' },
  { code: 'MYR', name: 'Malaysian Ringgit', major: 'Malaysian Ringgit', minor: 'sen' },
  { code: 'THB', name: 'Thai Baht', major: 'Thai Baht', minor: 'satang' },
  { code: 'IDR', name: 'Indonesian Rupiah', major: 'Indonesian Rupiah', minor: 'sen', decimals: 0 },
  { code: 'PHP', name: 'Philippine Peso', major: 'Philippine Pesos', minor: 'centavos' },
  { code: 'VND', name: 'Vietnamese Dong', major: 'Vietnamese Dong', minor: 'xu', decimals: 0 },
  { code: 'AUD', name: 'Australian Dollar', major: 'Australian Dollars', minor: 'cents' },
  { code: 'NZD', name: 'New Zealand Dollar', major: 'New Zealand Dollars', minor: 'cents' },
  { code: 'CAD', name: 'Canadian Dollar', major: 'Canadian Dollars', minor: 'cents' },
  { code: 'CHF', name: 'Swiss Franc', major: 'Swiss Francs', minor: 'centimes' },
  { code: 'SEK', name: 'Swedish Krona', major: 'Swedish Kronor', minor: 'ore' },
  { code: 'NOK', name: 'Norwegian Krone', major: 'Norwegian Kroner', minor: 'ore' },
  { code: 'DKK', name: 'Danish Krone', major: 'Danish Kroner', minor: 'ore' },
  { code: 'PLN', name: 'Polish Zloty', major: 'Polish Zloty', minor: 'groszy' },
  { code: 'TRY', name: 'Turkish Lira', major: 'Turkish Lira', minor: 'kurus' },
  { code: 'RUB', name: 'Russian Ruble', major: 'Russian Rubles', minor: 'kopecks' },
  { code: 'BRL', name: 'Brazilian Real', major: 'Brazilian Reais', minor: 'centavos' },
  { code: 'MXN', name: 'Mexican Peso', major: 'Mexican Pesos', minor: 'centavos' },
];

const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));

/** Lower-case word, symbol or local name -> ISO code */
const ALIASES: Record<string, string> = {
  '$': 'USD', 'us$': 'USD', 'usd$': 'USD', 'dollar': 'USD', 'dollars': 'USD', 'us dollar': 'USD', 'us dollars': 'USD', '美元': 'USD', '美金': 'USD',
  '€': 'EUR', 'euro': 'EUR', 'euros': 'EUR', '欧元': 'EUR',
  '£': 'GBP', 'pound': 'GBP', 'pounds': 'GBP', 'sterling': 'GBP', '英镑': 'GBP',
  '¥': 'CNY', '￥': 'CNY', 'rmb': 'CNY', 'yuan': 'CNY', '元': 'CNY', '人民币': 'CNY', '人民币元': 'CNY',
  'frw': 'RWF', 'rwf': 'RWF', 'rf': 'RWF', 'frws': 'RWF', 'rwandan franc': 'RWF', 'rwandan francs': 'RWF', 'franc rwandais': 'RWF',
  'francs rwandais': 'RWF', '卢法郎': 'RWF', '卢旺达法郎': 'RWF',
  'ksh': 'KES', 'kshs': 'KES', '肯尼亚先令': 'KES', 'ush': 'UGX', 'ushs': 'UGX', '乌干达先令': 'UGX', 'tsh': 'TZS', 'tshs': 'TZS', '坦桑尼亚先令': 'TZS',
  'fbu': 'BIF', 'fc': 'CDF', '₦': 'NGN', '₵': 'GHS', '₹': 'INR', 'cfa': 'XOF', 'fcfa': 'XAF', '日元': 'JPY', '港币': 'HKD', '港元': 'HKD',
  'dirham': 'AED', 'rand': 'ZAR', 'birr': 'ETB', 'naira': 'NGN', 'cedi': 'GHS', 'kwacha': 'ZMW', 'rupee': 'INR', 'rupees': 'INR',
};

const SYMBOLS = /US\$|[$€£¥￥₦₵₹]/;

export function currencyInfo(code: string): Currency {
  return BY_CODE.get(code.toUpperCase()) ?? { code: code.toUpperCase(), name: code.toUpperCase(), major: code.toUpperCase(), minor: 'cents' };
}

/** Exact match: "usd", "US$", "Frw", "人民币", "Euro" -> ISO code; null if not a currency. */
export function normalizeCurrency(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const lower = s.toLowerCase().replace(/\s+/g, ' ');
  if (ALIASES[lower]) return ALIASES[lower];
  const up = s.toUpperCase();
  if (BY_CODE.has(up)) return up;
  if (/^[A-Z]{3}$/.test(up)) return up; // any other ISO 4217 code
  return null;
}

/**
 * Finds a currency mentioned inside a longer text, e.g. a heading "Amount (USD)", "Debit EUR", "金额(美元)"
 * or a cell "$1,200" / "1 200 €" / "RWF 50,000". Only known codes count, so ordinary words are not mistaken for one.
 */
export function currencyInText(raw: unknown): string | null {
  const s = String(raw ?? '');
  if (!s.trim()) return null;
  for (const m of s.toUpperCase().matchAll(/(?<![A-Z])([A-Z]{3})(?![A-Z])/g)) if (BY_CODE.has(m[1])) return m[1];
  const sym = s.match(SYMBOLS)?.[0];
  if (sym) return ALIASES[sym.toLowerCase()] ?? null;
  const lower = s.toLowerCase();
  for (const [alias, code] of Object.entries(ALIASES)) {
    if (alias.length < 2) continue;
    const cjk = /[一-鿿]/.test(alias);
    if (cjk ? lower.includes(alias) && alias !== '元' : new RegExp(`(^|[^a-z])${alias.replace(/[$.]/g, '\\$&')}([^a-z]|$)`).test(lower)) return code;
  }
  return null;
}

/** Removes currency codes and symbols around a number: "USD 1,200" -> "1,200", "1 200 €" -> "1 200". */
export function stripCurrency(s: string): string {
  return s
    .replace(/US\$|[$€£¥￥₦₵₹]/g, '')
    .replace(/(?<![A-Za-z])([A-Za-z]{2,4})\.?(?![A-Za-z])/g, (m, w: string) => (BY_CODE.has(w.toUpperCase()) || ALIASES[w.toLowerCase()] ? '' : m))
    .trim();
}
