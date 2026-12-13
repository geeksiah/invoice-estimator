// Settings sections, shared by the phone pages and the desktop Settings screen.
// `desk` lays fields out side by side; on the phone they stack.
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { sendSms, useApp, useDraft } from './common.jsx'
import { Bar, Button, ChargeField, Chip, Field, Icon, NumField, Segmented, Select, Switch, TextArea, Logo, go, useToast, initialsOf } from '../ui/kit.jsx'
import { DOC_TYPES, blankProduct, defaultDocType, docSettings, money } from '../lib/model.js'
import { costFactor } from '../lib/calc.js'
import { fileToDataUrl, safeFile, todayISO, uid } from '../lib/util.js'
import { cloudConfig, saveCloudConfig, supabase } from '../lib/store.jsx'

export const CURRENCIES = [['GHS', 'Ghana cedi (GHS ₵)'], ['NGN', 'Naira (NGN)'], ['KES', 'Kenya shilling (KES)'], ['XOF', 'CFA franc (XOF)'], ['USD', 'US dollar (USD)'], ['GBP', 'Pound (GBP)']]
export const SWATCHES = ['#17181C', '#1F3A8A', '#0F6E54', '#B42318', '#C2620C', '#5B3FB8']
export const SECTIONS = [['company', 'Company'], ['prices', 'Price defaults'], ['products', 'Products and items'], ['invoice', 'Documents'], ['team', 'Team'], ['messages', 'Messages and SMS'], ['backup', 'Backup']]

const Rows = ({ desk, children }) => <div style={{ display: 'flex', flexDirection: desk ? 'row' : 'column', gap: desk ? 16 : 18 }}>{React.Children.map(children, (c) => c && <div style={{ flex: '1 1 0', minWidth: 0 }}>{c}</div>)}</div>
export const Head = ({ title, sub }) => <div className="col" style={{ gap: 2 }}><span className="t-heading">{title}</span>{sub && <span className="t-small c-secondary">{sub}</span>}</div>

export function CompanySection({ desk }) {
  const { settings: s, saveSettings: set } = useApp()
  const file = useRef(null)
  return (
    <>
      <Head title="Company" sub="Shown on every estimate and PDF." />
      <div className="row" style={{ gap: 12 }}>
        <Logo settings={s} size={64} radius={16} font="600 17px/24px var(--font)" />
        <Button variant="secondary" size="small" onClick={() => file.current?.click()}>Change logo</Button>
        {s.logo && <Button variant="ghost" size="small" onClick={() => set({ logo: '' })}>Remove</Button>}
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ logo: await fileToDataUrl(f) }) }} />
      </div>
      <Rows desk={desk}><Field label="Name" value={s.name} onChange={(v) => set({ name: v })} /><Field label="Phone" value={s.phone} onChange={(v) => set({ phone: v })} /></Rows>
      <Rows desk={desk}><Field label="Email" value={s.email} onChange={(v) => set({ email: v })} /><Field label="Address" value={s.address} onChange={(v) => set({ address: v })} /></Rows>
      <Rows desk={desk}><Select label="Currency" value={s.currency} onChange={(v) => set({ currency: v })} options={CURRENCIES.map(([value, label]) => ({ value, label }))} />
        <Select label="Country code" value={s.countryCode} onChange={(v) => set({ countryCode: v })} options={[['233', '+233'], ['234', '+234'], ['254', '+254'], ['225', '+225'], ['1', '+1'], ['44', '+44']].map(([value, label]) => ({ value, label }))} /></Rows>
      {!desk && <Field label="Your name" value={s.ownerName} onChange={(v) => set({ ownerName: v })} />}
      <div className="col" style={{ gap: 10 }}>
        <span className="t-small c-secondary">Brand colour</span>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          {SWATCHES.map((h) => <button key={h} type="button" aria-label={h} className={`swatch ${s.brandColor === h ? 'swatch--on' : ''}`} onClick={() => set({ brandColor: h })}><span style={{ background: h }} /></button>)}
          <label className="row t-small-strong c-secondary" style={{ height: 40, padding: '0 14px', borderRadius: 999, background: 'var(--bg-subtle)', gap: 8, cursor: 'pointer' }}>
            {s.brandColor}<input type="color" value={s.brandColor} onChange={(e) => set({ brandColor: e.target.value.toUpperCase() })} style={{ width: 0, height: 0, opacity: 0, border: 0, padding: 0 }} /></label>
        </div>
      </div>
    </>
  )
}

