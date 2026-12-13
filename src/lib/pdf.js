// Customer documents made on the device (they work offline): an invoice per
// supplier option (or all options in one file), wood work, and payment
// receipts. Layout follows the Figma "Documents" page point for point
// (A4 = 595 x 842 pt). Colours, logo and wording come from the company's
// own settings.
import { jsPDF } from 'jspdf'
import { calcWood, cuttingTotals, money, num, round2 } from './calc.js'
import { roofResult, paidOf, balanceOf, docOf, docSettings, docTitle } from './model.js'
import { addDays, fmtPhone, loadImage, safeFile } from './util.js'
import regular from '../assets/fonts/Geist-Regular.ttf?inline'
import medium from '../assets/fonts/Geist-Medium.ttf?inline'
import semibold from '../assets/fonts/Geist-SemiBold.ttf?inline'

const C = {
  ink: [23, 24, 28], muted: [106, 111, 120], faint: [154, 159, 168],
  line: [228, 230, 234], subtle: [245, 246, 248], white: [255, 255, 255],
}
const M = 40
const rgb = (hex) => { const n = parseInt(String(hex || '#17181C').replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const initials = (name) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase()
const longDate = (iso) => {
  if (!iso) return ''
  const d = new Date(String(iso).slice(0, 10) + 'T12:00:00')
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function newDoc(format = 'a4') {
  const doc = new jsPDF({ unit: 'pt', format })
  for (const [name, data, style] of [['Geist-Regular.ttf', regular, 'normal'], ['Geist-Medium.ttf', medium, 'medium'], ['Geist-SemiBold.ttf', semibold, 'semibold']]) {
    doc.addFileToVFS(name, String(data).split(',').pop()); doc.addFont(name, 'Geist', style)
  }
  return doc
}

// Text placed by the centre of its line box, as Figma lays it out.
const WEIGHT = { r: 'normal', m: 'medium', s: 'semibold' }
function t(doc, str, x, cy, size, weight = 'r', color = C.ink, opts = {}) {
  doc.setFont('Geist', WEIGHT[weight]).setFontSize(size).setTextColor(...color)
  doc.text(String(str ?? ''), x, cy + size * 0.355, { align: opts.align || 'left', charSpace: opts.charSpace || 0, maxWidth: opts.maxWidth })
}
const width = (doc, str, size, weight = 'r') => { doc.setFont('Geist', WEIGHT[weight]).setFontSize(size); return doc.getTextWidth(String(str ?? '')) }
const wrap = (doc, str, w, size, weight = 'r') => { doc.setFont('Geist', WEIGHT[weight]).setFontSize(size); return doc.splitTextToSize(String(str ?? ''), w) }
const fill = (doc, color) => doc.setFillColor(...color)

async function logoOf(settings) {
  if (!settings.logo) return null
  try { const img = await loadImage(settings.logo); return { src: settings.logo, w: img.width, h: img.height, type: settings.logo.startsWith('data:image/png') ? 'PNG' : 'JPEG' } } catch { return null }
}

// Header: logo (or initials tile) and company name, document type and number.
function header(doc, s, logo, kind, number) {
  const W = doc.internal.pageSize.getWidth(); const brand = rgb(s.brandColor)
  const top = 40; let x = M
  if (logo) { const h = 34; const w = Math.min(120, (logo.w / logo.h) * h); doc.addImage(logo.src, logo.type, M, top, w, h); x = M + w + 10 }
  else { fill(doc, brand); doc.roundedRect(M, top, 34, 34, 8, 8, 'F'); t(doc, initials(s.name), M + 17, top + 17, 11, 's', C.white, { align: 'center' }); x = M + 44 }
  const place = String(s.address || '').split('\n')[0]
  if (place) { t(doc, s.name, x, top + 10.5, 12, 's'); t(doc, place, x, top + 25.5, 8.5, 'r', C.muted) }
  else t(doc, s.name, x, top + 17, 12, 's')
  t(doc, kind, W - M, top + 8.5, 8.5, 'r', C.muted, { align: 'right' })
  t(doc, number, W - M, top + 23.5, 12, 's', C.ink, { align: 'right' })
  return top + 34
}

// Big amount on the left, labelled dates on the right, bottoms aligned.
function hero(doc, y, label, amount, dates) {
  const W = doc.internal.pageSize.getWidth()
  t(doc, label, M, y + 6, 9, 'r', C.muted)
  t(doc, amount, M, y + 33, 30, 's', C.ink, { charSpace: -0.6 })
  let x = W - M
  for (const [l, v] of [...dates].reverse()) {
    const w = Math.max(width(doc, l, 8.5), width(doc, v, 10, 'm'))
    x -= w
    t(doc, l, x, y + 27, 8.5, 'r', C.muted); t(doc, v, x, y + 43, 10, 'm')
    x -= 28
  }
  return y + 50
}

// Two soft cards side by side: title, a strong first line, quieter lines.
function cards(doc, y, list) {
  const W = doc.internal.pageSize.getWidth(); const gap = 12
  const cw = (W - 2 * M - gap * (list.length - 1)) / list.length
  const body = list.map(({ title, lines }) => {
    const [first, ...rest] = lines.filter(Boolean)
    return { title, first: wrap(doc, first || '', cw - 28, 10.5, 's'), rest: rest.flatMap((l) => wrap(doc, l, cw - 28, 9)) }
  })
  const inner = (b) => 12 + 3 + 3 + 3 + b.first.length * 14 + b.rest.length * 16
  const h = 24 + Math.max(...body.map(inner))
  body.forEach((b, i) => {
    const x = M + i * (cw + gap)
    fill(doc, C.subtle); doc.roundedRect(x, y, cw, h, 10, 10, 'F')
    let cy = y + 12
    t(doc, b.title, x + 14, cy + 6, 8.5, 'r', C.muted); cy += 12 + 3 + 3 + 3
    for (const l of b.first) { t(doc, l, x + 14, cy + 7, 10.5, 's'); cy += 14 }
    for (const l of b.rest) { cy += 3; t(doc, l, x + 14, cy + 6.5, 9, 'r', C.muted); cy += 13 }
  })
  return y + h
}

// Item table: quiet header, hairlines, numbers on the right.
const COLS = { qty: 50, price: 80, amount: 90 }
function table(doc, y, rows, draw) { // draw.head() redraws the page header
  const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight()
  const right = W - M; const rAmount = right; const rPrice = right - COLS.amount; const rQty = rPrice - COLS.price
  const itemW = rQty - COLS.qty - M - 8
  const head = (yy) => {
    t(doc, 'Item', M, yy + 13, 8.5, 'r', C.muted)
    t(doc, 'Qty', rQty, yy + 13, 8.5, 'r', C.muted, { align: 'right' })
    t(doc, 'Unit price', rPrice, yy + 13, 8.5, 'r', C.muted, { align: 'right' })
    t(doc, 'Amount', rAmount, yy + 13, 8.5, 'r', C.muted, { align: 'right' })
    doc.setDrawColor(...C.line).setLineWidth(1).line(M, yy + 26.5, right, yy + 26.5)
    return yy + 27
  }
  y = head(y)
  for (const r of rows) {
    const lines = wrap(doc, r[0], itemW, 9.5, 'm'); const h = 18.6 + lines.length * 13
    if (y + h > H - 90) { doc.addPage(); y = head(draw.head() + 36) }
    lines.forEach((l, i) => t(doc, l, M, y + 9 + i * 13 + 6.5, 9.5, 'm'))
    const cy = y + 9 + 6.5
    t(doc, r[1], rQty, cy, 9.5, 'r', C.muted, { align: 'right' })
    t(doc, r[2], rPrice, cy, 9.5, 'r', C.muted, { align: 'right' })
    t(doc, r[3], rAmount, cy, 9.5, 'r', C.ink, { align: 'right' })
    y += h; doc.setDrawColor(...C.line).setLineWidth(0.6).line(M, y - 0.3, right, y - 0.3)
  }
  return y
}

// Totals on the right, payment plan on the left.
function summary(doc, y, { lines, total, cur, brand, plan, bank }) {
  const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight()
  const tw = 220; const tx = W - M - tw
  const totH = lines.length * 23 + 8 + 38
  const planH = plan.length ? 5 + 14 + plan.length * (9 + 25) + (bank ? 9 + 15 : 0) : (bank ? 5 + 14 + 9 + 15 : 0)
  if (y + Math.max(totH, planH) > H - 70) { doc.addPage(); y = M }
  let ty = y
  for (const [l, v] of lines) { t(doc, l, tx, ty + 11.5, 9.5, 'r', C.muted); t(doc, v, W - M, ty + 11.5, 9.5, 'r', C.ink, { align: 'right' }); ty += 23 }
  ty += 8
  fill(doc, brand); doc.roundedRect(tx, ty, tw, 38, 10, 10, 'F')
  t(doc, 'Total', tx + 14, ty + 19, 10, 'm', C.white); t(doc, `${cur} ${money(total)}`, W - M - 14, ty + 19, 13, 's', C.white, { align: 'right' })
  const px = M; const pr = tx - 32
  if (plan.length || bank) {
    let py = y + 5
    t(doc, plan.length ? 'How to pay' : 'Payment', px, py + 7, 10, 's'); py += 14
    for (const [l, sub, v] of plan) {
      py += 9
      fill(doc, brand); doc.circle(px + 3, py + 12.5, 3, 'F')
      t(doc, l, px + 15, py + 6.5, 9.5, 'm'); t(doc, sub, px + 15, py + 19, 8.5, 'r', C.muted)
      t(doc, v, pr, py + 12.5, 9.5, 'm', C.ink, { align: 'right' })
      py += 25
    }
    if (bank) { py += 9 + 3; t(doc, bank, px, py + 6, 8.5, 'r', C.muted, { maxWidth: pr - px }) }
  }
  return Math.max(ty + 38, y + planH)
}

// Terms: two short columns under the totals when they fit, otherwise a
// page of their own with the same header. Footers go on every page at the end.
function bottom(doc, s, startY, head) {
  const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight()
  const list = String(s.terms || '').split('\n').map((x) => x.trim()).filter(Boolean)
  if (!list.length) return
  const colW = (W - 2 * M - 24) / 2
  const half = Math.ceil(list.length / 2)
  const cols = [list.slice(0, half), list.slice(half)].map((c) => c.map((l) => wrap(doc, l, colW, 8.5)))
  const colH = (c) => c.reduce((h, w, i) => h + w.length * 12 + (i ? 3 : 0), 0)
  const termsH = 14 + 12 + 6 + Math.max(colH(cols[0]), colH(cols[1]))
  const top = H - 28 - 11 - 18 - termsH
  if (top >= startY + 16) {
    doc.setDrawColor(...C.line).setLineWidth(0.6).line(M, top + 0.3, W - M, top + 0.3)
    t(doc, 'Terms', M, top + 14 + 6, 9, 's')
    cols.forEach((c, i) => { let y = top + 14 + 12 + 6; const x = M + i * (colW + 24); c.forEach((w, j) => { if (j) y += 3; w.forEach((l) => { t(doc, l, x, y + 6, 8.5, 'r', C.muted); y += 12 }) }) })
    return
  }
  doc.addPage()
  let y = head() + 36
  t(doc, 'Terms', M, y + 14, 22, 's'); y += 28 + 18
  list.forEach((item, i) => {
    const lines = wrap(doc, item, W - 2 * M - 24, 9.5)
    if (y + lines.length * 14 > H - 70) { doc.addPage(); y = head() + 36 }
    t(doc, `${i + 1}`, M, y + 7, 9.5, 'm', C.faint)
    lines.forEach((l, j) => t(doc, l, M + 24, y + 7 + j * 14, 9.5, 'r', C.ink))
    y += lines.length * 14 + 9
  })
}
function footers(doc, s) {
  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight(); const y = H - 28 - 5.5
    t(doc, [s.name, s.phone, s.email].filter(Boolean).join('   '), M, y, 8, 'r', C.faint)
    t(doc, n > 1 ? `Page ${i} of ${n}` : 'Thank you for your business', W - M, y, 8, 'r', C.faint, { align: 'right' })
  }
}

function payPlan(s, total, cur, first, second) {
  const pct = num(s.depositPct)
  const bank = [s.bankName, s.accountNumber].filter(Boolean).join(', ')
  const plan = pct > 0 && pct < 100 ? (() => { const dep = round2(total * pct / 100); return [[`${pct}% deposit`, first, `${cur} ${money(dep)}`], ['Balance', second, `${cur} ${money(total - dep)}`]] })() : []
  return { plan, bank: bank ? `Bank: ${bank}` : '' }
}
const validOf = (est, s) => num(docSettings(s, docOf(est, s)).validDays)
const dateRows = (est, s) => [['Issued', longDate(est.date)], ...(validOf(est, s) ? [['Valid until', longDate(addDays(est.date, validOf(est, s)))]] : [])]

function roofPage(doc, est, opt, s, logo, i, n) {
  const brand = rgb(s.brandColor); const cur = s.currency || 'GHS'
  const r = roofResult(est, opt, s); const inv = r.invoice
  const cut = cuttingTotals(est.lengths, opt.profileKey)
  const draw = { head: () => header(doc, s, logo, docTitle(est, s), est.number || '') }
  let y = header(doc, s, logo, docTitle(est, s), est.number || '') + 36
  y = hero(doc, y, n > 1 ? `Option ${i + 1} of ${n}, amount due` : 'Amount due', `${cur} ${money(inv.total)}`, dateRows(est, s)) + 22
  y = cards(doc, y, [
    { title: 'Billed to', lines: [est.clientName || 'Customer', est.site, fmtPhone(est.phone)] },
    { title: n > 1 ? `Option ${i + 1}, roofing sheet` : 'Roofing sheet', lines: [opt.label || 'Roofing sheets', `${inv.sheetQty} sheets, ${Math.round(cut.metres * 10) / 10} m`, opt.warranty && `Warranty: ${opt.warranty}`] },
  ]) + 24
  y = table(doc, y, [[opt.label || 'Roofing sheets', String(inv.sheetQty), money(inv.sheetRate), money(inv.sheetLine)], ...inv.items.map((it) => [it.name, String(it.qty), money(it.price), money(it.amount)])], draw) + 16
  const lines = [['Materials', money(inv.materials)]]
  if (inv.workmanship) lines.push(['Workmanship', money(inv.workmanship)])
  if (inv.transport) lines.push(['Transport', money(inv.transport)])
  if (inv.discount) lines.push(['Discount', `-${money(inv.discount)}`])
  y = summary(doc, y, { lines, total: inv.total, cur, brand, ...payPlan(s, inv.total, cur, 'Before production', 'Before delivery') })
  bottom(doc, { ...s, terms: docSettings(s, docOf(est, s)).terms }, y, draw.head)
  return inv.total
}

export async function roofPdf(est, options, s) {
  const doc = newDoc(); const logo = await logoOf(s)
  const totals = []
  options.forEach((opt, i) => { if (i) doc.addPage(); totals.push([opt, roofPage(doc, est, opt, s, logo, i, options.length)]) })
  if (options.length > 1) {
    doc.addPage(); const cur = s.currency || 'GHS'
    let y = header(doc, s, logo, docTitle(est, s), est.number || '') + 36
    t(doc, 'Your options', M, y + 14, 22, 's'); y += 28 + 22
    y = cards(doc, y, [{ title: 'Billed to', lines: [est.clientName || 'Customer', est.site, fmtPhone(est.phone)] }, { title: 'Issued', lines: [longDate(est.date), validOf(est, s) ? `Valid until ${longDate(addDays(est.date, validOf(est, s)))}` : ''] }]) + 24
    const W = doc.internal.pageSize.getWidth()
    t(doc, 'Option', M, y + 13, 8.5, 'r', C.muted); t(doc, 'Warranty', 330, y + 13, 8.5, 'r', C.muted); t(doc, 'Total', W - M, y + 13, 8.5, 'r', C.muted, { align: 'right' })
    doc.setDrawColor(...C.line).setLineWidth(1).line(M, y + 25.5, W - M, y + 25.5); y += 26
    totals.forEach(([opt, total], i) => {
      t(doc, `Option ${i + 1}`, M, y + 12, 8.5, 'r', C.muted); t(doc, opt.label || 'Roofing sheets', M, y + 26, 10.5, 's', C.ink, { maxWidth: 280 })
      t(doc, opt.warranty || '', 330, y + 19, 9.5, 'r', C.muted, { maxWidth: 120 })
      t(doc, `${cur} ${money(total)}`, W - M, y + 19, 11, 's', C.ink, { align: 'right' })
      y += 40; doc.setDrawColor(...C.line).setLineWidth(0.6).line(M, y - 0.3, W - M, y - 0.3)
    })
    bottom(doc, { ...s, terms: docSettings(s, docOf(est, s)).terms }, y, () => header(doc, s, logo, docTitle(est, s), est.number || ''))
  }
  footers(doc, s)
  doc.setProperties({ title: `${docTitle(est, s)} ${est.number} ${est.clientName || ''}` })
  return doc
}

export async function woodPdf(est, s) {
  const doc = newDoc(); const logo = await logoOf(s); const brand = rgb(s.brandColor); const cur = s.currency || 'GHS'
  const w = calcWood(est).invoice
  let y = header(doc, s, logo, docTitle(est, s), est.number || '') + 36
  y = hero(doc, y, 'Amount due', `${cur} ${money(w.total)}`, dateRows(est, s)) + 22
  y = cards(doc, y, [
    { title: 'Billed to', lines: [est.clientName || 'Customer', est.site, fmtPhone(est.phone)] },
    { title: 'Work', lines: ['Roof wood work', est.layout ? `Roof layout ${est.layout}` : ''] },
  ]) + 24
  y = table(doc, y, w.lines.map((l) => [l.name, String(l.qty), money(l.price), money(l.amount)]), { head: () => header(doc, s, logo, docTitle(est, s), est.number || '') }) + 16
  const lines = [['Materials', money(w.materials)]]
  if (w.workmanship) lines.push(['Workmanship', money(w.workmanship)])
  if (w.incise) lines.push(['Incise', money(w.incise)])
  if (w.transport) lines.push(['Transport', money(w.transport)])
  if (w.discount) lines.push(['Discount', `-${money(w.discount)}`])
  y = summary(doc, y, { lines, total: w.total, cur, brand, ...payPlan(s, w.total, cur, 'Before work starts', 'When the work is done') })
  bottom(doc, { ...s, terms: docSettings(s, docOf(est, s)).terms }, y, () => header(doc, s, logo, docTitle(est, s), est.number || ''))
  footers(doc, s)
  doc.setProperties({ title: `${docTitle(est, s)} ${est.number} ${est.clientName || ''}` })
  return doc
}

export async function receiptPdf(project, payment, s) {
  const doc = newDoc('a5'); const logo = await logoOf(s); const brand = rgb(s.brandColor); const cur = s.currency || 'GHS'
  const W = doc.internal.pageSize.getWidth()
  let y = header(doc, s, logo, 'Receipt', longDate(payment.date)) + 36
  y = hero(doc, y, 'Amount received', `${cur} ${money(payment.amount)}`, []) + 22
  y = cards(doc, y, [
    { title: 'Received from', lines: [project.clientName || 'Customer', project.title] },
    { title: 'Paid by', lines: [payment.method || 'Cash', payment.ref, longDate(payment.date)] },
  ]) + 20
  const rows = [['Project total', `${cur} ${money(project.total)}`], ['Paid so far', `${cur} ${money(paidOf(project))}`]]
  for (const [l, v] of rows) { t(doc, l, M, y + 11.5, 9.5, 'r', C.muted); t(doc, v, W - M, y + 11.5, 9.5, 'r', C.ink, { align: 'right' }); y += 23 }
  y += 8
  fill(doc, brand); doc.roundedRect(M, y, W - 2 * M, 38, 10, 10, 'F')
  t(doc, 'Balance', M + 14, y + 19, 10, 'm', C.white); t(doc, `${cur} ${money(balanceOf(project))}`, W - M - 14, y + 19, 13, 's', C.white, { align: 'right' })
  footers(doc, s)
  doc.setProperties({ title: `Receipt ${project.clientName || ''} ${payment.date}` })
  return doc
}

export async function deliver(doc, name) {
  const filename = safeFile(name) + '.pdf'
  const blob = doc.output('blob')
  try {
    const file = new File([blob], filename, { type: 'application/pdf' })
    if (navigator.maxTouchPoints > 0 && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return 'shared' }
  } catch (e) { if (e?.name === 'AbortError') return 'cancelled' }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000)
  return 'downloaded'
}
