// Components. One per Figma component, same names and options.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { charge, chargeOther, money, num } from '../lib/calc.js'
export const fmtAmount = (v) => money(num(v))

// ---------------------------------------------------------------- icons ----
// Same line drawings as the Figma "Icons" board (24px, 1.75 stroke).
const PATHS = {
  home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11.5h13V9"/><path d="M10 20.5v-5h4v5"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.7-3.6 3.3-5.5 6.5-5.5s5.8 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.8c1.9.6 3.1 2.3 3.5 5.2"/>',
  hardhat: '<path d="M2.5 18h19"/><path d="M4.5 18v-2.5a7.5 7.5 0 0 1 15 0V18"/><path d="M10 8.5V5.5h4v3"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  truck: '<path d="M3 6.5h11v9.5H3z"/><path d="M14 9.5h4l3 3.5v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M6.5 12h11"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  download: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
  send: '<path d="M20.5 3.5 10 14"/><path d="m20.5 3.5-6.5 17-4-6.5-6.5-4z"/>',
  chat: '<path d="M4 20l1.3-4.1A8 8 0 1 1 8.4 19z"/>',
  phone: '<path d="M5 4h4l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2L20 15v4a1.5 1.5 0 0 1-1.5 1.5C10.5 20 4 13.5 3.5 5.5A1.5 1.5 0 0 1 5 4z"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V5.5a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  ruler: '<path d="M3 15 15 3l6 6L9 21z"/><path d="m7 11 2 2M10 8l2 2M13 5l2 2"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  wood: '<rect x="3.5" y="6" width="17" height="4.5" rx="1"/><rect x="3.5" y="13.5" width="17" height="4.5" rx="1"/><path d="M8 6v4.5M15 13.5V18"/>',
  logout: '<path d="M14 4.5h4.5a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/>',
  more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>',
  archive: '<rect x="3.5" y="4.5" width="17" height="4.5" rx="1"/><path d="M5 9v10.5h14V9M10 13h4"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
  cash: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
}
export function Icon({ name, size = 24, className, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" className={className} style={style} dangerouslySetInnerHTML={{ __html: PATHS[name] || '' }} />
  )
}

// --------------------------------------------------------------- button ----
export function Button({ variant = 'primary', size = 'medium', icon, amount, block, children, className = '', ...rest }) {
  const iconSize = size === 'small' ? 16 : 18
  return (
    <button type="button" className={`btn btn--${variant} btn--${size} ${block ? 'btn--block' : ''} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={iconSize} />}
      <span>{children}</span>
      {amount && <span className="btn__amount">{amount}</span>}
    </button>
  )
}
export const ButtonLink = ({ href, variant = 'primary', size = 'medium', icon, block, children, className = '', ...rest }) => (
  <a href={href} className={`btn btn--${variant} btn--${size} ${block ? 'btn--block' : ''} ${className}`} {...rest}>
    {icon && <Icon name={icon} size={size === 'small' ? 16 : 18} />}<span>{children}</span>
  </a>
)

// ----------------------------------------------------------------- chip ----
const TONES = { Draft: 'neutral', Sent: 'info', Waiting: 'warning', Won: 'positive', Lost: 'negative', Talking: 'info', 'Part paid': 'warning', Paid: 'positive',
  Active: 'info', 'On hold': 'neutral', Done: 'positive', Today: 'warning', Late: 'negative', Private: 'neutral', Owner: 'info', Staff: 'neutral', Option: 'neutral', Archived: 'neutral' }
export const Chip = ({ children, tone }) => <span className={`chip chip--${tone || TONES[children] || 'neutral'}`}>{children}</span>

// ------------------------------------------------------------ segmented ----
export function Segmented({ value, onChange, options, fill = true, subtle, compact, label }) {
  return (
    <div className={`seg ${fill ? 'seg--fill' : ''} ${subtle ? 'seg--subtle' : ''} ${compact ? 'seg--compact' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        const l = typeof o === 'string' ? o : o.label
        return <button key={v} type="button" role="radio" aria-checked={value === v} className={`seg__item ${value === v ? 'seg__item--on' : ''}`} onClick={() => onChange(v)}>{l}</button>
      })}
    </div>
  )
}

// ---------------------------------------------------------------- field ----
let fid = 0
const useId = () => { const r = useRef(null); if (!r.current) r.current = `f${++fid}`; return r.current }
export function Field({ label, value, onChange, prefix, suffix, type = 'text', inputMode, placeholder, help, className = '', ...rest }) {
  const id = useId()
  return (
    <div className={`field ${className}`}>
      {label && <label className="field__label" htmlFor={id}>{label}</label>}
      <div className="field__box">
        {prefix && <span className="field__prefix">{prefix}</span>}
        <input id={id} className="field__input" type={type} inputMode={inputMode} placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange?.(e.target.value)} {...rest} />
        {suffix && <span className="field__suffix">{suffix}</span>}
      </div>
      {help && <span className="field__help">{help}</span>}
    </div>
  )
}
export const NumField = (p) => <Field inputMode="decimal" {...p} onChange={(v) => p.onChange?.(v.replace(/[^\d.,-]/g, ''))} />
export { Select, DateField } from './pickers.jsx'
import { Checkbox } from './pickers.jsx'
export function TextArea({ label, value, onChange, placeholder, rows = 4 }) {
  const id = useId()
  return (
    <div className="field">
      {label && <label className="field__label" htmlFor={id}>{label}</label>}
      <div className="field__box field__box--area"><textarea id={id} className="field__input" rows={rows} placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value)} /></div>
    </div>
  )
}

