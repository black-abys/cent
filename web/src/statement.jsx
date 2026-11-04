import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { correctCategory, getSummary, getTransactions, importCsv, reloadSample } from './api.js'

const StatementContext = createContext(null)

export function StatementProvider({ children }) {
  const [summary, setSummary] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const [nextSummary, nextTransactions] = await Promise.all([getSummary(), getTransactions()])
      setSummary(nextSummary)
      setTransactions(nextTransactions.transactions)
      setStatus(nextTransactions.transactions.length ? 'ready' : 'empty')
    } catch (err) {
      setStatus('error')
      setError(err.message || 'The API did not respond.')
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(''), 4200)
    return () => clearTimeout(timer)
  }, [toast])

  async function correct(uuid, category) {
    const current = transactions.find((row) => row.uuid === uuid)
    if (!current || current.category === category) return
    const result = await correctCategory(uuid, category)
    await load()
    const others = result.updatedSiblings
      ? ` ${result.updatedSiblings} other ${result.updatedSiblings === 1 ? 'row' : 'rows'} from the same merchant updated.`
      : ''
    setToast(`${result.merchantName} is ${result.category} from here on.${others}`)
  }

  async function upload(csv) {
    const result = await importCsv(csv)
    await load()
    setToast(`Imported ${result.inserted} rows. ${result.skipped} already on the statement.`)
  }

  async function resetSample() {
    await reloadSample()
    await load()
    setToast('Sample statement reloaded.')
  }

  return (
    <StatementContext.Provider
      value={{ summary, transactions, status, error, toast, load, correct, upload, resetSample }}
    >
      {children}
    </StatementContext.Provider>
  )
}

export function useStatement() {
  const value = useContext(StatementContext)
  if (!value) throw new Error('useStatement outside provider')
  return value
}
