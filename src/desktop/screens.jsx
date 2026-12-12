import React, { useEffect, useMemo, useState } from 'react'
import { useApp, useActions, useDashboard, useDraft, message, links, sendSms } from '../app/common.jsx'
import { SECTIONS, SECTION_VIEWS, useSupplier } from '../app/settings.jsx'
import { Bar, Button, ButtonLink, Chip, ChargeField, Circle, Field, Icon, Line, ListRow, NumField, Segmented, Select, Stat, TextArea, Switch, go, initialsOf, useToast } from '../ui/kit.jsx'
import { CLIENT_STATUSES, balanceOf, blankClient, blankOption, blankProduct, blankSupplier, dueLabel, greeting, margin, money, num, paidOf, payStatus, pricesFor, roofResult, shortDate } from '../lib/model.js'
import { calcWood, cuttingTotals, parseCuttingList, round2, timberFromLayout } from '../lib/calc.js'
import { fileToDataUrl, fmtPhone, todayISO, token, uid } from '../lib/util.js'
import { StageList, PaySheet, trackUrl } from '../mobile/project.jsx'
import { DCard, DHead, Search } from './shell.jsx'

const estMeta = (e) => (e.kind === 'wood' ? 'Wood' : 'Roofing')
const supplierShort = (s) => (s?.name || 'Option').split(' ')[0]
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const Main = ({ children, dash }) => <main className={`d-main ${dash ? 'd-main--dash' : ''}`}>{children}</main>

function EstimateTable({ rows, total, filter, setFilter, title = 'Estimates', fill }) {
  return (
    <DCard style={{ padding: 0, overflow: 'hidden', flex: fill ? 1 : undefined }}>
      <div className="row" style={{ padding: '20px 24px 14px', gap: 8 }}><span className="t-heading grow">{title}</span>
        <Segmented subtle compact fill={false} value={filter} onChange={setFilter} options={['All', 'Sent', 'Draft', 'Won']} /></div>
      <div className="tbl">
        <div className="tbl__head"><span className="grow">Customer</span><span className="w120">Type</span><span className="w110">Date</span><span className="w120">Status</span><span className="w130 right">Amount</span></div>
        {rows.map((e) => (
          <a key={e.id} href={`#/${e.kind === 'wood' ? 'wood' : 'estimate'}/${e.id}`} className="tbl__row">
            <span className="tbl__who"><span className="avatar">{initialsOf(e.clientName)}</span><span className="col" style={{ minWidth: 0 }}><span className="t-body-strong trunc">{e.clientName || 'No customer'}</span><span className="t-small c-secondary trunc">{e.site}</span></span></span>
            <span className="w120 t-body c-secondary">{estMeta(e)}</span><span className="w110 t-body c-secondary">{shortDate(e.date)}</span>
            <span className="w120"><Chip>{e.status}</Chip></span><span className="w130 right t-body-strong">{money(total(e))}</span>
          </a>))}
        {!rows.length && <p className="t-body c-secondary" style={{ padding: 24 }}>No estimates here.</p>}
      </div>
    </DCard>
  )
}
const useFilter = (estimates, q) => { const [f, setF] = useState('All'); const rows = estimates.filter((e) => (f === 'All' || e.status === f) && (!q || `${e.clientName} ${e.site} ${e.number}`.toLowerCase().includes(q.toLowerCase()))); return [rows, f, setF] }

// ------------------------------------------------------------- dashboard --
export function Dashboard() {
  const { settings, estimates, total, projectTotal, cur } = useApp()
  const d = useDashboard()
  const [q, setQ] = useState('')
  const [rows, f, setF] = useFilter(estimates, q)
  const first = (settings.ownerName || '').split(' ')[0]
  return (
    <Main dash>
      <div className="d-header">
        <div className="col"><h1 className="t-title-l">{greeting()}{first ? `, ${first}` : ''}</h1><span className="t-body c-secondary">{(() => { const d = new Date(); return `${d.toLocaleDateString('en-GB', { weekday: 'long' })}, ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` })()}</span></div>
        <Search value={q} onChange={setQ} />
        <Circle icon="bell" size={44} href="#/reminders" label="Reminders" />
      </div>
      <div className="d-grid">
        <Stat label="Pending" value={`${cur} ${money(d.pending)}`} foot={`${d.openCount} estimates`} className="dstat" />
        <Stat label="Won this month" value={`${cur} ${money(d.wonMonth)}`} foot={`${d.wonCount} jobs`} className="dstat" />
        <Stat label="Win rate" value={`${d.winRate}%`} foot="Last 90 days" className="dstat" />
        <Stat label="Reminders today" value={String(d.due.length)} foot={d.late ? `${d.late} late` : 'None late'} className="dstat" />
      </div>
      <div className="row" style={{ gap: 16, alignItems: 'stretch', flex: 1 }}>
        <div className="grow col"><EstimateTable rows={rows.slice(0, 6)} total={total} filter={f} setFilter={setF} fill /></div>
        <div className="col" style={{ width: 360, flex: 'none', gap: 16 }}>
          <DCard style={{ gap: 4 }}>
            <DHead title="Today"><a href="#/reminders" className="t-small-strong c-secondary">See all</a></DHead>
            {d.due.length ? d.due.slice(0, 4).map((x) => <ListRow key={x.id} href={x.estimateId ? `#/estimate/${x.estimateId}` : x.projectId ? `#/project/${x.projectId}` : '#/reminders'} initials={initialsOf(x.clientName)} title={x.note} meta={x.clientName} status={dueLabel(x.due)} />)
              : <p className="t-body c-secondary" style={{ padding: '14px 0' }}>Nothing due today.</p>}
          </DCard>
          <DCard style={{ gap: 18, flex: 1 }}>
            <div className="d-card__head" style={{ paddingBottom: 0 }}><span className="t-heading">Projects</span><span className="t-small c-secondary">{d.active.length} active</span></div>
            {d.active.slice(0, 4).map((p) => { const done = p.stages.filter((s) => s.done).length; const cur = p.stages.find((s) => !s.done); return (
              <a key={p.id} href={`#/project/${p.id}`} className="col" style={{ gap: 8 }}>
                <span className="row"><span className="t-body-strong grow trunc">{p.clientName}</span><span className="t-small c-secondary">{cur?.name || 'Done'}</span></span>
                <span className="bar" style={{ height: 6 }}><span style={{ width: `${(done / (p.stages.length || 1)) * 100}%`, background: 'var(--text-primary)' }} /></span>
              </a>) })}
          </DCard>
        </div>
      </div>
    </Main>
  )
}

