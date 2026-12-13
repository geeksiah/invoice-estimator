// App-drawn controls that replace the browser's own: dropdowns, date picker,
// row action menus, confirmation dialog, checkboxes and the selection bar.
// Desktop (>= 1024px): popovers under the control. Mobile: bottom sheets.
// Designs: Figma "Dec 13 update" page and Components > Update / *.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './kit.jsx'

const isDesk = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
let pid = 0
const useUid = (p) => { const r = useRef(null); if (!r.current) r.current = `${p}${++pid}`; return r.current }
const norm = (o) => (typeof o === 'string' ? { value: o, label: o } : o)

// ---------------------------------------------------------------- layers --
// A popover anchored to an element (desktop) or a bottom sheet (mobile).
export function Layer({ anchor, open, onClose, title, width, children, label, align = 'start' }) {
  const [pos, setPos] = useState(null)
  const ref = useRef(null)
  const desk = isDesk()
  useLayoutEffect(() => {
    if (!open || !desk || !anchor) return undefined
    const place = () => {
      const r = anchor.getBoundingClientRect(); const el = ref.current
      const h = el ? el.offsetHeight : 300; const w = Math.max(width || r.width, el ? el.offsetWidth : 0)
      const below = window.innerHeight - r.bottom; const top = below < h + 16 && r.top > below ? r.top - h - 8 : r.bottom + 8
      let left = align === 'end' ? r.right - w : r.left; left = Math.max(8, Math.min(left, window.innerWidth - w - 8))
      setPos({ top, left, minWidth: width || r.width })
    }
    place()
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, desk, anchor, width, align])
  useEffect(() => {
    if (!open) return undefined
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    const down = (e) => { if (ref.current && !ref.current.contains(e.target) && !(anchor && anchor.contains(e.target))) onClose() }
    document.addEventListener('keydown', key, true); document.addEventListener('mousedown', down)
    return () => { document.removeEventListener('keydown', key, true); document.removeEventListener('mousedown', down) }
  }, [open, onClose, anchor])
  if (!open) return null
  if (desk) {
    return createPortal(
      <div ref={ref} className="pop" role="dialog" aria-label={label || title} style={pos ? { top: pos.top, left: pos.left, minWidth: pos.minWidth } : { visibility: 'hidden', top: 0, left: 0 }}>{children}</div>,
      document.body)
  }
  return createPortal(
    <div className="m-sheet-wrap m-sheet-wrap--dim pick-sheet" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className="m-sheet" role="dialog" aria-label={label || title}>
        <span className="m-grabber" />
        {title && <span className="t-title-m">{title}</span>}
        {children}
      </div>
    </div>, document.body)
}

// ------------------------------------------------------------------ menu --
// A list of choices with arrow-key support. `items`: [{ value, label, danger, hint }]
export function Menu({ items, value, onPick, autoFocus = true }) {
  const [active, setActive] = useState(() => Math.max(0, items.findIndex((i) => i.value === value)))
  const list = useRef(null)
  useEffect(() => { if (autoFocus) list.current?.focus() }, [autoFocus])
  useEffect(() => { list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' }) }, [active])
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(items.length - 1) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const it = items[active]; if (it && !it.disabled) onPick(it.value) }
    else if (e.key.length === 1) { const i = items.findIndex((x) => String(x.label).toLowerCase().startsWith(e.key.toLowerCase())); if (i >= 0) setActive(i) }
  }
  return (
    <div ref={list} className="menu" role="listbox" tabIndex={-1} onKeyDown={key} aria-activedescendant={`mi-${active}`}>
      {items.map((it, i) => (
        <div key={String(it.value)} id={`mi-${i}`} role="option" aria-selected={it.value === value} aria-disabled={it.disabled || undefined}
          className={`menu__item ${it.value === value ? 'menu__item--on' : ''} ${i === active ? 'menu__item--active' : ''} ${it.danger ? 'menu__item--danger' : ''} ${it.disabled ? 'menu__item--off' : ''}`}
          onMouseEnter={() => setActive(i)} onClick={() => !it.disabled && onPick(it.value)}>
          {it.icon && <Icon name={it.icon} size={18} />}
          <span className="grow">{it.label}{it.hint && <span className="menu__hint">{it.hint}</span>}</span>
          {it.value === value && <Icon name="check" size={18} />}
        </div>))}
    </div>
  )
}

