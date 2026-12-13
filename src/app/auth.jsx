// Sign-in and first-run screens (Figma: "Estimator: Auth & Onboarding").
// One company only: there is no public sign-up. The owner and staff get an
// invite email, set a password from the link, and land in the company.
import React, { useEffect, useRef, useState } from 'react'
import { supabase, useStore } from '../lib/store.jsx'
import { Button, Field, Icon, Logo, Select, go, useIsDesktop, useToast } from '../ui/kit.jsx'
import { fileToDataUrl, todayISO } from '../lib/util.js'
import { defaultDocType, docSettings } from '../lib/model.js'
import { CURRENCIES } from './settings.jsx'
import '../styles/auth.css'

export const COMPANY = 'Power Roofing System'
export const COUNTRIES = [['233', 'Ghana', 'GHS'], ['234', 'Nigeria', 'NGN'], ['254', 'Kenya', 'KES'], ['225', "Côte d'Ivoire", 'XOF'], ['1', 'United States', 'USD'], ['44', 'United Kingdom', 'GBP']]

// ------------------------------------------------------------ pieces ----
const House = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" style={{ flex: 'none' }}>
    <rect width="32" height="32" rx="8" fill="#E8622C" />
    <path d="M7 17 16 9l9 8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M10.5 15.5V23h11v-7.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
export function Mark({ settings, light }) {
  return (
    <div className={`auth-mark ${light ? 'auth-mark--light' : ''}`}>
      {settings?.logo ? <img src={settings.logo} alt="" width="32" height="32" /> : <House />}
      <span>{settings?.name || COMPANY}</span>
    </div>
  )
}
const Heading = ({ title, sub }) => (
  <div className="col" style={{ gap: 8 }}><h1 className="t-title-l">{title}</h1>{sub && <p className="t-body c-secondary">{sub}</p>}</div>
)
const Badge = ({ children }) => <div className="auth-badge" aria-hidden="true">{children}</div>
const MailIcon = () => <svg width="26" height="26" viewBox="0 0 26 26" fill="none"><rect x="3" y="5.5" width="20" height="15" rx="2.5" stroke="currentColor" strokeWidth="2" /><path d="M4 7.5 13 14l9-6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
const InviteIcon = () => <svg width="26" height="26" viewBox="0 0 26 26" fill="none"><circle cx="11" cy="9" r="4" stroke="currentColor" strokeWidth="2" /><path d="M3.5 21c.8-3.6 3.8-6 7.5-6s6.7 2.4 7.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M21 8v6M18 11h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>

function SampleEstimate() {
  const lines = [['Aluzinc sheets 0.40mm · 36 × 4.2 m', '12,960'], ['Ridge caps & flashing', '2,180'], ['Timber 2×4 · 40 pcs', '1,900'], ['Labour', '1,600']]
  return (
    <div className="auth-sample" aria-hidden="true">
      <div className="auth-sample__head"><strong>Estimate EST-0142</strong><span className="chip chip--positive">Accepted</span></div>
      <hr />
      {lines.map(([l, v]) => <div key={l} className="auth-sample__line"><span>{l}</span><span>GHS {v}</span></div>)}
      <hr />
      <div className="auth-sample__total"><span>Total</span><strong>GHS 18,640.00</strong></div>
    </div>
  )
}

function AuthLayout({ children }) {
  const desktop = useIsDesktop()
  const { settings } = useStore()
  return (
    <div className="auth">
      {desktop && (
        <aside className="auth__brand">
          <Mark settings={settings} light />
          <div className="auth__pitch">
            <h2 className="auth__headline">Quote faster. Win more roofs.</h2>
            <SampleEstimate />
          </div>
        </aside>
      )}
      <main className="auth__main">
        <div className="auth__form">{!desktop && <Mark settings={settings} />}{children}</div>
      </main>
    </div>
  )
}

function PasswordField({ label, value, onChange, autoComplete, help, autoFocus }) {
  const [show, setShow] = useState(false)
  return (
    <Field label={label} value={value} onChange={onChange} type={show ? 'text' : 'password'} autoComplete={autoComplete} help={help} autoFocus={autoFocus}
      suffix={<button type="button" className="auth-eye" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(!show)}><Icon name="eye" size={20} /></button>} />
  )
}

