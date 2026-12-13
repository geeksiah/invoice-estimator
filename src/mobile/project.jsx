import React, { useEffect, useState } from 'react'
import { useApp, useActions, useDraft, message, links } from '../app/common.jsx'
import { Bar, Button, ButtonLink, Chip, Circle, Field, Icon, Line, NumField, Segmented, Switch, go, useToast, Logo } from '../ui/kit.jsx'
import { balanceOf, METHODS, money, num, paidOf, payStatus, round2, shortDate } from '../lib/model.js'
import { fileToDataUrl, todayISO, token, uid } from '../lib/util.js'
import { supabase } from '../lib/store.jsx'
import { DateField } from '../ui/pickers.jsx'
import { Bottom, Card, Content, Screen, TopBar } from './parts.jsx'

export const trackUrl = (t) => `${location.origin}${location.pathname}#/track/${t}`

export function StageList({ stages, onToggle, showDue = true }) {
  const current = stages.findIndex((s) => !s.done)
  return (
    <div className={onToggle ? 'rows' : 'rows rows--plain'}>
      {stages.map((s, i) => (
        <div key={i} className="irow" style={onToggle ? { gap: 14 } : { gap: 14, padding: '10px 0' }}>
          {onToggle ? (
            <button type="button" className="circle" aria-label={s.done ? `${s.name} done` : `Mark ${s.name} done`} onClick={() => onToggle(i)}
              style={{ width: 26, height: 26, background: s.done ? 'var(--status-positive)' : 'var(--bg-surface)', color: 'var(--text-inverse)', boxShadow: s.done ? 'none' : 'inset 0 0 0 1.5px var(--border-strong)' }}>{s.done && <Icon name="check" size={14} />}</button>
          ) : (
            <span className="circle" style={{ width: 26, height: 26, background: s.done ? 'var(--status-positive)' : i === current ? 'var(--text-primary)' : 'var(--bg-subtle)', color: 'var(--text-inverse)' }}>{s.done ? <Icon name="check" size={14} /> : i === current ? <span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--text-inverse)' }} /> : null}</span>
          )}
          <div className="irow__text">
            <span className={`t-body-strong ${!s.done && i !== current ? (onToggle ? 'c-secondary' : 'c-tertiary') : ''}`}>{s.name}</span>
            {onToggle && (s.done ? s.date : showDue && s.due) && <span className="t-caption c-tertiary">{s.done ? shortDate(s.date) : `Due ${shortDate(s.due)}`}</span>}
          </div>
          {!onToggle && (s.done ? s.date : s.due) && <span className="t-small c-secondary">{s.done ? shortDate(s.date) : `Due ${shortDate(s.due)}`}</span>}
          {onToggle && i === current && <Button size="small" onClick={() => onToggle(i)}>Mark done</Button>}
        </div>
      ))}
    </div>
  )
}