export function PricesSection({ desk }) {
  const { settings: s, saveSettings: set, cur } = useApp()
  const r = (k, l) => <ChargeField label={l} currency={cur} value={s.roofDefaults[k]} base={0} onChange={(v) => set({ roofDefaults: { ...s.roofDefaults, [k]: v } })} />
  const w = (k, l) => <ChargeField label={l} currency={cur} value={s.woodDefaults[k]} base={0} onChange={(v) => set({ woodDefaults: { ...s.woodDefaults, [k]: v } })} />
  return (
    <>
      <Head title="Price defaults" sub="Used for new estimates." />
      <Rows desk={desk}>{r('workmanship', 'Roofing workmanship')}{r('income', 'Roofing income')}{r('transport', 'Transport')}</Rows>
      <Rows desk={desk}>{w('workmanship', 'Wood workmanship')}{w('income', 'Wood income')}{w('transport', 'Wood transport')}</Rows>
      <Rows desk={desk}><NumField label="Deposit before work" value={s.depositPct} onChange={(v) => set({ depositPct: v })} suffix="%" />{desk && <span />}{desk && <span />}</Rows>
    </>
  )
}

export function ProductsSection({ desk }) {
  const { settings: s, saveSettings: set, cur } = useApp()
  const setItem = (i, patch) => set({ items: s.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) })
  return (
    <>
      <Head title="Sheet profiles" sub="Each profile gets its own count on the cutting list." />
      <div className="col" style={{ gap: 10 }}>
        {(s.profiles || []).map((p, i) => (
          <div key={p.key} className="row" style={{ gap: 10 }}>
            <Field className="grow" value={p.name} aria-label="Profile name" onChange={(v) => set({ profiles: s.profiles.map((x, j) => (j === i ? { ...x, name: v } : x)) })} />
            {s.profiles.length > 1 && <button type="button" className="circle" style={{ width: 40, height: 40, background: 'var(--bg-subtle)' }} aria-label="Remove profile" onClick={() => set({ profiles: s.profiles.filter((_, j) => j !== i) })}><Icon name="trash" size={16} /></button>}
          </div>
        ))}
        <Button variant="ghost" size="small" icon="plus" onClick={() => set({ profiles: [...(s.profiles || []), { key: `p${uid().slice(0, 6)}`, name: 'New profile' }] })}>Add profile</Button>
      </div>
      <Head title="Items" sub="Price per piece. Supplier prices replace these where set." />
      <div className="col rows">
        {s.items.map((it, i) => (
          <div key={it.code} style={{ display: 'grid', gridTemplateColumns: desk ? '2fr 1.2fr 1.2fr 1fr 40px' : '1fr 1fr', gap: 10, padding: '10px 0', alignItems: 'end' }}>
            <Field label={desk && i ? undefined : 'Item'} value={it.name} onChange={(v) => setItem(i, { name: v })} />
            <Field label={desk && i ? undefined : 'Unit'} value={it.unit} onChange={(v) => setItem(i, { unit: v })} />
            <Select label={desk && i ? undefined : 'Group'} value={it.group} onChange={(v) => setItem(i, { group: v })} options={['Accessories', 'Fixings']} />
            <NumField label={desk && i ? undefined : 'Price'} value={it.price} onChange={(v) => setItem(i, { price: v })} suffix={cur} />
            <button type="button" className="circle" style={{ width: 40, height: 52, background: 'none' }} aria-label={`Remove ${it.name}`} onClick={() => set({ items: s.items.filter((_, j) => j !== i) })}><Icon name="trash" size={16} className="c-tertiary" /></button>
          </div>
        ))}
      </div>
      <Button variant="ghost" size="small" icon="plus" onClick={() => set({ items: [...s.items, { code: uid().slice(0, 8), name: 'New item', group: 'Fixings', unit: 'Pieces', price: '' }] })}>Add item</Button>
      <Head title="Wood items" />
      <div className="col" style={{ gap: 10 }}>
        {s.woodItems.map((w, i) => (
          <div key={i} className="row" style={{ gap: 10 }}>
            <Field className="grow" value={w.name} aria-label="Wood item" onChange={(v) => set({ woodItems: s.woodItems.map((x, j) => (j === i ? { ...x, name: v } : x)) })} />
            <NumField value={w.price} aria-label="Price" suffix={cur} onChange={(v) => set({ woodItems: s.woodItems.map((x, j) => (j === i ? { ...x, price: v } : x)) })} />
          </div>
        ))}
        <Button variant="ghost" size="small" icon="plus" onClick={() => set({ woodItems: [...s.woodItems, { name: '', price: '' }] })}>Add wood item</Button>
      </div>
    </>
  )
}