const strengthOf = (p) => { if (!p) return 0; let s = 0; if (p.length >= 8) s++; if (/\d/.test(p)) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++; return s }
const STRENGTH = ['', 'Too weak', 'Okay', 'Good password', 'Strong password']
const goodEnough = (p) => p.length >= 8 && /\d/.test(p)
function Strength({ value }) {
  const n = strengthOf(value)
  if (!value) return null
  const tone = n <= 1 ? 'negative' : n === 2 ? 'warning' : 'positive'
  return (
    <div className={`auth-strength auth-strength--${tone}`} aria-live="polite">
      <div className="auth-strength__bars">{[0, 1, 2, 3].map((i) => <i key={i} className={i < n ? 'on' : ''} />)}</div>
      <span>{STRENGTH[n]}</span>
    </div>
  )
}

const friendly = (e) => {
  const m = e?.message || String(e)
  if (typeof navigator !== 'undefined' && !navigator.onLine) return "You're offline. Connect to the internet to sign in."
  if (/invalid login/i.test(m)) return "That email and password don't match. Try again, or reset your password."
  if (/email not confirmed/i.test(m)) return 'Open the invite email first and set your password from the link.'
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute, then try again.'
  if (/should be different/i.test(m)) return 'Choose a password you haven’t used here before.'
  return m
}

// ------------------------------------------------------------ screens ----
function SignIn({ onForgot, onCode, notice }) {
  const { signIn } = useStore()
  const [email, setEmail] = useState(() => localStorage.getItem('auth:email') || '')
  const [password, setPassword] = useState('')
  const [keep, setKeep] = useState(() => localStorage.getItem('auth:keep') !== '0')
  const [err, setErr] = useState(notice || '')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password) { setErr('Enter your email and password.'); return }
    setBusy(true); setErr('')
    try { await signIn(email.trim(), password, { keep }); localStorage.setItem('auth:email', email.trim()) } catch (x) { setErr(friendly(x)); setBusy(false) }
  }
  return (
    <AuthLayout>
      <form className="auth__stack" onSubmit={submit} noValidate>
        <Heading title="Welcome back" />
        <div className="col" style={{ gap: 16 }}>
          <Field label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} autoFocus={!email} />
          <PasswordField label="Password" autoComplete="current-password" value={password} onChange={setPassword} autoFocus={!!email} />
          <div className="auth-row">
            <label className="auth-check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /><span>Keep me signed in</span></label>
            <button type="button" className="auth-link" onClick={() => onForgot(email)}>Forgot password?</button>
          </div>
          {err && <p className="t-small c-negative" role="alert">{err}</p>}
        </div>
        <div className="col" style={{ gap: 12 }}>
          <Button type="submit" size="large" block disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          <Button type="button" variant="secondary" size="large" block onClick={() => onCode(email)}>Email me a sign-in link</Button>
        </div>
        <p className="auth-muted">No account? Ask your admin for an invite.</p>
      </form>
    </AuthLayout>
  )
}

function Forgot({ initialEmail, onBack, onSent }) {
  const [email, setEmail] = useState(initialEmail || '')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!email.includes('@')) { setErr('Enter the email you sign in with.'); return }
    setBusy(true); setErr('')
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/` })
    setBusy(false)
    if (error) setErr(friendly(error)); else onSent(email.trim())
  }
  return (
    <AuthLayout>
      <form className="auth__stack" onSubmit={submit} noValidate>
        <button type="button" className="auth-back" onClick={onBack}><Icon name="chevronLeft" size={18} />Back to sign in</button>
        <Heading title="Forgot your password?" sub="We'll email you a reset link." />
        <div className="col" style={{ gap: 12 }}>
          <Field label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} autoFocus />
          {err && <p className="t-small c-negative" role="alert">{err}</p>}
        </div>
        <Button type="submit" size="large" block disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</Button>
      </form>
    </AuthLayout>
  )
}

function Sent({ email, onBack }) {
  const [wait, setWait] = useState(30); const toast = useToast()
  useEffect(() => { if (wait <= 0) return undefined; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t) }, [wait])
  const resend = async () => { const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` }); toast(error ? friendly(error) : 'Sent again'); setWait(30) }
  return (
    <AuthLayout>
      <div className="auth__stack">
        <Badge><MailIcon /></Badge>
        <div className="col" style={{ gap: 8 }}>
          <h1 className="t-title-l">Check your email</h1>
          <p className="t-body c-secondary">We sent a link to <strong className="c-primary">{email}</strong>.</p>
        </div>
        <Button variant="secondary" size="large" block onClick={onBack}>Back to sign in</Button>
        <p className="auth-muted">Not there? Check spam or {wait > 0 ? <span>resend in 0:{String(wait).padStart(2, '0')}</span> : <button type="button" className="auth-link" onClick={resend}>resend the link</button>}</p>
      </div>
    </AuthLayout>
  )
}

