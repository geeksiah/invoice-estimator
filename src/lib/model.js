// Record shapes, defaults and the figures every screen shares.
// Nothing here is specific to one company: each company fills in its own
// details during setup and in Settings.
import { calcRoofing, calcSupplierBill, calcWood, charge, DEFAULT_TIMBER, money, num, round2 } from './calc.js'
import { uid, todayISO, addDays } from './util.js'

export const ESTIMATE_STATUSES = ['Draft', 'Sent', 'Waiting', 'Won', 'Lost']
export const CLIENT_STATUSES = ['Talking', 'Waiting', 'Won', 'Lost']
export const OPEN = ['Sent', 'Waiting']
export const METHODS = ['Cash', 'MoMo', 'Bank']

const A = (v) => ({ mode: 'amount', value: v })
const P = (v) => ({ mode: 'percent', value: v })

export const DEFAULT_ITEMS = [
  { code: 'rg', name: 'Rain gutter', group: 'Accessories', unit: '6 m pieces', price: '', fromSupplier: true },
  { code: 'rc', name: 'Ridge cap', group: 'Accessories', unit: '6 m pieces', price: '', fromSupplier: true },
  { code: 'et', name: 'Eave trim', group: 'Accessories', unit: '6 m pieces', price: '', fromSupplier: true },
  { code: 'st', name: 'Side trim', group: 'Accessories', unit: '6 m pieces', price: '', fromSupplier: true },
  { code: 'v', name: 'Valley', group: 'Accessories', unit: '6 m pieces', price: '', fromSupplier: true },
  { code: 'ws', name: 'Wall sheet', group: 'Accessories', unit: 'Pieces', price: '', fromSupplier: true },
  { code: 'nails', name: 'Roofing nails', group: 'Fixings', unit: 'Boxes', price: '' },
  { code: 'silicone', name: 'Silicone', group: 'Fixings', unit: 'Tubes', price: '' },
  { code: 'rivets', name: 'Rivets', group: 'Fixings', unit: 'Boxes', price: '' },
  { code: 'screws', name: 'Screws', group: 'Fixings', unit: 'Pieces', price: '' },
  { code: 'hangers', name: 'Hangers', group: 'Fixings', unit: 'Pieces', price: '', perGutter: 5 },
  { code: 'dropouts', name: 'Drop-outs', group: 'Fixings', unit: 'Pieces', price: '', perGutter: 2 },
]
export const DEFAULT_WOOD_ITEMS = ['2×6', 'Facial board', '4" nails', '3" nails', 'Wood primer', 'Quarter rod', 'Turpentine', 'Dusband'].map((name) => ({ name, price: '' }))

const TERMS = ['80% before production, 20% before delivery.', 'One-year leakage cover on installation.', 'Goods sold are not returnable.', 'Customer checks lengths and quantities.'].join('\n')

// Each document is a Quotation, Invoice or Pro-forma, picked when it is made
// and changeable later. Title, number prefix, validity and terms are per type.
export const DOC_TYPES = [{ value: 'quotation', label: 'Quotation' }, { value: 'invoice', label: 'Invoice' }, { value: 'proforma', label: 'Pro-forma' }]
const DOC_BASE = {
  quotation: { title: 'Quotation', prefix: 'QT', validDays: '14' },
  invoice: { title: 'Invoice', prefix: 'INV', validDays: '' },
  proforma: { title: 'Pro-forma invoice', prefix: 'PF', validDays: '14' },
}
const LEGACY_TYPE = { Invoice: 'invoice', Estimate: 'quotation', Quotation: 'quotation', 'Pro-forma invoice': 'proforma' }
export const defaultDocType = (s) => (DOC_BASE[s.docDefault] ? s.docDefault : LEGACY_TYPE[s.docTitle] || 'quotation')
export const docOf = (e, s) => (DOC_BASE[e?.docType] ? e.docType : defaultDocType(s))
// Settings before per-type documents had one title, validity and terms: they
// still apply to every type until the type is edited.
export function docSettings(s, type) {
  const legacy = { ...(s.validDays != null ? { validDays: s.validDays } : {}), terms: s.terms ?? TERMS }
  return { ...DOC_BASE[type], ...legacy, ...(s.docs?.[type] || {}) }
}
export const docTitle = (e, s) => docSettings(s, docOf(e, s)).title
export const docLabel = (e, s) => DOC_TYPES.find((d) => d.value === docOf(e, s)).label

