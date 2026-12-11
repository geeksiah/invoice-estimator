// Sends one SMS through Arkesel for the signed-in person's company.
//
// Set these in Netlify: Site configuration -> Environment variables
//   SUPABASE_URL               your Supabase project URL
//   SUPABASE_SERVICE_ROLE_KEY  Project Settings -> API -> service_role key
//                              (secret: it stays on Netlify, never in the app)
//   ARKESEL_API_KEY            your own Arkesel key, used by companies on the
//                              "Included" option
//
// Companies that choose "Own Arkesel account" save their own key in the app;
// it is kept in the database and only this function reads it.
import { createClient } from '@supabase/supabase-js'

const ARKESEL = 'https://sms.arkesel.com/api/v2/sms/send'
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const parts = (text) => (text.length <= 160 ? 1 : Math.ceil(text.length / 153))
const intl = (raw, cc = '233') => {
  let p = String(raw || '').replace(/[^\d+]/g, '')
  if (p.startsWith('+')) return p.slice(1)
  if (p.startsWith('00')) return p.slice(2)
  if (p.startsWith(cc) && p.length >= 11) return p
  if (p.startsWith('0')) return cc + p.slice(1)
  return p.length === 9 ? cc + p : p
}

export default async (req) => {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return json(501, { error: 'SMS is not set up on the server yet' })
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  return handle(req, { db, fetch, ARKESEL_API_KEY: process.env.ARKESEL_API_KEY })
}

export async function handle(req, { db, fetch, ARKESEL_API_KEY }) {
  if (req.method !== 'POST') return json(405, { error: 'Use POST' })

  // who is asking: their normal sign-in token
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const { data: who } = await db.auth.getUser(token)
  if (!who?.user) return json(401, { error: 'Sign in again to send SMS' })
  const { data: member } = await db.from('members').select('org_id').eq('user_id', who.user.id).maybeSingle()
  if (!member) return json(403, { error: 'This account is not on a team' })
  const org = member.org_id

  let body
  try { body = await req.json() } catch { return json(400, { error: 'Bad request' }) }
  const message = String(body.message || '').trim().slice(0, 918)
  if (!message) return json(400, { error: 'The message is empty' })

  const [{ data: acct }, { data: orgRow }, { data: settings }] = await Promise.all([
    db.from('sms_accounts').select('mode, sender, api_key').eq('org_id', org).maybeSingle(),
    db.from('orgs').select('sms_limit').eq('id', org).single(),
    db.from('records').select('data').eq('org_id', org).eq('col', 'settings').eq('id', 'company').maybeSingle(),
  ])
  const mode = acct?.mode || 'included'
  const sender = acct?.sender || ''
  const key = mode === 'own' ? acct?.api_key : ARKESEL_API_KEY
  if (!sender) return json(400, { error: 'Add a sender name in Settings, SMS' })
  if (!key) return json(400, { error: mode === 'own' ? 'Add your Arkesel API key in Settings, SMS' : 'SMS is not set up on the server yet' })
  const to = intl(body.to, settings?.data?.countryCode || '233')
  if (to.length < 10) return json(400, { error: 'Check the phone number' })

  const n = parts(message)
  if (mode === 'included') {
    const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0)
    const { data: rows } = await db.from('sms_log').select('parts').eq('org_id', org).eq('mode', 'included').eq('ok', true).gte('created_at', start.toISOString())
    const used = (rows || []).reduce((s, r) => s + r.parts, 0)
    if (used + n > (orgRow?.sms_limit ?? 0)) return json(429, { error: `This month's ${orgRow?.sms_limit ?? 0} texts are used up` })
  }

  let ok = false; let detail = ''
  try {
    const res = await fetch(ARKESEL, { method: 'POST', headers: { 'api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ sender, message, recipients: [to] }) })
    const out = await res.json().catch(() => ({}))
    ok = res.ok && out.status === 'success'
    detail = String(out.message || out.status || res.status).slice(0, 200)
  } catch (e) { detail = String(e.message || e).slice(0, 200) }
  await db.from('sms_log').insert({ org_id: org, user_id: who.user.id, recipient: to, parts: n, mode, ok, detail })
  return ok ? json(200, { ok: true, parts: n }) : json(502, { error: `Arkesel did not send it: ${detail}` })
}
