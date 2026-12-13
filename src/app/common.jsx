// Data and actions shared by the phone and desktop layouts.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, useStore } from '../lib/store.jsx'
import { blankClient, blankRoof, blankWood, docOf, docSettings, estimateTotal, numberFor, projectFrom, OPEN, money, paidOf, balanceOf, num, round2 } from '../lib/model.js'
const allEstimates = (app) => Object.values(app.db.estimates || {}).filter((e) => !e.deleted)
import { fillTemplate, smsLink, telLink, todayISO, uid, whatsappLink, addDays } from '../lib/util.js'
import { deliver, receiptPdf, roofPdf, woodPdf } from '../lib/pdf.js'
import { go, useToast } from '../ui/kit.jsx'
import { SelectionBar, useConfirm, useSelection } from '../ui/pickers.jsx'

export function useApp() {
  const s = useStore()
  const live = (col) => Object.values(s.db[col] || {}).filter((r) => !r.deleted && !r.archived)
  const archivedOf = useCallback((col) => Object.values(s.db[col] || {}).filter((r) => !r.deleted && r.archived), [s.db])
  const estimates = useMemo(() => live('estimates').sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.number).localeCompare(String(a.number))), [s.db.estimates]) // eslint-disable-line
  const clients = useMemo(() => live('clients').sort((a, b) => a.name.localeCompare(b.name)), [s.db.clients]) // eslint-disable-line
  const suppliers = useMemo(() => live('suppliers').sort((a, b) => a.name.localeCompare(b.name)), [s.db.suppliers]) // eslint-disable-line
  const projects = useMemo(() => live('projects'), [s.db.projects]) // eslint-disable-line
  const followups = useMemo(() => live('followups').sort((a, b) => String(a.due).localeCompare(String(b.due))), [s.db.followups]) // eslint-disable-line
  const total = useCallback((e) => estimateTotal(e, s.settings), [s.settings])
  const projectTotal = useCallback((p) => num(p.total) || (estimates.find((e) => e.id === p.estimateId) ? total(estimates.find((e) => e.id === p.estimateId)) : 0), [estimates, total])
  return { ...s, estimates, clients, suppliers, projects, followups, archivedOf, total, projectTotal, cur: s.settings.currency || 'GHS' }
}

