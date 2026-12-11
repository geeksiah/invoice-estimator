import React from 'react'
import { useApp } from '../app/common.jsx'
import { SECTIONS, SECTION_VIEWS, useSupplier } from '../app/settings.jsx'
import { Button, Field, Icon, ListRow, NumField, Select, go, initialsOf } from '../ui/kit.jsx'
import { blankProduct, blankSupplier, money } from '../lib/model.js'
import { Card, Content, Screen, TopBar } from './parts.jsx'

export function SettingsPage({ section = 'company' }) {
  const View = SECTION_VIEWS[section] || SECTION_VIEWS.company
  const title = (SECTIONS.find(([k]) => k === section) || SECTIONS[0])[1]
  const Extra = section === 'messages' ? SECTION_VIEWS.sms : null
  return <Screen><TopBar title={title} /><Content style={{ paddingBottom: 60 }}><Card style={{ gap: 18 }}><View /></Card>{Extra && <Card style={{ gap: 18 }}><Extra /></Card>}</Content></Screen>
}

export function Suppliers() {
  const { suppliers, save } = useApp()
  return (
    <Screen>
      <TopBar title="Suppliers" />
      <Content style={{ paddingBottom: 60 }}>
        <Card list>{suppliers.length ? suppliers.map((s) => <ListRow key={s.id} href={`#/supplier/${s.id}`} initials={initialsOf(s.name)} title={s.name || 'New supplier'} meta={`${(s.products || []).length} sheets, ${(s.accessories || []).length} items`} />)
          : <p className="t-body c-secondary" style={{ padding: '14px 0' }}>Add each supplier with their rates.</p>}</Card>
        <Button size="large" icon="plus" block onClick={() => { const s = save('suppliers', blankSupplier()); go(`/supplier/${s.id}`) }}>Add supplier</Button>
      </Content>
    </Screen>
  )
}

export function Supplier({ id }) {
  const { settings, remove, cur } = useApp()
  const { s, update, setTax, setProduct, acc, setAcc, factor } = useSupplier(id)
  if (!s) return null
  const profiles = settings.profiles || []
  return (
    <Screen>
      <TopBar title={s.name || 'Supplier'} />
      <Content style={{ paddingBottom: 60 }}>
        <Card style={{ gap: 18 }}>
          <Field label="Name" value={s.name} onChange={(v) => update({ name: v })} />
          <Field label="Phone" value={s.phone} onChange={(v) => update({ phone: v })} inputMode="tel" />
        </Card>
        <Card style={{ gap: 18 }}>
          <span className="t-heading">Discount and tax</span>
          <div className="row" style={{ gap: 12 }}><NumField className="grow" label="Discount" value={s.tax.discountPct} onChange={(v) => setTax({ discountPct: v })} suffix="%" />
            <Select className="grow" label="Taken" value={s.tax.discountTiming} onChange={(v) => setTax({ discountTiming: v })} options={[{ value: 'beforeTax', label: 'Before tax' }, { value: 'afterTax', label: 'After tax' }]} /></div>
          {(s.tax.levies || []).map((l, i) => (
            <div key={i} className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
              <Field className="grow" label="Levy" value={l.name} onChange={(v) => setTax({ levies: s.tax.levies.map((x, j) => (j === i ? { ...x, name: v } : x)) })} />
              <NumField className="grow" label="Rate" value={l.pct} onChange={(v) => setTax({ levies: s.tax.levies.map((x, j) => (j === i ? { ...x, pct: v } : x)) })} suffix="%" />
            </div>))}
          <Button variant="ghost" size="small" icon="plus" onClick={() => setTax({ levies: [...(s.tax.levies || []), { name: '', pct: '' }] })}>Add levy</Button>
          <div className="row" style={{ gap: 12 }}><NumField className="grow" label="VAT" value={s.tax.vatPct} onChange={(v) => setTax({ vatPct: v })} suffix="%" />
            <Select className="grow" label="VAT on" value={s.tax.vatOnLevies ? 'y' : 'n'} onChange={(v) => setTax({ vatOnLevies: v === 'y' })} options={[{ value: 'n', label: 'Subtotal' }, { value: 'y', label: 'Subtotal and levies' }]} /></div>
          <span className="t-small c-secondary">Each {cur} 1.00 of list price costs {cur} {factor.toFixed(2)}.</span>
        </Card>
        <Card style={{ gap: 18 }}>
          <span className="t-heading">Sheets</span>
          {(s.products || []).map((p, i) => (
            <div key={p.id} className="col" style={{ gap: 12, paddingTop: i ? 18 : 0, borderTop: i ? '1px solid var(--border-default)' : 0 }}>
              <Field label="Name" value={p.name} onChange={(v) => setProduct(i, { name: v })} />
              <div className="row" style={{ gap: 12 }}><Select className="grow" label="Profile" value={p.profileKey} onChange={(v) => setProduct(i, { profileKey: v })} options={profiles.map((x) => ({ value: x.key, label: x.name }))} /><Field className="grow" label="Thickness" value={p.thickness} onChange={(v) => setProduct(i, { thickness: v })} /></div>
              <div className="row" style={{ gap: 12 }}><NumField className="grow" label="Cost / m" value={p.costRate} onChange={(v) => setProduct(i, { costRate: v })} suffix={cur} /><NumField className="grow" label="Price / m" value={p.sellRate} onChange={(v) => setProduct(i, { sellRate: v })} suffix={cur} /></div>
              <Field label="Warranty" value={p.warranty} onChange={(v) => setProduct(i, { warranty: v })} />
            </div>))}
          <Button variant="ghost" size="small" icon="plus" onClick={() => update((x) => ({ ...x, products: [...(x.products || []), blankProduct(settings)] }))}>Add sheet</Button>
        </Card>
        <Card style={{ gap: 18 }}>
          <span className="t-heading">Accessories</span>
          {settings.items.filter((it) => it.fromSupplier).map((it) => { const a = acc(it.code); return (
            <div key={it.code} className="col" style={{ gap: 10 }}>
              <span className="t-body-strong">{it.name}</span>
              <div className="row" style={{ gap: 10 }}><NumField className="grow" label="Piece (m)" value={a.lengthM} onChange={(v) => setAcc(it.code, { lengthM: v })} /><NumField className="grow" label="Cost / m" value={a.costRate} onChange={(v) => setAcc(it.code, { costRate: v })} /><NumField className="grow" label="Price" value={a.sellPrice} onChange={(v) => setAcc(it.code, { sellPrice: v })} /></div>
            </div>) })}
        </Card>
        <Button variant="danger" size="large" icon="trash" block onClick={() => { if (confirm('Delete this supplier?')) { remove('suppliers', s.id); go('/suppliers') } }}>Delete</Button>
      </Content>
    </Screen>
  )
}
