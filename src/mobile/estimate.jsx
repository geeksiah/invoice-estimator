import React, { useMemo, useState } from 'react'
import { useApp, useActions, useBulk, useDraft, message, links } from '../app/common.jsx'
import { Button, ButtonLink, Chip, ChargeField, Circle, Field, Icon, Line, NumField, Segmented, Select, Stat, Stepper, Switch, go, useToast } from '../ui/kit.jsx'
import { DOC_TYPES, activeOption, blankOption, docLabel, docOf, docSettings, margin, money, num, pricesFor, roofResult, shortDate } from '../lib/model.js'
import { calcWood, cuttingTotals, parseCuttingList, timberFromLayout, round2 } from '../lib/calc.js'
import { addDays, fmtDate, uid } from '../lib/util.js'
import { DateField } from '../ui/pickers.jsx'
import { Bottom, Card, Content, Screen, Steps, TopBar } from './parts.jsx'

const STEP_NAMES = ['customer', 'cutting', 'items', 'pricing', 'review']
const fmtLen = (l) => `${String(l).replace(/\.0+$/, '')} m`
const supplierShort = (s) => (s?.name || 'Option').split(' ')[0]

// ------------------------------------------------------------- customer --
function CustomerStep({ est, update, next, n }) {
  const { clients, save, settings } = useApp()
  const act = useActions()
  const [typing, setTyping] = useState(false)
  const q = est.clientName.trim().toLowerCase()
  const matches = typing && q ? clients.filter((c) => c.name.toLowerCase().includes(q) && c.name.toLowerCase() !== q).slice(0, 4) : []
  const pick = (name) => { const c = clients.find((x) => x.name.toLowerCase() === name.trim().toLowerCase()); update(c ? { clientName: c.name, clientId: c.id, phone: c.phone || est.phone, site: c.location || est.site } : { clientName: name, clientId: '' }) }
  const go2 = () => {
    if (!est.clientId && est.clientName.trim()) { const c = save('clients', { id: uid(), name: est.clientName.trim(), phone: est.phone, location: est.site, status: 'Talking', notes: '', since: est.date }); update({ clientId: c.id }) }
    next()
  }
  return (
    <Screen>
      <TopBar title={n ? 'New document' : 'Customer'} sub={est.number} />
      {n && <Steps n={1} />}
      <Content>
        <Segmented value={docOf(est, settings)} onChange={(v) => act.setDocType(est, v, update)} options={DOC_TYPES} label="Document type" />
        <Card style={{ gap: 18 }}>
          <span className="t-heading">Customer</span>
          <div className="field"><label className="field__label" htmlFor="cust">Name</label>
            <div className="field__box"><input id="cust" className="field__input" autoComplete="off" value={est.clientName} onChange={(e) => { setTyping(true); pick(e.target.value) }} onBlur={() => setTimeout(() => setTyping(false), 150)} placeholder="Type or pick a client" autoFocus
              role="combobox" aria-expanded={matches.length > 0} aria-controls="cust-list" aria-autocomplete="list" /></div>
            {matches.length > 0 && <div id="cust-list" role="listbox" className="suggest">{matches.map((c) => <button key={c.id} type="button" role="option" aria-selected="false" className="suggest__item" onMouseDown={(e) => e.preventDefault()} onClick={() => { pick(c.name); setTyping(false) }}><span className="t-body-strong">{c.name}</span><span className="t-small c-secondary">{[c.location, c.phone].filter(Boolean).join(', ')}</span></button>)}</div>}</div>
          <Field label="Phone" value={est.phone} onChange={(v) => update({ phone: v })} inputMode="tel" />
          <Field label="Site" value={est.site} onChange={(v) => update({ site: v })} />
          <DateField label="Date" value={est.date} onChange={(v) => update({ date: v })} />
        </Card>
      </Content>
      <Bottom><Button size="large" block disabled={!est.clientName.trim()} onClick={go2}>Continue</Button></Bottom>
    </Screen>
  )
}

