import React, { useMemo, useRef, useState } from 'react'
import { useApp, useActions, useBulk, useDashboard, useDraft, message, links, sendSms } from '../app/common.jsx'
import { Button, ButtonLink, Chip, ChargeField, Circle, Field, Icon, Line, ListRow, Logo, Segmented, Select, TextArea, go, initialsOf, useToast } from '../ui/kit.jsx'
import { CLIENT_STATUSES, docLabel, dueLabel, greeting, money, paidOf, payStatus, shortDate } from '../lib/model.js'
import { demoData } from '../lib/demo.js'
import { fileToDataUrl, fmtPhone, todayISO, addDays, uid } from '../lib/util.js'
import { Checkbox, DateField, RowMenu, SelectionBar, useConfirm, useSelection } from '../ui/pickers.jsx'
import { Bottom, Card, Content, Screen, Section, Steps, TopBar } from './parts.jsx'

export const CURRENCIES = [['GHS', 'Ghana cedi (GHS ₵)'], ['NGN', 'Naira (NGN)'], ['KES', 'Kenya shilling (KES)'], ['XOF', 'CFA franc (XOF)'], ['USD', 'US dollar (USD)'], ['GBP', 'Pound (GBP)']]
export const SWATCHES = ['#17181C', '#1F3A8A', '#0F6E54', '#B42318', '#C2620C', '#5B3FB8']
const estMeta = (e) => `${e.kind === 'wood' ? 'Wood' : 'Roofing'}${e.site ? `, ${e.site}` : ''}`

// ------------------------------------------------------------------ home --
export function Home() {
  const { settings, estimates, total, cur } = useApp()
  const d = useDashboard()
  const first = (settings.ownerName || '').split(' ')[0]
  return (
    <Screen>
      <Content tabs loose>
        <div className="m-header">
          <a href="#/account" aria-label="Account and settings"><Logo settings={settings} /></a>
          <div className="col grow"><span className="t-small c-secondary trunc">{settings.name}</span><span className="t-heading">{greeting()}{first ? `, ${first}` : ''}</span></div>
          <Circle icon="bell" href="#/reminders" label="Reminders" />
        </div>
        <Card style={{ padding: 22, gap: 6 }}>
          <span className="t-small c-secondary">Pending</span>
          <span className="t-display-m">{cur} {money(d.pending)}</span>
          <span className="t-small c-secondary">{d.openCount} estimate{d.openCount === 1 ? '' : 's'} awaiting reply</span>
        </Card>
        <Section title="Today" action="See all" href="#/reminders">
          <Card list>{d.due.length ? d.due.slice(0, 3).map((f) => <ListRow key={f.id} href={f.estimateId ? `#/e/${f.estimateId}` : f.projectId ? `#/project/${f.projectId}` : '#/reminders'} initials={initialsOf(f.clientName)} title={f.note} meta={f.clientName} status={dueLabel(f.due)} />)
            : <p className="t-body c-secondary" style={{ padding: '14px 0' }}>Nothing due today.</p>}</Card>
        </Section>
        <Section title="Recent" action="See all" href="#/estimates">
          <Card list>{estimates.length ? estimates.slice(0, 3).map((e) => <ListRow key={e.id} href={`#/e/${e.id}`} initials={initialsOf(e.clientName)} title={e.clientName || 'No customer'} meta={estMeta(e)} amount={money(total(e))} status={e.status} />)
            : <p className="t-body c-secondary" style={{ padding: '14px 0' }}>Tap New to make your first estimate.</p>}</Card>
        </Section>
      </Content>
    </Screen>
  )
}

