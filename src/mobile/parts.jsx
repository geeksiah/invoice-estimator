import React from 'react'
import { Circle, Icon, back } from '../ui/kit.jsx'

export const Screen = ({ children, className = '' }) => <div className={`m-screen ${className}`}>{children}</div>

export function TopBar({ title, sub, onBack, right }) {
  return (
    <div className="m-top">
      <Circle icon="chevronLeft" label="Back" onClick={onBack || (() => back('/'))} />
      <div className="m-top__title"><span className="t-heading">{title}</span>{sub && <span className="t-caption c-secondary">{sub}</span>}</div>
      {right || <span className="m-top__spacer" />}
    </div>
  )
}
export const Steps = ({ n, of = 5 }) => <div className="m-steps" aria-label={`Step ${n} of ${of}`}>{Array.from({ length: of }, (_, i) => <span key={i} className={i < n ? 'on' : ''} />)}</div>
export const Bottom = ({ children }) => <div className="m-bottom">{children}</div>
export const Content = ({ children, tabs, loose, style }) => <div className={`m-content ${tabs ? 'm-content--tabs' : ''} ${loose ? 'm-content--loose' : ''}`} style={style}>{children}</div>
export const Section = ({ title, action, href, children }) => (
  <section className="m-section">
    <div className="m-section__head"><h2 className="t-heading">{title}</h2>{action && <a href={href} className="t-small-strong c-secondary">{action}</a>}</div>
    {children}
  </section>
)
export const Card = ({ children, list, style, className = '' }) => <div className={`card ${list ? 'card--list' : ''} ${className}`} style={style}>{children}</div>

const TABS = [['/', 'home', 'Home'], ['/estimates', 'file', 'Estimates'], null, ['/clients', 'users', 'Clients'], ['/projects', 'hardhat', 'Projects']]
export function TabBar({ path, menuOpen, onNew }) {
  const on = (p) => (p === '/' ? path === '/' : path.startsWith(p) || (p === '/estimates' && /^\/(estimate|wood)\b/.test(path)) || (p === '/clients' && path.startsWith('/client')) || (p === '/projects' && path.startsWith('/project')))
  return (
    <nav className="m-tabbar" aria-label="Main">
      {TABS.map((t) => t ? (
        <a key={t[0]} href={`#${t[0]}`} className={`m-tab ${on(t[0]) ? 'm-tab--on' : ''}`} aria-current={on(t[0]) ? 'page' : undefined}><Icon name={t[1]} size={24} />{t[2]}</a>
      ) : (
        <button key="new" type="button" className="m-new" onClick={onNew} aria-expanded={menuOpen} aria-label={menuOpen ? 'Close' : 'New'}>
          <span className="m-new__fab"><Icon name={menuOpen ? 'close' : 'plus'} size={26} /></span>New
        </button>
      ))}
    </nav>
  )
}
export function NewMenu({ onClose, actions }) {
  const items = [['ruler', 'Roofing estimate', 'From a cutting list', actions.newRoof], ['wood', 'Wood estimate', 'From a roof layout', actions.newWood], ['users', 'Client', null, actions.newClient], ['calendar', 'Reminder', null, () => { location.hash = '/reminders/new' }]]
  return (
    <>
      <div className="m-scrim" onClick={onClose} />
      <div className="m-menu" role="menu">
        {items.map(([ic, l, s, fn]) => (
          <a key={l} href="#" role="menuitem" onClick={(e) => { e.preventDefault(); onClose(); fn() }}>
            <span className="circle" style={{ width: 44, height: 44, background: 'var(--bg-subtle)' }}><Icon name={ic} size={20} /></span>
            <span className="col grow"><span className="t-body-strong">{l}</span>{s && <span className="t-small c-secondary">{s}</span>}</span>
            <Icon name="chevronRight" size={18} className="c-tertiary" />
          </a>
        ))}
      </div>
    </>
  )
}
