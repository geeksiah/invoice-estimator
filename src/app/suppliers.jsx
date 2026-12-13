// Suppliers: a 4-step form to add or edit one (Details, Discount and taxes,
// Sheets, Accessories) and a read-only summary used on both layouts.
// Figma: "Dec 13 update" page, Desktop / Add supplier, Mobile / Add supplier, step 2.
import React, { useState } from 'react'
import { useApp } from './common.jsx'
import { Button, Field, Icon, Line, NumField, Select, initialsOf, useToast } from '../ui/kit.jsx'
import { blankProduct, blankSupplier, money } from '../lib/model.js'
import { costFactor } from '../lib/calc.js'
import { uid } from '../lib/util.js'

export const STEPS = ['Details', 'Discount and taxes', 'Sheets', 'Accessories']
export const supplierItems = (settings) => (settings.items || []).filter((it) => it.fromSupplier)
export const supplierMeta = (s) => [plural((s.products || []).length, 'sheet type'), plural((s.accessories || []).filter((a) => a.sellPrice !== '' || a.costRate !== '').length, 'accessory', 'accessories')].join(', ')
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const TIMING = [{ value: 'beforeTax', label: 'Before tax' }, { value: 'afterTax', label: 'After tax' }]
const VAT_ON = [{ value: 'n', label: 'Subtotal' }, { value: 'y', label: 'Subtotal and levies' }]
export const discountText = (t) => (t?.discountPct ? `${t.discountPct}%, ${t.discountTiming === 'afterTax' ? 'after tax' : 'before tax'}` : 'None')

// Editing works on a copy; nothing is saved until the last step.
export function useSupplierForm(initial) {
  const [s, setS] = useState(() => JSON.parse(JSON.stringify(initial || blankSupplier())))
  const set = (patch) => setS((x) => ({ ...x, ...patch }))
  const setTax = (patch) => setS((x) => ({ ...x, tax: { ...x.tax, ...patch } }))
  const setProduct = (i, patch) => setS((x) => ({ ...x, products: x.products.map((p, j) => (j === i ? { ...p, ...patch } : p)) }))
  const acc = (code) => (s.accessories || []).find((a) => a.code === code) || { code, lengthM: '', costRate: '', sellPrice: '' }
  const setAcc = (code, patch) => setS((x) => { const list = [...(x.accessories || [])]; const i = list.findIndex((a) => a.code === code); if (i >= 0) list[i] = { ...list[i], ...patch }; else list.push({ code, lengthM: '', costRate: '', sellPrice: '', ...patch }); return { ...x, accessories: list } })
  return { s, set, setTax, setProduct, setS, acc, setAcc, factor: costFactor(s.tax || {}) }
}

const Pair = ({ desk, children }) => <div className={desk ? 'd-grid' : 'col'} style={desk ? undefined : { gap: 18 }}>{children}</div>

function DetailsStep({ f, desk, err }) {
  const { s, set } = f
  return (
    <>
      <Field label="Name" value={s.name} onChange={(v) => set({ name: v })} autoFocus placeholder="For example DBS Industries" />
      {err && <p className="t-small c-negative" role="alert" style={{ marginTop: -8 }}>{err}</p>}
      <Pair desk={desk}><Field label="Phone" value={s.phone} onChange={(v) => set({ phone: v })} inputMode="tel" /><Field label="Contact person" value={s.contact || ''} onChange={(v) => set({ contact: v })} /></Pair>
      <Field label="Location" value={s.location || ''} onChange={(v) => set({ location: v })} />
    </>
  )
}

function TaxStep({ f, cur }) {
  const { s, setTax, factor } = f
  const levies = s.tax.levies || []
  return (
    <>
      <div className="row" style={{ gap: 12 }}><NumField className="grow" label="Discount" value={s.tax.discountPct} onChange={(v) => setTax({ discountPct: v })} suffix="%" />
        <Select className="grow" label="Taken" value={s.tax.discountTiming} onChange={(v) => setTax({ discountTiming: v })} options={TIMING} /></div>
      {levies.map((l, i) => (
        <div key={i} className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
          <Field className="grow" label="Levy" value={l.name} onChange={(v) => setTax({ levies: levies.map((x, j) => (j === i ? { ...x, name: v } : x)) })} placeholder="NHIL" />
          <NumField className="grow" label="Rate" value={l.pct} onChange={(v) => setTax({ levies: levies.map((x, j) => (j === i ? { ...x, pct: v } : x)) })} suffix="%" />
          <button type="button" className="icon-btn icon-btn--medium" style={{ marginBottom: 6 }} aria-label={`Remove ${l.name || 'levy'}`} onClick={() => setTax({ levies: levies.filter((_, j) => j !== i) })}><Icon name="close" size={18} /></button>
        </div>))}
      <Button variant="ghost" size="small" icon="plus" onClick={() => setTax({ levies: [...levies, { name: '', pct: '' }] })}>Add levy</Button>
      <div className="row" style={{ gap: 12 }}><NumField className="grow" label="VAT" value={s.tax.vatPct} onChange={(v) => setTax({ vatPct: v })} suffix="%" />
        <Select className="grow" label="VAT on" value={s.tax.vatOnLevies ? 'y' : 'n'} onChange={(v) => setTax({ vatOnLevies: v === 'y' })} options={VAT_ON} /></div>
      <span className="t-small c-secondary">Each {cur} 1.00 of list price costs {cur} {factor.toFixed(2)}.</span>
    </>
  )
}