export function InvoiceSection({ desk }) {
  const { settings: s, saveSettings: set } = useApp()
  const [type, setType] = useState(() => defaultDocType(s))
  const d = docSettings(s, type)
  const label = DOC_TYPES.find((x) => x.value === type).label
  const setDoc = (patch) => set({ docs: { ...(s.docs || {}), [type]: { ...d, ...patch } } })
  return (
    <>
      <Head title="Documents" sub="Pick the type each time you make one." />
      <Segmented value={type} onChange={setType} options={DOC_TYPES} fill={!desk} label="Document type" />
      <Rows desk={desk}><Field label="Title on PDF" value={d.title} onChange={(v) => setDoc({ title: v })} />
        <NumField label="Valid for" value={d.validDays} onChange={(v) => setDoc({ validDays: v })} suffix="days" placeholder="No limit" /><Field label="Number prefix" value={d.prefix} onChange={(v) => setDoc({ prefix: v.toUpperCase().replace(/[^A-Z0-9]/g, '') })} /></Rows>
      <TextArea label={`${label} terms`} value={d.terms} onChange={(v) => setDoc({ terms: v })} rows={5} />
      <div className="row" style={{ gap: 12 }}><span className="t-body grow">New documents start as</span>
        <div style={{ width: desk ? 220 : 170 }}><Select value={defaultDocType(s)} onChange={(v) => set({ docDefault: v })} options={DOC_TYPES} sheetTitle="New documents start as" /></div></div>
      <Head title="Payment details" sub="Shown on every document." />
      <Rows desk={desk}><Field label="Bank" value={s.bankName} onChange={(v) => set({ bankName: v })} /><Field label="Account number" value={s.accountNumber} onChange={(v) => set({ accountNumber: v })} /></Rows>
    </>
  )
}

// Public sign-up is off, so adding someone also emails them an invite link.
async function sendInvite(email) {
  const sb = supabase()
  const { data } = sb ? await sb.auth.getSession() : { data: null }
  const token = data?.session?.access_token
  if (!token) return 'Saved. Connect to the cloud to send the invite email.'
  let res
  try { res = await fetch('/.netlify/functions/invite', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ email }) }) }
  catch { return 'Saved. You are offline, so tap Send invite again when you are back online.' }
  const out = await res.json().catch(() => ({}))
  if (res.status === 404 || res.status === 501) return 'Saved. Invites are not set up on the server yet: add them in Supabase, Authentication, Users, Invite user.'
  if (!res.ok) return out.error || `Invite not sent (${res.status})`
  return out.existing ? `${email} already has a login. They can sign in now.` : `Invite sent to ${email}`
}

