import { Link } from 'react-router-dom'
import { TierBadge } from '../components/Bits.jsx'
import { monthName, prettyDate, titleCase, TIER_GLOSS, zar, zarFlex } from '../format.js'
import { useStatement } from '../statement.jsx'

const TIER_ORDER = ['rules', 'cache', 'mcc', 'embedding', 'llm']

export default function Overview() {
  const { summary, transactions } = useStatement()
  const { costs, spendByCategory, monthly, topMerchants, also, account } = summary
  const cents = costs.pipelinePerTxnZar * 100
  const maxSpend = Math.max(...spendByCategory.map((row) => row.total), 1)
  const maxMonth = Math.max(...monthly.map((row) => row.spend), 1)
  const latest = transactions.slice(0, 5)

  return (
    <div className="space-y-10">
      <section className="grid items-end gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">
            Modelled cost on this statement
          </p>
          <p className="mt-3 flex items-baseline gap-3">
            <span className="font-serif text-7xl leading-none tracking-tight text-pine sm:text-8xl">
              {cents.toFixed(1)}
            </span>
            <span className="font-serif text-3xl text-ink">cents</span>
          </p>
          <p className="mt-3 max-w-xl text-lg leading-snug text-ink">
            a transaction, instead of R2.00. On these {costs.transactions} rows that is{' '}
            {zar(costs.pipelineTotalZar, 0)} modelled, not {zar(costs.naiveTotalZar, 0)}.
          </p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            The model was asked {costs.llmCalls} {costs.llmCalls === 1 ? 'time' : 'times'}, once per
            merchant it had never seen. The other {costs.transactions - costs.llmCalls} rows were free.
            Actual API spend {zarFlex(costs.actualApiSpendZar)}
            {costs.llmConfigured ? ' (OpenAI key set).' : ' — no OPENAI_API_KEY, so the last tier is a local stand-in.'}
          </p>
        </div>
        <div className="border border-line bg-sheet p-4 shadow-sheet lg:col-span-5">
          <table className="w-full text-sm">
            <caption className="mb-3 text-left text-xs tracking-[0.16em] text-muted uppercase">
              R2 call from the 2022 post
            </caption>
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="pb-2 font-medium">Approach</th>
                <th className="pb-2 text-right font-medium">Each</th>
                <th className="pb-2 text-right font-medium">Statement</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <tr className="border-t border-line">
                <th className="py-2 text-left font-normal">Every row to the model</th>
                <td className="py-2 text-right">{zar(costs.naivePerTxnZar, 2)}</td>
                <td className="py-2 text-right">{zar(costs.naiveTotalZar, 2)}</td>
              </tr>
              <tr className="border-t border-line">
                <th className="py-2 text-left font-medium text-pine">This pipeline</th>
                <td className="py-2 text-right font-medium text-pine">{zar(costs.pipelinePerTxnZar, 3)}</td>
                <td className="py-2 text-right font-medium text-pine">{zar(costs.pipelineTotalZar, 2)}</td>
              </tr>
              <tr className="border-t border-line">
                <th className="py-2 text-left font-normal text-muted">Difference</th>
                <td className="py-2 text-right text-muted" />
                <td className="py-2 text-right">{zar(costs.naiveTotalZar - costs.pipelineTotalZar, 2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="How rows were categorised">
        <ol className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-5">
          {TIER_ORDER.map((tier) => (
            <li key={tier} className="bg-sheet px-3 py-3">
              <p className="text-[11px] tracking-[0.16em] text-muted uppercase">{TIER_GLOSS[tier]}</p>
              <p className="mt-1 font-serif text-3xl tabular-nums">{costs.byTier[tier] || 0}</p>
              <TierBadge tier={tier} />
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="font-serif text-2xl">Where the money went</h2>
          <p className="mt-1 text-sm text-muted">
            Debits only. Income {zar(also.income, 0)} and transfers {zar(also.transfers, 0)} are off this chart.
            {account.from ? ` ${prettyDate(account.from)} – ${prettyDate(account.to)}.` : ''}
          </p>
          <ul className="mt-5 space-y-3">
            {spendByCategory.map((row) => (
              <li key={row.category}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span>{row.category}</span>
                  <span className="tabular-nums text-muted">
                    {zar(row.total, 0)} · {row.count}
                  </span>
                </div>
                <div className="h-2 bg-line/80">
                  <div
                    className="h-2 bg-ink"
                    style={{ width: `${Math.max(4, (row.total / maxSpend) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-serif text-2xl">Monthly spend</h2>
          <p className="mt-1 text-sm text-muted">
            Card and debit orders, transfers left out. Salary of {zar(monthly[0]?.income || 0, 0)} landed on the 25th and is not in the bars.
          </p>
          <div className="mt-6 flex h-44 items-end gap-3">
            {monthly.map((row) => (
              <div key={row.month} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                <div
                  className="w-full bg-pine"
                  style={{ height: `${Math.max(8, (row.spend / maxMonth) * 100)}%` }}
                  title={`${monthName(row.month)} ${zar(row.spend)}`}
                />
                <p className="mt-2 text-center text-xs text-muted">{monthName(row.month)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section>
        <h2 className="font-serif text-2xl">Largest merchants</h2>
        <ol className="mt-4 divide-y divide-line border-y border-line">
          {topMerchants.map((row, index) => (
            <li key={row.merchant} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
              <span>
                <span className="mr-3 text-muted tabular-nums">{index + 1}</span>
                {titleCase(row.merchant)}
                <span className="ml-2 text-muted">{row.category}</span>
              </span>
              <span className="tabular-nums">{zar(row.total, 0)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-2xl">Latest</h2>
          <Link to="/statement" className="text-sm underline decoration-line underline-offset-4">
            Full statement
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {latest.map((row) => (
            <li key={row.uuid} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                <span className="text-muted">{prettyDate(row.transactionDate)}</span>
                <span className="mx-2 text-line">/</span>
                {titleCase(row.merchantName)}
              </span>
              <span className="flex items-center gap-3">
                <TierBadge tier={row.tier} />
                <span className={`tabular-nums ${row.type === 'CREDIT' ? 'text-pine' : ''}`}>
                  {row.type === 'CREDIT' ? '+' : ''}
                  {zar(row.amount)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

