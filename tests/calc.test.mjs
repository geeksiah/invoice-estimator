// Checks the engine against the company's own workbook and supplier estimate.
import test from 'node:test'
import assert from 'node:assert/strict'
import { calcRoofing, calcSupplierBill, calcWood, parseCuttingList, cuttingTotals, timberFromLayout, charge, ceil2 } from '../src/lib/calc.js'

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`)
const L = (pairs, key = 'p') => pairs.map(([length, q]) => ({ length, counts: { [key]: q } }))
const pc = (v) => ({ mode: 'percent', value: v })
const am = (v) => ({ mode: 'amount', value: v })

test('SHEET CALCULATION tab 1 (labour 6%, income 7%, transport as an item)', () => {
  const r = calcRoofing({
    lengths: L([[7.6, 36], [6.8, 23], [7.3, 12], [7.4, 4], [6.3, 4], [4.6, 16], [7.8, 4], [6.7, 8], [5.4, 8], [4.7, 13], [5, 8], [1.5, 22], [6.1, 27], [6.6, 3]]), profileKey: 'p',
    sheetRate: 48,
    items: [[12, 220], [10, 220], [2, 140], [3, 140], [6, 25], [2, 80], [3, 80], [60, 2.5], [30, 2], [1, 500]].map(([qty, price]) => ({ qty, price })),
    charges: { workmanship: pc(6), income: pc(7) },
  })
  near(r.sheetsAmount, 52444.8)
  near(r.materials, 59244.8)
  near(r.workmanship, 3554.688)
  near(r.income, 4395.96416)
  near(r.materials + r.workmanship + r.income, 67195.45216)
})

test('SHEET CALCULATION tab 2 (labour 15%, income 16%)', () => {
  const r = calcRoofing({
    lengths: L([[1.8, 15], [3.4, 57], [3.1, 14], [3.3, 11], [5.8, 3], [8.1, 10], [5.9, 3], [3.9, 4], [4.9, 3], [6.3, 4], [7.5, 4], [8.3, 51], [8.2, 25], [6, 14], [0.6, 150]]), profileKey: 'p',
    sheetRate: 14.5,
    items: [[13, 180], [11, 180], [2, 160], [4, 160], [10, 40], [1, 150], [2, 100], [65, 3.5], [26, 3], [1, 1200]].map(([qty, price]) => ({ qty, price })),
    charges: { workmanship: pc(15), income: pc(16) },
  })
  near(r.materials, 26449.3)
  near(r.materials + r.workmanship + r.income, 35283.3662)
})

test('DBS estimate 02QT022334', () => {
  const lengths = L([[3.9, 9], [5.7, 3], [7.4, 5], [8.7, 21], [4.7, 9], [5.2, 15], [3.6, 14], [4.3, 15], [5.4, 11], [7.2, 3], [8.4, 12], [5.8, 14], [4.5, 2], [3, 5], [2.2, 9], [1, 12], [3.7, 3], [2.6, 11], [2.3, 3]])
  const t = cuttingTotals(lengths, 'p')
  assert.equal(t.sheets, 176); near(t.metres, 872.5); near(t.lengthSum, 89.6)
  const b = calcSupplierBill({ lengths, profileKey: 'p', costRate: 31068.15 / 872.5,
    accessories: [{ qty: 3, lengthM: 6, costRate: 547.59 / 18 }, { qty: 12, lengthM: 6, costRate: 3297.64 / 72 }, { qty: 12, lengthM: 6, costRate: 2190.37 / 72 }, { qty: 12, lengthM: 6, costRate: 2190.37 / 72 }],
    tax: { discountPct: 10, levies: [{ name: 'NHIL', pct: 2.5 }, { name: 'GETFund', pct: 2.5 }], vatPct: 15 } })
  near(b.gross, 39294.12); near(b.taxable, 35364.71); near(b.net, 42437.65)
})

test('DBS TABLE tab (COVID levy, VAT on levies, discount after tax)', () => {
  const b = calcSupplierBill({ lengths: L([[2.5, 16], [2.6, 5], [2.3, 2], [4.4, 3], [3.5, 3], [3.8, 3], [5.1, 10], [3.9, 3], [5, 6], [5.5, 159], [6, 10]]), profileKey: 'p', costRate: 24.26,
    accessories: [{ qty: 14, lengthM: 6, costRate: 13.49 }, { qty: 9, lengthM: 6, costRate: 16.62 }, { qty: 2, lengthM: 6, costRate: 14.99 }, { qty: 2, lengthM: 6, costRate: 13.49 }],
    tax: { discountPct: 20, discountTiming: 'afterTax', levies: [{ pct: 2.5 }, { pct: 2.5 }, { pct: 1 }], vatPct: 15, vatOnLevies: true } })
  near(b.gross, 29541.174); near(b.net, 28808.5528848)
})

test('WOOD CALCULATION tab', () => {
  const w = calcWood({ lines: [[277, 150], [19, 230], [18, 100], [8, 100], [4, 250], [1, 120], [15, 38], [1, 110]].map(([qty, price]) => ({ qty, price })),
    charges: { workmanship: pc(25), incise: am(1450), transport: am(8100), income: pc(15) } })
  near(w.materials, 50320); near(w.workmanship, 12580); near(w.income, 10867.5)
  near(w.materials + w.workmanship + w.incise + w.transport + w.income, 83317.5)
  near(w.invoice.total, 83317.5, 277 * 0.01)
  for (const l of w.invoice.lines) near(l.qty * l.price, l.amount, 0.0001)
})

test('WOOD INVOICE tab (timber from layout)', () => {
  const t = timberFromLayout(241)
  near(t.twoBySix, 25.3684); near(t.twoByFour, 167.9697); near(t.twoByTwo, 257); near(t.facial, 19.2143); near(t.toBill, 279.0048)
})

test('cutting list with two profiles, written like the notebook', () => {
  const { rows, skipped } = parseCuttingList('7.4m - 3 - 3\n12.8 - 13 - 11\nkls - 8', ['selflock', 'msl'])
  assert.equal(rows.length, 2); assert.deepEqual(skipped, ['kls - 8'])
  assert.deepEqual(rows[1].counts, { selflock: 13, msl: 11 })
})

test('invoice row multiplies out exactly and never undercharges', () => {
  const r = calcRoofing({ lengths: L([[7.4, 3], [12.8, 11], [8.6, 3], [7.9, 6], [12.4, 18], [8.1, 18]]), profileKey: 'p', sheetRate: 48,
    items: [{ qty: 8, price: 182.25 }, { qty: 1, price: 100 }, { qty: 3, price: 30 }, { qty: 1, price: 120 }],
    charges: { workmanship: am(1200), transport: am(900), income: pc(12), discountRoom: am(3000) } })
  near(r.income, 3950.112)
  assert.equal(r.invoice.sheetRate, 610.17)
  near(r.invoice.sheetLine, 36000.03)
  near(r.invoice.total, 39868.03)
  assert.ok(r.invoice.sheetLine >= r.sheetsAmount + r.income + r.discountRoom)
  near(charge(pc(10), 200), 20); assert.equal(ceil2(1.231), 1.24); assert.equal(ceil2(1.23), 1.23)
})