// ----------------------------------------------------------------- setup --
export function Setup() {
  const { settings, saveSettings, importAll } = useApp()
  const [step, setStep] = useState(1)
  const [s, setS] = useState(settings)
  const [invite, setInvite] = useState('')
  const file = useRef(null); const saved = useRef(null); const toast = useToast()
  const set = (patch) => setS((x) => ({ ...x, ...patch }))
  const finish = () => { saveSettings({ ...s, setupDone: true, team: [...(s.team || []), ...invite.split(/[\s,;]+/).filter((e) => e.includes('@')).map((email) => ({ name: '', email, role: 'Staff' }))] }); go('/') }
  return (
    <Screen>
      <div className="m-steps" style={{ paddingTop: 10 }}>{[1, 2, 3].map((i) => <span key={i} className={i <= step ? 'on' : ''} />)}</div>
      <Content loose>
        {step === 1 && <>
          <div className="col" style={{ gap: 6, paddingTop: 8 }}><h1 className="t-title-l">Your company</h1><p className="t-body c-secondary">Shown on every estimate.</p></div>
          <div className="row" style={{ gap: 16 }}>
            <button type="button" className="upload" onClick={() => file.current?.click()} aria-label="Add logo">{s.logo ? <img src={s.logo} alt="" /> : <Icon name="plus" size={22} />}</button>
            <div className="col" style={{ gap: 2 }}><span className="t-body-strong">{s.logo ? 'Change logo' : 'Add logo'}</span><span className="t-small c-secondary">PNG or JPG</span></div>
            <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ logo: await fileToDataUrl(f) }) }} />
          </div>
          <div className="col" style={{ gap: 18 }}>
            <Field label="Name" value={s.name} onChange={(v) => set({ name: v })} placeholder="Company name" autoFocus />
            <Field label="Phone" value={s.phone} onChange={(v) => set({ phone: v })} inputMode="tel" />
            <Field label="Email" value={s.email} onChange={(v) => set({ email: v })} type="email" />
            <Select label="Currency" value={s.currency} onChange={(v) => set({ currency: v })} options={CURRENCIES.map(([value, label]) => ({ value, label }))} />
          </div>
          <div className="col" style={{ gap: 12 }}>
            <span className="t-small c-secondary">Brand colour</span>
            <div className="row" style={{ justifyContent: 'space-between' }}>{SWATCHES.map((h) => <button key={h} type="button" aria-label={h} className={`swatch m-swatch ${s.brandColor === h ? 'swatch--on' : ''}`} onClick={() => set({ brandColor: h })}><span style={{ background: h }} /></button>)}</div>
          </div>
          <Button variant="ghost" size="small" icon="download" onClick={() => saved.current?.click()}>Bring in a saved file</Button>
          <input ref={saved} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const d = JSON.parse(await f.text()); importAll(d); toast('File brought in'); if (d.settings?.[0]?.setupDone) go('/'); else setS((x) => ({ ...x, ...(d.settings?.[0] || {}) })) } catch { toast('That file could not be read') } }} />
        </>}
        {step === 2 && <>
          <div className="col" style={{ gap: 6, paddingTop: 8 }}><h1 className="t-title-l">Your prices</h1><p className="t-body c-secondary">Used for new estimates.</p></div>
          <div className="col" style={{ gap: 20 }}>
            {[['workmanship', 'Workmanship'], ['transport', 'Transport'], ['income', 'Income']].map(([k, l]) => <ChargeField key={k} label={l} currency={s.currency} value={s.roofDefaults[k]} base={0} onChange={(v) => set({ roofDefaults: { ...s.roofDefaults, [k]: v } })} />)}
            <Field label="Deposit before work" value={s.depositPct} onChange={(v) => set({ depositPct: v })} suffix="%" inputMode="decimal" />
          </div>
        </>}
        {step === 3 && <>
          <div className="col" style={{ gap: 6, paddingTop: 8 }}><h1 className="t-title-l">Your team</h1><p className="t-body c-secondary">Invite people by email. You can do this later.</p></div>
          <TextArea label="Emails" value={invite} onChange={setInvite} placeholder="kofi@company.com" rows={3} />
          <Button variant="ghost" size="small" onClick={() => { importAll(demoData()); go('/') }}>Try with sample data</Button>
        </>}
      </Content>
      <Bottom>
        {step < 3 ? <Button size="large" block disabled={step === 1 && !s.name.trim()} onClick={() => { if (step === 1) saveSettings({ ...s }); setStep(step + 1) }}>Continue</Button>
          : <Button size="large" block onClick={finish}>Finish</Button>}
      </Bottom>
    </Screen>
  )
}
export function DemoLoader() { const { importAll } = useApp(); React.useEffect(() => { importAll(demoData()); go('/') }, []); return null } // eslint-disable-line

