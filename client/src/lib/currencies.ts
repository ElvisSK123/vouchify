/** Same list as server/src/lib/currencies.ts: code, name, and the words used in "amount in words". */
export interface Currency {
  code: string
  name: string
  major: string
  minor: string
  decimals?: number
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
]

const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]))

export const currencyInfo = (code: string): Currency =>
  BY_CODE.get(code.toUpperCase()) ?? { code: code.toUpperCase(), name: code.toUpperCase(), major: code.toUpperCase(), minor: 'cents' }
