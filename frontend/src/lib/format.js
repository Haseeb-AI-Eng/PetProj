export const CURRENCY = 'Rs'

export const money = (n) => `${CURRENCY} ${Number(n || 0).toLocaleString('en-US')}`

const pad = (n) => String(n).padStart(2, '0')
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const iso = (offsetDays = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return toISO(d)
}

export const today = () => iso(0)

export const fmtDate = (s) => {
  if (!s) return '-'
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export const daysUntil = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  const target = new Date(y, m - 1, d)
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target - start) / 86400000)
}

export const ageText = (dob) => {
  if (!dob) return '—'
  const [y, m, d] = dob.split('-').map(Number)
  const born = new Date(y, m - 1, d)
  const now = new Date()
  let months = (now.getFullYear() - born.getFullYear()) * 12 + (now.getMonth() - born.getMonth())
  if (now.getDate() < born.getDate()) months -= 1
  if (months < 12) return `${Math.max(months, 0)} mo`
  const years = Math.floor(months / 12)
  return `${years} yr`
}

export const ageYears = (dob) => {
  if (!dob) return null
  const [y, m, d] = dob.split('-').map(Number)
  return Math.max(0, Math.floor((Date.now() - new Date(y, m - 1, d)) / (365.25 * 86400000)))
}

export const SLOTS = (() => {
  const out = []
  for (let h = 9; h < 17; h++) {
    out.push(`${pad(h)}:00`)
    out.push(`${pad(h)}:30`)
  }
  return out
})()