// ---------------------------------------------------------------- roofing --
export function RoofFlow({ id, step = 'customer' }) {
  const { settings, suppliers, cur } = useApp()
  const [est, update, flush] = useDraft('estimates', id)
  const [view, setView] = useState(null)
  const [paste, setPaste] = useState('')
  const [skipped, setSkipped] = useState([])
  const profiles = settings.profiles || []
  const [map, setMap] = useState(() => profiles.length > 1 ? [profiles[1].key, profiles[0].key] : profiles.map((p) => p.key))
  const act = useActions()
  if (!est) return <Screen><TopBar title="Estimate" /><Content><p className="t-body c-secondary">This estimate is no longer here.</p></Content></Screen>
  const n = STEP_NAMES.indexOf(step) + 1
  const to = (s) => { flush(); go(`/estimate/${est.id}/${s}`) }
  const oi = Math.min(est.activeOption || 0, est.options.length - 1)
  const opt = est.options[oi]
  const prof = view || opt.profileKey || profiles[0]?.key
  const setOpt = (patch) => update((e) => ({ ...e, options: e.options.map((o, i) => (i === oi ? { ...o, ...patch } : o)) }))
  const r = roofResult(est, opt, settings)

  if (step === 'customer') return <CustomerStep est={est} update={update} next={() => to('cutting')} n />

  if (step === 'cutting') {
    const t = cuttingTotals(est.lengths, prof)
    const others = profiles.filter((p) => p.key !== prof)
    const addPaste = () => { const { rows, skipped: sk } = parseCuttingList(paste, map); update((e) => ({ ...e, lengths: [...e.lengths, ...rows.map((x) => ({ id: uid(), ...x }))] })); setSkipped(sk); setPaste('') }
    const setCount = (i, v) => update((e) => ({ ...e, lengths: e.lengths.map((l, j) => (j === i ? { ...l, counts: { ...l.counts, [prof]: v } } : l)) }))
    const setLen = (i, v) => update((e) => ({ ...e, lengths: e.lengths.map((l, j) => (j === i ? { ...l, length: v } : l)) }))
    return (
      <Screen>
        <TopBar title="Cutting list" sub={est.clientName} /><Steps n={2} />
        <Content>
          <Card style={{ gap: 16 }}>
            <span className="t-heading">Paste list</span>
            <div className="field__box field__box--area" style={{ padding: '0 16px' }}><textarea className="field__input" rows={3} aria-label="Cutting list" placeholder={'7.4 - 3 - 3\n12.8 - 13 - 11'} value={paste} onChange={(e) => setPaste(e.target.value)} /></div>
            {profiles.length > 1 && <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
              {map.map((k, i) => <Select key={i} className="grow" label={i === 0 ? '1st number' : i === 1 ? '2nd number' : `${i + 1}th number`} value={k} onChange={(v) => setMap(map.map((x, j) => (j === i ? v : x)))} options={profiles.map((p) => ({ value: p.key, label: p.name }))} />)}</div>}
            <Button variant="secondary" icon="plus" block disabled={!paste.trim()} onClick={addPaste}>Add lengths</Button>
            {skipped.length > 0 && <span className="t-caption c-warning">Skipped: {skipped.join(', ')}</span>}
          </Card>
          <Segmented value={prof} onChange={(v) => v === '+' ? go('/settings/products') : setView(v)} options={[...profiles.map((p) => ({ value: p.key, label: p.name })), { value: '+', label: 'Add profile' }]} />
          <div className="row" style={{ gap: 12 }}><Stat className="grow" label="Sheets" value={t.sheets} /><Stat className="grow" label="Metres" value={String(round2(t.metres))} /><Stat className="grow" label="Lengths" value={t.lengths} /></div>
          <Card style={{ padding: '8px 20px' }}>
            <div className="rows">
              {est.lengths.map((l, i) => (
                <div key={l.id || i} className="irow">
                  <div className="irow__text">
                    <span className="row t-body-strong"><input aria-label="Length in metres" inputMode="decimal" value={l.length} onChange={(e) => setLen(i, e.target.value.replace(/[^\d.]/g, ''))} style={{ border: 0, padding: 0, width: `${Math.max(1, String(l.length).length) * 0.58 + 0.1}em`, font: 'inherit', background: 'none', outline: 0 }} />&thinsp;m</span>
                    {others.length > 0 && <span className="t-caption c-tertiary">{others.map((p) => `${p.name} ${l.counts?.[p.key] ?? 0}`).join(', ')}</span>}
                  </div>
                  <Stepper label="sheets" value={l.counts?.[prof] ?? ''} onChange={(v) => setCount(i, v)} />
                </div>
              ))}
            </div>
            <Button variant="ghost" size="small" icon="plus" onClick={() => update((e) => ({ ...e, lengths: [...e.lengths, { id: uid(), length: '', counts: {} }] }))}>Add length</Button>
          </Card>
        </Content>
        <Bottom><Button size="large" block onClick={() => to('items')}>Continue</Button></Bottom>
      </Screen>
    )
  }

  if (step === 'items') {
    const setQty = (code, v) => update((e) => {
      const qty = { ...e.qty, [code]: v }
      if (code === 'rg') for (const it of settings.items) if (it.perGutter) { const before = num(e.qty?.rg) * it.perGutter; if (!e.qty?.[it.code] || num(e.qty[it.code]) === before) qty[it.code] = v ? String(num(v) * it.perGutter) : '' }
      return { ...e, qty }
    })
    const groups = [...new Set(settings.items.map((it) => it.group || 'Items'))]
    return (
      <Screen>
        <TopBar title="Items" sub={est.clientName} /><Steps n={3} />
        <Content>
          {groups.map((g, gi) => (
            <Card key={g} style={{ paddingTop: 18, paddingBottom: 10 }}>
              <span className="t-heading">{g}</span>
              <div className="rows">{settings.items.filter((it) => (it.group || 'Items') === g).map((it) => (
                <div key={it.code} className="irow">
                  <div className="irow__text"><span className="t-body-strong">{it.name}</span>
                    <span className={`t-caption ${it.perGutter ? '' : 'c-tertiary'}`} style={it.perGutter ? { color: 'var(--status-info)' } : undefined}>{it.perGutter ? `${it.perGutter} per gutter` : it.unit}</span></div>
                  <Stepper label={it.name} value={est.qty?.[it.code] ?? ''} onChange={(v) => setQty(it.code, v)} />
                </div>))}</div>
              {gi === groups.length - 1 && <Button variant="ghost" size="small" icon="plus" onClick={() => go('/settings/products')}>Add item</Button>}
            </Card>
          ))}
        </Content>
        <Bottom><Button size="large" block onClick={() => to('pricing')}>Continue</Button></Bottom>
      </Screen>
    )
  }

  const supplier = suppliers.find((s) => s.id === opt.supplierId)
  const products = supplier?.products || []
  const optionTabs = (
    <Segmented value={String(oi)} onChange={(v) => {
      if (v === 'add') { update((e) => ({ ...e, options: [...e.options, { ...blankOption(settings), charges: JSON.parse(JSON.stringify(opt.charges)) }], activeOption: e.options.length })); return }
      update({ activeOption: Number(v) })
    }} options={[...est.options.map((o, i) => ({ value: String(i), label: supplierShort(suppliers.find((s) => s.id === o.supplierId)) || `Option ${i + 1}` })), ...(step === 'pricing' ? [{ value: 'add', label: 'Add' }] : [])]} />
  )

  if (step === 'pricing') {
    const pickSupplier = (sid) => { const s = suppliers.find((x) => x.id === sid); const p = s?.products?.[0]; setOpt({ supplierId: sid, productId: p?.id || '', profileKey: p?.profileKey || opt.profileKey, label: p ? `${p.name} ${p.thickness}`.trim() : opt.label, warranty: p?.warranty || '', sheetRate: p?.sellRate ?? opt.sheetRate, prices: pricesFor(settings, s) }) }
    const pickProduct = (pid) => { const p = products.find((x) => x.id === pid); if (p) setOpt({ productId: pid, profileKey: p.profileKey, label: `${p.name} ${p.thickness}`.trim(), warranty: p.warranty, sheetRate: p.sellRate }) }
    const setCharge = (k, v) => setOpt({ charges: { ...opt.charges, [k]: v } })
    return (
      <Screen>
        <TopBar title="Pricing" sub={est.clientName} /><Steps n={4} />
        <Content>
          {optionTabs}
          <Card style={{ gap: 18 }}>
            <span className="t-heading">Sheets</span>
            <Select label="Supplier" value={opt.supplierId} onChange={pickSupplier} options={[{ value: '', label: suppliers.length ? 'Choose supplier' : 'No suppliers yet' }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]} />
            <Select label="Sheet type" value={opt.productId} onChange={pickProduct} options={[{ value: '', label: products.length ? 'Choose sheet' : 'Add sheets to this supplier' }, ...products.map((p) => ({ value: p.id, label: `${p.name} ${p.thickness}`.trim() }))]} />
            <NumField label="Price per metre" value={opt.sheetRate} onChange={(v) => setOpt({ sheetRate: v })} suffix={cur} />
            <span className="t-caption c-tertiary">{round2(r.cut.metres)} m = {cur} {money(r.sheetsAmount)}</span>
          </Card>
          <Card style={{ gap: 20 }}>
            <span className="t-heading">Charges</span>
            <ChargeField label="Workmanship" currency={cur} value={opt.charges.workmanship} base={r.materials} onChange={(v) => setCharge('workmanship', v)} />
            <ChargeField label="Transport" currency={cur} value={opt.charges.transport} base={r.materials} onChange={(v) => setCharge('transport', v)} showHelp={opt.charges.transport?.mode === 'percent'} />
            <ChargeField label="Income" currency={cur} value={opt.charges.income} base={r.materials + r.workmanship + r.transport} onChange={(v) => setCharge('income', v)} />
            <ChargeField label="Discount room" currency={cur} value={opt.charges.discountRoom} base={r.materials} onChange={(v) => setCharge('discountRoom', v)} showHelp={opt.charges.discountRoom?.mode === 'percent'} />
          </Card>
        </Content>
        <Bottom><Button size="large" block amount={`${cur} ${money(r.invoice.total)}`} onClick={() => to('review')}>Review</Button></Bottom>
      </Screen>
    )
  }

  // review
  const m = margin(est, opt, settings, supplier)
  const text = message(settings, 'msgEstimate', { name: est.clientName, amount: money(r.invoice.total) })
  return (
    <Screen>
      <TopBar title="Review" sub={est.clientName} /><Steps n={5} />
      <Content style={{ paddingBottom: 200 }}>
        {est.options.length > 1 && optionTabs}
        <Card style={{ padding: 22, gap: 6 }}>
          <span className="t-small c-secondary">Total</span>
          <span className="t-display-m">{cur} {money(r.invoice.total)}</span>
          <span className="t-small c-secondary">{opt.label}</span>
        </Card>
        <InvoiceCard r={r} est={est} onPreview={() => act.pdfRoof(est)} />
        <Card>
          <div className="row" style={{ gap: 8, paddingBottom: 8 }}><span className="t-heading grow">Your margin</span><Chip>Private</Chip></div>
          <Line label="Supplier cost" value={m.known ? money(m.bill) : 'Not set'} />
          <Line label="Labour and transport" value={money(m.labour)} />
          <Line label="Other items" value={money(m.other)} />
          <Line label="Profit" value={money(m.left)} total valueClass="c-positive" />
        </Card>
      </Content>
      <Bottom>
        <Button size="large" block icon="download" onClick={() => act.pdfRoof(est, est.options.length > 1 ? 'all' : 'one')}>Download PDF</Button>
        <ButtonLink href={links(settings, est.phone, text).wa} target="_blank" rel="noreferrer" variant="secondary" size="large" icon="chat" block onClick={() => update({ status: est.status === 'Draft' ? 'Sent' : est.status })}>Send on WhatsApp</ButtonLink>
      </Bottom>
    </Screen>
  )
}

