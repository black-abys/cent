import { TIER_GLOSS, zar, zarFlex } from '../format.js'
import { useStatement } from '../statement.jsx'

export default function Method() {
  const { summary } = useStatement()
  const { costs, meta } = summary
  const article = 'https://www.offerzen.com/blog/programmable-banking-how-categorise-transactions-using-ai'

  return (
    <article className="max-w-3xl">
      <p className="text-xs tracking-[0.18em] text-muted uppercase">Why it costs a cent</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight">Pay once per merchant, not once per swipe.</h1>
      <p className="mt-4 text-lg leading-relaxed">
        In October 2022 Vutlhari Rikhotso was labelling Investec transactions from a spreadsheet. A rules
        engine left the biggest slice of the pie uncategorised. Sending every row to GPT-3, with examples
        stuffed into the prompt, cost about R2 a transaction. Reusing transactions he had already labelled
        brought that to roughly a cent.
      </p>
      <p className="mt-3 text-sm text-muted">
        <a className="underline decoration-line underline-offset-4" href={article}>
          How to Categorise Your Bank Transactions Using AI
        </a>
        , Shannagh Hare, OfferZen, 11 October 2022.
      </p>

      <ol className="mt-10 space-y-8">
        <li>
          <h2 className="font-serif text-2xl">1. Rules, memory, and the MCC</h2>
          <p className="mt-2 leading-relaxed">
            {costs.byTier.rules || 0} rows hit a merchant rule ({meta.rules} patterns: Woolworths, Uber Eats
            before Uber, City Power). {costs.byTier.cache || 0} were a merchant already labelled on an earlier
            row. {costs.byTier.mcc || 0} had no useful name — “POS PURCHASE” — but a specific category code.
            None of that is billed. A generic descriptor is never written into the cache, or the first guess
            would paint every later swipe.
          </p>
        </li>
        <li>
          <h2 className="font-serif text-2xl">2. Local nearest neighbour</h2>
          <p className="mt-2 leading-relaxed">
            {costs.byTier.embedding || 0} rows were typos or concatenations: WOLWORTHS, TAKEL0T, UBR TRIP.
            Each name becomes a small bag of features — the compacted string, the word with vowels removed,
            and the word with one letter deleted — and is scored against {meta.exemplars} merchants that are
            already labelled. Above {meta.threshold}, we trust the neighbour. No API key, no model download.
          </p>
        </li>
        <li>
          <h2 className="font-serif text-2xl">3. The model, once</h2>
          <p className="mt-2 leading-relaxed">
            {costs.llmCalls} merchants were too far from anything labelled: The Whippet Coffee Bar and 4th
            Avenue Books. Each is sent once. The label is stored, and the later coffees are cache hits. With
            an <code className="text-sm">OPENAI_API_KEY</code> this step calls gpt-4o-mini. Without one, a
            small keyword stand-in answers so the demo still runs, and the cost column stays a model of the
            R2 call rather than a fake invoice.
          </p>
        </li>
      </ol>

      <div className="mt-10 border border-line bg-sheet p-4">
        <p className="text-xs tracking-[0.16em] text-muted uppercase">Same statement, today’s token price</p>
        <p className="mt-2 text-sm leading-relaxed">
          A short gpt-4o-mini prompt (about 180 tokens in, a handful out, at $0.15 / $0.60 per million and
          R18.50 to the dollar) is about {zarFlex(costs.modernCallZar)} a call. Asking all {costs.transactions}{' '}
          rows would be {zarFlex(costs.modernNaiveTotalZar)}. Asking twice is {zarFlex(costs.modernPipelineTotalZar)}.
          The 2022 R2 figure is what makes the story; the structure — don’t pay for a merchant you have
          already met — is what still matters when the call itself is cheap.
        </p>
      </div>

      <h2 className="mt-10 font-serif text-2xl">Where a real feed would come from</h2>
      <p className="mt-2 leading-relaxed">
        Investec Programmable Banking exposes posted transactions at{' '}
        <code className="text-sm">GET /za/pb/v1/accounts/&#123;accountId&#125;/transactions</code>. The object
        carries <code className="text-sm">description</code>, <code className="text-sm">amount</code>,{' '}
        <code className="text-sm">type</code>, <code className="text-sm">transactionDate</code> and{' '}
        <code className="text-sm">uuid</code>. This sample uses that shape. <code className="text-sm">mcc</code>{' '}
        and <code className="text-sm">merchantName</code> are added because the public payload often has only
        the narrative line. The CSV column names match the API’s camelCase.
      </p>

      <h2 className="mt-10 font-serif text-2xl">The same path in n8n</h2>
      <p className="mt-2 leading-relaxed">
        <code className="text-sm">n8n/categorise-transaction.workflow.json</code> is an importable workflow:
        webhook in, normalise, look up <code className="text-sm">merchant_cache</code> in Supabase, run the
        same rules and MCC map, call the model only on a miss, upsert the cache, insert the transaction,
        reply. It does not run the embedding index — that stays in this Node service. Set the n8n variables{' '}
        <code className="text-sm">SUPABASE_URL</code>, <code className="text-sm">SUPABASE_SERVICE_ROLE</code>{' '}
        and <code className="text-sm">OPENAI_API_KEY</code> before you activate it.
      </p>
      <p className="mt-6 text-xs text-muted">{meta.reference}</p>
      <p className="mt-2 text-xs text-muted">
        Tier gloss: {Object.entries(TIER_GLOSS).map(([tier, gloss]) => `${tier} = ${gloss}`).join(' · ')}
      </p>
    </article>
  )
}