export function useActions() {
  const app = useApp()
  const toast = useToast()
  const { save, settings } = app
  return {
    newRoof: (seed = {}) => { const { number, ...rest } = seed; const e = save('estimates', { ...blankRoof(settings, allEstimates(app), seed.docType), ...rest }); go(`/estimate/${e.id}`); return e },
    newWood: (seed = {}) => { const { number, ...rest } = seed; const e = save('estimates', { ...blankWood(settings, allEstimates(app), seed.docType), ...rest }); go(`/wood/${e.id}`); return e },
    // Switching type renumbers with the new type's prefix, unless the number was typed by hand.
    setDocType: (est, type, update) => {
      const was = docSettings(settings, docOf(est, settings)).prefix
      const auto = String(est.number || '').startsWith(`${was}-`)
      update({ docType: type, ...(auto ? { number: numberFor(settings, type, allEstimates(app).filter((e) => e.id !== est.id)) } : {}) })
    },
    newClient: () => { if (window.matchMedia('(min-width: 1024px)').matches) { go('/client/new'); return null } const c = save('clients', blankClient()); go(`/client/${c.id}`); return c },
    newReminder: (seed = {}) => save('followups', { id: uid(), due: addDays(todayISO(), 1), note: 'Follow up', done: false, clientId: '', clientName: '', phone: '', estimateId: '', ...seed }),
    startProject: (est) => {
      const exist = app.projects.find((p) => p.estimateId === est.id)
      if (exist) { go(`/project/${exist.id}`); return exist }
      const p = save('projects', projectFrom(est, settings)); save('estimates', { ...est, status: 'Won' })
      if (est.clientId) { const c = app.clients.find((x) => x.id === est.clientId); if (c) save('clients', { ...c, status: 'Won' }) }
      go(`/project/${p.id}`); return p
    },
    recordPayment: (project, pay) => {
      const total = app.projectTotal(project)
      const payments = [...(project.payments || []), { id: uid(), date: todayISO(), method: 'Cash', ref: '', ...pay, amount: String(round2(pay.amount)) }]
      const next = { ...project, total, payments }
      const paid = paidOf(next)
      const dep = (num(settings.depositPct) || 0) / 100
      if (dep && paid >= total * dep - 0.005) next.stages = (next.stages || []).map((st, i) => (i === 0 && !st.done ? { ...st, done: true, date: pay.date || todayISO() } : st))
      save('projects', next)
      const bal = balanceOf(next)
      if (bal > 0.005 && !app.followups.some((f) => f.projectId === project.id && !f.done)) save('followups', { id: uid(), due: addDays(todayISO(), 7), note: 'Collect balance', done: false, clientId: project.clientId, clientName: project.clientName, phone: project.phone, projectId: project.id })
      toast('Payment saved')
      return next
    },
    pdfRoof: async (est, which = 'one') => {
      const opts = which === 'all' ? est.options : [est.options[Math.min(est.activeOption || 0, est.options.length - 1)]]
      try { await deliver(await roofPdf(est, opts, settings), `${est.number} ${est.clientName || ''}`) } catch (e) { toast(`PDF not made: ${e.message}`) }
    },
    pdfWood: async (est) => { try { await deliver(await woodPdf(est, settings), `${est.number} ${est.clientName || ''}`) } catch (e) { toast(`PDF not made: ${e.message}`) } },
    pdfReceipt: async (p, pay) => { try { await deliver(await receiptPdf({ ...p, total: app.projectTotal(p) }, pay, settings), `Receipt ${p.clientName || ''} ${pay.date}`) } catch (e) { toast(`PDF not made: ${e.message}`) } },
  }
}

// Message text with the company's own wording.
export const message = (settings, key, vars) => fillTemplate(settings[key], { company: settings.name, currency: settings.currency, ...vars })
export const links = (settings, phone, text) => ({ wa: whatsappLink(phone, text, settings.countryCode), sms: smsLink(phone, text, settings.countryCode), tel: telLink(phone, settings.countryCode) })
// Sends through Arkesel (Netlify function) when the company is signed in to
// the cloud; otherwise opens the phone's messages app with the text ready.
export async function sendSms(settings, phone, text) {
  const open = () => { window.location.href = smsLink(phone, text, settings.countryCode); return 'opened' }
  const sb = supabase()
  const { data } = sb ? await sb.auth.getSession() : { data: null }
  const token = data?.session?.access_token
  if (!token) return open()
  let res
  try { res = await fetch('/.netlify/functions/send-sms', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ to: phone, message: text }) }) }
  catch { throw new Error('You are offline. SMS will need a connection.') }
  if (res.status === 404 || res.status === 501) return open()
  const out = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(out.error || `SMS not sent (${res.status})`)
  return 'sent'
}