function InvoiceCard({ r, est, onPreview }) {
  const inv = r.invoice
  return (
    <Card>
      <div className="row" style={{ paddingBottom: 8 }}><span className="t-heading grow">Invoice</span><button type="button" className="t-small-strong c-secondary" style={{ border: 0, background: 'none', padding: 0 }} onClick={onPreview}>Preview</button></div>
      {inv.sheetQty > 0 && <Line label={`Sheets  ${inv.sheetQty} × ${money(inv.sheetRate)}`} value={money(inv.sheetLine)} />}
      {inv.items.map((it) => <Line key={it.code} label={`${it.name}  ${it.qty} × ${money(it.price)}`} value={money(it.amount)} />)}
      <Line label="Materials" value={money(inv.materials)} total />
      {inv.workmanship > 0 && <Line label="Workmanship" value={money(inv.workmanship)} />}
      {inv.transport > 0 && <Line label="Transport" value={money(inv.transport)} />}
      {inv.discount > 0 && <Line label="Discount" value={`−${money(inv.discount)}`} />}
      <Line label="Total" value={money(inv.total)} total />
    </Card>
  )
}

// -------------------------------------------------------- estimate sheet --
export function EstimateSheet({ id }) {
  const { settings, total, projects, cur } = useApp()
  const act = useActions()
  const [est, update] = useDraft('estimates', id)
  const bulk = useBulk('estimates', est ? [est] : [], ['estimate', 'estimates'])
  if (!est) return null
  const amount = total(est)
  const text = message(settings, 'msgEstimate', { name: est.clientName, amount: money(amount) })
  const edit = est.kind === 'wood' ? `#/wood/${est.id}` : `#/estimate/${est.id}/cutting`
  const won = est.status === 'Won'
  const duplicate = () => { const copy = act[est.kind === 'wood' ? 'newWood' : 'newRoof']({ ...JSON.parse(JSON.stringify(est)), id: uid(), number: undefined, status: 'Draft', date: new Date().toISOString().slice(0, 10) }); return copy }
  return (
    <div className="m-sheet-wrap" style={{ paddingTop: 'var(--sat)' }}>
      <div className="row" style={{ padding: '4px 20px 0', gap: 12, height: 48 }}><span className="m-top__spacer" /><span className="t-heading c-inverse grow" style={{ textAlign: 'center' }}>{est.number}</span><Circle icon="close" label="Close" className="glass" onClick={() => go('/estimates')} /></div>
      <div className="col" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: '12px 0 20px', minHeight: 0 }}>
        <button type="button" className="paper" style={{ width: 88, height: 120, border: 0, padding: 10, gap: 5 }} onClick={() => (est.kind === 'wood' ? act.pdfWood(est) : act.pdfRoof(est))} aria-label="Preview PDF">
          <span className="row" style={{ gap: 6 }}><span style={{ width: 20, height: 20, borderRadius: 5, background: 'var(--brand-primary)' }} /><span className="col" style={{ gap: 3 }}><i style={{ width: 34, background: 'var(--border-strong)' }} /><i style={{ width: 34, background: 'var(--border-strong)' }} /></span></span>
          {Array.from({ length: 8 }, (_, i) => <span key={i} className="row" style={{ gap: 6, justifyContent: 'space-between' }}>{[52, 3].map((w, j) => <i key={j} style={{ width: w, background: i === 7 ? 'var(--text-primary)' : undefined }} />)}</span>)}
        </button>
        <button type="button" className="btn btn--small glass" onClick={() => (est.kind === 'wood' ? act.pdfWood(est) : act.pdfRoof(est))}><Icon name="eye" size={16} /><span>Preview</span></button>
      </div>
      <div className="m-sheet">
        <span className="m-grabber" />
        <div className="col" style={{ gap: 4 }}>
          <div className="row" style={{ gap: 8 }}><span className="t-heading grow trunc">{est.clientName || 'No customer'}</span><Chip>{est.archived ? 'Archived' : est.status}</Chip></div>
          <span className="t-title-l">{cur} {money(amount)}</span>
        </div>
        <div><Line label="Document" value={`${docLabel(est, settings)}, ${est.number}`} /><Line label="Issued" value={fmtDate(est.date)} />{num(docSettings(settings, docOf(est, settings)).validDays) > 0 && <Line label="Valid until" value={fmtDate(addDays(est.date, num(docSettings(settings, docOf(est, settings)).validDays)))} />}</div>
        <div className="row" style={{ padding: '14px 0', borderTop: '1px solid var(--border-default)', borderBottom: '1px solid var(--border-default)' }}>
          <span className="t-body-strong grow">Accepted</span>
          <Switch label="Accepted" checked={won} onChange={(v) => { if (v) act.startProject(est); else update({ status: 'Sent' }) }} />
        </div>
        <div className="m-actions">
          <a href={edit}><span className="circle" style={{ width: 56, height: 56 }}><Icon name="edit" size={22} /></span>Edit</a>
          <a href={links(settings, est.phone, text).wa} target="_blank" rel="noreferrer" onClick={() => est.status === 'Draft' && update({ status: 'Sent' })}><span className="circle" style={{ width: 56, height: 56 }}><Icon name="send" size={22} /></span>Send</a>
          <button type="button" onClick={duplicate}><span className="circle" style={{ width: 56, height: 56 }}><Icon name="copy" size={22} /></span>Copy</button>
          <button type="button" onClick={() => (est.kind === 'wood' ? act.pdfWood(est) : act.pdfRoof(est, est.options?.length > 1 ? 'all' : 'one'))}><span className="circle" style={{ width: 56, height: 56 }}><Icon name="download" size={22} /></span>PDF</button>
        </div>
        {projects.some((p) => p.estimateId === est.id) && <ButtonLink href={`#/project/${projects.find((p) => p.estimateId === est.id).id}`} variant="secondary" size="large" icon="hardhat" block>Open project</ButtonLink>}
        <div className="row" style={{ gap: 10 }}>
          <Button variant="secondary" size="large" icon={est.archived ? 'restore' : 'archive'} className="grow" onClick={() => { bulk.archive([est.id], !est.archived); if (!est.archived) go('/estimates') }}>{est.archived ? 'Restore' : 'Archive'}</Button>
          <Button variant="danger" size="large" icon="trash" className="grow" onClick={async () => { if (await bulk.del([est.id])) go('/estimates') }}>Delete</Button></div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ wood --
