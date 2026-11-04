import { useEffect, useState } from 'react'
import { getEval } from '../api.js'
import { TierBadge } from '../components/Bits.jsx'

export default function EvalPage() {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getEval()
      .then((data) => {
        if (!cancelled) setResult(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (error) return <p className="text-sm text-brass">{error}</p>
  if (!result) return <p className="text-sm text-muted">Scoring the labelled set…</p>

  const percent = `${(result.accuracy * 100).toFixed(1)}%`
  const tiers = Object.entries(result.byTier)

  return (
    <div>
      <p className="text-xs tracking-[0.18em] text-muted uppercase">Labelled subset</p>
      <h1 className="mt-2 font-serif text-4xl">Eval</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        {result.n} hand-labelled merchants, run in order through a fresh cache. This is a fixed check of each
        tier, not a random holdout from a production stream. The offline stand-in answers the model tier, so
        the number does not depend on an API key.
      </p>

      <p className="mt-8 font-serif text-7xl tracking-tight text-pine">{percent}</p>
      <p className="text-sm text-muted">
        {result.correct} of {result.n} categories. Tier agreement {(result.tierAgreement * 100).toFixed(0)}%.
      </p>

      <table className="mt-8 w-full max-w-xl text-sm">
        <caption className="sr-only">Accuracy by the tier that actually ran</caption>
        <thead>
          <tr className="border-b border-ink text-left text-xs tracking-[0.14em] text-muted uppercase">
            <th className="py-2 font-medium">Tier</th>
            <th className="py-2 text-right font-medium">Rows</th>
            <th className="py-2 text-right font-medium">Correct</th>
            <th className="py-2 text-right font-medium">Accuracy</th>
          </tr>
        </thead>
        <tbody>
          {tiers.map(([tier, bucket]) => (
            <tr key={tier} className="border-b border-line">
              <td className="py-2">
                <TierBadge tier={tier} />
              </td>
              <td className="py-2 text-right tabular-nums">{bucket.n}</td>
              <td className="py-2 text-right tabular-nums">{bucket.correct}</td>
              <td className="py-2 text-right tabular-nums">{(bucket.accuracy * 100).toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>

      {result.misses.length > 0 && (
        <div className="mt-8 max-w-2xl border border-brass/40 bg-brass-soft px-4 py-3 text-sm leading-relaxed">
          <p className="font-medium">The miss is the point of the correction loop.</p>
          {result.misses.map((miss) => (
            <p key={miss.id} className="mt-1">
              {miss.merchantName} was labelled {miss.category} by {miss.tier}. The human label is{' '}
              {miss.expectedCategory}. {miss.note}
            </p>
          ))}
        </div>
      )}

      <ul className="mt-8 divide-y divide-line border-y border-line">
        {result.rows.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span>
              <span className={row.categoryOk ? 'text-pine' : 'text-brass'}>{row.categoryOk ? 'Right' : 'Miss'}</span>
              <span className="mx-2 text-line">/</span>
              {row.merchantName}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-muted">{row.category}</span>
              <TierBadge tier={row.tier} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