// Archive, restore and delete for any list, one row or many at once.
// noun: [singular, plural]. Delete asks first; archive can be undone.
export function useBulk(col, rows, [one, many]) {
  const { db, save, remove } = useStore()
  const confirm = useConfirm(); const toast = useToast()
  const sel = useSelection(rows.map((r) => r.id))
  const n = (k) => `${k} ${k === 1 ? one : many}`
  const archive = (ids, on = true) => {
    ids.forEach((id) => { const r = db[col]?.[id]; if (r) save(col, { ...r, archived: on }) })
    toast(`${ids.length === 1 ? one[0].toUpperCase() + one.slice(1) : n(ids.length)} ${on ? 'archived' : 'restored'}`); sel.clear()
  }
  const del = async (ids, note) => {
    const ok = await confirm({ title: `Delete ${ids.length === 1 ? `this ${one}` : n(ids.length)}?`, message: note || "This can't be undone.", confirmLabel: 'Delete' })
    if (!ok) return false
    ids.forEach((id) => remove(col, id)); toast(`${ids.length === 1 ? one[0].toUpperCase() + one.slice(1) : n(ids.length)} deleted`); sel.clear(); return true
  }
  const actionsFor = (r, extra = []) => [...extra,
    r.archived ? { label: 'Restore', icon: 'restore', run: () => archive([r.id], false) } : { label: 'Archive', icon: 'archive', run: () => archive([r.id]) },
    { label: 'Delete', icon: 'trash', danger: true, run: () => del([r.id]) }]
  const bar = (archivedView) => <SelectionBar count={sel.count} onClear={sel.clear} actions={[
    archivedView ? { label: 'Restore', run: () => archive(sel.list, false) } : { label: 'Archive', run: () => archive(sel.list) },
    { label: 'Delete', danger: true, run: () => del(sel.list) }]} />
  return { ...sel, archive, del, actionsFor, bar }
}

// Edit one stored record with autosave.
export function useDraft(col, id) {
  const { db, save } = useStore()
  const stored = id ? db[col]?.[id] : undefined
  const [draft, setDraft] = useState(stored)
  const pending = useRef(null)
  const timer = useRef(null)
  const saveRef = useRef(save); saveRef.current = save
  const dbRef = useRef(db); dbRef.current = db
  // A pending edit is never written over a record that was deleted meanwhile.
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const next = pending.current; pending.current = null
    if (!next) return
    const now = dbRef.current[col]?.[next.id]
    if (!now || now.deleted) return
    const s = saveRef.current(col, next)
    setDraft((d) => (d && d.id === s.id ? { ...d, updatedAt: s.updatedAt } : d))
  }, [col])
  // Switching to another record (or to none) shows that record, not the last one.
  useEffect(() => { flush(); setDraft(id ? dbRef.current[col]?.[id] : undefined) }, [col, id]) // eslint-disable-line
  useEffect(() => { if (!pending.current && stored && (!draft || stored.id !== draft.id || stored.updatedAt !== draft.updatedAt)) setDraft(stored) }, [stored]) // eslint-disable-line
  const update = useCallback((patch) => { setDraft((d) => { if (!d) return d; const next = typeof patch === 'function' ? patch(d) : { ...d, ...patch }; pending.current = next; clearTimeout(timer.current); timer.current = setTimeout(flush, 400); return next }) }, [flush])
  useEffect(() => () => flush(), [flush])
  useEffect(() => { const on = () => flush(); window.addEventListener('pagehide', on); return () => window.removeEventListener('pagehide', on) }, [flush])
  const live = draft && !draft.deleted && stored && !stored.deleted && draft.id === id
  return [live ? draft : null, update, flush]
}

export function useDashboard() {
  const app = useApp()
  const { estimates, followups, projects, total } = app
  const t = todayISO()
  const open = estimates.filter((e) => OPEN.includes(e.status))
  const pending = open.reduce((s, e) => s + total(e), 0)
  const month = t.slice(0, 7)
  const wonMonth = estimates.filter((e) => e.status === 'Won' && String(e.date).slice(0, 7) === month)
  const since = addDays(t, -90)
  const decided = estimates.filter((e) => ['Won', 'Lost'].includes(e.status) && e.date >= since)
  const winRate = decided.length ? Math.round((decided.filter((e) => e.status === 'Won').length / decided.length) * 100) : 0
  const due = followups.filter((f) => !f.done && f.due <= t)
  return { pending, openCount: open.length, wonMonth: wonMonth.reduce((s, e) => s + total(e), 0), wonCount: wonMonth.length, winRate, due, late: due.filter((f) => f.due < t).length,
    active: projects.filter((p) => p.status !== 'Done') }
}
export { money }