export function Project({ id }) {
  const { settings, projectTotal, cur } = useApp()
  const act = useActions(); const toast = useToast()
  const [p, update] = useDraft('projects', id)
  const [text, setText] = useState(''); const [photo, setPhoto] = useState('')
  if (!p) return <Screen><TopBar title="Project" /><Content><p className="t-body c-secondary">This project is no longer here.</p></Content></Screen>
  const total = projectTotal(p); const paid = paidOf(p); const ps = payStatus({ ...p, total })
  const done = p.stages.filter((s) => s.done).length
  const toggle = (i) => update((x) => ({ ...x, stages: x.stages.map((s, j) => (j === i ? { ...s, done: !s.done, date: !s.done ? todayISO() : '' } : s)), status: x.stages.every((s, j) => (j === i ? !s.done : s.done)) ? 'Done' : 'Active' }))
  const post = () => { if (!text.trim() && !photo) return; update((x) => ({ ...x, updates: [{ id: uid(), date: todayISO(), text: text.trim(), photo }, ...(x.updates || [])] })); setText(''); setPhoto(''); toast('Posted') }
  const link = p.trackToken ? trackUrl(p.trackToken) : ''
  const shareText = message(settings, 'msgTrack', { name: p.clientName, link })
  return (
    <Screen>
      <TopBar title="Project" sub={p.clientName} />
      <Content tabs>
        <Card style={{ padding: 22, gap: 10 }}>
          <div className="row" style={{ gap: 8 }}><span className="t-title-m grow">{p.title}</span><Chip>{p.status}</Chip></div>
          <Bar value={p.stages.length ? done / p.stages.length : 0} />
          <span className="t-small-strong">{done} of {p.stages.length} done</span>
        </Card>
        <Card style={{ gap: 14 }}>
          <div className="row" style={{ gap: 8 }}><span className="t-heading grow">Payments</span>{ps && <Chip>{ps}</Chip>}</div>
          <div className="col" style={{ gap: 2 }}><span className="t-title-l">{cur} {money(paid)}</span><span className="t-small c-secondary">paid of {cur} {money(total)}</span></div>
          <Bar value={total ? paid / total : 0} />
          <div><Line label="Balance" value={money(balanceOf({ ...p, total }))} /></div>
          {(p.payments || []).length > 0 && <div className="rows" style={{ borderTop: '1px solid var(--border-default)' }}>{p.payments.map((x) => (
            <div key={x.id} className="irow">
              <div className="irow__text"><span className="t-body-strong">{[x.note, x.method].filter(Boolean).join(', ')}</span><span className="t-caption c-tertiary">{shortDate(x.date)}</span></div>
              <span className="t-body-strong">{money(x.amount)}</span>
              <button type="button" className="t-small-strong c-secondary" style={{ border: 0, background: 'none', padding: 0 }} onClick={() => act.pdfReceipt(p, x)}>Receipt</button>
            </div>))}</div>}
          <ButtonLink href={`#/project/${p.id}/pay`} variant="secondary" icon="plus" block>Record payment</ButtonLink>
        </Card>
        <Card><span className="t-heading">Stages</span><StageList stages={p.stages} onToggle={toggle} /></Card>
        <Card style={{ gap: 14 }}>
          <span className="t-heading">Post update</span>
          <div className="field__box field__box--area" style={{ padding: '0 16px' }}><textarea className="field__input" rows={2} style={{ height: 88, resize: 'none' }} placeholder="What happened today?" aria-label="Update" value={text} onChange={(e) => setText(e.target.value)} /></div>
          {photo && <img src={photo} alt="" style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 12 }} />}
          <div className="row" style={{ gap: 10 }}>
            <label className="btn btn--secondary btn--medium grow"><Icon name="plus" size={18} /><span>Add photo</span><input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await fileToDataUrl(f, 1200)) }} /></label>
            <Button icon="send" className="grow" onClick={post}>Post</Button>
          </div>
        </Card>
        <Card style={{ gap: 14 }}>
          <div className="row"><span className="t-heading grow">Client link</span><Switch label="Client link" checked={p.trackOn} onChange={(v) => update({ trackOn: v, trackToken: p.trackToken || token() })} /></div>
          {p.trackOn && link && <>
            <div className="field__box"><Icon name="link" size={18} className="c-secondary" /><span className="t-body trunc grow">{link.replace(/^https?:\/\//, '')}</span></div>
            <div className="row" style={{ gap: 10 }}>
              <Button variant="secondary" icon="copy" className="grow" onClick={async () => { try { await navigator.clipboard.writeText(link); toast('Link copied') } catch { toast(link) } }}>Copy</Button>
              <ButtonLink href={links(settings, p.phone, shareText).wa} target="_blank" rel="noreferrer" variant="secondary" icon="chat" className="grow">WhatsApp</ButtonLink>
            </div>
          </>}
        </Card>
        {(p.updates || []).length > 0 && <Card>
          <span className="t-heading">Updates</span>
          {p.updates.map((u) => <div key={u.id} className="col" style={{ gap: 4, paddingTop: 16 }}><span className="t-caption c-tertiary">{u.date === todayISO() ? 'Today' : shortDate(u.date)}</span>{u.text && <span className="t-body">{u.text}</span>}{u.photo && <img src={u.photo} alt="" style={{ maxWidth: '100%', borderRadius: 12 }} />}</div>)}
        </Card>}
      </Content>
    </Screen>
  )
}