// --------------------------------------------------------------- account --
function Group({ title, items }) {
  return (
    <div className="col" style={{ gap: 10 }}>
      <span className="t-small c-secondary">{title}</span>
      <Card style={{ padding: '4px 16px' }} className="rows">
        {items.map(([ic, l, v, href]) => (
          <a key={l} href={href} className="row" style={{ gap: 14, padding: '12px 0' }}>
            <span className="circle" style={{ width: 36, height: 36, background: 'var(--bg-subtle)' }}><Icon name={ic} size={18} /></span>
            <span className="t-body grow">{l}</span>{v && <span className="t-small c-secondary">{v}</span>}<Icon name="chevronRight" size={18} className="c-tertiary" />
          </a>
        ))}
      </Card>
    </div>
  )
}
export function Account() {
  const { settings, suppliers, user, signOut } = useApp()
  return (
    <Screen>
      <TopBar title="Account" />
      <Content style={{ paddingBottom: 60 }}>
        <Card>
          <div className="row" style={{ gap: 14 }}>
            <Logo settings={settings} size={52} radius={14} font="500 15px/22px var(--font)" />
            <div className="col grow"><span className="t-heading">{settings.name}</span><span className="t-small c-secondary">{[settings.ownerName, 'Owner'].filter(Boolean).join(', ')}</span></div>
            <a href="#/settings/company" className="t-small-strong c-secondary">Edit</a>
          </div>
        </Card>
        <Group title="Business" items={[['truck', 'Suppliers and rates', String(suppliers.length), '#/suppliers'], ['ruler', 'Products and items', null, '#/settings/products'], ['sliders', 'Price defaults', null, '#/settings/prices'], ['file', 'Documents', null, '#/settings/invoice']]} />
        <Group title="Team" items={[['users', 'Members', String((settings.team || []).length || ''), '#/settings/team'], ['chat', 'Messages and SMS', null, '#/settings/messages'], ['bell', 'Reminders', null, '#/reminders']]} />
        <Group title="Data" items={[['download', 'Backup', null, '#/settings/backup'], ['link', 'Client tracking', settings.trackShowsPayments ? 'On' : 'Off', '#/settings/messages']]} />
        {user && <Button variant="secondary" size="large" icon="logout" block onClick={signOut}>Sign out</Button>}
      </Content>
    </Screen>
  )
}

