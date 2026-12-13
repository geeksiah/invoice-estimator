import React, { useEffect, useState } from 'react'
import { cloudConfig, useStore } from './lib/store.jsx'
import { go, useIsDesktop, useRoute } from './ui/kit.jsx'
import { AuthScreens, CompanyProfile, Loading, NoAccess, SetPassword } from './app/auth.jsx'
import { useActions } from './app/common.jsx'
import { TabBar, NewMenu } from './mobile/parts.jsx'
import * as MH from './mobile/home.jsx'
import * as ME from './mobile/estimate.jsx'
import * as MP from './mobile/project.jsx'
import * as MS from './mobile/settings.jsx'
import { Shell } from './desktop/shell.jsx'
import * as D from './desktop/screens.jsx'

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
  else if (a === 'supplier') page = b === 'new' || c === 'edit' ? <MS.SupplierForm key={b + (c || '')} id={b} /> : <MS.Supplier key={b} id={b} />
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
  else if (a === 'suppliers' || a === 'supplier') page = <D.Suppliers id={b} mode={c} />
  else if (a === 'settings' || a === 'account') page = <D.Settings section={b} />
  else if (a === 'reminders') page = <main className="d-main" style={{ maxWidth: 720 }}><MH.Reminders /></main>
  else page = <D.Dashboard />
  return <Shell path={path}>{page}</Shell>
}

export default function App() {
  const path = useRoute()
  const desktop = useIsDesktop()
  const { ready, settings, user, authChecked, db, member, pulled, passwordMode } = useStore()
  const seg = path.split('/').filter(Boolean)
  useEffect(() => { document.documentElement.style.setProperty('--brand-primary', settings.brandColor || '#17181C') }, [settings.brandColor])
  useEffect(() => { if (new URLSearchParams(location.search).has('frame')) document.documentElement.classList.add('frame') }, [])
  useEffect(() => { document.title = settings.name ? `${settings.name}` : 'Estimates' }, [settings.name])
  if (seg[0] === 'track') {
    const local = Object.values(db.projects || {}).find((p) => !p.deleted && p.trackToken === seg[1])
    return <MP.Track tk={seg[1]} local={local} settings={settings} />
  }
  if (!ready || !authChecked) return null
  const cloud = cloudConfig().ready
  if (cloud) {
    if (!user) return <AuthScreens />
    if (passwordMode) return <SetPassword mode={passwordMode} />
    if (!user.user_metadata?.full_name) return <SetPassword mode="invite" /> // first sign-in by any link: set name and password
    if (!member.checked) return <Loading />
    if (!member.org) return <NoAccess />
  }
  if (seg[0] === 'demo') return <MH.DemoLoader />
  if (!settings.setupDone) {
    if (cloud && !pulled) return <Loading />
    // Only the owner or an admin fills in the company profile; staff go straight in.
    if (!cloud || ['Owner', 'Admin'].includes(member.role)) return <CompanyProfile />
  }
  return desktop ? <Desktop path={path} seg={seg} /> : <Mobile path={path} seg={seg} />
}
