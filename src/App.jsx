import React, { useEffect, useState } from 'react'
import { cloudConfig, supabase, useStore } from './lib/store.jsx'
import { Button, Field, go, useIsDesktop, useRoute } from './ui/kit.jsx'
import { useActions } from './app/common.jsx'
import { TabBar, NewMenu } from './mobile/parts.jsx'
import * as MH from './mobile/home.jsx'
import * as ME from './mobile/estimate.jsx'
import * as MP from './mobile/project.jsx'
import * as MS from './mobile/settings.jsx'
import { Shell } from './desktop/shell.jsx'
import * as D from './desktop/screens.jsx'

function Login() {
  const { signIn } = useStore()
  const [mode, setMode] = useState('in')
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [company, setCompany] = useState('')
  const [err, setErr] = useState(''); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true); setErr(''); setNote('')
    try {
      if (mode === 'in') await signIn(email.trim(), password)
      else {
        const sb = supabase()
        const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { data: { company: company.trim() }, emailRedirectTo: window.location.origin } })
        if (error) throw error
        if (!data.session) { setErr(''); setNote('Check your email and tap the link to confirm, then sign in.'); setMode('in'); setBusy(false); return }
        await signIn(email.trim(), password)
      }
    } catch (e) { setErr(navigator.onLine ? e.message : 'You are offline. Connect once to sign in.') }
    setBusy(false)
  }
  return (
    <div className="login">
      <div className="col" style={{ gap: 6 }}><h1 className="t-title-l">{mode === 'in' ? 'Sign in' : 'Create your company'}</h1><p className="t-body c-secondary">{mode === 'in' ? 'Use the email your company added.' : 'You will be the owner and can invite your team.'}</p></div>
      <div className="col" style={{ gap: 18 }}>
        {mode === 'up' && <Field label="Company name" value={company} onChange={setCompany} />}
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
        {note && <p className="t-small c-positive">{note}</p>}
        {err && <p className="t-small c-negative">{err}</p>}
      </div>
      <Button size="large" block disabled={busy || !email || !password || (mode === 'up' && !company)} onClick={submit}>{mode === 'in' ? 'Sign in' : 'Create company'}</Button>
      <Button variant="ghost" onClick={() => setMode(mode === 'in' ? 'up' : 'in')} style={{ alignSelf: 'center' }}>{mode === 'in' ? 'New company? Create an account' : 'Have an account? Sign in'}</Button>
    </div>
  )
}

function Mobile({ path, seg }) {
  const [menu, setMenu] = useState(false)
  const act = useActions()
  useEffect(() => setMenu(path === '/new'), [path])
  let page; let tabs = false
  const [a, b, c] = seg
  if (path === '/' || path === '/new') { page = <MH.Home />; tabs = true }
  else if (a === 'estimates') { page = <MH.Estimates />; tabs = true }
  else if (a === 'clients') { page = <MH.Clients />; tabs = true }
  else if (a === 'projects') { page = <MH.Projects />; tabs = true }
  else if (a === 'client') page = <MH.Client key={b} id={b} />
  else if (a === 'estimate') page = <ME.RoofFlow key={b + (c || '')} id={b} step={c || 'customer'} />
  else if (a === 'e') page = <ME.EstimateSheet key={b} id={b} />
  else if (a === 'wood') page = <ME.Wood key={b + (c || '')} id={b} step={c} />
  else if (a === 'project') { page = <><MP.Project key={b} id={b} />{c === 'pay' && <MP.PaySheet id={b} />}</>; tabs = true }
  else if (a === 'account') page = <MH.Account />
  else if (a === 'reminders') page = <MH.Reminders adding={b === 'new'} />
  else if (a === 'settings') page = <MS.SettingsPage section={b} />
  else if (a === 'suppliers') page = <MS.Suppliers />
  else if (a === 'supplier') page = <MS.Supplier key={b} id={b} />
  else page = <MH.Home />
  return (
    <div className="m-app">
      {page}
      {tabs && <TabBar path={path} menuOpen={menu} onNew={() => setMenu(!menu)} />}
      {tabs && menu && <NewMenu actions={act} onClose={() => { setMenu(false); if (path === '/new') go('/') }} />}
    </div>
  )
}

function Desktop({ path, seg }) {
  const [a, b, c] = seg
  let page
  if (path === '/') page = <D.Dashboard />
  else if (a === 'estimates') page = <D.Estimates />
  else if (a === 'estimate' || a === 'e') page = <D.RoofEditor key={b} id={b} />
  else if (a === 'wood') page = <D.WoodEditor key={b} id={b} />
  else if (a === 'clients' || a === 'client') page = <D.Clients id={b} />
  else if (a === 'projects' || a === 'project') page = <D.Projects id={b} paying={c === 'pay'} />
  else if (a === 'suppliers' || a === 'supplier') page = <D.Suppliers id={b} />
  else if (a === 'settings' || a === 'account') page = <D.Settings section={b} />
  else if (a === 'reminders') page = <main className="d-main" style={{ maxWidth: 720 }}><MH.Reminders /></main>
  else page = <D.Dashboard />
  return <Shell path={path}>{page}</Shell>
}

export default function App() {
  const path = useRoute()
  const desktop = useIsDesktop()
  const { ready, settings, user, authChecked, db } = useStore()
  const seg = path.split('/').filter(Boolean)
  useEffect(() => { document.documentElement.style.setProperty('--brand-primary', settings.brandColor || '#17181C') }, [settings.brandColor])
  useEffect(() => { if (new URLSearchParams(location.search).has('frame')) document.documentElement.classList.add('frame') }, [])
  useEffect(() => { document.title = settings.name ? `${settings.name}` : 'Estimates' }, [settings.name])
  if (seg[0] === 'track') {
    const local = Object.values(db.projects || {}).find((p) => !p.deleted && p.trackToken === seg[1])
    return <MP.Track tk={seg[1]} local={local} settings={settings} />
  }
  if (!ready || !authChecked) return null
  if (cloudConfig().ready && !user) return <Login />
  if (seg[0] === 'demo') return <MH.DemoLoader />
  if (!settings.setupDone) return <div className="m-app"><MH.Setup /></div>
  return desktop ? <Desktop path={path} seg={seg} /> : <Mobile path={path} seg={seg} />
}