export const DEFAULT_SETTINGS = {
  id: 'company',
  setupDone: false,
  name: '',
  ownerName: '',
  phone: '',
  email: '',
  address: '',
  logo: '',
  brandColor: '#17181C',
  currency: 'GHS',
  countryCode: '233',
  docDefault: 'quotation',
  docs: {},
  terms: TERMS,
  bankName: '',
  accountNumber: '',
  profiles: [{ key: 'msl', name: 'MSL' }, { key: 'selflock', name: 'Self-lock' }],
  items: DEFAULT_ITEMS,
  woodItems: DEFAULT_WOOD_ITEMS,
  roofDefaults: { workmanship: P('15'), transport: A(''), income: P('10'), discountRoom: A('') },
  woodDefaults: { workmanship: P('25'), incise: A(''), transport: A(''), income: P('15') },
  timber: DEFAULT_TIMBER,
  stages: ['Deposit paid', 'Materials ordered', 'Delivery', 'Installation', 'Handover'],
  depositPct: '80',
  team: [],
  msgEstimate: 'Hello {name}, here is your estimate from {company}: {currency} {amount}.',
  msgFollowup: 'Hello {name}, {company} here. Are you ready to go ahead with your roofing estimate?',
  msgTrack: 'Hello {name}, follow your project here: {link}',
  msgReceipt: 'Hello {name}, we received {currency} {amount}. Thank you. Balance: {currency} {balance}.',
  trackShowsPayments: true,
}

// ----------------------------------------------------------------- blanks --
export const nextNumber = (prefix = 'EST', list = []) => {
  const mine = list.filter((e) => String(e.number || '').startsWith(`${prefix}-`))
  const n = mine.reduce((m, e) => Math.max(m, parseInt(String(e.number).slice(prefix.length + 1).replace(/\D/g, ''), 10) || 0), 1000) + 1
  return `${prefix}-${n}`
}
export const numberFor = (settings, type, list) => nextNumber(docSettings(settings, type).prefix || 'DOC', list)
export const blankOption = (settings, supplier, product) => ({
  id: uid(),
  supplierId: supplier?.id || '',
  productId: product?.id || '',
  profileKey: product?.profileKey || settings.profiles?.[0]?.key || 'msl',
  label: product ? `${product.name}${product.thickness ? ` ${product.thickness}` : ''}` : '',
  warranty: product?.warranty || '',
  sheetRate: product?.sellRate ?? '',
  prices: pricesFor(settings, supplier),
  charges: JSON.parse(JSON.stringify(settings.roofDefaults || DEFAULT_SETTINGS.roofDefaults)),
  invoiceQty: '',
  discount: '',
})
export function pricesFor(settings, supplier) {
  const out = {}
  for (const it of settings.items || []) {
    const sa = supplier?.accessories?.find((a) => a.code === it.code)
    out[it.code] = sa && sa.sellPrice !== '' && sa.sellPrice != null ? sa.sellPrice : it.price ?? ''
  }
  return out
}
export const blankRoof = (settings, list, docType = defaultDocType(settings)) => ({
  id: uid(), kind: 'roof', docType, number: numberFor(settings, docType, list), date: todayISO(), status: 'Draft',
  clientId: '', clientName: '', phone: '', site: '', lengths: [], qty: {}, options: [blankOption(settings)], activeOption: 0, notes: '',
})
export const blankWood = (settings, list, docType = defaultDocType(settings)) => ({
  id: uid(), kind: 'wood', docType, number: numberFor(settings, docType, list), date: todayISO(), status: 'Draft',
  clientId: '', clientName: '', phone: '', site: '', layout: '',
  lines: (settings.woodItems || []).map((w) => ({ id: uid(), name: w.name, qty: '', price: w.price ?? '' })),
  charges: JSON.parse(JSON.stringify(settings.woodDefaults || DEFAULT_SETTINGS.woodDefaults)), discount: '', notes: '',
})
export const blankClient = () => ({ id: uid(), name: '', phone: '', location: '', status: 'Talking', notes: '', since: todayISO() })
export const blankSupplier = () => ({ id: uid(), name: '', phone: '', tax: { discountPct: '', discountTiming: 'beforeTax', levies: [], vatPct: '', vatOnLevies: false }, products: [], accessories: [] })
export const blankProduct = (settings) => ({ id: uid(), name: '', profileKey: settings.profiles?.[0]?.key || 'msl', thickness: '', costRate: '', sellRate: '', warranty: '' })
export function projectFrom(est, settings) {
  return {
    id: uid(), title: `${est.kind === 'wood' ? 'Wood work' : 'Roofing'}, ${est.site || est.clientName || ''}`.replace(/, $/, ''),
    clientId: est.clientId, clientName: est.clientName, phone: est.phone, site: est.site, estimateId: est.id, total: estimateTotal(est, settings),
    status: 'Active', stages: (settings.stages || []).filter(Boolean).map((name) => ({ name, done: false, date: '', due: '' })),
    updates: [], payments: [], trackToken: '', trackOn: false, notes: '',
  }
}

