// Sends a Supabase invite email to a new team member.
// Public sign-up is off, so this is the only way new people get an account.
// Uses the same Netlify environment variables as send-sms.mjs:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (secret, stays on Netlify)
import { createClient } from '@supabase/supabase-js'

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export default async (req) => {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return json(501, { error: 'Invites are not set up on the server yet' })
  if (req.method !== 'POST') return json(405, { error: 'Use POST' })
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const { data: who } = await db.auth.getUser(token)
  if (!who?.user) return json(401, { error: 'Sign in again to invite people' })
  const { data: me } = await db.from('members').select('org_id, role').eq('user_id', who.user.id).maybeSingle()
  if (!me || !['Owner', 'Admin'].includes(me.role)) return json(403, { error: 'Only the owner or an admin can invite people' })

  let body
  try { body = await req.json() } catch { return json(400, { error: 'Bad request' }) }
  const email = String(body.email || '').trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(400, { error: 'Check the email address' })

  // They must already be listed under Team, so they join this company when they sign in.
  const { data: settings } = await db.from('records').select('data').eq('org_id', me.org_id).eq('col', 'settings').eq('id', 'company').maybeSingle()
  const listed = (settings?.data?.team || []).some((m) => String(m.email || '').toLowerCase() === email)
  if (!listed) return json(409, { error: 'Add them under Team first, then send the invite' })

  const origin = req.headers.get('origin') || new URL(req.url).origin
  const { error } = await db.auth.admin.inviteUserByEmail(email, { redirectTo: `${origin}/` })
  if (error && /already|registered|exists/i.test(error.message)) return json(200, { ok: true, existing: true })
  if (error) return json(400, { error: error.message })
  return json(200, { ok: true })
}