// Codes need editable email templates (custom SMTP in Supabase). Until then the email carries a link.
const USE_CODES = false
function CodeSignIn({ initialEmail, onBack }) {
  const { sendCode, verifyCode } = useStore(); const toast = useToast()
  const [email, setEmail] = useState(initialEmail || '')
  const [sent, setSent] = useState(false); const [code, setCode] = useState(''); const [haveCode, setHaveCode] = useState(false)
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [wait, setWait] = useState(0)
  useEffect(() => { if (wait <= 0) return undefined; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t) }, [wait])
  const send = async (e) => {
    if (e && e.preventDefault) e.preventDefault()
    if (!email.includes('@')) { setErr('Enter your email.'); return }
    setBusy(true); setErr('')
    try { await sendCode(email.trim()); setSent(true); setWait(30); if (e === 'again') toast('Sent again') } catch (x) { setErr(/signups not allowed|not found/i.test(x?.message || '') ? 'This email has no invite yet.' : friendly(x)) }
    setBusy(false)
  }
  const verify = async (e) => {
    e.preventDefault()
    if (code.trim().length < 6) { setErr('Enter the code from the email.'); return }
    setBusy(true); setErr('')
    try { await verifyCode(email.trim(), code.trim()) } catch (x) { setErr(/expired|invalid/i.test(x?.message || '') ? 'That code is wrong or has expired.' : friendly(x)); setBusy(false) }
  }
  return (
    <AuthLayout>
      {haveCode ? (
        <form className="auth__stack" onSubmit={verify} noValidate>
          <button type="button" className="auth-back" onClick={() => { setHaveCode(false); setErr('') }}><Icon name="chevronLeft" size={18} />Back</button>
          <Heading title="Enter your code" />
          <div className="col" style={{ gap: 16 }}>
            <Field label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} autoFocus={!email} />
            <Field label="Code" value={code} onChange={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" autoFocus={!!email} className="field--code" />
            {err && <p className="t-small c-negative" role="alert">{err}</p>}
          </div>
          <Button type="submit" size="large" block disabled={busy}>{busy ? 'One moment…' : 'Sign in'}</Button>
        </form>
      ) : (
      <form className="auth__stack" onSubmit={sent ? verify : send} noValidate>
        <button type="button" className="auth-back" onClick={sent ? () => { setSent(false); setCode(''); setErr('') } : onBack}><Icon name="chevronLeft" size={18} />Back</button>
        {sent && USE_CODES && <Heading title="Enter your code" sub={<>Sent to <strong className="c-primary">{email}</strong></>} />}
        {sent && !USE_CODES && <><Badge><MailIcon /></Badge><Heading title="Check your email" sub={<>Tap the link we sent to <strong className="c-primary">{email}</strong>, once.</>} /></>}
        {!sent && <Heading title="Sign in by email" sub={USE_CODES ? "We'll email you a code." : "We'll email you a link."} />}
        <div className="col" style={{ gap: 12 }}>
          {sent && USE_CODES && <Field label="Code" value={code} onChange={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" autoFocus className="field--code" />}
          {!sent && <Field label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} autoFocus />}
          {err && <p className="t-small c-negative" role="alert">{err}</p>}
        </div>
        {(!sent || USE_CODES) && <Button type="submit" size="large" block disabled={busy}>{busy ? 'One moment…' : sent ? 'Sign in' : USE_CODES ? 'Send code' : 'Send link'}</Button>}
        {sent && <p className="auth-muted">Not there? Check spam or {wait > 0 ? <span>resend in 0:{String(wait).padStart(2, '0')}</span> : <button type="button" className="auth-link" onClick={() => send('again')}>resend</button>}</p>}
        {!sent && <button type="button" className="auth-link" style={{ alignSelf: 'center' }} onClick={() => { setHaveCode(true); setErr('') }}>I have a code</button>}
      </form>
      )}
    </AuthLayout>
  )
}

