// Sample company used for "Try with sample data" and for checking the code
// against the Figma screens. Every figure in Figma comes from this data.
import { DEFAULT_SETTINGS, estimateTotal, round2 } from './model.js'
import { addDays, todayISO } from './util.js'

const A = (v) => ({ mode: 'amount', value: v ? Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '' })
const P = (v) => ({ mode: 'percent', value: v })
const T = todayISO()
const d = (n) => addDays(T, n)

export function demoData() {
  const settings = {
    ...DEFAULT_SETTINGS, setupDone: true, name: 'Northline Roofing', ownerName: 'Ama Mensah', phone: '024 000 0000', email: 'hello@northline.com', address: 'Sowutuom, Accra',
    brandColor: '#17181C', bankName: 'Ecobank', accountNumber: '0000 0000 0000',
    items: DEFAULT_SETTINGS.items.filter((it) => !['st', 'screws'].includes(it.code)).map((it) => ({ ...it, price: { rg: '300', rc: '300', et: '250', st: '250', v: '250', ws: '182.25', nails: '100', silicone: '30', rivets: '120', screws: '1', hangers: '3.5', dropouts: '2' }[it.code] })),
    woodItems: [['2×6', '150'], ['Facial board', '230'], ['4" nails', '100'], ['3" nails', '100'], ['Wood primer', '250'], ['Quarter rod', '38'], ['Turpentine', '120'], ['Dusband', '110']].map(([name, price]) => ({ name, price })),
    roofDefaults: { workmanship: A('1200'), transport: A('900'), income: P('12'), discountRoom: A('') },
    team: [{ name: 'Ama Mensah', email: 'ama@northline.com', role: 'Owner' }, { name: 'Kofi Boateng', email: 'kofi@northline.com', role: 'Staff' }],
  }
  const dbsTax = { discountPct: '10', discountTiming: 'beforeTax', levies: [{ name: 'NHIL', pct: '2.5' }, { name: 'GETFund', pct: '2.5' }], vatPct: '15', vatOnLevies: false }
  const suppliers = [
    { id: 'dbs', name: 'DBS Industries', phone: '0302817211', tax: dbsTax,
      products: [
        { id: 'dbs-msl45', name: 'Colorlink Plus MSL', profileKey: 'msl', thickness: '0.45mm', costRate: '35.61', sellRate: '48.00', warranty: '20 years' },
        { id: 'dbs-msl50', name: 'Colorlink Plus MSL', profileKey: 'msl', thickness: '0.50mm', costRate: '39.20', sellRate: '52.00', warranty: '20 years' },
        { id: 'dbs-sl45', name: 'Self-lock', profileKey: 'selflock', thickness: '0.45mm', costRate: '33.80', sellRate: '46.00', warranty: '15 years' }],
      accessories: [{ code: 'rg', lengthM: '6', costRate: '30.42', sellPrice: '300.00' }, { code: 'rc', lengthM: '6', costRate: '45.80', sellPrice: '300.00' },
        { code: 'et', lengthM: '6', costRate: '30.42', sellPrice: '250.00' }, { code: 'v', lengthM: '6', costRate: '30.42', sellPrice: '250.00' }, { code: 'ws', lengthM: '6', costRate: '18.92', sellPrice: '182.25' }] },
    { id: 'tmk', name: 'TMK', phone: '', tax: { discountPct: '', discountTiming: 'beforeTax', levies: [], vatPct: '', vatOnLevies: false },
      products: [{ id: 'tmk-sl', name: 'Self-lock', profileKey: 'selflock', thickness: '0.45mm', costRate: '28.50', sellRate: '42.00', warranty: '10 years' }],
      accessories: [{ code: 'rg', lengthM: '6.1', costRate: '23.91', sellPrice: '280.00' }, { code: 'rc', lengthM: '6.1', costRate: '23.91', sellPrice: '280.00' }, { code: 'et', lengthM: '6.1', costRate: '21.54', sellPrice: '230.00' }, { code: 'v', lengthM: '6.1', costRate: '23.91', sellPrice: '230.00' }] },
    { id: 'ta', name: 'Tropical Aluminium', phone: '', tax: { discountPct: '5', discountTiming: 'beforeTax', levies: [], vatPct: '15', vatOnLevies: false },
      products: [{ id: 'ta-1', name: 'Aluzinc long span', profileKey: 'msl', thickness: '0.40mm', costRate: '31.00', sellRate: '44.00', warranty: '10 years' }], accessories: [] },
  ]
  const clients = [
    ['c-smart', 'Mr Smart', '0246101074', 'American House', 'Waiting', 'Prefers WhatsApp. Wants installation before Christmas.'],
    ['c-cordelia', 'Cordelia Kwadzo', '0244225070', 'Nsufa', 'Talking', ''], ['c-lp', 'Light Prophetic Centre', '0246130805', 'Kasoa', 'Won', ''],
    ['c-elias', 'Elias Adabah', '0243835371', 'Sege', 'Talking', ''], ['c-beatrice', 'Madam Beatrice', '0208151451', 'Gbawe', 'Won', ''],
    ['c-issah', 'Mr Issah Fuseni', '0544888377', 'Obakrawa', 'Lost', ''], ['c-agudey', 'Mr Agudey', '0249882856', 'Dodowa', 'Won', ''],
    ['c-solomon', 'Mr Solomon', '0245673744', 'Obor Station', 'Talking', ''],
  ].map(([id, name, phone, location, status, notes]) => ({ id, name, phone, location, status, notes, since: d(-20) }))

  const smartLengths = [[7.4, 3, 3], [12.8, 13, 11], [8.6, 3, 3], [7.9, 7, 6], [12.4, 21, 18], [8.1, 21, 18]].map(([length, sl, msl], i) => ({ id: `l${i}`, length, counts: { selflock: sl, msl } }))
  const roof = (id, num, client, date, status, lengths, qty, options, active = 0) => {
    const c = clients.find((x) => x.id === client)
    return { id, kind: 'roof', number: num, date, status, clientId: c.id, clientName: c.name, phone: c.phone, site: c.location, lengths, qty, options, activeOption: active, notes: '' }
  }
  const opt = (id, supplierId, productId, profileKey, label, warranty, sheetRate, charges, prices = {}) => ({ id, supplierId, productId, profileKey, label, warranty, sheetRate, prices, charges, invoiceQty: '', discount: '' })
  const f2 = (v) => (v === '' || v == null ? '' : Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
  const basePrices = Object.fromEntries(settings.items.map((it) => [it.code, f2(it.price)]))
  const ch = (w, t, i, r) => ({ workmanship: w, transport: t, income: i, discountRoom: r })
  const simple = (len, n) => [{ id: 'a', length: len, counts: { msl: n, selflock: n } }]
  const estimates = [
    roof('e-smart', 'EST-1211', 'c-smart', T, 'Sent', smartLengths, { ws: '8', nails: '1', silicone: '3', rivets: '1' }, [
      opt('o1', 'dbs', 'dbs-msl45', 'msl', 'Colorlink Plus MSL 0.45mm', '20 years against fading', '48.00', ch(A('1200'), A('900'), P('12'), A('3000')), basePrices),
      opt('o2', 'tmk', 'tmk-sl', 'selflock', 'Self-lock 0.45mm', '10 years', '42.00', ch(A('1200'), A('900'), P('12'), A('3000')), basePrices)]),
    roof('e-lp', 'EST-1208', 'c-lp', d(-3), 'Won', simple(8.3, 160), { rg: '14', rc: '12', nails: '3' }, [opt('o1', 'dbs', 'dbs-msl45', 'msl', 'Colorlink Plus MSL 0.45mm', '20 years against fading', '48.00', ch(P('6'), A('900'), P('12'), A('')), basePrices)]),
    roof('e-elias', 'EST-1206', 'c-elias', d(-5), 'Waiting', simple(6.5, 120), { rg: '10', rc: '8' }, [opt('o1', 'dbs', 'dbs-msl45', 'msl', 'Colorlink Plus MSL 0.45mm', '20 years against fading', '48.00', ch(A('1500'), A('900'), P('10'), A('')), basePrices)]),
    roof('e-beatrice', 'EST-1201', 'c-beatrice', d(-10), 'Won', simple(7.2, 140), { rg: '12', rc: '10', et: '12' }, [opt('o1', 'dbs', 'dbs-msl50', 'msl', 'Colorlink Plus MSL 0.50mm', '20 years against fading', '52.00', ch(P('6'), A('900'), P('12'), A('')), basePrices)]),
    roof('e-agudey', 'EST-1198', 'c-agudey', d(-14), 'Won', simple(5.8, 120), { rg: '8', rc: '6' }, [opt('o1', 'tmk', 'tmk-sl', 'selflock', 'Self-lock 0.45mm', '10 years', '42.00', ch(P('6'), A('900'), P('12'), A('')), basePrices)]),
    roof('e-solomon', 'EST-1204', 'c-solomon', d(-7), 'Sent', simple(6.1, 70), { rg: '6', rc: '5' }, [opt('o1', 'dbs', 'dbs-msl45', 'msl', 'Colorlink Plus MSL 0.45mm', '20 years against fading', '48.00', ch(A('1000'), A('900'), P('12'), A('')), basePrices)]),
    { id: 'e-cordelia', kind: 'wood', number: 'EST-1210', date: d(-1), status: 'Draft', clientId: 'c-cordelia', clientName: 'Cordelia Kwadzo', phone: '0244225070', site: 'Nsufa', layout: '241',
      lines: [['2×6', '279', '150'], ['Facial board', '20', '230'], ['4" nails', '18', '100'], ['3" nails', '8', '100'], ['Wood primer', '4', '250'], ['Quarter rod', '15', '38'], ['Turpentine', '1', '120'], ['Dusband', '1', '110']].map(([name, qty, price], i) => ({ id: `w${i}`, name, qty, price })),
      charges: { workmanship: P('25'), incise: A('1450'), transport: A('8100'), income: P('15') }, discount: '', notes: '' },
    { id: 'e-issah', kind: 'wood', number: 'EST-1203', date: d(-8), status: 'Lost', clientId: 'c-issah', clientName: 'Mr Issah Fuseni', phone: '0544888377', site: 'Obakrawa', layout: '',
      lines: [{ id: 'w0', name: '2×6', qty: '90', price: '150' }, { id: 'w1', name: 'Facial board', qty: '8', price: '230' }], charges: { workmanship: P('25'), incise: A(''), transport: A('900'), income: P('15') }, discount: '', notes: '' },
  ]
  const stages = (n, dates) => settings.stages.map((name, i) => ({ name, done: i < n, date: i < n ? dates[i] : '', due: i === n ? d(1) : '' }))
  const projects = [
    { id: 'p-smart', title: 'Roofing, American House', clientId: 'c-smart', clientName: 'Mr Smart', phone: '0246101074', site: 'American House', estimateId: 'e-smart', total: 0,
      status: 'Active', stages: stages(2, [d(-8), d(-6)]), updates: [{ id: 'u2', date: T, text: 'Sheets loaded. Delivery tomorrow morning.' }, { id: 'u1', date: d(-6), text: 'Materials ordered.' }],
      payments: [], trackToken: 'demo-smart-8fk2q9xkzt1', trackOn: true, notes: '' },
    { id: 'p-lp', title: 'Roofing, Kasoa', clientId: 'c-lp', clientName: 'Light Prophetic Centre', phone: '0246130805', site: 'Kasoa', estimateId: 'e-lp', total: 0, status: 'Active', stages: stages(3, [d(-3), d(-2), d(-1)]), updates: [], payments: [], trackToken: '', trackOn: false, notes: '' },
    { id: 'p-beatrice', title: 'Roofing, Gbawe', clientId: 'c-beatrice', clientName: 'Madam Beatrice', phone: '0208151451', site: 'Gbawe', estimateId: 'e-beatrice', total: 0, status: 'Active', stages: stages(2, [d(-9), d(-6)]), updates: [], payments: [], trackToken: '', trackOn: false, notes: '' },
    { id: 'p-agudey', title: 'Roofing, Dodowa', clientId: 'c-agudey', clientName: 'Mr Agudey', phone: '0249882856', site: 'Dodowa', estimateId: 'e-agudey', total: 0, status: 'Active', stages: stages(1, [d(-12)]), updates: [], payments: [], trackToken: '', trackOn: false, notes: '' },
  ]
  const followups = [
    { id: 'f1', clientId: 'c-smart', clientName: 'Mr Smart', phone: '0246101074', estimateId: 'e-smart', due: T, note: 'Call about deposit', done: false },
    { id: 'f2', clientId: 'c-cordelia', clientName: 'Cordelia Kwadzo', phone: '0244225070', estimateId: 'e-cordelia', due: d(-2), note: 'Send wood estimate', done: false },
    { id: 'f3', clientId: 'c-beatrice', clientName: 'Madam Beatrice', phone: '0208151451', estimateId: 'e-beatrice', due: T, note: 'Confirm delivery', done: false },
  ]
  for (const p of projects) p.total = String(round2(estimateTotal(estimates.find((e) => e.id === p.estimateId), settings)))
  const smart = projects[0]
  smart.payments = [{ id: 'pay1', date: d(-8), amount: String(round2(Number(smart.total) * 0.8)), method: 'MoMo', ref: '', note: 'Deposit' }]
  projects[1].payments = [{ id: 'pay2', date: d(-3), amount: projects[1].total, method: 'Bank', ref: '', note: 'Full payment' }]
  projects[2].payments = [{ id: 'pay3', date: d(-9), amount: String(round2(Number(projects[2].total) * 0.8)), method: 'Cash', ref: '', note: 'Deposit' }]
  return { app: 'roofing-estimator', version: 2, settings: [settings], suppliers, clients, estimates, projects, followups }
}
