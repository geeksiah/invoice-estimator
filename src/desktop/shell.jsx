import React, { useEffect, useRef, useState } from 'react'
import { useApp, useActions } from '../app/common.jsx'
import { Button, Icon, Logo, initialsOf } from '../ui/kit.jsx'

const NAV = [['/', 'home', 'Dashboard'], ['/estimates', 'file', 'Estimates'], ['/clients', 'users', 'Clients'], ['/projects', 'hardhat', 'Projects'], ['/suppliers', 'truck', 'Suppliers'], ['/settings', 'sliders', 'Settings']]
const isOn = (p, path) => (p === '/' ? path === '/' : path.startsWith(p) || (p === '/estimates' && /^\/(estimate|wood|e)\//.test(path)) || (p === '/clients' && path.startsWith('/client')) || (p === '/projects' && path.startsWith('/project')) || (p === '/suppliers' && path.startsWith('/supplier')))

export function Shell({ path, children }) {
  const { settings, estimates, projects, user, signOut } = useApp()
  const act = useActions()
  const [menu, setMenu] = useState(false)
  const ref = useRef(null)
  useEffect(() => { const on = (e) => { if (ref.current && !ref.current.contains(e.target)) setMenu(false) }; document.addEventListener('mousedown', on); return () => document.removeEventListener('mousedown', on) }, [])
  useEffect(() => { const on = (e) => { if (e.key === 'n' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); setMenu((m) => !m) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const counts = { '/estimates': estimates.filter((e) => ['Sent', 'Waiting', 'Draft'].includes(e.status)).length, '/projects': projects.filter((p) => p.status !== 'Done').length }
  return (
    <div className="d-shell">
      <aside className="d-side">
        <a href="#/settings" className="d-company"><Logo settings={settings} size={36} radius={10} font="500 12px/16px var(--font)" /><span className="t-body-strong grow trunc">{settings.name}</span><Icon name="chevronDown" size={16} className="c-secondary" /></a>
        <div ref={ref} style={{ position: 'relative' }}>
          <Button icon="plus" block onClick={() => setMenu(!menu)} aria-expanded={menu}>New</Button>
          {menu && <div className="m-menu" role="menu" style={{ position: 'absolute', left: 0, top: 52, bottom: 'auto', transform: 'none', width: 300, zIndex: 50 }}>
            {[['ruler', 'Roofing estimate', act.newRoof], ['wood', 'Wood estimate', act.newWood], ['users', 'Client', act.newClient], ['calendar', 'Reminder', () => { location.hash = '/reminders' }]].map(([ic, l, fn]) => (
              <a key={l} href="#" role="menuitem" onClick={(e) => { e.preventDefault(); setMenu(false); fn() }}><span className="circle" style={{ width: 36, height: 36, background: 'var(--bg-subtle)' }}><Icon name={ic} size={18} /></span><span className="t-body-strong">{l}</span></a>))}
          </div>}
        </div>
        <span style={{ height: 14 }} />
        {NAV.map(([p, ic, l]) => (
          <a key={p} href={`#${p}`} className={`d-nav ${isOn(p, path) ? 'd-nav--on' : ''}`} aria-current={isOn(p, path) ? 'page' : undefined}>
            <Icon name={ic} size={20} /><span className="grow">{l}</span>{counts[p] ? <span className="d-nav__count">{counts[p]}</span> : null}
          </a>
        ))}
        <div className="d-user">
          <span className="avatar" style={{ width: 32, height: 32, background: 'var(--bg-surface)', font: '500 12px/16px var(--font)' }}>{initialsOf(settings.ownerName || user?.email || 'Me')}</span>
          <div className="col grow"><span className="t-small-strong trunc">{settings.ownerName || user?.email || 'You'}</span><span className="t-caption c-secondary">Owner</span></div>
          {user && <button type="button" className="circle" style={{ width: 32, height: 32, background: 'none', color: 'var(--text-secondary)' }} aria-label="Sign out" onClick={signOut}><Icon name="logout" size={18} /></button>}
        </div>
      </aside>
      {children}
    </div>
  )
}

export const DCard = ({ children, style, className = '', ...rest }) => <div className={`d-card ${className}`} style={style} {...rest}>{children}</div>
export const DHead = ({ title, children }) => <div className="d-card__head"><span className="t-heading">{title}</span>{children}</div>
export function Search({ value, onChange, width = 300 }) {
  const ref = useRef(null)
  useEffect(() => { const on = (e) => { if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); ref.current?.focus() } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  return <label className="d-search" style={{ width }}><Icon name="search" size={18} /><input ref={ref} placeholder="Search" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Search" /><span className="kbd">/</span></label>
}
