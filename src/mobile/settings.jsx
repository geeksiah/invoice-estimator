import React, { useState } from 'react'
import { useApp, useBulk } from '../app/common.jsx'
import { STEPS, SupplierSummary, SupplierWizard, supplierMeta } from '../app/suppliers.jsx'
import { RowMenu } from '../ui/pickers.jsx'
import { SECTIONS, SECTION_VIEWS } from '../app/settings.jsx'
import { Button, ListRow, Segmented, go, initialsOf } from '../ui/kit.jsx'
import { Bottom, Card, Content, Screen, TopBar } from './parts.jsx'

export function SettingsPage({ section = 'company' }) {
  const View = SECTION_VIEWS[section] || SECTION_VIEWS.company
  const title = (SECTIONS.find(([k]) => k === section) || SECTIONS[0])[1]
  const Extra = section === 'messages' ? SECTION_VIEWS.sms : null
  return <Screen><TopBar title={title} /><Content style={{ paddingBottom: 60 }}><Card style={{ gap: 18 }}><View /></Card>{Extra && <Card style={{ gap: 18 }}><Extra /></Card>}</Content></Screen>
}

export function Suppliers() {
  const { suppliers, archivedOf } = useApp()
  const [f, setF] = useState('All'); const [picking, setPicking] = useState(false)
  const archived = archivedOf('suppliers')
  const rows = f === 'Archived' ? archived : suppliers
  const bulk = useBulk('suppliers', rows, ['supplier', 'suppliers'])
  const right = rows.length ? (picking ? <button type="button" className="t-body-strong link-btn" onClick={() => { bulk.clear(); setPicking(false) }}>Done</button> : <button type="button" className="t-body-strong link-btn" onClick={() => setPicking(true)}>Select</button>) : null
  return (
    <Screen>
      <TopBar title={picking && bulk.count ? `${bulk.count} selected` : 'Suppliers'} right={right} />
      <Content style={{ paddingBottom: 120 }}>
        <Segmented value={f} onChange={(v) => { setF(v); bulk.clear() }} options={[{ value: 'All', label: `All ${suppliers.length}` }, { value: 'Archived', label: `Archived ${archived.length}` }]} />
        <Card list>{rows.length ? rows.map((x) => <ListRow key={x.id} href={`#/supplier/${x.id}`} selecting={picking} checked={bulk.has(x.id)} onCheck={(v) => bulk.toggle(x.id, v)} initials={initialsOf(x.name)} title={x.name || 'No name'} meta={supplierMeta(x)} status={x.archived ? 'Archived' : undefined} />)
          : <p className="t-body c-secondary" style={{ padding: '14px 0' }}>{f === 'Archived' ? 'Nothing archived.' : 'Add each supplier with their rates.'}</p>}</Card>
      </Content>
      {picking && bulk.count ? bulk.bar(f === 'Archived') : <Bottom><Button size="large" icon="plus" block onClick={() => go('/supplier/new')}>Add supplier</Button></Bottom>}
    </Screen>
  )
}

export function Supplier({ id }) {
  const { db } = useApp()
  const s = db.suppliers?.[id]
  const bulk = useBulk('suppliers', s ? [s] : [], ['supplier', 'suppliers'])
  if (!s || s.deleted) return <Screen><TopBar title="Supplier" /><Content><p className="t-body c-secondary">This supplier is no longer here.</p></Content></Screen>
  const sum = SupplierSummary({ s, Card: ({ children }) => <Card style={{ gap: 2 }}>{children}</Card>, Head: ({ title }) => <span className="t-heading" style={{ paddingBottom: 6 }}>{title}</span> })
  const actions = bulk.actionsFor(s, [{ label: 'Edit', icon: 'edit', run: () => go(`/supplier/${s.id}/edit`) }]).map((a) => (a.label === 'Delete' ? { ...a, run: async () => { if (await bulk.del([s.id])) go('/suppliers') } } : a.label === 'Archive' ? { ...a, run: () => { bulk.archive([s.id]); go('/suppliers') } } : a))
  return (
    <Screen>
      <TopBar title={s.name || 'Supplier'} sub={s.archived ? 'Archived' : undefined} onBack={() => go('/suppliers')} right={<RowMenu size="medium" actions={actions} />} />
      <Content style={{ paddingBottom: 120 }}>{sum.contact}{sum.taxes}{sum.sheets}{sum.accs}</Content>
      <Bottom><Button size="large" variant="secondary" icon="edit" block onClick={() => go(`/supplier/${s.id}/edit`)}>Edit supplier</Button></Bottom>
    </Screen>
  )
}

export function SupplierForm({ id }) {
  const { db } = useApp()
  const initial = id !== 'new' ? db.suppliers?.[id] : null
  const close = () => go(initial ? `/supplier/${id}` : '/suppliers')
  return (
    <SupplierWizard initial={initial} onDone={(n) => go(`/supplier/${n.id}`)}>{(w) => (
      <Screen>
        <TopBar title={w.editing ? 'Edit supplier' : 'Add supplier'} onBack={w.back || close} />
        <div style={{ padding: '0 20px 18px' }}>{w.bars}</div>
        <Content style={{ paddingBottom: 120 }}>
          <h2 className="t-title-m">{w.title}</h2>
          <Card style={{ gap: 18 }}>{w.body}</Card>
        </Content>
        <Bottom><div className="row" style={{ gap: 10 }}>{w.editing && w.step < STEPS.length - 1 && <Button size="large" variant="secondary" className="grow" onClick={w.save}>Save</Button>}<Button size="large" className="grow" onClick={w.next}>{w.nextLabel}</Button></div></Bottom>
      </Screen>)}
    </SupplierWizard>
  )
}