export function Estimates() {
  const { estimates, total } = useApp()
  const act = useActions()
  const [q, setQ] = useState('')
  const [rows, f, setF] = useFilter(estimates, q)
  return (
    <Main>
      <div className="d-header"><h1 className="t-title-l">Estimates</h1><Search value={q} onChange={setQ} width={280} /><Button variant="secondary" icon="plus" onClick={() => act.newWood()}>Wood</Button><Button icon="plus" onClick={() => act.newRoof()}>Roofing</Button></div>
      <EstimateTable rows={rows} total={total} filter={f} setFilter={setF} title={`${rows.length} estimates`} />
    </Main>
  )
}

// ------------------------------------------------------- roof estimate ----
const Cell = ({ value, onChange, right, label, className = '', money: isMoney }) => <span className={`cell ${right ? 'cell--r' : ''} ${className}`}><input aria-label={label} inputMode="decimal" value={value ?? ''} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))} onBlur={() => { if (isMoney && String(value ?? '').trim()) onChange(money(num(value))) }} /></span>

function EstimateHeader({ est, update, children }) {
  return (
    <div className="d-header">
      <div className="col" style={{ gap: 4 }}>
        <span className="row t-small c-secondary" style={{ gap: 6 }}><a href="#/estimates">Estimates</a><Icon name="chevronRight" size={14} className="c-tertiary" />{est.number}</span>
        <span className="row" style={{ gap: 10 }}><h1 className="t-title-l trunc">{est.clientName || 'New estimate'}</h1>
          <span style={{ position: 'relative', display: 'inline-flex' }}><Chip>{est.status}</Chip>
            <select aria-label="Status" value={est.status} onChange={(e) => update({ status: e.target.value })} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}>{['Draft', 'Sent', 'Waiting', 'Won', 'Lost'].map((s) => <option key={s}>{s}</option>)}</select></span></span>
      </div>
      {children}
    </div>
  )
}
function CustomerCard({ est, update }) {
  const { clients } = useApp()
  const pick = (name) => { const c = clients.find((x) => x.name.toLowerCase() === name.trim().toLowerCase()); update(c ? { clientName: c.name, clientId: c.id, phone: c.phone || est.phone, site: c.location || est.site } : { clientName: name, clientId: '' }) }
  return (
    <DCard style={{ gap: 16 }}>
      <DHead title="Customer" />
      <div className="d-grid"><div className="field"><label className="field__label" htmlFor="dcust">Name</label><div className="field__box"><input id="dcust" className="field__input" list="dclients" value={est.clientName} onChange={(e) => pick(e.target.value)} /></div><datalist id="dclients">{clients.map((c) => <option key={c.id} value={c.name} />)}</datalist></div>
        <Field label="Phone" value={est.phone} onChange={(v) => update({ phone: v })} /></div>
      <div className="d-grid"><Field label="Site" value={est.site} onChange={(v) => update({ site: v })} /><Field label="Date" type="date" value={est.date} onChange={(v) => update({ date: v })} /></div>
    </DCard>
  )
}