export function AuthScreens() {
  const { linkError } = useStore()
  const [view, setView] = useState({ name: 'in' })
  if (view.name === 'forgot') return <Forgot initialEmail={view.email} onBack={() => setView({ name: 'in' })} onSent={(email) => setView({ name: 'sent', email })} />
  if (view.name === 'sent') return <Sent email={view.email} onBack={() => setView({ name: 'in' })} />
  if (view.name === 'code') return <CodeSignIn initialEmail={view.email} onBack={() => setView({ name: 'in' })} />
  return <SignIn onForgot={(email) => setView({ name: 'forgot', email })} onCode={(email) => setView({ name: 'code', email })} notice={linkError ? 'That link has expired. Ask for a new one.' : ''} />
}

// Opened from an invite email (new person) or a reset email (forgot password).
export function SetPassword({ mode }) {
  const { user, settings, finishPasswordLink } = useStore()
  const invite = mode === 'invite'
  const [name, setName] = useState(user?.user_metadata?.full_name || '')
  const [pw, setPw] = useState(''); const [again, setAgain] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (invite && !name.trim()) { setErr('Add your name.'); return }
    if (!goodEnough(pw)) { setErr('Use at least 8 characters, with a number.'); return }
    if (!invite && pw !== again) { setErr("The two passwords don't match."); return }
    setBusy(true); setErr('')
    const { error } = await supabase().auth.updateUser(invite ? { password: pw, data: { full_name: name.trim() } } : { password: pw })
    setBusy(false)
    if (error) { setErr(friendly(error)); return }
    finishPasswordLink()
  }
  return (
    <AuthLayout>
      <form className="auth__stack" onSubmit={submit} noValidate>
        {invite && <Badge><InviteIcon /></Badge>}
        <Heading title={invite ? `Join ${settings.name || COMPANY}` : 'Set a new password'}
          sub={invite ? undefined : 'At least 8 characters, with a number.'} />
        <div className="col" style={{ gap: 16 }}>
          {invite && <Field label="Email" value={user?.email || ''} readOnly disabled className="field--locked" />}
          {invite && <Field label="Full name" value={name} onChange={setName} autoComplete="name" autoFocus />}
          <div className="col" style={{ gap: 8 }}>
            <PasswordField label={invite ? 'Create password' : 'New password'} autoComplete="new-password" value={pw} onChange={setPw} autoFocus={!invite}
              help={invite ? 'At least 8 characters, with a number.' : undefined} />
            <Strength value={pw} />
          </div>
          {!invite && <PasswordField label="Confirm new password" autoComplete="new-password" value={again} onChange={setAgain} />}
          {err && <p className="t-small c-negative" role="alert">{err}</p>}
        </div>
        <Button type="submit" size="large" block disabled={busy}>{busy ? 'Saving…' : invite ? 'Join and sign in' : 'Save and sign in'}</Button>
      </form>
    </AuthLayout>
  )
}

export function NoAccess() {
  const { user, signOut } = useStore()
  return (
    <AuthLayout>
      <div className="auth__stack">
        <Heading title="You're not on the team yet" sub="Ask the owner for an invite."  />
        <Button variant="secondary" size="large" block onClick={signOut}>Sign out</Button>
      </div>
    </AuthLayout>
  )
}

export const Loading = () => <div className="auth-loading" aria-busy="true" aria-label="Loading"><House size={40} /></div>

// ------------------------------------------------- company profile ----
function Preview({ s, compact }) {
  const phone = s.phone ? `+${s.countryCode} ${String(s.phone).replace(/^0/, '')}` : ''
  return (
    <div className={`auth-preview ${compact ? 'auth-preview--compact' : ''}`}>
      <div className="auth-preview__top">
        <div className="auth-preview__co">
          <Logo settings={s} size={compact ? 36 : 48} radius={compact ? 9 : 12} />
          <div className="col" style={{ gap: 2, minWidth: 0 }}>
            <strong>{s.name || 'Your company'}</strong>
            {phone && <span>{phone}</span>}
            {s.email && <span>{s.email}</span>}
            {!compact && s.address && <span>{s.address}</span>}
          </div>
        </div>
        {!compact && <div className="auth-preview__doc"><b>{docSettings(s, defaultDocType(s)).title.toUpperCase()}</b><span>{docSettings(s, defaultDocType(s)).prefix}-1001, {todayISO()}</span></div>}
      </div>
      <hr />
      <div className="col" style={{ gap: 4 }}><span className="auth-preview__label">BILL TO</span><span className="t-body-strong">Client name · Location</span></div>
      {!compact && <div className="auth-preview__lines"><i /><i /><i /><i /></div>}
    </div>
  )
}

