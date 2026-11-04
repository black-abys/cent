async function request(url, options) {
  const response = await fetch(url, options)
  const text = await response.text()
  const body = text ? JSON.parse(text) : null
  if (!response.ok) {
    throw new Error(body?.error || `Request failed (${response.status})`)
  }
  return body
}

export function getSummary() {
  return request('/api/summary')
}

export function getTransactions() {
  return request('/api/transactions')
}

export function getEval() {
  return request('/api/eval')
}

export function correctCategory(uuid, category) {
  return request(`/api/transactions/${uuid}/category`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category }),
  })
}

export function importCsv(csv) {
  return request('/api/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ csv }),
  })
}

export function reloadSample() {
  return request('/api/reset', { method: 'POST' })
}
