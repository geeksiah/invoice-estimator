// Calculation engine.
// The method comes from the "SHEET AND WOOD CALCULATION" workbook:
//   sheets      = each length × its number of sheets × price per metre
//   items       = quantity × price
//   materials   = sheets + items
//   workmanship = a fixed amount, or a % of materials
//   transport   = a fixed amount, or a % of materials
//   income      = a fixed amount, or a % of (materials + workmanship + transport)
//   discount room (optional) = a fixed amount, or a % of materials
// On the customer's invoice, income and discount room sit inside the sheet
// line, and the sheet price is rounded up to the pesewa so quantity × price
// always equals the amount shown.

export const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}
export const round2 = (n) => Math.round((num(n) + Number.EPSILON) * 100) / 100
export const ceil2 = (n) => Math.ceil(round2(num(n) * 100) - 1e-9) / 100
export const money = (n) =>
  round2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const pct = (n) => `${Math.round(num(n) * 10) / 10}%`

/** A charge is { mode: 'amount' | 'percent', value }. */
export function charge(c, base) {
  if (!c) return 0
  return c.mode === 'percent' ? (num(c.value) / 100) * num(base) : num(c.value)
}
/** The "other form" of a charge, for the helper line under each field. */
export function chargeOther(c, base, currency = 'GHS') {
  const v = charge(c, base)
  if (!v) return ''
  if (c.mode === 'percent') return `${currency} ${money(v)}`
  return base > 0 ? `${pct((v / base) * 100)} of materials` : ''
}

// ---------------------------------------------------------------------------
// Cutting list. Lengths are entered once, with a count for each profile:
//   { length: 12.8, counts: { msl: 11, selflock: 13 } }
// ---------------------------------------------------------------------------

/** Reads the way the team writes lists: "7.4 - 3 - 3", "12.8m 11", "8.6 x 3". */
export function parseCuttingList(text, profileKeys = ['msl']) {
  const rows = []
  const skipped = []
  for (const raw of String(text || '').split(/[\n;]+/)) {
    const line = raw.trim()
    if (!line) continue
    const nums = line.match(/\d+(?:\.\d+)?/g)
    const startsWithNumber = /^\s*\d/.test(line)
    if (!startsWithNumber || !nums || nums.length < 2) { skipped.push(line); continue }
    const counts = {}
    profileKeys.forEach((k, i) => { if (nums[i + 1] != null) counts[k] = parseInt(nums[i + 1], 10) })
    rows.push({ length: parseFloat(nums[0]), counts })
  }
  return { rows, skipped }
}

export function cuttingTotals(lengths = [], profileKey) {
  let metres = 0
  let sheets = 0
  let lengthSum = 0
  let used = 0
  for (const r of lengths) {
    const l = num(r.length)
    const q = num(r.counts ? r.counts[profileKey] : r.qty)
    if (!l || !q) continue
    metres += l * q
    sheets += q
    lengthSum += l
    used++
  }
  return { metres: round2(metres), sheets, lengthSum: round2(lengthSum), lengths: used }
}

// ---------------------------------------------------------------------------
// Roofing
// ---------------------------------------------------------------------------
export function calcRoofing(o = {}) {
  const cut = cuttingTotals(o.lengths || [], o.profileKey)
  const rate = num(o.sheetRate)
  const sheetsAmount = cut.metres * rate
  const items = (o.items || [])
    .map((it) => ({ ...it, qty: num(it.qty), price: num(it.price) }))
    .filter((it) => it.qty > 0)
    .map((it) => ({ ...it, amount: it.qty * it.price }))
  const itemsAmount = items.reduce((s, it) => s + it.amount, 0)
  const materials = sheetsAmount + itemsAmount
  const c = o.charges || {}
  const workmanship = charge(c.workmanship, materials)
  const transport = charge(c.transport, materials)
  const income = charge(c.income, materials + workmanship + transport)
  const discountRoom = charge(c.discountRoom, materials)

  const qty = num(o.invoiceQty) > 0 ? num(o.invoiceQty) : cut.sheets
  const target = sheetsAmount + income + discountRoom
  const sheetRate = qty > 0 ? ceil2(target / qty) : 0
  const sheetLine = qty > 0 ? round2(qty * sheetRate) : round2(target)
  const invItems = items.map((it) => ({ ...it, price: round2(it.price), amount: round2(it.qty * round2(it.price)) }))
  const invMaterials = round2(sheetLine + invItems.reduce((s, it) => s + it.amount, 0))
  const wk = round2(workmanship)
  const tr = round2(transport)
  const grand = round2(invMaterials + wk + tr)
  const discount = round2(o.discount)
  return {
    cut, rate, sheetsAmount, items, itemsAmount, materials, workmanship, transport, income, discountRoom,
    invoice: { sheetQty: qty, sheetRate, sheetLine, items: invItems, materials: invMaterials, workmanship: wk, transport: tr, grand, discount, total: round2(grand - discount) },
  }
}