function SheetsStep({ f, cur, desk }) {
  const { settings } = useApp()
  const { s, setS, setProduct } = f
  const profiles = settings.profiles || []
  return (
    <>
      {(s.products || []).map((p, i) => (
        <div key={p.id} className="col" style={{ gap: 14, paddingTop: i ? 18 : 0, borderTop: i ? '1px solid var(--border-default)' : 0 }}>
          <div className="row" style={{ gap: 12, alignItems: 'flex-end' }}><Field className="grow" label="Sheet name" value={p.name} onChange={(v) => setProduct(i, { name: v })} placeholder="Colorlink Plus" />
            <button type="button" className="icon-btn icon-btn--medium" style={{ marginBottom: 6 }} aria-label={`Remove ${p.name || 'sheet'}`} onClick={() => setS((x) => ({ ...x, products: x.products.filter((_, j) => j !== i) }))}><Icon name="trash" size={18} /></button></div>
          <div className="row" style={{ gap: 12 }}><Select className="grow" label="Profile" value={p.profileKey} onChange={(v) => setProduct(i, { profileKey: v })} options={profiles.map((x) => ({ value: x.key, label: x.name }))} /><Field className="grow" label="Thickness" value={p.thickness} onChange={(v) => setProduct(i, { thickness: v })} placeholder="0.45mm" /></div>
          <div className={desk ? 'd-grid' : 'row'} style={desk ? undefined : { gap: 12 }}><NumField className="grow" label="Cost / m" value={p.costRate} onChange={(v) => setProduct(i, { costRate: v })} suffix={cur} /><NumField className="grow" label="Price / m" value={p.sellRate} onChange={(v) => setProduct(i, { sellRate: v })} suffix={cur} />{desk && <Field label="Warranty" value={p.warranty} onChange={(v) => setProduct(i, { warranty: v })} />}</div>
          {!desk && <Field label="Warranty" value={p.warranty} onChange={(v) => setProduct(i, { warranty: v })} placeholder="Optional" />}
        </div>))}
      {!(s.products || []).length && <p className="t-body c-secondary">No sheets yet.</p>}
      <Button variant="ghost" size="small" icon="plus" onClick={() => setS((x) => ({ ...x, products: [...(x.products || []), blankProduct(settings)] }))}>Add sheet</Button>
    </>
  )
}

function AccessoriesStep({ f, cur }) {
  const { settings } = useApp()
  const items = supplierItems(settings)
  return (
    <>
      {items.map((it, i) => { const a = f.acc(it.code); return (
        <div key={it.code} className="col" style={{ gap: 10, paddingTop: i ? 14 : 0, borderTop: i ? '1px solid var(--border-default)' : 0 }}>
          <span className="t-body-strong">{it.name}</span>
          <div className="row" style={{ gap: 10 }}><NumField className="grow" label="Piece (m)" value={a.lengthM} onChange={(v) => f.setAcc(it.code, { lengthM: v })} /><NumField className="grow" label="Cost / m" value={a.costRate} onChange={(v) => f.setAcc(it.code, { costRate: v })} /><NumField className="grow" label="Price" value={a.sellPrice} onChange={(v) => f.setAcc(it.code, { sellPrice: v })} suffix={cur} /></div>
        </div>) })}
      {!items.length && <p className="t-body c-secondary">No items come from suppliers. Choose them in Products and items.</p>}
    </>
  )
}