export function RoofEditor({ id }) {
  const { settings, suppliers, projects, cur } = useApp()
  const act = useActions()
  const [est, update, flush] = useDraft('estimates', id)
  const [paste, setPaste] = useState(null)
  const [adding, setAdding] = useState('')
  if (!est) return <Main><p className="t-body c-secondary">This estimate is no longer here.</p></Main>
  const profiles = settings.profiles || []
  const oi = Math.min(est.activeOption || 0, est.options.length - 1)
  const opt = est.options[oi]
  const setOpt = (patch) => update((e) => ({ ...e, options: e.options.map((o, i) => (i === oi ? { ...o, ...patch } : o)) }))
  const r = roofResult(est, opt, settings)
  const supplier = suppliers.find((s) => s.id === opt.supplierId)
  const products = supplier?.products || []
  const m = margin(est, opt, settings, supplier)
  const prof = profiles.find((p) => p.key === opt.profileKey) || profiles[0]
  const totals = Object.fromEntries(profiles.map((p) => [p.key, cuttingTotals(est.lengths, p.key)]))
  const usedItems = settings.items.filter((it) => num(est.qty?.[it.code]) > 0 || est.qty?.[it.code] === '')
  const text = message(settings, 'msgEstimate', { name: est.clientName, amount: money(r.invoice.total) })
  const project = projects.find((p) => p.estimateId === est.id)
  const pickSupplier = (sid) => { const s = suppliers.find((x) => x.id === sid); const p = s?.products?.[0]; setOpt({ supplierId: sid, productId: p?.id || '', profileKey: p?.profileKey || opt.profileKey, label: p ? `${p.name} ${p.thickness}`.trim() : opt.label, warranty: p?.warranty || '', sheetRate: p?.sellRate ?? opt.sheetRate, prices: pricesFor(settings, s) }) }
  const pickProduct = (pid) => { const p = products.find((x) => x.id === pid); if (p) setOpt({ productId: pid, profileKey: p.profileKey, label: `${p.name} ${p.thickness}`.trim(), warranty: p.warranty, sheetRate: p.sellRate }) }
  const setCharge = (k, v) => setOpt({ charges: { ...opt.charges, [k]: v } })
  const setLen = (i, patch) => update((e) => ({ ...e, lengths: e.lengths.map((l, j) => (j === i ? { ...l, ...patch } : l)) }))
  return (
    <Main>
      <EstimateHeader est={est} update={update}>
        <Button variant="secondary" icon="copy" onClick={() => act.newRoof({ ...JSON.parse(JSON.stringify(est)), id: uid(), number: undefined, status: 'Draft' })}>Duplicate</Button>
        <Button variant="secondary" icon="eye" onClick={() => { flush(); act.pdfRoof(est) }}>Preview</Button>
        <Button icon="download" onClick={() => { flush(); act.pdfRoof(est, est.options.length > 1 ? 'all' : 'one') }}>Download PDF</Button>
      </EstimateHeader>
      <div className="row" style={{ gap: 12 }}>
        <Segmented fill={false} value={String(oi)} onChange={(v) => update({ activeOption: Number(v) })} options={est.options.map((o, i) => ({ value: String(i), label: `${supplierShort(suppliers.find((s) => s.id === o.supplierId))}, ${o.label || 'sheets'}` }))} />
        <Button variant="ghost" size="small" icon="plus" onClick={() => update((e) => ({ ...e, options: [...e.options, { ...blankOption(settings), charges: JSON.parse(JSON.stringify(opt.charges)) }], activeOption: e.options.length }))}>Add option</Button>
        {est.options.length > 1 && <Button variant="ghost" size="small" icon="trash" onClick={() => update((e) => ({ ...e, options: e.options.filter((_, i) => i !== oi), activeOption: 0 }))}>Remove option</Button>}
      </div>
      <div className="row" style={{ gap: 20, alignItems: 'flex-start' }}>
        <div className="col grow" style={{ gap: 20 }}>
          <CustomerCard est={est} update={update} />
          <DCard>
            <DHead title="Cutting list"><Button variant="secondary" size="small" onClick={() => setPaste(paste == null ? '' : null)}>Paste list</Button><Button variant="ghost" size="small" icon="plus" onClick={() => go('/settings/products')}>Add profile</Button></DHead>
            {paste != null && <div className="col" style={{ gap: 10, paddingBottom: 14 }}>
              <div className="field__box field__box--area"><textarea className="field__input" rows={4} aria-label="Paste cutting list" placeholder={`7.4 - 3 - 3   (length - ${profiles.map((p) => p.name).join(' - ')})`} value={paste} onChange={(e) => setPaste(e.target.value)} autoFocus /></div>
              <div className="row" style={{ gap: 10 }}><Button size="small" onClick={() => { const { rows } = parseCuttingList(paste, profiles.map((p) => p.key)); update((e) => ({ ...e, lengths: [...e.lengths, ...rows.map((x) => ({ id: uid(), ...x }))] })); setPaste(null) }}>Add lengths</Button><span className="t-caption c-tertiary">Numbers after the length follow the column order below.</span></div></div>}
            <div className="etbl__head"><span className="grow">Length (m)</span>{profiles.map((p) => <span key={p.key} className="w120 right">{p.name}</span>)}<span className="w120 right">{prof?.name} metres</span><span style={{ width: 32 }} /></div>
            {est.lengths.map((l, i) => (
              <div key={l.id || i} className="etbl__row">
                <span className="grow"><input aria-label="Length" inputMode="decimal" value={l.length} onChange={(e) => setLen(i, { length: e.target.value.replace(/[^\d.]/g, '') })} className="t-body-strong" style={{ border: 0, outline: 0, background: 'none', width: '100%', padding: 0 }} /></span>
                {profiles.map((p) => <Cell key={p.key} className="w120" right label={`${p.name} sheets`} value={l.counts?.[p.key] ?? ''} onChange={(v) => setLen(i, { counts: { ...l.counts, [p.key]: v } })} />)}
                <span className="w120 right t-body c-secondary">{round2(num(l.length) * num(l.counts?.[prof?.key]))}</span>
                <button type="button" className="circle" style={{ width: 32, height: 32, background: 'none', color: 'var(--text-tertiary)' }} aria-label="Remove length" onClick={() => update((e) => ({ ...e, lengths: e.lengths.filter((_, j) => j !== i) }))}><Icon name="trash" size={16} /></button>
              </div>))}
            <div className="etbl__foot"><span className="grow">{est.lengths.length} lengths</span>{profiles.map((p) => <span key={p.key} className="w120 right">{totals[p.key].sheets} sheets</span>)}<span className="w120 right">{round2(r.cut.metres)} m</span><span style={{ width: 32 }} /></div>
            <Button variant="ghost" size="small" icon="plus" onClick={() => update((e) => ({ ...e, lengths: [...e.lengths, { id: uid(), length: '', counts: {} }] }))} style={{ marginTop: 6 }}>Add length</Button>
          </DCard>
          <DCard>
            <DHead title="Items">
              <select className="btn btn--ghost btn--small" value={adding} aria-label="Add item" onChange={(e) => { const c = e.target.value; if (c) update((x) => ({ ...x, qty: { ...x.qty, [c]: '1' } })); setAdding('') }}>
                <option value="">+ Add item</option>{settings.items.filter((it) => !num(est.qty?.[it.code])).map((it) => <option key={it.code} value={it.code}>{it.name}</option>)}</select>
            </DHead>
            <div className="etbl__head"><span className="grow">Item</span><span className="w110">Unit</span><span className="w90 right">Qty</span><span className="w110 right">Price</span><span className="w110 right">Amount</span></div>
            {usedItems.map((it) => (
              <div key={it.code} className="etbl__row">
                <span className="grow t-body-strong">{it.name}</span><span className="w110 t-body c-secondary">{it.perGutter ? `${it.perGutter} per gutter` : it.unit}</span>
                <Cell className="w90" right label={`${it.name} quantity`} value={est.qty?.[it.code]} onChange={(v) => update((x) => ({ ...x, qty: { ...x.qty, [it.code]: v } }))} />
                <Cell money className="w110" right label={`${it.name} price`} value={opt.prices?.[it.code] ?? it.price} onChange={(v) => setOpt({ prices: { ...opt.prices, [it.code]: v } })} />
                <span className="w110 right t-body c-secondary">{money(num(est.qty?.[it.code]) * num(opt.prices?.[it.code] ?? it.price))}</span>
              </div>))}
          </DCard>
          <DCard style={{ gap: 20 }}>
            <DHead title="Pricing" />
            <div className="d-grid">
              <Select label="Supplier" value={opt.supplierId} onChange={pickSupplier} options={[{ value: '', label: 'Choose supplier' }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]} />
              <Select label="Sheet type" value={opt.productId} onChange={pickProduct} options={[{ value: '', label: 'Choose sheet' }, ...products.map((p) => ({ value: p.id, label: `${p.name} ${p.thickness}`.trim() }))]} />
              <NumField label="Price per metre" value={opt.sheetRate} onChange={(v) => setOpt({ sheetRate: v })} suffix={cur} />
            </div>
            <div className="d-grid">
              <ChargeField label="Workmanship" currency={cur} value={opt.charges.workmanship} base={r.materials} onChange={(v) => setCharge('workmanship', v)} />
              <ChargeField label="Transport" currency={cur} value={opt.charges.transport} base={r.materials} onChange={(v) => setCharge('transport', v)} showHelp={opt.charges.transport?.mode === 'percent'} />
            </div>
            <div className="d-grid">
              <ChargeField label="Income" currency={cur} value={opt.charges.income} base={r.materials + r.workmanship + r.transport} onChange={(v) => setCharge('income', v)} />
              <ChargeField label="Discount room" currency={cur} value={opt.charges.discountRoom} base={r.materials} onChange={(v) => setCharge('discountRoom', v)} showHelp={opt.charges.discountRoom?.mode === 'percent'} />
            </div>
          </DCard>
        </div>
        <div className="col" style={{ width: 380, flex: 'none', gap: 16, position: 'sticky', top: 28 }}>
          <DCard style={{ gap: 6 }}><span className="t-small c-secondary">Total</span><span className="t-display-l">{cur} {money(r.invoice.total)}</span><span className="t-small c-secondary">{[opt.label, r.invoice.sheetQty ? `${r.invoice.sheetQty} sheets` : ''].filter(Boolean).join(', ')}</span></DCard>
          <DCard>
            <DHead title="Invoice" />
            <Line label={`Sheets  ${r.invoice.sheetQty} × ${money(r.invoice.sheetRate)}`} value={money(r.invoice.sheetLine)} />
            <Line label="Items" value={money(r.invoice.items.reduce((s, it) => s + it.amount, 0))} />
            <Line label="Materials" value={money(r.invoice.materials)} total />
            <Line label="Workmanship" value={money(r.invoice.workmanship)} /><Line label="Transport" value={money(r.invoice.transport)} />
            <Line label="Total" value={money(r.invoice.total)} total />
          </DCard>
          <DCard>
            <DHead title="Your margin"><Chip>Private</Chip></DHead>
            <Line label="Supplier cost" value={m.known ? money(m.bill) : 'Not set'} /><Line label="Labour and transport" value={money(m.labour)} /><Line label="Other items" value={money(m.other)} />
            <Line label="Profit" value={money(m.left)} total valueClass="c-positive" />
          </DCard>
          <div className="col" style={{ gap: 10 }}>
            <ButtonLink href={links(settings, est.phone, text).wa} target="_blank" rel="noreferrer" size="large" icon="chat" block onClick={() => est.status === 'Draft' && update({ status: 'Sent' })}>Send on WhatsApp</ButtonLink>
            <Button variant="secondary" size="large" icon="send" block onClick={() => sendSms(settings, est.phone, text)}>Send by SMS</Button>
            {project ? <ButtonLink href={`#/project/${project.id}`} variant="ghost" icon="hardhat" block>Open project</ButtonLink> : <Button variant="ghost" icon="hardhat" block onClick={() => act.startProject(est)}>Customer accepted: start project</Button>}
          </div>
        </div>
      </div>
    </Main>
  )
}