// ---------------------------------------------------------------------------
// What the supplier should charge you: list price, then their discount,
// levies and VAT. tax = { discountPct, discountTiming, levies: [{name,pct}], vatPct, vatOnLevies }
// ---------------------------------------------------------------------------
export function calcSupplierBill({ lengths = [], profileKey, costRate = 0, accessories = [], tax = {} } = {}) {
  const cut = cuttingTotals(lengths, profileKey)
  const sheets = cut.metres * num(costRate)
  const acc = accessories.reduce((s, a) => s + num(a.qty) * num(a.lengthM || 1) * num(a.costRate), 0)
  const gross = sheets + acc
  const d = num(tax.discountPct) / 100
  const before = (tax.discountTiming || 'beforeTax') === 'beforeTax'
  const taxable = gross - (before ? gross * d : 0)
  const levies = (tax.levies || []).map((l) => ({ name: l.name, pct: num(l.pct), amount: (taxable * num(l.pct)) / 100 }))
  const leviesTotal = levies.reduce((s, l) => s + l.amount, 0)
  const vat = ((tax.vatOnLevies ? taxable + leviesTotal : taxable) * num(tax.vatPct)) / 100
  const withTax = taxable + leviesTotal + vat
  const net = withTax - (before ? 0 : withTax * d)
  return { sheets, accessories: acc, gross, discount: gross - taxable + (before ? 0 : withTax * d), taxable, levies, vat, net }
}
/** How much one unit of list price really costs after discount and taxes. */
export const costFactor = (tax) => calcSupplierBill({ lengths: [{ length: 1, counts: { x: 1 } }], profileKey: 'x', costRate: 1, tax }).net

// ---------------------------------------------------------------------------
// Wood (roof carpentry). Workmanship % is of materials; income % is of
// materials + workmanship + incise + transport. Income goes inside the main
// timber line on the invoice.
// ---------------------------------------------------------------------------
export function calcWood(w = {}) {
  const lines = (w.lines || []).map((l) => ({ ...l, qty: num(l.qty), price: num(l.price) })).filter((l) => l.qty > 0)
    .map((l) => ({ ...l, amount: l.qty * l.price }))
  const materials = lines.reduce((s, l) => s + l.amount, 0)
  const c = w.charges || {}
  const workmanship = charge(c.workmanship, materials)
  const incise = charge(c.incise, materials)
  const transport = charge(c.transport, materials)
  const income = charge(c.income, materials + workmanship + incise + transport)
  let inv = lines.map((l) => ({ ...l, price: round2(l.price), amount: round2(l.qty * round2(l.price)) }))
  if (inv.length && income) {
    let bi = 0
    inv.forEach((l, i) => { if (l.amount > inv[bi].amount) bi = i })
    const b = inv[bi]
    const price = ceil2((b.qty * b.price + income) / b.qty)
    inv = inv.map((l, i) => (i === bi ? { ...l, price, amount: round2(l.qty * price) } : l))
  }
  const invMaterials = round2(inv.reduce((s, l) => s + l.amount, 0))
  const wk = round2(workmanship)
  const ic = round2(incise)
  const tr = round2(transport)
  const grand = round2(invMaterials + wk + ic + tr)
  const discount = round2(w.discount)
  return { lines, materials, workmanship, incise, transport, income,
    invoice: { lines: inv, materials: invMaterials, workmanship: wk, incise: ic, transport: tr, grand, discount, total: round2(grand - discount) } }
}

// Timber from the roof's "total layout" (workbook's WOOD INVOICE tab).
export const DEFAULT_TIMBER = { twoBySixDiv: 9.5, twoByFourDiv: 3.3, twoByFourMul: 2.3, twoByTwoAdd: 16, facialDiv: 14, facialAdd: 2 }
export function timberFromLayout(layout, f = DEFAULT_TIMBER) {
  const L = num(layout)
  if (!L) return null
  const twoBySix = L / num(f.twoBySixDiv)
  const twoByFour = (L / num(f.twoByFourDiv)) * num(f.twoByFourMul)
  const twoByTwo = L + num(f.twoByTwoAdd)
  const facial = L / num(f.facialDiv) + num(f.facialAdd)
  return { twoBySix, twoByFour, twoByTwo, facial, toBill: twoBySix + twoByFour + twoByTwo / 3 }
}