export function Wood({ id, step }) {
  const { settings, cur } = useApp()
  const act = useActions()
  const [est, update, flush] = useDraft('estimates', id)
  const [open, setOpen] = useState(null)
  if (!est) return <Screen><TopBar title="Wood estimate" /><Content><p className="t-body c-secondary">This estimate is no longer here.</p></Content></Screen>
  if (step === 'customer' || (!step && !est.clientName)) return <CustomerStep est={est} update={update} next={() => { flush(); go(`/wood/${est.id}/edit`) }} />
  const w = calcWood(est)
  const t = timberFromLayout(est.layout, settings.timber)
  const setLine = (i, patch) => update((e) => ({ ...e, lines: e.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }))
  const setCharge = (k, v) => update((e) => ({ ...e, charges: { ...e.charges, [k]: v } }))
  if (step === 'review') {
    const text = message(settings, 'msgEstimate', { name: est.clientName, amount: money(w.invoice.total) })
    const inv = w.invoice
    return (
      <Screen>
        <TopBar title="Review" sub={est.clientName} />
        <Content style={{ paddingBottom: 200 }}>
          <Card style={{ padding: 22, gap: 6 }}><span className="t-small c-secondary">Total</span><span className="t-display-m">{cur} {money(inv.total)}</span><span className="t-small c-secondary">Roof wood work</span></Card>
          <Card>
            <div className="row" style={{ paddingBottom: 8 }}><span className="t-heading grow">Invoice</span><button type="button" className="t-small-strong c-secondary" style={{ border: 0, background: 'none', padding: 0 }} onClick={() => act.pdfWood(est)}>Preview</button></div>
            {inv.lines.map((l, i) => <Line key={i} label={`${l.name}  ${l.qty} × ${money(l.price)}`} value={money(l.amount)} />)}
            <Line label="Materials" value={money(inv.materials)} total />
            {inv.workmanship > 0 && <Line label="Workmanship" value={money(inv.workmanship)} />}
            {inv.incise > 0 && <Line label="Incise" value={money(inv.incise)} />}
            {inv.transport > 0 && <Line label="Transport" value={money(inv.transport)} />}
            <Line label="Total" value={money(inv.total)} total />
          </Card>
        </Content>
        <Bottom>
          <Button size="large" block icon="download" onClick={() => act.pdfWood(est)}>Download PDF</Button>
          <ButtonLink href={links(settings, est.phone, text).wa} target="_blank" rel="noreferrer" variant="secondary" size="large" icon="chat" block>Send on WhatsApp</ButtonLink>
        </Bottom>
      </Screen>
    )
  }
  const fill = () => update((e) => {
    const want = { '2×6': Math.ceil(t.toBill - 0.05), 'Facial board': Math.ceil(t.facial - 0.05) }
    const lines = e.lines.map((l) => (want[l.name] != null ? { ...l, qty: String(want[l.name]) } : l))
    for (const [name, qty] of Object.entries(want)) if (!lines.some((l) => l.name === name)) lines.unshift({ id: uid(), name, qty: String(qty), price: settings.woodItems.find((x) => x.name === name)?.price || '' })
    return { ...e, lines }
  })
  const used = est.lines.map((l, i) => ({ ...l, i })).filter((l) => num(l.qty) > 0 || open === l.i)
  return (
    <Screen>
      <TopBar title="Wood estimate" sub={est.clientName} onBack={() => go('/estimates')} />
      <Content>
        <Card style={{ gap: 16 }}>
          <span className="t-heading">Roof layout</span>
          <NumField label="Total layout" value={est.layout} onChange={(v) => update({ layout: v })} />
          {t && <div><Line label="2×6 to bill" value={`${Math.ceil(t.toBill - 0.05)} pcs`} /><Line label="Facial board" value={`${Math.ceil(t.facial - 0.05)} pcs`} /></div>}
          <Button variant="secondary" block disabled={!t} onClick={fill}>Use these numbers</Button>
        </Card>
        <Card>
          <div className="row" style={{ paddingBottom: 6 }}><span className="t-heading grow">Materials</span><span className="t-small-strong c-secondary">{cur} {money(w.materials)}</span></div>
          {used.map((l) => (
            <div key={l.id || l.i}>
              <button type="button" onClick={() => setOpen(open === l.i ? null : l.i)} style={{ border: 0, background: 'none', padding: 0, width: '100%', textAlign: 'left' }}><Line label={`${l.name || 'Item'}  ${num(l.qty)} × ${money(l.price)}`} value={money(num(l.qty) * num(l.price))} /></button>
              {open === l.i && <div className="col" style={{ gap: 12, padding: '4px 0 14px' }}>
                <Field label="Item" value={l.name} onChange={(v) => setLine(l.i, { name: v })} />
                <div className="row" style={{ gap: 12 }}><NumField className="grow" label="Qty" value={l.qty} onChange={(v) => setLine(l.i, { qty: v })} /><NumField className="grow" label="Price" value={l.price} onChange={(v) => setLine(l.i, { price: v })} suffix={cur} /></div>
              </div>}
            </div>
          ))}
          <Button variant="ghost" size="small" icon="plus" onClick={() => { const unused = est.lines.findIndex((l) => !num(l.qty)); if (unused >= 0) setOpen(unused); else { update((e) => ({ ...e, lines: [...e.lines, { id: uid(), name: '', qty: '', price: '' }] })); setOpen(est.lines.length) } }}>Add item</Button>
        </Card>
        <Card style={{ gap: 20 }}>
          <span className="t-heading">Charges</span>
          <ChargeField label="Workmanship" currency={cur} value={est.charges.workmanship} base={w.materials} onChange={(v) => setCharge('workmanship', v)} />
          <ChargeField label="Incise" currency={cur} value={est.charges.incise} base={w.materials} onChange={(v) => setCharge('incise', v)} showHelp={est.charges.incise?.mode === 'percent'} />
          <ChargeField label="Transport" currency={cur} value={est.charges.transport} base={w.materials} onChange={(v) => setCharge('transport', v)} showHelp={est.charges.transport?.mode === 'percent'} />
          <ChargeField label="Income" currency={cur} value={est.charges.income} base={w.materials + w.workmanship + w.incise + w.transport} onChange={(v) => setCharge('income', v)} />
        </Card>
      </Content>
      <Bottom><Button size="large" block amount={`${cur} ${money(w.invoice.total)}`} onClick={() => { flush(); go(`/wood/${est.id}/review`) }}>Review</Button></Bottom>
    </Screen>
  )
}
