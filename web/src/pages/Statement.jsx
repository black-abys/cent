import { useMemo, useState } from 'react'
import { CategoryPicker, TierBadge } from '../components/Bits.jsx'
import { prettyDate, titleCase, TIER_LABEL, zar } from '../format.js'
import { useStatement } from '../statement.jsx'

const FILTERS = ['all', 'rules', 'cache', 'mcc', 'embedding', 'llm']

export default function Statement() {
  const { summary, transactions, correct, upload, resetSample } = useStatement()
  const [query, setQuery] = useState('')
  const [tier, setTier] = useState('all')
  const [saving, setSaving] = useState('')
  const [message, setMessage] = useState('')

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return transactions.filter((row) => {
      if (tier !== 'all' && row.tier !== tier) return false
      if (!needle) return true
      return (
        row.merchantName.toLowerCase().includes(needle) ||
        (row.category || '').toLowerCase().includes(needle) ||
        (row.mcc || '').includes(needle)
      )
    })
  }, [transactions, query, tier])

  const quickShop = transactions.filter(
    (row) => row.merchantName.includes('QUICK SHOP') && row.category === 'Fuel',
  )

  async function onCorrect(uuid, category) {
    setSaving(uuid)
    setMessage('')
    try {
      await correct(uuid, category)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setSaving('')
    }
  }

  async function onFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const csv = await file.text()
      await upload(csv)
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function onReset() {
    if (!window.confirm('Replace the ledger with the sample statement?')) return
    try {
      await resetSample()
    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl">Statement</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Change a category and that merchant is remembered. The next swipe is a cache hit, which costs nothing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="cursor-pointer border border-ink bg-ink px-3 py-2 text-sm text-sheet">
            Import CSV
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={onFile} />
          </label>
          <button type="button" onClick={onReset} className="border border-line bg-sheet px-3 py-2 text-sm">
            Reload sample
          </button>
        </div>
      </div>

      {quickShop.length > 0 && (
        <p className="mt-6 border border-brass/40 bg-brass-soft px-4 py-3 text-sm leading-relaxed">
          {quickShop.length} Engen Quick Shop {quickShop.length === 1 ? 'swipe is' : 'swipes are'} filed as fuel
          because the merchant rule wins over MCC 5411 (groceries). Change one row and the cache updates the rest.
        </p>
      )}
      {message && <p className="mt-4 text-sm text-brass">{message}</p>}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="block text-sm">
          <span className="sr-only">Search merchants</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Woolworths, Whippet, Engen…"
            className="w-full border border-line bg-sheet px-3 py-2 sm:w-80"
          />
        </label>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by tier">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={tier === item}
              onClick={() => setTier(item)}
              className={`px-2.5 py-1 text-xs tracking-wide uppercase ${tier === item ? 'bg-ink text-sheet' : 'bg-sheet text-muted'}`}
            >
              {item === 'all' ? 'All' : TIER_LABEL[item]}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted tabular-nums">
        {rows.length} of {transactions.length}
      </p>

      <div className="mt-2 hidden md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Categorised transactions</caption>
          <thead>
            <tr className="border-b border-ink text-left text-xs tracking-[0.14em] text-muted uppercase">
              <th className="py-2 font-medium">Date</th>
              <th className="py-2 font-medium">Merchant</th>
              <th className="py-2 text-right font-medium">Amount</th>
              <th className="py-2 font-medium">Category</th>
              <th className="py-2 font-medium">How</th>
              <th className="py-2 text-right font-medium">Cost</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.uuid} className="border-b border-line align-top">
                <td className="py-3 pr-3 whitespace-nowrap text-muted">{prettyDate(row.transactionDate)}</td>
                <td className="py-3 pr-3">
                  <div>{titleCase(row.merchantName)}</div>
                  <div className="text-xs text-muted">
                    {row.mcc ? `MCC ${row.mcc}` : 'No MCC'}
                    {row.tierDetail ? ` · ${row.tierDetail}` : ''}
                  </div>
                </td>
                <td className={`py-3 pr-3 text-right tabular-nums whitespace-nowrap ${row.type === 'CREDIT' ? 'text-pine' : ''}`}>
                  {row.type === 'CREDIT' ? '+' : ''}
                  {zar(row.amount)}
                </td>
                <td className="py-2 pr-3">
                  <CategoryPicker
                    value={row.category}
                    options={summary.categories}
                    disabled={saving === row.uuid}
                    onChange={(category) => onCorrect(row.uuid, category)}
                  />
                  {row.corrected && <div className="px-2 text-[11px] tracking-wide text-brass uppercase">Edited</div>}
                </td>
                <td className="py-3 pr-3">
                  <TierBadge tier={row.tier} />
                </td>
                <td className="py-3 text-right tabular-nums text-muted">{zar(row.modelledCostZar, row.modelledCostZar ? 2 : 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mt-2 divide-y divide-line border-y border-line md:hidden">
        {rows.map((row) => (
          <li key={row.uuid} className="py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p>{titleCase(row.merchantName)}</p>
                <p className="text-xs text-muted">
                  {prettyDate(row.transactionDate)}
                  {row.mcc ? ` · MCC ${row.mcc}` : ''}
                </p>
              </div>
              <p className={`tabular-nums ${row.type === 'CREDIT' ? 'text-pine' : ''}`}>
                {row.type === 'CREDIT' ? '+' : ''}
                {zar(row.amount)}
              </p>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <CategoryPicker
                value={row.category}
                options={summary.categories}
                disabled={saving === row.uuid}
                onChange={(category) => onCorrect(row.uuid, category)}
              />
              <TierBadge tier={row.tier} />
            </div>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="mt-6 text-sm text-muted">Nothing matches that filter.</p>}
    </div>
  )
}