// ---------------------------------------------------------------- select --
export function Select({ label, value, onChange, options, className = '', placeholder = 'Choose', disabled, sheetTitle }) {
  const id = useUid('sel'); const btn = useRef(null)
  const [open, setOpen] = useState(false)
  const items = useMemo(() => options.map(norm), [options])
  const cur = items.find((o) => String(o.value) === String(value ?? ''))
  const close = useCallback(() => { setOpen(false); btn.current?.focus() }, [])
  return (
    <div className={`field ${className}`}>
      {label && <label className="field__label" htmlFor={id}>{label}</label>}
      <button id={id} ref={btn} type="button" className={`field__box field__box--button ${open ? 'field__box--open' : ''}`} disabled={disabled} aria-haspopup="listbox" aria-expanded={open}
        onClick={() => setOpen((o) => !o)} onKeyDown={(e) => { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); setOpen(true) } }}>
        <span className={`field__value ${cur ? '' : 'c-tertiary'}`}>{cur ? cur.label : placeholder}</span>
        <Icon name="chevronDown" size={18} className="field__chev" />
      </button>
      <Layer anchor={btn.current} open={open} onClose={close} title={sheetTitle || label} label={label}>
        <Menu items={items} value={cur?.value} onPick={(v) => { onChange(v); close() }} />
      </Layer>
    </div>
  )
}

// A compact trigger (pill, chip or ghost button) that opens a menu.
export function MenuButton({ items, value, onPick, children, className = 'pill-btn', label, align = 'start', width = 220, title }) {
  const btn = useRef(null); const [open, setOpen] = useState(false)
  const close = useCallback(() => { setOpen(false); btn.current?.focus() }, [])
  return (
    <>
      <button ref={btn} type="button" className={className} aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o) }}>{children}</button>
      <Layer anchor={btn.current} open={open} onClose={close} width={width} align={align} title={title} label={label}>
        <Menu items={items.map(norm)} value={value} onPick={(v) => { close(); onPick(v) }} />
      </Layer>
    </>
  )
}

// Row actions behind a "•••" button.
export function RowMenu({ actions, label = 'More actions', size = 'small' }) {
  const items = actions.filter(Boolean).map((a) => ({ value: a.label, label: a.label, icon: a.icon, danger: a.danger }))
  return (
    <MenuButton items={items} onPick={(v) => actions.find((a) => a && a.label === v)?.run()} className={`icon-btn icon-btn--${size}`} label={label} align="end" width={200}>
      <Icon name="more" size={18} />
    </MenuButton>
  )
}

// ------------------------------------------------------------ date field --
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fromIso = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null }
export const fmtDay = (s) => { const d = fromIso(s); return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '' }

export function Calendar({ value, onPick, onClear }) {
  const sel = fromIso(value); const today = new Date()
  const [view, setView] = useState(() => { const d = sel || today; return new Date(d.getFullYear(), d.getMonth(), 1, 12) })
  const [focus, setFocus] = useState(() => iso(sel || today))
  const grid = useRef(null)
  useEffect(() => { grid.current?.querySelector(`[data-day="${focus}"]`)?.focus() }, [focus, view])
  const start = new Date(view); start.setDate(1 - ((view.getDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d })
  const rows = days.slice(35).every((d) => d.getMonth() !== view.getMonth()) ? 5 : 6
  const move = (n) => { const d = fromIso(focus); d.setDate(d.getDate() + n); setFocus(iso(d)); if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) setView(new Date(d.getFullYear(), d.getMonth(), 1, 12)) }
  const key = (e) => {
    const map = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    if (map[e.key]) { e.preventDefault(); move(map[e.key]) } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(focus) }
  }
  const shift = (n) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1, 12))
  return (
    <div className="cal">
      <div className="cal__head">
        <button type="button" className="cal__nav" aria-label="Previous month" onClick={() => shift(-1)}><Icon name="chevronLeft" size={16} /></button>
        <span className="t-body-strong grow" style={{ textAlign: 'center' }} aria-live="polite">{MONTHS[view.getMonth()]} {view.getFullYear()}</span>
        <button type="button" className="cal__nav" aria-label="Next month" onClick={() => shift(1)}><Icon name="chevronRight" size={16} /></button>
      </div>
      <div className="cal__week">{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <span key={d}>{d}</span>)}</div>
      <div className="cal__grid" ref={grid} role="grid" onKeyDown={key}>
        {days.slice(0, rows * 7).map((d) => {
          const k = iso(d); const out = d.getMonth() !== view.getMonth()
          return <button key={k} type="button" data-day={k} tabIndex={k === focus ? 0 : -1} aria-pressed={k === value} aria-label={d.toDateString()}
            className={`cal__day ${out ? 'cal__day--out' : ''} ${k === iso(today) ? 'cal__day--today' : ''} ${k === value ? 'cal__day--on' : ''}`} onClick={() => onPick(k)}>{d.getDate()}</button>
        })}
      </div>
      <div className="cal__foot"><button type="button" className="auth-link" onClick={() => onPick(iso(today))}>Today</button>{onClear && <button type="button" className="auth-link c-secondary" onClick={onClear}>Clear</button>}</div>
    </div>
  )
}

