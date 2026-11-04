import { NavLink, Route, Routes } from 'react-router-dom'
import { Skeleton, SliceMark } from './components/Bits.jsx'
import EvalPage from './pages/EvalPage.jsx'
import Method from './pages/Method.jsx'
import Overview from './pages/Overview.jsx'
import StatementPage from './pages/Statement.jsx'
import { StatementProvider, useStatement } from './statement.jsx'

const LINKS = [
  ['/', 'Overview'],
  ['/statement', 'Statement'],
  ['/method', 'Method'],
  ['/eval', 'Eval'],
]

const ARTICLE = 'https://www.offerzen.com/blog/programmable-banking-how-categorise-transactions-using-ai'

export default function App() {
  return (
    <StatementProvider>
      <Shell />
    </StatementProvider>
  )
}

function Shell() {
  const { summary, status, error, toast, load } = useStatement()
  const account = summary?.account

  return (
    <div className="min-h-screen">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-sheet focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="border-b border-ink">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-6 sm:px-8">
          <div className="flex items-start justify-between gap-6">
            <div className="flex items-center gap-3">
              <SliceMark />
              <div>
                <p className="font-serif text-4xl leading-none tracking-tight">cent.</p>
                <p className="mt-1 text-sm text-muted">Katlego Mokwena · Johannesburg</p>
              </div>
            </div>
            <p className="hidden max-w-[15rem] text-right text-sm leading-snug text-muted lg:block">
              Rules and a local memory first. The model only for a new merchant.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <nav aria-label="Primary" className="flex gap-5 text-sm">
              {LINKS.map(([to, label]) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `pb-1 ${isActive ? 'border-b-2 border-ink font-medium' : 'text-muted'}`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
            {account && (
              <p className="text-xs tracking-wide text-muted uppercase">
                {account.bank} · {account.maskedCard} · synthetic
              </p>
            )}
          </div>
        </div>
      </header>

      <main id="content" className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        {status === 'loading' && <Skeleton />}
        {status === 'error' && (
          <div className="max-w-lg border border-line bg-sheet p-5">
            <h1 className="font-serif text-3xl">The ledger isn’t reachable.</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{error}</p>
            <button type="button" onClick={load} className="mt-4 border border-ink px-3 py-2 text-sm">
              Try again
            </button>
          </div>
        )}
        {status === 'empty' && <EmptyState />}
        {status === 'ready' && (
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/statement" element={<StatementPage />} />
            <Route path="/method" element={<Method />} />
            <Route path="/eval" element={<EvalPage />} />
          </Routes>
        )}
      </main>

      <footer className="mx-auto max-w-6xl px-5 pt-4 pb-10 text-xs leading-relaxed text-muted sm:px-8">
        Inspired by{' '}
        <a className="underline decoration-line underline-offset-4" href={ARTICLE}>
          How to Categorise Your Bank Transactions Using AI
        </a>{' '}
        (OfferZen, 11 October 2022, Shannagh Hare), featuring Vutlhari Rikhotso. Independent portfolio project.
        Not affiliated with Investec or OfferZen. The statement is fictional.
      </footer>

      {toast && (
        <div
          role="status"
          className="fixed right-4 bottom-4 left-4 z-40 border border-ink bg-ink px-4 py-3 text-sm text-sheet shadow-sheet sm:left-auto sm:max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  )
}

function EmptyState() {
  const { resetSample } = useStatement()
  return (
    <div className="max-w-lg">
      <h1 className="font-serif text-4xl">No statement loaded.</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        The sample is 300 fictional Johannesburg card transactions, May to October 2026, in the shape of an
        Investec Programmable Banking export.
      </p>
      <button type="button" onClick={resetSample} className="mt-5 border border-ink bg-ink px-3 py-2 text-sm text-sheet">
        Load the sample statement
      </button>
    </div>
  )
}