export function WoodEditor({ id }) {
  const { settings, projects, cur } = useApp()
  const act = useActions()
  const [est, update, flush] = useDraft('estimates', id)
  if (!est) return <Main><p className="t-body c-secondary">This estimate is no longer here.</p></Main>
  const w = calcWood(est); const inv = w.invoice
  const t = timberFromLayout(est.layout, settings.timber)
  const setLine = (i, patch) => update((e) => ({ ...e, lines: e.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }))
  const setCharge = (k, v) => update((e) => ({ ...e, charges: { ...e.charges, [k]: v } }))
  const text = message(settings, 'msgEstimate', { name: est.clientName, amount: money(inv.total) })
  const project = projects.find((p) => p.estimateId === est.id)
  return (
    <Main>
      <EstimateHeader est={est} update={update}>
        <Button variant="secondary" icon="eye" onClick={() => { flush(); act.pdfWood(est) }}>Preview</Button>
        <Button icon="download" onClick={() => { flush(); act.pdfWood(est) }}>Download PDF</Button>
      </EstimateHeader>
      <div className="row" style={{ gap: 20, alignItems: 'flex-start' }}>
        <div className="col grow" style={{ gap: 20 }}>
          <CustomerCard est={est} update={update} />
          <DCard style={{ gap: 16 }}>
            <DHead title="Roof layout" />
            <div className="d-grid" style={{ alignItems: 'flex-end' }}>
              <NumField label="Total layout" value={est.layout} onChange={(v) => update({ layout: v })} />
              <div>{t && <><Line label="2×6 to bill" value={`${Math.ceil(t.toBill - 0.05)} pcs`} /><Line label="Facial board" value={`${Math.ceil(t.facial - 0.05)} pcs`} /></>}</div>
              <Button variant="secondary" disabled={!t} style={{ height: 52 }} onClick={() => update((e) => { const want = { '2×6': Math.ceil(t.toBill - 0.05), 'Facial board': Math.ceil(t.facial - 0.05) }; return { ...e, lines: e.lines.map((l) => (want[l.name] != null ? { ...l, qty: String(want[l.name]) } : l)) } })}>Use these numbers</Button>
            </div>
          </DCard>
          <DCard>
            <DHead title="Materials"><Button variant="ghost" size="small" icon="plus" onClick={() => update((e) => ({ ...e, lines: [...e.lines, { id: uid(), name: '', qty: '', price: '' }] }))}>Add item</Button></DHead>
            <div className="etbl__head"><span className="grow">Item</span><span className="w90 right">Qty</span><span className="w110 right">Price</span><span className="w110 right">Amount</span><span style={{ width: 32 }} /></div>
            {est.lines.map((l, i) => (
              <div key={l.id || i} className="etbl__row">
                <span className="grow"><input aria-label="Item" value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} className="t-body-strong" style={{ border: 0, outline: 0, background: 'none', width: '100%', padding: 0 }} /></span>
                <Cell className="w90" right label="Quantity" value={l.qty} onChange={(v) => setLine(i, { qty: v })} /><Cell money className="w110" right label="Price" value={l.price} onChange={(v) => setLine(i, { price: v })} />
                <span className="w110 right t-body c-secondary">{money(num(l.qty) * num(l.price))}</span>
                <button type="button" className="circle" style={{ width: 32, height: 32, background: 'none', color: 'var(--text-tertiary)' }} aria-label="Remove" onClick={() => update((e) => ({ ...e, lines: e.lines.filter((_, j) => j !== i) }))}><Icon name="trash" size={16} /></button>
              </div>))}
          </DCard>
          <DCard style={{ gap: 20 }}>
            <DHead title="Charges" />
            <div className="d-grid"><ChargeField label="Workmanship" currency={cur} value={est.charges.workmanship} base={w.materials} onChange={(v) => setCharge('workmanship', v)} /><ChargeField label="Incise" currency={cur} value={est.charges.incise} base={w.materials} onChange={(v) => setCharge('incise', v)} showHelp={est.charges.incise?.mode === 'percent'} /></div>
            <div className="d-grid"><ChargeField label="Transport" currency={cur} value={est.charges.transport} base={w.materials} onChange={(v) => setCharge('transport', v)} showHelp={est.charges.transport?.mode === 'percent'} /><ChargeField label="Income" currency={cur} value={est.charges.income} base={w.materials + w.workmanship + w.incise + w.transport} onChange={(v) => setCharge('income', v)} /></div>
          </DCard>
        </div>
        <div className="col" style={{ width: 380, flex: 'none', gap: 16, position: 'sticky', top: 28 }}>
          <DCard style={{ gap: 6 }}><span className="t-small c-secondary">Total</span><span className="t-display-l">{cur} {money(inv.total)}</span><span className="t-small c-secondary">Roof wood work</span></DCard>
          <DCard>
            <DHead title="Invoice" />
            {inv.lines.map((l, i) => <Line key={i} label={`${l.name}  ${l.qty} × ${money(l.price)}`} value={money(l.amount)} />)}
            <Line label="Materials" value={money(inv.materials)} total />
            <Line label="Workmanship" value={money(inv.workmanship)} />{inv.incise > 0 && <Line label="Incise" value={money(inv.incise)} />}<Line label="Transport" value={money(inv.transport)} />
            <Line label="Total" value={money(inv.total)} total />
          </DCard>
          <ButtonLink href={links(settings, est.phone, text).wa} target="_blank" rel="noreferrer" size="large" icon="chat" block>Send on WhatsApp</ButtonLink>
          {project ? <ButtonLink href={`#/project/${project.id}`} variant="ghost" icon="hardhat" block>Open project</ButtonLink> : <Button variant="ghost" icon="hardhat" block onClick={() => act.startProject(est)}>Customer accepted: start project</Button>}
        </div>
      </div>
    </Main>
  )
}

