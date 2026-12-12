// Local-first data store.
// Everything is saved on the device first (IndexedDB), so the app works with
// no internet. When a cloud database is connected and someone is signed in,
// changes are pushed up and other devices' changes are pulled down.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { get, set } from 'idb-keyval'
import { createClient } from '@supabase/supabase-js'
import { DEFAULT_SETTINGS } from './model.js'

export const COLLECTIONS = ['settings', 'suppliers', 'clients', 'estimates', 'followups', 'projects']
const KEY = (col) => `data:${col}`
const nowISO = () => new Date().toISOString()

// ---- links from Supabase emails --------------------------------------------
// Invite and password-reset emails open the app with the result in the
// address hash (#access_token=...&type=invite). Read it before the hash router
// sees it.
const LINK = (() => {
  if (typeof window === 'undefined') return {}
  const p = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''))
  return { type: p.get('type') || '', error: p.get('error_description') || p.get('error') || '' }
})()

// ---- cloud configuration ---------------------------------------------------
export function cloudConfig() {
  // Netlify build settings (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) come first, then public/config.js
  const env = { supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '', supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '' }
  const cfg = (typeof window !== 'undefined' && window.APP_CONFIG) || {}
  const file = env.supabaseUrl && env.supabaseAnonKey ? env : cfg
  let local = {}
  try { local = JSON.parse(localStorage.getItem('cloud') || '{}') } catch { /* ignore */ }
  const url = (file.supabaseUrl || local.supabaseUrl || '').trim()
  const key = (file.supabaseAnonKey || local.supabaseAnonKey || '').trim()
  return { url, key, fromFile: !!(file.supabaseUrl && file.supabaseAnonKey), ready: !!(url && key) }
}
export function saveCloudConfig(supabaseUrl, supabaseAnonKey) {
  localStorage.setItem('cloud', JSON.stringify({ supabaseUrl, supabaseAnonKey }))
  localStorage.removeItem('sync:seq')
}

let _client = null
export function supabase() {
  const c = cloudConfig()
  if (!c.ready) return null
  if (!_client) _client = createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true } })
  return _client
}

// ---- store -----------------------------------------------------------------
const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

const emptyDb = () => Object.fromEntries(COLLECTIONS.map((c) => [c, {}]))

