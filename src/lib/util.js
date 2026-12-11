export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).replace(/-/g, '').slice(0, 20)

export const token = () => {
  const a = new Uint8Array(18)
  crypto.getRandomValues(a)
  return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 28)
}

export const todayISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export const addDays = (iso, n) => {
  const d = new Date((iso || todayISO()) + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

// 2026-12-11 -> 11/12/2026 (the format on the company's invoices)
export const fmtDate = (iso) => {
  if (!iso) return ''
  const [y, m, d] = String(iso).slice(0, 10).split('-')
  return d && m && y ? `${d}/${m}/${y}` : String(iso)
}

export const fmtDateLong = (iso) => {
  if (!iso) return ''
  const d = new Date(String(iso).slice(0, 10) + 'T12:00:00')
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Ghana numbers: 0246101074 / 246101074 / +233246101074 -> 233246101074
export const intlPhone = (raw, countryCode = '233') => {
  let p = String(raw || '').replace(/[^\d+]/g, '')
  if (!p) return ''
  if (p.startsWith('+')) return p.slice(1)
  if (p.startsWith('00')) return p.slice(2)
  if (p.startsWith(countryCode) && p.length >= 11) return p
  if (p.startsWith('0')) return countryCode + p.slice(1)
  if (p.length === 9) return countryCode + p
  return p
}

export const fmtPhone = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 && d[0] === '0' ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : String(p || '') }
export const whatsappLink = (phone, text, cc) => `https://wa.me/${intlPhone(phone, cc)}?text=${encodeURIComponent(text || '')}`
export const smsLink = (phone, text, cc) => `sms:+${intlPhone(phone, cc)}?&body=${encodeURIComponent(text || '')}`
export const telLink = (phone, cc) => `tel:+${intlPhone(phone, cc)}`

export const fillTemplate = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''))

export const estimateNumber = (prefix = 'EST') => {
  const d = todayISO().replace(/-/g, '').slice(2)
  const r = Math.random().toString(36).slice(2, 5).toUpperCase()
  return `${prefix}-${d}-${r}`
}

export const byNewest = (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))

export const safeFile = (s) => String(s || 'document').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim()

export async function fileToDataUrl(file, maxSide = 700) {
  const url = await new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result)
    r.onerror = rej
    r.readAsDataURL(file)
  })
  const img = await loadImage(url)
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale)
  c.height = Math.round(img.height * scale)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.9)
}

export const loadImage = (src) =>
  new Promise((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = src
  })