export function DateField({ label, value, onChange, className = '', clearable, placeholder = 'Pick a date' }) {
  const id = useUid('date'); const btn = useRef(null); const [open, setOpen] = useState(false)
  const close = useCallback(() => { setOpen(false); btn.current?.focus() }, [])
  return (
    <div className={`field ${className}`}>
      {label && <label className="field__label" htmlFor={id}>{label}</label>}
      <button id={id} ref={btn} type="button" className={`field__box field__box--button ${open ? 'field__box--open' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className={`field__value ${value ? '' : 'c-tertiary'}`}>{value ? fmtDay(value) : placeholder}</span>
        <Icon name="calendar" size={18} className="field__chev" />
      </button>
      <Layer anchor={btn.current} open={open} onClose={close} title={label} width={296} label={label}>
        <Calendar value={value} onPick={(v) => { onChange(v); close() }} onClear={clearable ? () => { onChange(''); close() } : undefined} />
      </Layer>
    </div>
  )
}

// --------------------------------------------------------------- confirm --
const ConfirmCtx = createContext(async () => false)
export const useConfirm = () => useContext(ConfirmCtx)
export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null)
  const confirm = useCallback((o) => new Promise((resolve) => setAsk({ ...o, resolve })), [])
  const done = (v) => { ask?.resolve(v); setAsk(null) }
  const okRef = useRef(null)
  useEffect(() => { if (ask) setTimeout(() => okRef.current?.focus(), 0) }, [ask])
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {ask && createPortal(
        <div className="m-sheet-wrap m-sheet-wrap--dim confirm-wrap" onClick={(e) => e.target === e.currentTarget && done(false)} onKeyDown={(e) => e.key === 'Escape' && done(false)}>
          <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="cf-t" aria-describedby="cf-m">
            <span id="cf-t" className="t-title-m">{ask.title}</span>
            {ask.message && <p id="cf-m" className="t-body c-secondary" style={{ margin: 0 }}>{ask.message}</p>}
            <div className="confirm__acts">
              <button type="button" className="btn btn--ghost btn--medium" onClick={() => done(false)}><span>Cancel</span></button>
              <button ref={okRef} type="button" className={`btn btn--medium ${ask.danger === false ? 'btn--primary' : 'btn--danger-solid'}`} onClick={() => done(true)}><span>{ask.confirmLabel || 'Delete'}</span></button>
            </div>
          </div>
        </div>, document.body)}
    </ConfirmCtx.Provider>
  )
}

// ------------------------------------------------------------- selection --
export function Checkbox({ checked, mixed, onChange, label }) {
  return (
    <button type="button" role="checkbox" aria-checked={mixed ? 'mixed' : !!checked} aria-label={label} className={`cbx ${checked || mixed ? 'cbx--on' : ''}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onChange(!(checked || mixed)) }}>
      {mixed ? <span className="cbx__dash" /> : checked ? <Icon name="check" size={14} /> : null}
    </button>
  )
}

export function useSelection(ids) {
  const [sel, setSel] = useState(() => new Set())
  const key = ids.join('|')
  useEffect(() => { setSel((s) => { const keep = new Set([...s].filter((x) => ids.includes(x))); return keep.size === s.size ? s : keep }) }, [key]) // eslint-disable-line
  const toggle = (id, on) => setSel((s) => { const n = new Set(s); if (on ?? !n.has(id)) n.add(id); else n.delete(id); return n })
  const all = ids.length > 0 && ids.every((i) => sel.has(i))
  const some = !all && ids.some((i) => sel.has(i))
  const setAll = (on) => setSel(on ? new Set(ids) : new Set())
  return { sel, has: (id) => sel.has(id), toggle, all, some, setAll, clear: () => setSel(new Set()), count: sel.size, list: [...sel] }
}

// Floating bar for acting on selected rows. actions: [{ label, run, danger }]
export function SelectionBar({ count, actions, onClear }) {
  if (!count) return null
  return (
    <div className="selbar" role="toolbar" aria-label="Selected items">
      <span className="t-body-strong">{count} selected</span>
      <span className="selbar__gap" />
      {actions.filter(Boolean).map((a) => <button key={a.label} type="button" className={`selbar__btn ${a.danger ? 'selbar__btn--danger' : ''}`} onClick={a.run}>{a.label}</button>)}
      <button type="button" className="selbar__btn selbar__btn--muted" onClick={onClear}>Clear</button>
    </div>
  )
}