export function TeamSection() {
  const { settings: s, saveSettings: set, user, syncNow } = useApp()
  const [email, setEmail] = React.useState('')
  const toast = useToast()
  const invite = async (addr) => { await syncNow(); toast(await sendInvite(addr)) }
  return (
    <>
      <Head title="Team" />
      <div className="col rows">{(s.team || []).map((m, i) => (
        <div key={m.email} className="irow">
          <span className="avatar" style={{ width: 36, height: 36, font: '500 12px/16px var(--font)' }}>{initialsOf(m.name || m.email)}</span>
          <div className="irow__text"><span className="t-body-strong">{m.name || m.email}</span><span className="t-small c-secondary">{m.email}</span></div>
          <Chip>{m.role}</Chip>
          {m.role !== 'Owner' && cloudConfig().ready && <Button variant="ghost" size="small" onClick={() => invite(m.email)}>Send invite</Button>}
          {m.role !== 'Owner' && <button type="button" className="circle" style={{ width: 32, height: 32, background: 'none' }} aria-label={`Remove ${m.email}`} onClick={() => set({ team: s.team.filter((_, j) => j !== i) })}><Icon name="trash" size={16} className="c-tertiary" /></button>}
        </div>))}</div>
      <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
        <Field className="grow" label="Invite by email" type="email" value={email} onChange={setEmail} placeholder="name@company.com" />
        <Button variant="secondary" icon="plus" style={{ height: 52 }} onClick={() => { const e = email.trim().toLowerCase(); if (!e.includes('@')) return; if (!(s.team || []).some((m) => m.email.toLowerCase() === e)) set({ team: [...(s.team || []), { name: '', email: e, role: 'Staff' }] }); setEmail(''); if (cloudConfig().ready) setTimeout(() => invite(e), 50); else toast('Added') }}>Invite</Button>
      </div>
    </>
  )
}

export function MessagesSection() {
  const { settings: s, saveSettings: set } = useApp()
  return (
    <>
      <Head title="Messages" sub="Words in {curly brackets} are filled in for you." />
      <TextArea label="Sending an estimate" value={s.msgEstimate} onChange={(v) => set({ msgEstimate: v })} rows={2} />
      <TextArea label="Following up" value={s.msgFollowup} onChange={(v) => set({ msgFollowup: v })} rows={2} />
      <TextArea label="Tracking link" value={s.msgTrack} onChange={(v) => set({ msgTrack: v })} rows={2} />
      <TextArea label="Payment received" value={s.msgReceipt} onChange={(v) => set({ msgReceipt: v })} rows={2} />
    </>
  )
}

// SMS through Arkesel: the platform's account ("Included", with a monthly
// limit) or the company's own key. The key is saved on the server only.
export function SmsSection({ desk }) {
  const { settings, user } = useApp(); const toast = useToast()
  const [st, setSt] = useState(null); const [form, setForm] = useState({ mode: 'included', sender: '', key: '' }); const [busy, setBusy] = useState(false)
  const sb = supabase()
  const load = useCallback(async () => {
    if (!sb || !user) return
    const { data } = await sb.rpc('sms_status')
    if (data) { setSt(data); setForm((f) => ({ ...f, mode: data.mode, sender: data.sender })) }
  }, [sb, user])
  useEffect(() => { load() }, [load])
  if (!sb || !user) return <><Head title="SMS" sub="Texts to clients go out under your sender name." /><p className="t-body c-secondary">Connect the shared cloud under Backup to send SMS from here. Until then, SMS buttons open your phone's messages app.</p></>
  const save = async () => {
    setBusy(true)
    const { error } = await sb.rpc('set_sms_account', { p_mode: form.mode, p_sender: form.sender.trim(), p_api_key: form.key.trim() || null })
    setBusy(false)
    if (error) return toast(error.message)
    setForm((f) => ({ ...f, key: '' })); toast('SMS saved'); load()
  }
  const test = async () => {
    if (!settings.phone) return toast('Add your company phone first')
    try { if ((await sendSms(settings, settings.phone, `Test from ${settings.name || 'your company'}. SMS is working.`)) === 'sent') { toast('Test sent'); load() } } catch (e) { toast(e.message) }
  }
  const changed = st && (form.mode !== st.mode || form.sender !== st.sender || form.key)
  const own = form.mode === 'own'
  return (
    <>
      <Head title="SMS" sub="Texts to clients go out under your sender name." />
      <div style={{ alignSelf: desk ? 'flex-start' : 'stretch', display: 'flex' }}><Segmented fill={!desk} subtle label="SMS account" value={form.mode} onChange={(v) => setForm({ ...form, mode: v })} options={[{ value: 'included', label: 'Included' }, { value: 'own', label: 'Own Arkesel account' }]} /></div>
      <Rows desk={desk}>
        <Field label="Sender name" value={form.sender} onChange={(v) => setForm({ ...form, sender: v.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 11) })} suffix={`${form.sender.length} of 11`} placeholder="Company" />
        {own ? <Field label="Arkesel API key" type="password" value={form.key} onChange={(v) => setForm({ ...form, key: v })} placeholder={st?.hasKey ? 'Saved' : 'Paste your key'} />
          : <div className="col" style={{ gap: 8 }}><div className="row"><span className="t-small c-secondary grow">Texts this month</span><span className="t-small-strong">{st ? `${st.used} of ${st.limit}` : ''}</span></div>
            <div className="bar--ink" style={{ padding: '22px 0' }}><Bar value={st ? st.used / Math.max(1, st.limit) : 0} /></div></div>}
      </Rows>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        {changed ? <Button size="medium" icon="check" disabled={busy} onClick={save}>Save SMS</Button> : <Button variant="secondary" size="medium" icon="send" onClick={test}>Send a test</Button>}
        <span className="t-small c-tertiary">{own ? `${st?.used ?? 0} texts this month.` : 'New sender names take about a day to approve.'}</span>
      </div>
    </>
  )
}