// ------------------------------------------------------------ list pages --
// Lists share one layout: search, filters (with Archived), and a Select mode
// that adds checkboxes and a bar to archive, restore or delete many at once.
function ListPage({ title, filter, setFilter, filters, q, setQ, children, empty, bulk, picking, setPicking }) {
  const archivedView = filter === 'Archived'
  return (
    <Screen>
      <Content tabs>
        <div className="row" style={{ paddingTop: 8, gap: 12 }}><h1 className="t-title-l grow">{picking ? (bulk.count ? `${bulk.count} selected` : 'Select') : title}</h1>
          {bulk && children.length > 0 && (picking
            ? <><button type="button" className="t-body-strong link-btn" onClick={() => bulk.setAll(!bulk.all)}>{bulk.all ? 'None' : 'All'}</button><button type="button" className="t-body-strong link-btn" onClick={() => { bulk.clear(); setPicking(false) }}>Done</button></>
            : <button type="button" className="t-body-strong link-btn" onClick={() => setPicking(true)}>Select</button>)}</div>
        <div className="field__box" style={{ background: 'var(--bg-surface)', borderRadius: 999, height: 48 }}><Icon name="search" size={18} className="c-tertiary" /><input className="field__input" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
        {filters && <div className="h-scroll"><Segmented value={filter} onChange={setFilter} options={filters} fill={false} /></div>}
        <Card list>{children.length ? children : <p className="t-body c-secondary" style={{ padding: '14px 0' }}>{archivedView ? 'Nothing archived.' : empty}</p>}</Card>
      </Content>
      {bulk && bulk.bar(archivedView)}
    </Screen>
  )
}
const useList = (col, items, archived, noun, match, status = (r) => r.status) => {
  const [f, setF] = useState('All'); const [q, setQ] = useState(''); const [picking, setPicking] = useState(false)
  const rows = (f === 'Archived' ? archived : items).filter((r) => (f === 'All' || f === 'Archived' || status(r) === f) && (!q || match(r).toLowerCase().includes(q.toLowerCase())))
  const bulk = useBulk(col, rows, noun)
  const pick = (r) => (picking ? { selecting: true, checked: bulk.has(r.id), onCheck: (v) => bulk.toggle(r.id, v) } : {})
  return { f, setF, q, setQ, rows, bulk, picking, setPicking, pick, page: { filter: f, setFilter: setF, q, setQ, bulk, picking, setPicking } }
}
const withArchived = (opts, n) => [...opts, { value: 'Archived', label: n ? `Archived ${n}` : 'Archived' }]
export function Estimates() {
  const { estimates, total, archivedOf, settings } = useApp()
  const archived = archivedOf('estimates')
  const L = useList('estimates', estimates, archived, ['estimate', 'estimates'], (e) => `${e.clientName} ${e.site} ${e.number}`)
  return <ListPage title="Estimates" {...L.page} filters={withArchived(['All', 'Draft', 'Sent', 'Won', 'Lost'], archived.length)} empty="No estimates here.">
    {L.rows.map((e) => <ListRow key={e.id} href={`#/e/${e.id}`} {...L.pick(e)} initials={initialsOf(e.clientName)} title={e.clientName || 'No customer'} meta={`${docLabel(e, settings)}, ${shortDate(e.date)}`} amount={money(total(e))} status={e.archived ? 'Archived' : e.status} />)}
  </ListPage>
}
export function Clients() {
  const { clients, archivedOf } = useApp()
  const archived = archivedOf('clients')
  const L = useList('clients', clients, archived, ['client', 'clients'], (c) => `${c.name} ${c.location} ${c.phone}`)
  return <ListPage title="Clients" {...L.page} filters={withArchived(['All', ...CLIENT_STATUSES], archived.length)} empty="No clients here.">
    {L.rows.map((c) => <ListRow key={c.id} href={`#/client/${c.id}`} {...L.pick(c)} initials={initialsOf(c.name)} title={c.name || 'No name'} meta={[c.location, fmtPhone(c.phone)].filter(Boolean).join(', ')} status={c.archived ? 'Archived' : c.status} />)}
  </ListPage>
}
export function Projects() {
  const { projects, projectTotal, archivedOf } = useApp()
  const archived = archivedOf('projects')
  const L = useList('projects', projects, archived, ['project', 'projects'], (p) => `${p.title} ${p.clientName}`, () => 'All')
  return <ListPage title="Projects" {...L.page} filters={withArchived(['All'], archived.length)} empty="Projects start when a customer accepts an estimate.">
    {L.rows.map((p) => { const done = p.stages.filter((s) => s.done).length; return <ListRow key={p.id} href={`#/project/${p.id}`} {...L.pick(p)} initials={initialsOf(p.clientName)} title={p.title} meta={`${p.clientName}, ${done} of ${p.stages.length} done`} amount={money(projectTotal(p))} status={p.archived ? 'Archived' : payStatus({ ...p, total: projectTotal(p) }) || p.status} /> })}
  </ListPage>
}

