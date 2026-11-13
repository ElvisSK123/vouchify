import { currencyInfo } from './currencies.js';

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function belowThousand(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
  else if (n > 0) parts.push(ONES[n]);
  return parts.join(' ');
}

export function integerToWords(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'zero';
  const groups: string[] = [];
  let i = 0;
  while (n > 0) {
    const chunk = n % 1000;
    if (chunk) groups.unshift(`${belowThousand(chunk)}${SCALES[i] ? ` ${SCALES[i]}` : ''}`);
    n = Math.floor(n / 1000);
    i++;
  }
  return groups.join(' ');
}

/** 967600, "RWF" -> "Nine hundred sixty-seven thousand six hundred Rwandan Francs only"; works for any currency. */
export function amountToWords(amount: number, currency = 'RWF'): string {
  const cur = currencyInfo(currency || 'RWF');
  const whole = Math.floor(Math.abs(amount));
  const cents = cur.decimals === 0 ? 0 : Math.round((Math.abs(amount) - whole) * 100);
  let words = `${integerToWords(whole)} ${cur.major}`;
  if (cents) words += ` and ${integerToWords(cents)} ${cur.minor}`;
  words += ' only';
  return words.charAt(0).toUpperCase() + words.slice(1);
}