export function PaySheet({ id, onClose = () => go(`/project/${id}`) }) {
  const { settings, projectTotal, cur } = useApp()
  const act = useActions()
  const [p] = useDraft('projects', id)
  const [mode, setMode] = useState('Balance'); const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('MoMo'); const [date, setDate] = useState(todayISO()); const [ref, setRef] = useState('')
  const total = p ? projectTotal(p) : 0
  const bal = p ? balanceOf({ ...p, total }) : 0
  const dep = round2(total * (num(settings.depositPct) || 80) / 100)
  useEffect(() => { if (mode === 'Balance') setAmount(money(bal)); else if (mode === 'Deposit') setAmount(money(Math.min(dep, bal))) }, [mode, bal, dep])
  if (!p) return null
  const save = () => { if (num(amount) <= 0) return; act.recordPayment(p, { amount, method, date, ref, note: mode === 'Deposit' ? 'Deposit' : mode === 'Balance' && num(amount) >= bal ? 'Balance' : 'Payment' }); onClose() }
  return (
    <div className="m-sheet-wrap m-sheet-wrap--dim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="m-sheet" role="dialog" aria-label="Record payment" style={{ gap: 22 }}>
        <span className="m-grabber" />
        <div className="col" style={{ gap: 2 }}><span className="t-title-m">Record payment</span><span className="t-small c-secondary">{p.clientName}, balance {cur} {money(bal)}</span></div>
        <Segmented subtle value={mode} onChange={setMode} options={[{ value: 'Deposit', label: `${num(settings.depositPct) || 80}% deposit` }, 'Balance', 'Other']} />
        <NumField label="Amount" value={amount} onChange={(v) => { setAmount(v); setMode('Other') }} onBlur={() => amount && setAmount(money(num(amount)))} suffix={cur} />
        <div className="col" style={{ gap: 8 }}><span className="t-small c-secondary">Method</span><Segmented subtle value={method} onChange={setMethod} options={METHODS} /></div>
        <div className="row" style={{ gap: 12 }}><DateField className="grow" label="Date" value={date} onChange={setDate} /><Field className="grow" label="Reference" value={ref} onChange={setRef} placeholder="Optional" /></div>
        <Button size="large" block amount={`${cur} ${money(num(amount))}`} onClick={save}>Save</Button>
      </div>
    </div>
  )
}

// Public page a client opens from the link. No login.
export function Track({ tk, local, settings: localSettings }) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let dead = false
    ;(async () => {
      if (local) { setState({ data: { title: local.title, client: local.clientName, status: local.status, stages: local.stages, updates: local.updates, company: localSettings } }); return }
      const sb = supabase()
      if (!sb) { setState({ error: 'This link is not active yet. Please contact the company.' }); return }
      const { data, error } = await sb.rpc('track', { p_token: tk })
      if (dead) return
      setState(error ? { error: 'Could not load the project. Check your connection and try again.' } : data ? { data } : { error: 'This link is no longer active. Ask the company for a new one.' })
    })()
    return () => { dead = true }
  }, [tk, local, localSettings])
  const d = state.data; const co = d?.company || {}
  useEffect(() => { if (co.brandColor) document.documentElement.style.setProperty('--brand-primary', co.brandColor) }, [co.brandColor])
  const done = d ? d.stages.filter((s) => s.done).length : 0
  const l = links({ countryCode: co.countryCode || '233' }, co.phone, '')
  return (
    <div className="m-app"><Screen>
      <Content style={{ paddingBottom: 200 }}>
        {state.loading && <p className="t-body c-secondary">Loading…</p>}
        {state.error && <Card><p className="t-body">{state.error}</p></Card>}
        {d && <>
          <div className="row" style={{ gap: 10 }}><Logo settings={co} size={36} radius={10} font="500 12px/16px var(--font)" /><span className="t-body-strong grow">{co.name}</span></div>
          <Card style={{ padding: 22, gap: 8 }}>
            <span className="t-small c-secondary">{d.client}</span><span className="t-title-m">{d.title}</span>
            <Bar value={d.stages.length ? done / d.stages.length : 0} /><span className="t-small-strong">{done} of {d.stages.length} done</span>
          </Card>
          <Card style={{ padding: 22 }}><StageList stages={d.stages} /></Card>
          {(d.updates || []).length > 0 && <Card style={{ padding: 22 }}>
            <span className="t-heading">Updates</span>
            {d.updates.map((u, i) => <div key={i} className="col" style={{ gap: 4, paddingTop: 16 }}><span className="t-caption c-tertiary">{u.date === todayISO() ? 'Today' : shortDate(u.date)}</span>{u.text && <span className="t-body">{u.text}</span>}{u.photo && <img src={u.photo} alt="" style={{ maxWidth: '100%', borderRadius: 12 }} />}</div>)}
          </Card>}
        </>}
      </Content>
      {d && co.phone && <Bottom>
        <ButtonLink href={l.wa} target="_blank" rel="noreferrer" size="large" icon="chat" block>WhatsApp us</ButtonLink>
        <ButtonLink href={l.tel} variant="secondary" size="large" icon="phone" block>Call</ButtonLink>
      </Bottom>}
    </Screen></div>
  )
}