export function Client({ id }) {
  const { settings, estimates, projects, total } = useApp()
  const act = useActions(); const toast = useToast()
  const [c, update] = useDraft('clients', id)
  const bulk = useBulk('clients', c ? [c] : [], ['client', 'clients'])
  if (!c) return <Screen><TopBar title="Client" /><Content><p className="t-body c-secondary">This client is no longer here.</p></Content></Screen>
  const mine = estimates.filter((e) => e.clientId === c.id)
  const seed = { clientId: c.id, clientName: c.name, phone: c.phone, site: c.location }
  const text = message(settings, 'msgFollowup', { name: c.name })
  const l = links(settings, c.phone, text)
  return (
    <Screen>
      <TopBar title="Client" />
      <Content>
        <Card style={{ gap: 20 }}>
          <div className="row" style={{ gap: 14 }}><span className="avatar" style={{ width: 52, height: 52, font: '500 15px/22px var(--font)' }}>{initialsOf(c.name)}</span>
            <div className="col grow"><span className="t-title-m trunc">{c.name || 'New client'}</span><span className="t-small c-secondary">{c.location}</span></div><Chip>{c.status}</Chip></div>
          {c.phone && <div className="row" style={{ gap: 8 }}>
            <ButtonLink href={l.wa} size="small" icon="chat" target="_blank" rel="noreferrer">WhatsApp</ButtonLink>
            <ButtonLink href={l.tel} size="small" variant="secondary" icon="phone">Call</ButtonLink>
            <Button size="small" variant="secondary" icon="send" onClick={async () => { try { if ((await sendSms(settings, c.phone, text)) === 'sent') toast('SMS sent') } catch (e) { toast(e.message) } }}>SMS</Button></div>}
        </Card>
        <Card style={{ gap: 18 }}>
          <Field label="Name" value={c.name} onChange={(v) => update({ name: v })} />
          <Field label="Phone" value={c.phone} onChange={(v) => update({ phone: v })} inputMode="tel" />
          <Field label="Site" value={c.location} onChange={(v) => update({ location: v })} />
          <Select label="Status" value={c.status} onChange={(v) => update({ status: v })} options={CLIENT_STATUSES} />
          <TextArea label="Notes" value={c.notes} onChange={(v) => update({ notes: v })} rows={3} />
        </Card>
        <Section title="Estimates">
          <Card list>{mine.length ? mine.map((e) => <ListRow key={e.id} href={`#/e/${e.id}`} initials={e.kind === 'wood' ? 'W' : 'R'} title={estMeta(e)} meta={shortDate(e.date)} amount={money(total(e))} status={e.status} />) : <p className="t-body c-secondary" style={{ padding: '14px 0' }}>None yet.</p>}</Card>
          <div className="row" style={{ gap: 10 }}><Button variant="secondary" icon="plus" className="grow" onClick={() => act.newRoof(seed)}>Roofing</Button><Button variant="secondary" icon="plus" className="grow" onClick={() => act.newWood(seed)}>Wood</Button></div>
        </Section>
        {projects.filter((p) => p.clientId === c.id).map((p) => <ListRow key={p.id} href={`#/project/${p.id}`} initials="P" title={p.title} meta="Project" />)}
        <div className="row" style={{ gap: 10 }}>
          <Button variant="secondary" size="large" icon={c.archived ? 'restore' : 'archive'} className="grow" onClick={() => { bulk.archive([c.id], !c.archived); if (!c.archived) go('/clients') }}>{c.archived ? 'Restore' : 'Archive'}</Button>
          <Button variant="danger" size="large" icon="trash" className="grow" onClick={async () => { if (await bulk.del([c.id], mine.length ? `Their ${mine.length} estimates stay.` : undefined)) go('/clients') }}>Delete</Button></div>
      </Content>
    </Screen>
  )
}