// -------------------------------------------------------------- figures ----
export const activeOption = (est) => est.options?.[Math.min(est.activeOption || 0, (est.options?.length || 1) - 1)] || est.options?.[0]
export function roofInputs(est, opt, settings) {
  return {
    lengths: est.lengths, profileKey: opt.profileKey, sheetRate: opt.sheetRate,
    items: (settings.items || []).map((it) => ({ code: it.code, name: it.name, unit: it.unit, group: it.group, fromSupplier: it.fromSupplier, qty: est.qty?.[it.code] ?? '', price: opt.prices?.[it.code] ?? it.price ?? '' })),
    charges: opt.charges, invoiceQty: opt.invoiceQty, discount: opt.discount,
  }
}
export const roofResult = (est, opt, settings) => calcRoofing(roofInputs(est, opt || activeOption(est), settings))
export function estimateTotal(est, settings) {
  try { return est.kind === 'wood' ? calcWood(est).invoice.total : roofResult(est, activeOption(est), settings).invoice.total } catch { return 0 }
}
export function supplierBill(est, opt, supplier) {
  if (!supplier) return null
  const product = supplier.products?.find((p) => p.id === opt.productId)
  if (!product) return null
  return calcSupplierBill({ lengths: est.lengths, profileKey: opt.profileKey, costRate: product.costRate,
    accessories: (supplier.accessories || []).map((a) => ({ ...a, qty: est.qty?.[a.code] ?? 0 })), tax: supplier.tax || {} })
}
/** What is left once the supplier, workmanship, transport and other items are paid. */
export function margin(est, opt, settings, supplier) {
  const r = roofResult(est, opt, settings)
  const bill = supplierBill(est, opt, supplier)
  const supplierCodes = new Set((supplier?.accessories || []).filter((a) => num(a.costRate) > 0).map((a) => a.code))
  const other = r.items.filter((it) => !supplierCodes.has(it.code)).reduce((s, it) => s + it.amount, 0)
  const labour = r.invoice.workmanship + r.invoice.transport
  const billNet = bill ? bill.net : 0
  return { bill: billNet, labour, other, left: round2(r.invoice.total - billNet - labour - other), known: !!bill }
}
export const paidOf = (p) => round2((p.payments || []).reduce((s, x) => s + num(x.amount), 0))
export const balanceOf = (p) => round2(num(p.total) - paidOf(p))
export const payStatus = (p) => { const paid = paidOf(p); if (!paid) return ''; return paid >= num(p.total) - 0.005 ? 'Paid' : 'Part paid' }

export const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }
export const dueLabel = (due) => { const t = todayISO(); return due < t ? 'Late' : due === t ? 'Today' : '' }
export const shortDate = (iso) => { if (!iso) return ''; const d = new Date(String(iso).slice(0, 10) + 'T12:00:00'); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }
export { money, num, round2, charge, addDays }