export function StoreProvider({ children }) {
  const [db, setDb] = useState(emptyDb)
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [member, setMember] = useState({ checked: false, org: null, role: '' })
  const [pulled, setPulled] = useState(false)
  const [passwordMode, setPasswordMode] = useState(LINK.type === 'invite' ? 'invite' : LINK.type === 'recovery' ? 'recovery' : '')
  const linkError = LINK.error
  const [sync, setSync] = useState({ state: 'local', at: '', error: '' })
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  const dbRef = useRef(db)
  dbRef.current = db
  const syncing = useRef(false)
  const timer = useRef(null)

  // load from the device
  useEffect(() => {
    (async () => {
      const next = emptyDb()
      for (const col of COLLECTIONS) {
        const arr = (await get(KEY(col)).catch(() => null)) || []
        for (const r of arr) next[col][r.id] = r
      }
      setDb(next)
      setReady(true)
    })()
  }, [])

  const persist = useCallback((col, map) => set(KEY(col), Object.values(map)).catch(() => {}), [])

  const scheduleSync = useCallback((ms = 1500) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => runSync(), ms)
  }, []) // eslint-disable-line

  const save = useCallback((col, rec) => {
    const r = { ...rec, updatedAt: nowISO(), _dirty: true, deleted: false }
    setDb((d) => {
      const map = { ...d[col], [r.id]: r }
      persist(col, map)
      return { ...d, [col]: map }
    })
    scheduleSync()
    return r
  }, [persist, scheduleSync])

  const remove = useCallback((col, id) => {
    setDb((d) => {
      const cur = d[col][id]
      if (!cur) return d
      const map = { ...d[col], [id]: { ...cur, deleted: true, updatedAt: nowISO(), _dirty: true } }
      persist(col, map)
      return { ...d, [col]: map }
    })
    scheduleSync()
  }, [persist, scheduleSync])

  const list = useCallback((col) => Object.values(dbRef.current[col] || {}).filter((r) => !r.deleted), [])

  // ---- cloud sync ----
  async function runSync() {
    const sb = supabase()
    if (!sb || syncing.current) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess?.session) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setSync((s) => ({ ...s, state: 'offline' })); setPulled(true); return }
    syncing.current = true
    setSync((s) => ({ ...s, state: 'syncing', error: '' }))
    try {
      // 1. pull what changed on the server since last time
      let last = Number(localStorage.getItem('sync:seq') || 0)
      const incoming = []
      for (;;) {
        const { data, error } = await sb.from('records').select('col,id,data,updated_at,deleted,seq').gt('seq', last).order('seq').limit(500)
        if (error) throw error
        if (!data.length) break
        incoming.push(...data)
        last = data[data.length - 1].seq
        if (data.length < 500) break
      }
      if (incoming.length) {
        setDb((d) => {
          const next = { ...d }
          const touched = new Set()
          for (const row of incoming) {
            if (!COLLECTIONS.includes(row.col)) continue
            const local = next[row.col][row.id]
            const remoteAt = new Date(row.updated_at).toISOString()
            if (local && local._dirty && local.updatedAt > remoteAt) continue // ours is newer
            if (next[row.col] === d[row.col]) next[row.col] = { ...d[row.col] }
            next[row.col][row.id] = { ...row.data, id: row.id, updatedAt: remoteAt, deleted: row.deleted, _dirty: false }
            touched.add(row.col)
          }
          touched.forEach((c) => persist(c, next[c]))
          return next
        })
        await new Promise((r) => setTimeout(r, 0))
      }
      setPulled(true)
      // 2. push our own changes
      const dirty = []
      for (const col of COLLECTIONS) for (const r of Object.values(dbRef.current[col])) if (r._dirty) dirty.push([col, r])
      for (let i = 0; i < dirty.length; i += 100) {
        const chunk = dirty.slice(i, i + 100).map(([col, r]) => {
          const { _dirty, updatedAt, deleted, id, ...data } = r
          return { col, id, data, updated_at: updatedAt, deleted: !!deleted }
        })
        const { error } = await sb.from('records').upsert(chunk, { onConflict: 'org_id,col,id' })
        if (error) throw error
      }
      if (dirty.length) {
        setDb((d) => {
          const next = { ...d }
          const touched = new Set()
          for (const [col, r] of dirty) {
            const cur = next[col][r.id]
            if (cur && cur.updatedAt === r.updatedAt) {
              if (next[col] === d[col]) next[col] = { ...d[col] }
              next[col][r.id] = { ...cur, _dirty: false }
              touched.add(col)
            }
          }
          touched.forEach((c) => persist(c, next[c]))
          return next
        })
      }
      localStorage.setItem('sync:seq', String(last))
      setSync({ state: 'synced', at: nowISO(), error: '' })
    } catch (e) {
      setSync({ state: 'error', at: '', error: e?.message || String(e) })
      setPulled(true)
    } finally {
      syncing.current = false
    }
  }

  // auth + triggers
  useEffect(() => {
    const sb = supabase()
    if (!sb) { setAuthChecked(true); return }
    sb.auth.getSession().then(async ({ data }) => {
      let session = data?.session || null
      // "Keep me signed in" off: end the session once the browser was closed.
      if (session && !LINK.type && localStorage.getItem('auth:keep') === '0' && !sessionStorage.getItem('auth:alive')) { await sb.auth.signOut(); session = null }
      if (LINK.type || LINK.error) window.location.hash = '/'
      setUser(session?.user || null); setAuthChecked(true)
    })
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordMode('recovery')
      setUser(session?.user || null)
    })
    return () => sub?.subscription?.unsubscribe()
  }, [])

  // Which company this person belongs to (joins it on first sign-in when the owner listed their email under Team).
  useEffect(() => {
    if (!user) { setMember({ checked: false, org: null, role: '' }); setPulled(false); return }
    const sb = supabase()
    let live = true
    ;(async () => {
      try {
        const { data: org, error } = await sb.rpc('join_company')
        if (error) throw error
        const { data: role } = org ? await sb.rpc('my_role') : { data: '' }
        if (live) setMember({ checked: true, org: org || null, role: role || '' })
      } catch {
        // offline or the server is unreachable: trust this device's earlier sign-in
        if (live) setMember({ checked: true, org: 'offline', role: localStorage.getItem('auth:role') || '' })
      }
    })()
    return () => { live = false }
  }, [user?.id]) // eslint-disable-line
  useEffect(() => { if (member.role) localStorage.setItem('auth:role', member.role) }, [member.role])

  useEffect(() => {
    if (!ready || !user || !member.org) return
    runSync()
    const iv = setInterval(runSync, 60000)
    const on = () => { setOnline(true); runSync() }
    const off = () => { setOnline(false); setSync((s) => ({ ...s, state: 'offline' })) }
    const vis = () => { if (document.visibilityState === 'visible') runSync() }
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(iv); window.removeEventListener('online', on); window.removeEventListener('offline', off); document.removeEventListener('visibilitychange', vis) }
  }, [ready, user, member.org]) // eslint-disable-line

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const settings = useMemo(() => {
    const s = db.settings.company
    return s && !s.deleted ? { ...DEFAULT_SETTINGS, ...s, roofDefaults: { ...DEFAULT_SETTINGS.roofDefaults, ...(s.roofDefaults || {}) }, woodDefaults: { ...DEFAULT_SETTINGS.woodDefaults, ...(s.woodDefaults || {}) } } : DEFAULT_SETTINGS
  }, [db.settings])

  const saveSettings = useCallback((patch) => save('settings', { ...settings, ...patch, id: 'company' }), [save, settings])

  // backup / restore
  const exportAll = useCallback(() => {
    const out = { app: 'roofing-estimator', version: 2, exportedAt: nowISO() }
    for (const col of COLLECTIONS) out[col] = list(col).map(({ _dirty, ...r }) => r)
    return out
  }, [list])

  const importAll = useCallback((data) => {
    let n = 0
    for (const col of COLLECTIONS) if (Array.isArray(data[col])) n += data[col].filter((r) => r && r.id).length
    setDb((d) => {
      const next = { ...d }
      for (const col of COLLECTIONS) {
        if (!Array.isArray(data[col])) continue
        next[col] = { ...d[col] }
        for (const r of data[col]) {
          if (!r || !r.id) continue
          next[col][r.id] = { ...r, updatedAt: nowISO(), deleted: false, _dirty: true }
        }
        persist(col, next[col])
      }
      return next
    })
    scheduleSync()
    return n
  }, [persist, scheduleSync])

  const signIn = async (email, password, { keep = true } = {}) => {
    const sb = supabase()
    const { error } = await sb.auth.signInWithPassword({ email, password })
    if (error) throw error
    localStorage.setItem('auth:keep', keep ? '1' : '0')
    sessionStorage.setItem('auth:alive', '1')
    const { data: org } = await sb.rpc('join_company') // joins the company that listed this email under Team
    if (!org) { await sb.auth.signOut(); throw new Error("This email isn't on the team yet. Ask the owner to invite you from Settings, Team.") }
  }
  const signOut = async () => { await supabase()?.auth.signOut(); localStorage.removeItem('auth:role'); setUser(null) }
  const finishPasswordLink = async () => { sessionStorage.setItem('auth:alive', '1'); setPasswordMode(''); const { data } = await supabase().auth.getUser(); if (data?.user) setUser(data.user) }

  // Sign in with an 8-digit code from email (no link to tap). Only people
  // already invited can get a code; new sign-ups stay switched off.
  const sendCode = async (email) => {
    const { error } = await supabase().auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/` } })
    if (error) throw error
  }
  const verifyCode = async (email, token) => {
    const { data, error } = await supabase().auth.verifyOtp({ email, token, type: 'email' })
    if (error) throw error
    sessionStorage.setItem('auth:alive', '1')
    if (!data?.user?.user_metadata?.full_name) setPasswordMode('invite') // first time: set name and password
  }

  const value = { db, ready, settings, saveSettings, save, remove, list, sync, syncNow: runSync, user, authChecked, signIn, signOut, online, exportAll, importAll, member, pulled, passwordMode, linkError, finishPasswordLink, sendCode, verifyCode }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useList = (col) => {
  const { db } = useStore()
  return useMemo(() => Object.values(db[col] || {}).filter((r) => !r.deleted), [db, col])
}
