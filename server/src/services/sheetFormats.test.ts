/**
 * Every sample layout must become correct, balanced vouchers.
 * Run: npm test (in the server folder)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIXTURES, fixtureBuffer, type Fixture } from './sheetFormats.fixtures.js';
import { parseBatchWorkbook } from './batchVouchers.js';

for (const f of FIXTURES) {
  test(f.name, () => {
    const r = parseBatchWorkbook(fixtureBuffer(f), 'sample.xlsx');
    const v = r.vouchers;
    const show = v.map((x) => `#${x.no} ${x.ref} ${x.date ?? x.rawDate} "${x.supplier}" ${x.entries.map((e) => `${e.name}:${e.debit ?? ''}/${e.credit ?? ''}`).join(', ')}`).join('\n');
    assert.equal(v.length, f.expect.vouchers, `voucher count\n${show}`);
    if (f.expect.balanced) {
      for (const x of v) {
        assert.equal(x.difference, 0, `voucher ${x.ref} is not balanced\n${show}`);
        // a clean sample must not be flagged for review either
        if (!f.expect.reviewExpected) assert.equal(x.status, 'Balanced', `voucher ${x.ref} is "${x.status}": ${x.issues.join(' | ')}\n${show}`);
      }
      // A correct file shows the customer no messages at all
      if (!f.expect.reviewExpected) {
        assert.deepEqual(r.rowIssues.map((i) => `row ${i.row}: ${i.problem}`), [], 'rows to check on a correct file');
        assert.deepEqual(r.notes, [], 'notes on a correct file');
      }
    }
    if (f.expect.totalDebit !== undefined) assert.equal(v[0].totalDebit, f.expect.totalDebit, show);
    if (f.expect.firstSupplier !== undefined) assert.equal(v[0].supplier, f.expect.firstSupplier, show);
    if (f.expect.firstDate !== undefined) assert.equal(v[0].date, f.expect.firstDate, show);
    if (f.expect.firstLines) {
      const got = v[0].entries.map((e) => [e.name, e.debit, e.credit]);
      assert.equal(got.length, f.expect.firstLines.length, `line count\n${show}`);
      f.expect.firstLines.forEach(([name, d, c], i) => {
        assert.ok(String(got[i][0]).startsWith(name), `line ${i + 1} name "${got[i][0]}" should start with "${name}"\n${show}`);
        assert.equal(got[i][1], d, `line ${i + 1} debit\n${show}`);
        assert.equal(got[i][2], c, `line ${i + 1} credit\n${show}`);
      });
    }
  });
}

// ---- the choices that replace the old notes
const payments = FIXTURES.find((f) => f.name.startsWith('2.'))!; // 2 rows, same date, 2 suppliers, no voucher number, no account
const statement = FIXTURES.find((f) => f.name.startsWith('1.'))!; // money out and in on 3 dates
const BANK = { code: '56010000', name: 'BANK OF KIGALI' };
const FUEL = { code: '60103000', name: 'FUEL OIL' };

test('choices are offered when the file has no voucher number, no account, and needs balancing lines', () => {
  const r = parseBatchWorkbook(fixtureBuffer(payments), 'p.xlsx');
  assert.equal(r.choices?.grouping?.value, 'auto');
  assert.equal(r.choices?.lineAccount?.value, null);
  assert.equal(r.choices?.paidFrom?.count, 2);
  assert.equal(r.notes.length, 0, `the old notes should be gone: ${r.notes.join(' | ')}`);
});

test('no choices for a file that has voucher numbers and accounts', () => {
  const r = parseBatchWorkbook(fixtureBuffer(FIXTURES.find((f) => f.name.startsWith('4.'))!), 'j.xlsx');
  assert.equal(r.choices, undefined);
});

test('grouping: one voucher per date / per supplier / all in one', () => {
  assert.equal(parseBatchWorkbook(fixtureBuffer(payments), 'p.xlsx', undefined, { grouping: 'date' }).vouchers.length, 1);
  assert.equal(parseBatchWorkbook(fixtureBuffer(payments), 'p.xlsx', undefined, { grouping: 'supplier' }).vouchers.length, 2);
  const all = parseBatchWorkbook(fixtureBuffer(statement), 's.xlsx', undefined, { grouping: 'all' }).vouchers;
  assert.equal(all.length, 1);
  // money out and in together still balance: the bank line takes the difference
  assert.equal(all[0].difference, 0);
  assert.equal(all[0].status, 'Balanced', all[0].issues.join(' | '));
});

test('line account and paid-from account replace "supplier as account" and "Payment"', () => {
  const r = parseBatchWorkbook(fixtureBuffer(payments), 'p.xlsx', undefined, { lineAccount: FUEL, paidFrom: BANK });
  const lines = r.vouchers[0].entries.map((e) => [e.code, e.name, e.debit, e.credit]);
  assert.deepEqual(lines, [['60103000', 'FUEL OIL', 101136, null], ['56010000', 'BANK OF KIGALI', null, 101136]]);
  assert.equal(r.vouchers[0].supplier, 'Alpha Fuel Ltd');
  assert.deepEqual(r.choices?.paidFrom?.value, BANK);
});

test('a file with real problems still shows them', () => {
  const bad: Fixture = {
    name: 'bad', expect: { vouchers: 2 },
    sheets: { Sheet1: [
      ['Ref', 'Date', 'Account', 'Debit', 'Credit'],
      ['A', '', 'Fuel', 100, ''], ['A', '', 'Bank', '', 100], // missing date
      ['B', '09/01/2026', 'Fuel', 100, ''], ['B', '09/01/2026', 'Bank', '', 90], // does not balance
    ] },
  };
  const r = parseBatchWorkbook(fixtureBuffer(bad), 'bad.xlsx');
  assert.ok(r.rowIssues.some((i) => i.problem === 'Missing date'), 'missing date is shown');
  assert.equal(r.vouchers.find((v) => v.ref === 'B')?.status, 'Unbalanced');
});