// --------------------------------------------------------------- clients --
function AddClient({ onClose }) {
  const { save } = useApp()
  const [f, setF] = useState({ name: '', phone: '', location: '', status: 'Talking' })
  const [err, setErr] = useState('')
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const submit = (e) => {
    e.preventDefault()
    if (!f.name.trim()) { setErr('Add a name.'); return }
    const c = save('clients', { ...blankClient(), ...f, name: f.name.trim(), phone: f.phone.trim(), location: f.location.trim() })
    onClose(); go(`/client/${c.id}`)
  }
  return (
    <div className="d-dialog">
      <div className="m-sheet-wrap m-sheet-wrap--dim" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <form className="m-sheet" role="dialog" aria-label="Add client" style={{ gap: 20 }} onSubmit={submit} noValidate>
          <span className="t-title-m">Add client</span>
          <Field label="Name" value={f.name} onChange={set('name')} autoFocus />
          <div className="d-grid"><Field label="Phone" value={f.phone} onChange={set('phone')} inputMode="tel" /><Field label="Site" value={f.location} onChange={set('location')} /></div>
          <Select label="Status" value={f.status} onChange={set('status')} options={CLIENT_STATUSES} />
          {err && <p className="t-small c-negative" role="alert">{err}</p>}
          <div className="row" style={{ gap: 10, justifyContent: 'flex-end' }}><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" icon="plus">Add client</Button></div>
        </form>
      </div>
    </div>
  )
}

