const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function zar(value, digits = 2) {
  const n = Number(value) || 0
  const sign = n < 0 ? '−' : ''
  const [whole, frac] = Math.abs(n).toFixed(digits).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
  return digits > 0 ? `${sign}R${grouped}.${frac}` : `${sign}R${grouped}`
}

export function zarFlex(value) {
  const n = Math.abs(Number(value) || 0)
  if (n === 0) return zar(0, 2)
  if (n < 0.01) return zar(value, 4)
  if (n < 1) return zar(value, 3)
  return zar(value, 2)
}

export function prettyDate(iso) {
  if (!iso) return ''
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

export function titleCase(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/\bOf\b/g, 'of')
    .replace(/\.Com\b/g, '.com')
}

export function monthName(ym) {
  const month = Number(String(ym).slice(5, 7))
  return MONTHS[month - 1] || ym
}

export const TIER_LABEL = {
  rules: 'Rules',
  cache: 'Cache',
  mcc: 'MCC',
  embedding: 'Embedding',
  llm: 'LLM',
  unresolved: 'Open',
}

export const TIER_GLOSS = {
  rules: 'Known shop',
  cache: 'Seen before',
  mcc: 'Category code',
  embedding: 'Close spelling',
  llm: 'Asked the model',
  unresolved: 'No signal',
}

export const TIER_CLASS = {
  rules: 'border-pine bg-pine-soft text-pine',
  cache: 'border-line bg-sheet text-ink',
  mcc: 'border-navy/30 bg-white text-navy',
  embedding: 'border-sea/30 bg-sea-soft text-sea',
  llm: 'border-brass/40 bg-brass-soft text-brass',
  unresolved: 'border-line bg-paper text-muted',
}