// ------------------------------------------------------------- reminders --
export function Reminders({ adding }) {
  const { followups, clients, save, remove, db } = useApp()
  const confirm = useConfirm(); const toast = useToast()
  const [note, setNote] = useState(''); const [due, setDue] = useState(addDays(todayISO(), 1)); const [cid, setCid] = useState('')
  const [view, setView] = useState('Open'); const [picking, setPicking] = useState(false)
  const open = followups.filter((f) => (view === 'Open' ? !f.done : f.done))
  const sel = useSelection(open.map((f) => f.id))
  const markDone = (ids, done = true) => { ids.forEach((id) => { const f = db.followups[id]; if (f) save('followups', { ...f, done }) }); toast(done ? `${ids.length === 1 ? 'Reminder' : `${ids.length} reminders`} done` : 'Moved back to open'); sel.clear() }
  const del = async (ids) => { if (!(await confirm({ title: ids.length === 1 ? 'Delete this reminder?' : `Delete ${ids.length} reminders?`, message: "This can't be undone." }))) return; ids.forEach((id) => remove('followups', id)); toast('Deleted'); sel.clear() }
  const add = () => { const c = clients.find((x) => x.id === cid); save('followups', { id: uid(), note: note.trim() || 'Follow up', due, done: false, clientId: cid, clientName: c?.name || '', phone: c?.phone || '' }); setNote(''); go('/reminders') }
  return (
    <Screen>
      <TopBar title="Reminders" />
      <Content>
        <Card style={{ gap: 18 }}>
          <span className="t-heading">New reminder</span>
          <Field label="Remind me to" value={note} onChange={setNote} placeholder="Call about deposit" autoFocus={adding} />
          <div className="row" style={{ gap: 12 }}><DateField className="grow" label="Date" value={due} onChange={setDue} />
            <Select className="grow" label="Client" value={cid} onChange={setCid} options={[{ value: '', label: 'None' }, ...clients.map((c) => ({ value: c.id, label: c.name }))]} /></div>
          <Button icon="plus" block onClick={add}>Add reminder</Button>
        </Card>
        <div className="row" style={{ gap: 12 }}><div className="grow"><Segmented fill={false} value={view} onChange={(v) => { setView(v); sel.clear() }} options={['Open', 'Done']} /></div>
          {open.length > 0 && (picking ? <><button type="button" className="t-body-strong link-btn" onClick={() => sel.setAll(!sel.all)}>{sel.all ? 'None' : 'All'}</button><button type="button" className="t-body-strong link-btn" onClick={() => { sel.clear(); setPicking(false) }}>Done</button></>
            : <button type="button" className="t-body-strong link-btn" onClick={() => setPicking(true)}>Select</button>)}</div>
        <Card list className="rows">{open.length ? open.map((f) => (
          <div key={f.id} className="lrow" onClick={picking ? () => sel.toggle(f.id) : undefined} style={picking ? { cursor: 'pointer' } : undefined}>
            {picking ? <Checkbox checked={sel.has(f.id)} onChange={(v) => sel.toggle(f.id, v)} label={`Select ${f.note}`} />
              : <button type="button" className={`circle ${f.done ? 'circle--done' : ''}`} style={{ width: 26, height: 26, boxShadow: 'inset 0 0 0 1.5px var(--border-strong)' }} aria-label={f.done ? 'Mark open' : 'Mark done'} onClick={() => markDone([f.id], !f.done)}>{f.done && <Icon name="check" size={14} />}</button>}
            <span className="lrow__text"><span className="lrow__title">{f.note}</span><span className="lrow__meta">{[f.clientName, shortDate(f.due)].filter(Boolean).join(', ')}</span></span>
            {!f.done && dueLabel(f.due) && <Chip>{dueLabel(f.due)}</Chip>}
            {!picking && <RowMenu actions={[{ label: f.done ? 'Mark open' : 'Mark done', icon: 'check', run: () => markDone([f.id], !f.done) }, { label: 'Delete', icon: 'trash', danger: true, run: () => del([f.id]) }]} />}
          </div>)) : <p className="t-body c-secondary" style={{ padding: '14px 0' }}>{view === 'Open' ? 'No reminders.' : 'Nothing done yet.'}</p>}</Card>
        <SelectionBar count={sel.count} onClear={sel.clear} actions={[view === 'Open' ? { label: 'Mark done', run: () => markDone(sel.list) } : { label: 'Mark open', run: () => markDone(sel.list, false) }, { label: 'Delete', danger: true, run: () => del(sel.list) }]} />
      </Content>
    </Screen>
  )
}