export function Clients({ id }) {
  const { clients, estimates, followups, settings, suppliers, total, cur, save, remove } = useApp()
  const [editing, setEditing] = useState(false); const [adding, setAdding] = useState(id === 'new')
  const act = useActions(); const toast = useToast()
  const [q, setQ] = useState(''); const [f, setF] = useState('All')
  const rows = clients.filter((c) => (f === 'All' || c.status === f) && (!q || `${c.name} ${c.location} ${c.phone}`.toLowerCase().includes(q.toLowerCase())))
  const sel = clients.find((c) => c.id === id) || rows[0]
  useEffect(() => { if (id === 'new') setAdding(true) }, [id])
  const lastOf = (c) => estimates.find((e) => e.clientId === c.id)
  const count = (s) => clients.filter((c) => c.status === s).length
  const [c, update] = useDraft('clients', sel?.id)
  const mine = sel ? estimates.filter((e) => e.clientId === sel.id) : []
  const next = sel ? followups.find((x) => x.clientId === sel.id && !x.done) : null
  const text = c ? message(settings, 'msgFollowup', { name: c.name }) : ''
  return (
    <Main>
      <div className="d-header"><h1 className="t-title-l">Clients</h1><Search value={q} onChange={setQ} width={280} /><Button icon="plus" onClick={() => setAdding(true)}>Add client</Button></div>
      <div><Segmented fill={false} value={f} onChange={setF} options={[{ value: 'All', label: `All ${clients.length}` }, ...CLIENT_STATUSES.map((s) => ({ value: s, label: `${s} ${count(s)}` }))]} /></div>
      <div className="row" style={{ gap: 20, alignItems: 'stretch', flex: 1 }}>
        <DCard style={{ padding: 0, overflow: 'hidden', flex: 1 }}>
          <div className="tbl">
            <div className="tbl__head" style={{ paddingTop: 12, paddingBottom: 12 }}><span className="grow">Client</span><span className="w140">Phone</span><span className="w110">Status</span><span className="w130 right">Last estimate</span></div>
            {rows.map((x) => (
              <a key={x.id} href={`#/client/${x.id}`} className={`tbl__row ${sel?.id === x.id ? 'tbl__row--on' : ''}`} style={{ paddingTop: 12, paddingBottom: 12 }}>
                <span className="tbl__who"><span className="avatar">{initialsOf(x.name)}</span><span className="col" style={{ minWidth: 0 }}><span className="t-body-strong trunc">{x.name || 'No name'}</span><span className="t-small c-secondary">{x.location}</span></span></span>
                <span className="w140 t-body c-secondary">{fmtPhone(x.phone)}</span><span className="w110"><Chip>{x.status}</Chip></span><span className="w130 right t-body-strong">{lastOf(x) ? money(total(lastOf(x))) : ''}</span>
              </a>))}
          </div>
        </DCard>
        {c && <DCard style={{ width: 380, flex: 'none', gap: 20 }}>
          <div className="row" style={{ gap: 14 }}><span className="avatar" style={{ width: 52, height: 52, font: '500 15px/22px var(--font)' }}>{initialsOf(c.name)}</span>
            <div className="col grow" style={{ minWidth: 0 }}><span className="t-title-m trunc">{c.name || 'No name'}</span><span className="t-small c-secondary">{c.location}</span></div><Chip>{c.status}</Chip></div>
          {c.phone && <div className="row" style={{ gap: 8 }}>
            <ButtonLink href={links(settings, c.phone, text).wa} target="_blank" rel="noreferrer" size="small" icon="chat" className="grow">WhatsApp</ButtonLink>
            <ButtonLink href={links(settings, c.phone, text).tel} size="small" variant="secondary" icon="phone" className="grow">Call</ButtonLink>
            <Button size="small" variant="secondary" icon="send" className="grow" onClick={async () => { try { if ((await sendSms(settings, c.phone, text)) === 'sent') toast('SMS sent') } catch (e) { toast(e.message) } }}>SMS</Button></div>}
          <div><Line label="Phone" value={fmtPhone(c.phone)} /><Line label="Client since" value={new Date(c.since + 'T12:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })} /><Line label="Total quoted" value={`${cur} ${money(mine.reduce((s, e) => s + total(e), 0))}`} /></div>
          <div className="col"><span className="t-small c-secondary">Estimates</span>{mine.flatMap((e) => (e.kind === 'wood' ? [[e, null, 0]] : e.options.map((o, i) => [e, o, i]))).map(([e, o, i]) => <ListRow key={e.id + i} href={`#/${e.kind === 'wood' ? 'wood' : 'estimate'}/${e.id}`} initials={e.kind === 'wood' ? 'W' : 'R'} title={o ? `Roofing, ${supplierShort(suppliers.find((s) => s.id === o.supplierId))}` : 'Wood'} meta={shortDate(e.date)} amount={money(o ? roofResult(e, o, settings).invoice.total : total(e))} status={i === (e.activeOption || 0) ? e.status : 'Option'} />)}</div>
          {next && <div className="col" style={{ gap: 8 }}><span className="t-small c-secondary">Next reminder</span>
            <div className="row" style={{ gap: 10, padding: '12px 14px', borderRadius: 12, background: 'var(--status-warning-bg)', color: 'var(--status-warning)' }}><span className="t-body-strong grow">{next.note}</span><span className="t-small-strong">{dueLabel(next.due) || shortDate(next.due)}</span></div></div>}
          <TextArea label="Notes" value={c.notes} onChange={(v) => update({ notes: v })} rows={3} />
          {editing || !c.name ? <><div className="d-grid"><Field label="Name" value={c.name} onChange={(v) => update({ name: v })} /><Field label="Site" value={c.location} onChange={(v) => update({ location: v })} /></div>
            <div className="d-grid"><Field label="Phone" value={c.phone} onChange={(v) => update({ phone: v })} /><Select label="Status" value={c.status} onChange={(v) => update({ status: v })} options={CLIENT_STATUSES} /></div>
            <div className="row" style={{ justifyContent: 'space-between' }}><Button variant="ghost" size="small" icon="trash" className="c-negative" onClick={() => { if (mine.length) { toast('This client has estimates. Remove those first.'); return } remove('clients', c.id); toast('Client deleted'); go('/clients') }}>Delete client</Button>{c.name && <Button variant="secondary" size="small" icon="check" onClick={() => setEditing(false)}>Done</Button>}</div></>
            : <Button variant="ghost" size="small" icon="edit" onClick={() => setEditing(true)}>Edit details</Button>}
        </DCard>}
      </div>
      {adding && <AddClient onClose={() => { setAdding(false); if (id === 'new') go('/clients') }} />}
    </Main>
  )
}

// -------------------------------------------------------------- projects --
export function Projects({ id, paying }) {
  const { projects, settings, projectTotal, cur } = useApp()
  const act = useActions(); const toast = useToast()
  const sel = projects.find((p) => p.id === id) || projects[0]
  const [p, update] = useDraft('projects', sel?.id)
  const [text, setText] = useState('')
  const total = p ? projectTotal(p) : 0
  const toggle = (i) => update((x) => ({ ...x, stages: x.stages.map((s, j) => (j === i ? { ...s, done: !s.done, date: !s.done ? todayISO() : '' } : s)) }))
  const link = p?.trackToken ? trackUrl(p.trackToken) : ''
  return (
    <Main>
      <div className="d-header"><h1 className="t-title-l">Projects</h1></div>
      <div className="row" style={{ gap: 20, alignItems: 'flex-start' }}>
        <DCard style={{ padding: 12, width: 340, flex: 'none', gap: 4 }}>
          {projects.map((x) => { const done = x.stages.filter((s) => s.done).length; const ps = payStatus({ ...x, total: projectTotal(x) }); return (
            <a key={x.id} href={`#/project/${x.id}`} className="col" style={{ gap: 8, padding: 12, borderRadius: 12, background: sel?.id === x.id ? 'var(--bg-subtle)' : 'none' }}>
              <span className="row" style={{ gap: 8 }}><span className="t-body-strong grow trunc">{x.clientName}</span>{ps ? <Chip>{ps}</Chip> : <Chip>{x.status}</Chip>}</span>
              <span className="t-small c-secondary">{x.title}, {done} of {x.stages.length} done</span>
              <span className="bar" style={{ height: 6 }}><span style={{ width: `${(done / (x.stages.length || 1)) * 100}%`, background: 'var(--text-primary)' }} /></span>
            </a>) })}
          {!projects.length && <p className="t-body c-secondary" style={{ padding: 12 }}>Projects start when a customer accepts an estimate.</p>}
        </DCard>
        {p && <div className="col grow" style={{ gap: 20 }}>
          <DCard style={{ gap: 10 }}>
            <div className="row" style={{ gap: 10 }}><span className="t-title-m grow">{p.title}</span><Chip>{p.status}</Chip></div>
            <span className="t-small c-secondary">{p.clientName}</span>
          </DCard>
          <div className="d-grid" style={{ alignItems: 'flex-start' }}>
            <DCard style={{ gap: 14 }}>
              <DHead title="Payments">{payStatus({ ...p, total }) && <Chip>{payStatus({ ...p, total })}</Chip>}</DHead>
              <div className="col" style={{ gap: 2 }}><span className="t-title-l">{cur} {money(paidOf(p))}</span><span className="t-small c-secondary">paid of {cur} {money(total)}</span></div>
              <Bar value={total ? paidOf(p) / total : 0} /><Line label="Balance" value={money(balanceOf({ ...p, total }))} />
              <div className="rows">{(p.payments || []).map((x) => <div key={x.id} className="irow"><div className="irow__text"><span className="t-body-strong">{[x.note, x.method].filter(Boolean).join(', ')}</span><span className="t-caption c-tertiary">{shortDate(x.date)}</span></div><span className="t-body-strong">{money(x.amount)}</span><button type="button" className="t-small-strong c-secondary" style={{ border: 0, background: 'none' }} onClick={() => act.pdfReceipt(p, x)}>Receipt</button></div>)}</div>
              <ButtonLink href={`#/project/${p.id}/pay`} variant="secondary" icon="plus" block>Record payment</ButtonLink>
            </DCard>
            <DCard><DHead title="Stages" /><StageList stages={p.stages} onToggle={toggle} /></DCard>
          </div>
          <div className="d-grid" style={{ alignItems: 'flex-start' }}>
            <DCard style={{ gap: 14 }}>
              <DHead title="Post update" />
              <div className="field__box field__box--area" style={{ padding: '0 16px' }}><textarea className="field__input" rows={3} placeholder="What happened today?" value={text} onChange={(e) => setText(e.target.value)} aria-label="Update" /></div>
              <div className="row" style={{ gap: 10 }}>
                <label className="btn btn--secondary btn--medium grow"><Icon name="plus" size={18} /><span>Add photo</span><input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const photo = await fileToDataUrl(f, 1200); update((x) => ({ ...x, updates: [{ id: uid(), date: todayISO(), text: text.trim(), photo }, ...(x.updates || [])] })); setText('') } }} /></label>
                <Button icon="send" className="grow" onClick={() => { if (text.trim()) { update((x) => ({ ...x, updates: [{ id: uid(), date: todayISO(), text: text.trim() }, ...(x.updates || [])] })); setText('') } }}>Post</Button>
              </div>
              {(p.updates || []).map((u) => <div key={u.id} className="col" style={{ gap: 4, paddingTop: 8 }}><span className="t-caption c-tertiary">{shortDate(u.date)}</span>{u.text && <span className="t-body">{u.text}</span>}{u.photo && <img src={u.photo} alt="" style={{ maxWidth: 240, borderRadius: 12 }} />}</div>)}
            </DCard>
            <DCard style={{ gap: 14 }}>
              <DHead title="Client link"><Switch label="Client link" checked={p.trackOn} onChange={(v) => update({ trackOn: v, trackToken: p.trackToken || token() })} /></DHead>
              {p.trackOn && link && <><div className="field__box"><Icon name="link" size={18} className="c-secondary" /><span className="t-body trunc grow">{link.replace(/^https?:\/\//, '')}</span></div>
                <div className="row" style={{ gap: 10 }}><Button variant="secondary" icon="copy" className="grow" onClick={async () => { try { await navigator.clipboard.writeText(link); toast('Link copied') } catch { toast(link) } }}>Copy</Button>
                  <ButtonLink href={links(settings, p.phone, message(settings, 'msgTrack', { name: p.clientName, link })).wa} target="_blank" rel="noreferrer" variant="secondary" icon="chat" className="grow">WhatsApp</ButtonLink></div></>}
            </DCard>
          </div>
        </div>}
      </div>
      {paying && p && <div className="d-dialog"><PaySheet id={p.id} /></div>}
    </Main>
  )
}

// ------------------------------------------------------------- suppliers --
export function Suppliers({ id }) {
  const { suppliers, settings, save, remove, cur } = useApp()
  const sel = suppliers.find((s) => s.id === id) || suppliers[0]
  const { s, update, setTax, setProduct, acc, setAcc, factor } = useSupplier(sel?.id)
  const profiles = settings.profiles || []
  return (
    <Main>
      <div className="d-header"><h1 className="t-title-l">Suppliers</h1><Button icon="plus" onClick={() => { const n = save('suppliers', blankSupplier()); go(`/supplier/${n.id}`) }}>Add supplier</Button></div>
      <div className="row" style={{ gap: 20, alignItems: 'stretch' }}>
        <DCard style={{ padding: 12, width: 300, flex: 'none', gap: 4, justifyContent: 'flex-start' }}>
          {suppliers.map((x) => <a key={x.id} href={`#/supplier/${x.id}`} className="row" style={{ gap: 12, padding: 12, borderRadius: 12, background: sel?.id === x.id ? 'var(--bg-subtle)' : 'none' }}>
            <span className="avatar" style={{ width: 36, height: 36, font: '500 12px/16px var(--font)', background: sel?.id === x.id ? 'var(--bg-surface)' : undefined }}>{initialsOf(x.name)}</span>
            <span className="col" style={{ minWidth: 0 }}><span className="t-body-strong trunc">{x.name || 'New supplier'}</span><span className="t-small c-secondary">{plural((x.products || []).length, 'profile')}, {plural((x.accessories || []).length, 'item')}</span></span></a>)}
        </DCard>
        {s && <div className="col grow" style={{ gap: 20 }}>
          <DCard style={{ gap: 24 }}>
            <div className="d-card__head" style={{ paddingBottom: 0 }}><input aria-label="Supplier name" className="t-heading" value={s.name} onChange={(e) => update({ name: e.target.value })} placeholder="Supplier name" style={{ border: 0, outline: 0, background: 'none', padding: 0, flex: 1 }} />
              <Button variant="ghost" size="small" icon="trash" onClick={() => { if (confirm('Delete this supplier?')) { remove('suppliers', s.id); go('/suppliers') } }}>Delete</Button></div>
            <div className="d-grid">
              <NumField label="Discount" value={s.tax.discountPct} onChange={(v) => setTax({ discountPct: v })} suffix="%" />
              <Select label="Taken" value={s.tax.discountTiming} onChange={(v) => setTax({ discountTiming: v })} options={[{ value: 'beforeTax', label: 'Before tax' }, { value: 'afterTax', label: 'After tax' }]} />
              {(s.tax.levies || []).map((l, i) => <NumField key={i} label={l.name || 'Levy'} value={l.pct} onChange={(v) => setTax({ levies: s.tax.levies.map((x, j) => (j === i ? { ...x, pct: v } : x)) })} suffix="%" />)}
              <NumField label="VAT" value={s.tax.vatPct} onChange={(v) => setTax({ vatPct: v })} suffix="%" />
            </div>
            <div className="row" style={{ gap: 12 }}><span className="t-small c-secondary grow">Each {cur} 1.00 of list price costs {cur} {factor.toFixed(2)} after discount and tax.</span>
              <Button variant="ghost" size="small" icon="plus" onClick={() => { const name = prompt('Levy name, for example NHIL'); if (name) setTax({ levies: [...(s.tax.levies || []), { name, pct: '' }] }) }}>Add levy</Button></div>
          </DCard>
          <DCard>
            <DHead title="Sheet profiles"><Button variant="ghost" size="small" icon="plus" onClick={() => update((x) => ({ ...x, products: [...(x.products || []), blankProduct(settings)] }))}>Add</Button></DHead>
            <div className="etbl__head"><span className="grow">Profile</span><span className="w120">Type</span><span className="w100">Thickness</span><span className="w110 right">Cost / m</span><span className="w110 right">Price / m</span><span className="w150">Warranty</span></div>
            {(s.products || []).map((p, i) => (
              <div key={p.id} className="etbl__row">
                <span className="grow"><input aria-label="Profile name" value={p.name} onChange={(e) => setProduct(i, { name: e.target.value })} className="t-body-strong" style={{ border: 0, outline: 0, background: 'none', width: '100%', padding: 0 }} /></span>
                <select className="cell w120" aria-label="Profile type" value={p.profileKey} onChange={(e) => setProduct(i, { profileKey: e.target.value })} style={{ border: 0 }}>{profiles.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</select>
                <span className="cell w100"><input aria-label="Thickness" value={p.thickness} onChange={(e) => setProduct(i, { thickness: e.target.value })} /></span>
                <Cell money className="w110" right label="Cost per metre" value={p.costRate} onChange={(v) => setProduct(i, { costRate: v })} />
                <Cell money className="w110" right label="Price per metre" value={p.sellRate} onChange={(v) => setProduct(i, { sellRate: v })} />
                <span className="cell w150"><input aria-label="Warranty" value={p.warranty} onChange={(e) => setProduct(i, { warranty: e.target.value })} /></span>
              </div>))}
          </DCard>
          <DCard>
            <DHead title="Accessories" />
            <div className="etbl__head"><span className="grow">Item</span><span className="w100 right">Piece (m)</span><span className="w110 right">Cost / m</span><span className="w120 right">Price / piece</span></div>
            {settings.items.filter((it) => it.fromSupplier).map((it) => { const a = acc(it.code); return (
              <div key={it.code} className="etbl__row"><span className="grow t-body-strong">{it.name}</span>
                <Cell className="w100" right label={`${it.name} piece length`} value={a.lengthM} onChange={(v) => setAcc(it.code, { lengthM: v })} />
                <Cell money className="w110" right label={`${it.name} cost`} value={a.costRate} onChange={(v) => setAcc(it.code, { costRate: v })} />
                <Cell money className="w120" right label={`${it.name} price`} value={a.sellPrice} onChange={(v) => setAcc(it.code, { sellPrice: v })} /></div>) })}
          </DCard>
        </div>}
      </div>
    </Main>
  )
}

// -------------------------------------------------------------- settings --
export function Settings({ section }) {
  const toast = useToast()
  return (
    <Main>
      <div className="d-header"><h1 className="t-title-l">Settings</h1><span className="t-small c-secondary">All changes saved</span><Button icon="check" onClick={() => toast('Saved')}>Save changes</Button></div>
      <div className="row" style={{ gap: 20, alignItems: 'flex-start' }}>
        <DCard className="d-sub" style={{ position: 'sticky', top: 28 }}>{SECTIONS.map(([k, l]) => <a key={k} href={`#/settings/${k}`} className={(section || 'company') === k ? 'on' : ''} onClick={(e) => { const el = document.getElementById(`s-${k}`); if (el) { e.preventDefault(); history.replaceState(null, '', `#/settings/${k}`); el.scrollIntoView({ behavior: 'smooth', block: 'start' }) } }}>{l}</a>)}</DCard>
        <div className="col grow" style={{ gap: 20 }}>
          {['company', 'prices', 'invoice', 'team', 'products', 'messages', 'sms', 'backup'].map((k) => { const V = SECTION_VIEWS[k]; return <DCard key={k} id={`s-${k}`} style={{ gap: 20, scrollMarginTop: 28 }}><V desk /></DCard> })}
        </div>
      </div>
    </Main>
  )
}