// The steps as one body; the screen around it differs per layout.
export function SupplierWizard({ initial, onDone, desk, children }) {
  const { save, cur } = useApp()
  const toast = useToast()
  const f = useSupplierForm(initial)
  const editing = !!initial
  const [step, setStep] = useState(0)
  const [err, setErr] = useState('')
  const last = step === STEPS.length - 1
  const finish = () => {
    if (!f.s.name.trim()) { setStep(0); setErr('Add a name.'); return }
    const out = save('suppliers', { ...f.s, id: f.s.id || uid(), name: f.s.name.trim() })
    toast(editing ? 'Supplier saved' : 'Supplier added'); onDone(out)
  }
  const next = () => { if (step === 0 && !f.s.name.trim()) { setErr('Add a name.'); return } setErr(''); if (last) finish(); else setStep(step + 1) }
  const Body = [DetailsStep, TaxStep, SheetsStep, AccessoriesStep][step]
  const goTo = (i) => { if (i > 0 && !f.s.name.trim()) { setErr('Add a name.'); return } setErr(''); setStep(i) }
  return children({
    step, title: STEPS[step], editing,
    bars: <div className="wiz-steps" role="tablist" aria-label={`Step ${step + 1} of ${STEPS.length}`}>{STEPS.map((l, i) => <button key={l} type="button" role="tab" aria-selected={i === step} aria-label={l} className={i <= step ? 'on' : ''} onClick={() => goTo(i)} />)}</div>,
    body: <Body f={f} cur={cur} desk={desk} err={err} />,
    back: step ? () => setStep(step - 1) : null,
    next, save: finish,
    nextLabel: last ? (editing ? 'Save' : 'Add supplier') : 'Continue',
  })
}

// Read-only summary blocks for the detail screen.
export function SupplierSummary({ s, desk, Card, Head }) {
  const { settings, cur } = useApp()
  const items = supplierItems(settings)
  const profiles = settings.profiles || []
  const t = s.tax || {}
  const contact = <Card key="c"><Head title="Contact" />{[['Phone', s.phone], ['Contact', s.contact], ['Location', s.location]].map(([l, v]) => <Line key={l} label={l} value={v || 'None'} />)}</Card>
  const taxes = <Card key="t"><Head title="Discount and taxes" /><Line label="Discount" value={discountText(t)} />{(t.levies || []).map((l, i) => <Line key={i} label={l.name || 'Levy'} value={`${l.pct || 0}%`} />)}<Line label="VAT" value={t.vatPct ? `${t.vatPct}%${t.vatOnLevies ? ', on levies too' : ''}` : 'None'} /><span className="t-small c-secondary" style={{ paddingTop: 8 }}>Each {cur} 1.00 of list price costs {cur} {costFactor(t).toFixed(2)}.</span></Card>
  const sheets = <Card key="s"><Head title="Sheet types" />
    {desk && <div className="etbl__head"><span className="grow">Name</span><span className="w120">Profile</span><span className="w100">Thickness</span><span className="w110 right">Cost / m</span><span className="w110 right">Price / m</span><span className="w130">Warranty</span></div>}
    {(s.products || []).map((p) => desk
      ? <div key={p.id} className="etbl__row srow"><span className="grow t-body-strong">{p.name || 'No name'}</span><span className="w120 t-body c-secondary">{profiles.find((x) => x.key === p.profileKey)?.name}</span><span className="w100 t-body c-secondary">{p.thickness}</span><span className="w110 right t-body">{p.costRate ? money(p.costRate) : ''}</span><span className="w110 right t-body-strong">{p.sellRate ? money(p.sellRate) : ''}</span><span className="w130 t-body c-secondary">{p.warranty}</span></div>
      : <div key={p.id} className="irow"><div className="irow__text"><span className="t-body-strong">{p.name || 'No name'}</span><span className="t-caption c-tertiary">{[profiles.find((x) => x.key === p.profileKey)?.name, p.thickness].filter(Boolean).join(', ')}</span></div><span className="t-body">{p.sellRate ? `${money(p.sellRate)} / m` : ''}</span></div>)}
    {!(s.products || []).length && <p className="t-body c-secondary">No sheets yet.</p>}</Card>
  const accs = <Card key="a"><Head title="Accessories" />
    {desk && <div className="etbl__head"><span className="grow">Item</span><span className="w100 right">Piece (m)</span><span className="w110 right">Cost / m</span><span className="w120 right">Price</span></div>}
    {items.map((it) => { const a = (s.accessories || []).find((x) => x.code === it.code) || {}; return desk
      ? <div key={it.code} className="etbl__row srow"><span className="grow t-body-strong">{it.name}</span><span className="w100 right t-body c-secondary">{a.lengthM}</span><span className="w110 right t-body">{a.costRate ? money(a.costRate) : ''}</span><span className="w120 right t-body-strong">{a.sellPrice ? money(a.sellPrice) : 'Default'}</span></div>
      : <Line key={it.code} label={it.name} value={a.sellPrice ? money(a.sellPrice) : 'Default'} /> })}</Card>
  return { contact, taxes, sheets, accs }
}

export const SupplierAvatar = ({ name, size = 44 }) => <span className="avatar" style={{ width: size, height: size }}>{initialsOf(name)}</span>