export function BackupSection() {
  const { exportAll, importAll, settings, sync, user, syncNow, signOut } = useApp()
  const toast = useToast()
  const file = useRef(null)
  const cc = cloudConfig()
  const [url, setUrl] = React.useState(cc.url); const [key, setKey] = React.useState(cc.key)
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(exportAll(), null, 1)], { type: 'application/json' })); a.download = `${safeFile(settings.name || 'company')} backup ${todayISO()}.json`; a.click() }
  return (
    <>
      <Head title="Backup" sub="Save everything to a file, or bring a file in." />
      <div className="row" style={{ gap: 10 }}>
        <Button variant="secondary" icon="download" onClick={download}>Save backup</Button>
        <Button variant="secondary" onClick={() => file.current?.click()}>Bring in a file</Button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { importAll(JSON.parse(await f.text())); toast('File brought in') } catch { toast('That file could not be read') } }} />
      </div>
      <Head title="Cloud" sub={cc.ready ? (user ? `Signed in as ${user.email}. ${sync.state === 'synced' ? 'Everything is synced.' : sync.state === 'error' ? `Sync problem: ${sync.error}` : ''}` : 'Connected. Sign in to sync.') : 'Not connected. Data stays on this device.'} />
      {cc.ready && user && <div className="row" style={{ gap: 10 }}><Button variant="secondary" onClick={syncNow}>Sync now</Button><Button variant="ghost" icon="logout" onClick={signOut}>Sign out</Button></div>}
      {!cc.fromFile && <>
        <Field label="Supabase URL" value={url} onChange={setUrl} placeholder="https://xxxx.supabase.co" />
        <Field label="Supabase anon key" value={key} onChange={setKey} />
        <Button variant="secondary" onClick={() => { saveCloudConfig(url.trim(), key.trim()); location.reload() }}>Connect</Button>
      </>}
    </>
  )
}

export const SECTION_VIEWS = { company: CompanySection, prices: PricesSection, products: ProductsSection, invoice: InvoiceSection, team: TeamSection, messages: MessagesSection, sms: SmsSection, backup: BackupSection }

// ---------------------------------------------------------------- supplier --
export function useSupplier(id) {
  const [s, update] = useDraft('suppliers', id)
  const setTax = (patch) => update((x) => ({ ...x, tax: { ...x.tax, ...patch } }))
  const setProduct = (i, patch) => update((x) => ({ ...x, products: x.products.map((p, j) => (j === i ? { ...p, ...patch } : p)) }))
  const acc = (code) => (s?.accessories || []).find((a) => a.code === code) || { code, lengthM: '', costRate: '', sellPrice: '' }
  const setAcc = (code, patch) => update((x) => { const list = [...(x.accessories || [])]; const i = list.findIndex((a) => a.code === code); if (i >= 0) list[i] = { ...list[i], ...patch }; else list.push({ code, lengthM: '', costRate: '', sellPrice: '', ...patch }); return { ...x, accessories: list } })
  return { s, update, setTax, setProduct, acc, setAcc, factor: s ? costFactor(s.tax || {}) : 1 }
}