export function CompanyProfile() {
  const { settings, saveSettings, importAll, user } = useStore()
  const desktop = useIsDesktop(); const toast = useToast()
  const [s, setS] = useState(() => ({ ...settings, name: settings.name || COMPANY, currency: settings.currency === 'GHS' ? 'GHS' : settings.currency || 'GHS', countryCode: settings.countryCode || '233' }))
  const [err, setErr] = useState('')
  const set = (patch) => setS((x) => ({ ...x, ...patch }))
  const file = useRef(null); const saved = useRef(null)
  const save = () => { if (!s.name.trim()) { setErr('Add your company name.'); return } saveSettings({ ...s, name: s.name.trim(), setupDone: true }); go('/') }
  const skip = () => { saveSettings({ setupDone: true }); go('/') }
  const bringIn = async (e) => {
    const f = e.target.files?.[0]; if (!f) return
    try { const d = JSON.parse(await f.text()); importAll(d); toast('File brought in'); const st = d.settings?.[0]; if (st?.setupDone) go('/'); else if (st) setS((x) => ({ ...x, ...st })) } catch { toast('That file could not be read') }
  }
  const fields = (
    <div className="col" style={{ gap: 18 }}>
      <div className="auth-logo-row">
        <button type="button" className="upload upload--sm" onClick={() => file.current?.click()} aria-label={s.logo ? 'Change logo' : 'Add logo'}>{s.logo ? <img src={s.logo} alt="" /> : <Icon name="plus" size={22} />}</button>
        <div className="col grow" style={{ gap: 2 }}><span className="t-body-strong">Company logo</span><span className="t-small c-secondary">PNG or JPG</span></div>
        <Button variant="secondary" size="small" onClick={() => file.current?.click()}>{s.logo ? 'Change' : 'Upload'}</Button>
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ logo: await fileToDataUrl(f) }) }} />
      </div>
      <Field label="Company name" value={s.name} onChange={(v) => set({ name: v })} autoComplete="organization" />
      <div className="auth-pair">
        <Select label="Country" value={s.countryCode} onChange={(v) => { const c = COUNTRIES.find((x) => x[0] === v); set({ countryCode: v, currency: c ? c[2] : s.currency }) }} options={COUNTRIES.map(([value, label]) => ({ value, label }))} />
        <Select label="Currency" value={s.currency} onChange={(v) => set({ currency: v })} options={CURRENCIES.map(([value, label]) => ({ value, label }))} />
      </div>
      <Field label="Business phone" prefix={`+${s.countryCode}`} inputMode="tel" autoComplete="tel-national" placeholder="24 123 4567" value={s.phone} onChange={(v) => set({ phone: v })} />
      <Field label="Business email" type="email" inputMode="email" placeholder={user?.email || 'info@company.com'} value={s.email} onChange={(v) => set({ email: v })} />
      <Field label="Address (optional)" placeholder="e.g. Spintex Road, Accra" value={s.address} onChange={(v) => set({ address: v })} />
      <Button variant="ghost" size="small" icon="download" onClick={() => saved.current?.click()}>Bring in a saved file</Button>
      <input ref={saved} type="file" accept=".json,application/json" hidden onChange={bringIn} />
      {err && <p className="t-small c-negative" role="alert">{err}</p>}
    </div>
  )
  const heading = <Heading title="Your company" sub="Shown on every estimate." />
  if (desktop) {
    return (
      <div className="setup">
        <div className="setup__form">
          <Mark settings={s} />
          {heading}
          {fields}
          <div className="setup__actions"><Button variant="ghost" onClick={skip}>Skip for now</Button><Button onClick={save}>Save and continue</Button></div>
        </div>
        <div className="setup__preview">
          <p className="setup__live"><span className="setup__dot" />Preview</p>
          <Preview s={s} />
        </div>
      </div>
    )
  }
  return (
    <div className="setup-m">
      <div className="setup-m__body">
        {heading}
        <div className="col" style={{ gap: 8 }}><span className="auth-preview__label">PREVIEW</span><Preview s={s} compact /></div>
        {fields}
      </div>
      <div className="setup-m__bar"><Button size="large" block onClick={save}>Save and continue</Button><button type="button" className="auth-link auth-link--muted" onClick={skip}>Skip for now</button></div>
    </div>
  )
}
