import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handle } from '../netlify/functions/send-sms.mjs'

// A tiny stand-in for the Supabase client: just the calls the function makes.
function fakeDb({ acct, limit = 200, logged = [] }) {
  const log = []
  const q = (table) => {
    const f = {}; const chain = { select: () => chain, eq: (k, v) => { f[k] = v; return chain }, gte: () => chain,
      maybeSingle: async () => ({ data: table === 'members' ? (f.user_id === 'u1' ? { org_id: 'o1' } : null) : table === 'sms_accounts' ? acct : table === 'records' ? { data: { countryCode: '233' } } : null }),
      single: async () => ({ data: { sms_limit: limit } }),
      then: (r) => r({ data: logged }),
      insert: async (row) => { log.push(row); return {} } }
    return chain
  }
  return { log, from: q, auth: { getUser: async (t) => ({ data: t === 'good' ? { user: { id: 'u1' } } : null }) } }
}
const req = (body, token = 'good') => new Request('http://x/', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
function fakeFetch(reply = { status: 'success' }) { const calls = []; const f = async (url, opts) => { calls.push({ url, opts }); return new Response(JSON.stringify(reply), { status: 200 }) }; f.calls = calls; return f }

test('included: platform key, company sender, Ghana number', async () => {
  const db = fakeDb({ acct: { mode: 'included', sender: 'Northline', api_key: '' } }); const f = fakeFetch()
  const res = await handle(req({ to: '0246101074', message: 'Hello' }), { db, fetch: f, ARKESEL_API_KEY: 'PLATFORM' })
  assert.equal(res.status, 200)
  assert.equal(f.calls[0].url, 'https://sms.arkesel.com/api/v2/sms/send')
  assert.equal(f.calls[0].opts.headers['api-key'], 'PLATFORM')
  assert.deepEqual(JSON.parse(f.calls[0].opts.body), { sender: 'Northline', message: 'Hello', recipients: ['233246101074'] })
  assert.equal(db.log[0].ok, true); assert.equal(db.log[0].mode, 'included')
})
test('own account uses the company key', async () => {
  const f = fakeFetch()
  await handle(req({ to: '0246101074', message: 'Hi' }), { db: fakeDb({ acct: { mode: 'own', sender: 'PowerRoof', api_key: 'THEIRS' } }), fetch: f, ARKESEL_API_KEY: 'PLATFORM' })
  assert.equal(f.calls[0].opts.headers['api-key'], 'THEIRS')
})
test('monthly limit stops included texts', async () => {
  const f = fakeFetch()
  const res = await handle(req({ to: '0246101074', message: 'Hi' }), { db: fakeDb({ acct: { mode: 'included', sender: 'N', api_key: '' }, limit: 10, logged: [{ parts: 10 }] }), fetch: f, ARKESEL_API_KEY: 'P' })
  assert.equal(res.status, 429); assert.equal(f.calls.length, 0)
})
test('long text counts as several parts', async () => {
  const db = fakeDb({ acct: { mode: 'included', sender: 'N', api_key: '' } })
  await handle(req({ to: '0246101074', message: 'x'.repeat(200) }), { db, fetch: fakeFetch(), ARKESEL_API_KEY: 'P' })
  assert.equal(db.log[0].parts, 2)
})
test('stranger, no sender, Arkesel error', async () => {
  assert.equal((await handle(req({ to: '1', message: 'x' }, 'bad'), { db: fakeDb({}), fetch: fakeFetch(), ARKESEL_API_KEY: 'P' })).status, 401)
  assert.equal((await handle(req({ to: '0246101074', message: 'x' }), { db: fakeDb({ acct: null }), fetch: fakeFetch(), ARKESEL_API_KEY: 'P' })).status, 400)
  const db = fakeDb({ acct: { mode: 'included', sender: 'N', api_key: '' } })
  const res = await handle(req({ to: '0246101074', message: 'x' }), { db, fetch: fakeFetch({ status: 'error', message: 'Insufficient balance' }), ARKESEL_API_KEY: 'P' })
  assert.equal(res.status, 502); assert.match((await res.json()).error, /Insufficient balance/); assert.equal(db.log[0].ok, false)
})