// --------------------------------------------- charge field (amount / %) ----
export function ChargeField({ label, value, onChange, base, currency = 'GHS', showHelp = true }) {
  const id = useId()
  const c = value || { mode: 'amount', value: '' }
  const help = showHelp ? chargeOther(c, base, currency) : ''
  return (
    <div className="field">
      <div className="charge__head">
        <label className="field__label" htmlFor={id}>{label}</label>
        <div className="toggle" role="radiogroup" aria-label={`${label}: amount or percent`}>
          {[['amount', 'Amount'], ['percent', '%']].map(([m, l]) => (
            <button key={m} type="button" role="radio" aria-checked={c.mode === m} className={`toggle__item ${c.mode === m ? 'toggle__item--on' : ''}`}
              onClick={() => { if (c.mode === m) return; const v = charge(c, base); onChange({ mode: m, value: m === 'percent' ? (base ? String(Math.round((v / base) * 1000) / 10 || '') : '') : (v ? fmtAmount(v) : '') }) }}>{l}</button>
          ))}
        </div>
      </div>
      <div className="field__box">
        <input id={id} className="field__input" inputMode="decimal" value={c.value ?? ''} onChange={(e) => onChange({ ...c, value: e.target.value.replace(/[^\d.,]/g, '') })} placeholder="0"
          onBlur={() => { if (c.mode === 'amount' && String(c.value ?? '').trim() !== '') onChange({ ...c, value: fmtAmount(c.value) }) }} />
        <span className="field__suffix">{c.mode === 'percent' ? '%' : currency}</span>
      </div>
      {help && <span className="field__help">{help}</span>}
    </div>
  )
}

// ------------------------------------------------------------ line item ----
export const Line = ({ label, value, total, valueClass = '' }) => (
  <div className={`line ${total ? 'line--total' : ''}`}><span className="line__label">{label}</span><span className={`line__value ${valueClass}`}>{value}</span></div>
)

// ------------------------------------------------------------- list row ----
export function ListRow({ href, onClick, initials, title, meta, amount, status, children, selecting, checked, onCheck }) {
  const body = (
    <>
      {selecting && <Checkbox checked={checked} onChange={onCheck} label={`Select ${title}`} />}
      <span className="avatar">{initials}</span>
      <span className="lrow__text"><span className="lrow__title">{title}</span>{meta && <span className="lrow__meta">{meta}</span>}</span>
      {(amount || status) && <span className="lrow__end">{amount && <span className="lrow__amount">{amount}</span>}{status && <Chip>{status}</Chip>}</span>}
      {children}
    </>
  )
  if (selecting) return <div className="lrow lrow--pick" role="button" tabIndex={0} onClick={() => onCheck(!checked)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onCheck(!checked) } }}>{body}</div>
  if (href) return <a className="lrow" href={href}>{body}</a>
  if (onClick) return <button type="button" className="lrow" onClick={onClick} style={{ border: 0, background: 'none', width: '100%', textAlign: 'left', padding: '14px 0' }}>{body}</button>
  return <div className="lrow">{body}</div>
}
export const initialsOf = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

// ------------------------------------------------------------ stat tile ----
export const Stat = ({ label, value, foot, className = '' }) => (
  <div className={`stat ${className}`}><span className="stat__label">{label}</span><span className="stat__value">{value}</span>{foot && <span className="stat__foot">{foot}</span>}</div>
)

// -------------------------------------------------------------- stepper ----
export function Stepper({ value, onChange, label }) {
  const n = parseInt(value, 10) || 0
  return (
    <div className="stepper">
      <button type="button" aria-label={`Fewer ${label || ''}`} onClick={() => onChange(String(Math.max(0, n - 1)))}><Icon name="minus" size={14} /></button>
      <input inputMode="numeric" aria-label={label} value={value ?? ''} placeholder="0" onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
      <button type="button" aria-label={`More ${label || ''}`} onClick={() => onChange(String(n + 1))}><Icon name="plus" size={14} /></button>
    </div>
  )
}

export const Switch = ({ checked, onChange, label }) => <button type="button" role="switch" aria-checked={!!checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />
export const Bar = ({ value }) => <div className="bar" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>
export const Circle = ({ icon, size = 40, iconSize = 20, bg, color, label, onClick, href, className = '' }) => {
  const style = { width: size, height: size, background: bg, color }
  if (href) return <a className={`circle ${className}`} style={style} href={href} aria-label={label}><Icon name={icon} size={iconSize} /></a>
  return <button type="button" className={`circle ${className}`} style={style} aria-label={label} onClick={onClick}><Icon name={icon} size={iconSize} /></button>
}
export const Logo = ({ settings, size = 40, radius = 12, font }) => (
  <span className="logo" style={{ width: size, height: size, borderRadius: radius, font }}>{settings.logo ? <img src={settings.logo} alt="" /> : initialsOf(settings.name || 'Co')}</span>
)

// ------------------------------------------------------- toast / router ----
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState('')
  const t = useRef(null)
  const show = useCallback((m) => { setMsg(m); clearTimeout(t.current); t.current = setTimeout(() => setMsg(''), 2600) }, [])
  return <ToastCtx.Provider value={show}>{children}{msg && <div className="toast" role="status">{msg}</div>}</ToastCtx.Provider>
}
const parse = () => (window.location.hash.replace(/^#/, '') || '/').split('?')[0]
export function useRoute() {
  const [path, setPath] = useState(parse)
  useEffect(() => { const on = () => { setPath(parse()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on) }, [])
  return path
}
export const go = (p) => { window.location.hash = p }
export const back = (fallback = '/') => { if (window.history.length > 1) window.history.back(); else go(fallback) }
export function useIsDesktop() {
  const q = '(min-width: 1024px)'
  const [d, setD] = useState(() => window.matchMedia(q).matches)
  useEffect(() => { const m = window.matchMedia(q); const on = () => setD(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on) }, [])
  return d
}
