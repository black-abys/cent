# cent.

A cost-aware categoriser for a South African card statement. Rules, a merchant cache, and a local nearest-neighbour handle almost every swipe. The model is asked once per merchant it has never seen.

Built by Katlego Mokwena (Johannesburg, [black-abys](https://github.com/black-abys)) as a portfolio piece in React, Node.js, Tailwind, Postgres, and n8n.

Inspired by [How to Categorise Your Bank Transactions Using AI](https://www.offerzen.com/blog/programmable-banking-how-categorise-transactions-using-ai) (OfferZen, 11 October 2022, Shannagh Hare), featuring Programmable Banking community builder Vutlhari Rikhotso. He was labelling Investec transactions in a spreadsheet. A rules engine left the biggest slice of the pie uncategorised, and sending every row to GPT-3 cost about R2. Reusing transactions he had already labelled brought that to roughly a cent.

This project is not affiliated with Investec, OfferZen, or the people named in that post. The statement is fictional.

![Overview: 1.3 cents a transaction against R2.00](docs/screenshots/overview.png)

[Demo: correct Engen Quick Shop and the other rows follow](docs/demo.mp4)

## Run locally

Docker Compose is the whole app: Postgres, the API, and the built UI.

```bash
cp .env.example .env   # then set POSTGRES_PASSWORD and ADMIN_TOKEN (e.g. openssl rand -hex 24)
docker compose up --build
```

Open [http://localhost:4318](http://localhost:4318). The sample statement loads itself. No API key.

To work on it without rebuilding images, start only the database and run the dev servers. The example env points at the Postgres port, which is published on 127.0.0.1 only.

```bash
docker compose up db -d
cp .env.example .env
npm install
npm test
npm run dev
```

The UI is [http://localhost:4318](http://localhost:4318) and the API is [http://localhost:4317](http://localhost:4317). `npm install` also installs the `server` and `web` packages.

**Security.** Every published port is bound to `127.0.0.1`. Import, reset and recategorise need `Authorization: Bearer $ADMIN_TOKEN`; with no `ADMIN_TOKEN` set they are switched off. The Compose web container (nginx) and the Vite dev proxy add the header on the way to the API, so the token is never in the browser bundle. That means anyone who can reach the UI port can use those buttons, so keep it on localhost or put your own login in front before exposing it. Cross-origin browser calls are refused unless their origin is listed in `ALLOWED_ORIGINS`.

Optional: set `OPENAI_API_KEY` in `.env` (or in the shell before `docker compose up`). The LLM tier then calls `gpt-4o-mini`. Without a key, a small keyword stand-in answers, and actual API spend stays R0. The cost column is still the modelled R2 from the article, so the comparison does not depend on a key.

## What the screen does

The overview is the cost argument: **1.3 cents** a transaction on this statement, against R2.00 if every row had gone to the model. Under that, spending by category, the six months from May to October 2026, the largest merchants, and a tier stamp on each row (Rules, Cache, MCC, Embedding, LLM).

The statement lets you change a category. That label is written to the merchant cache, and the other uncorrected rows for the same merchant follow it. Engen Quick Shop starts as fuel, because the merchant rule beats MCC 5411 (groceries). Change one row and the other four follow.

![After correcting Engen Quick Shop, the other rows follow](docs/screenshots/statement.png)

Import is a CSV with the same columns as the sample. Reload sample puts the fictional statement back.

## Cost on the sample

300 fictional card and debit-order rows, 1 May 2026 through 31 October 2026, one demo account. Two merchants needed a model call (The Whippet Coffee Bar, eight swipes; 4th Avenue Books, six). Every other row was free.

The R2 figure is the one in the OfferZen post, for a fat one-at-a-time GPT-3 prompt. It is not a live OpenAI invoice.

| Approach | Per transaction | This statement |
| --- | ---: | ---: |
| Every row to the model | R2.00 | R600.00 |
| This pipeline | R0.013 | R4.00 |
| Difference |  | R596.00 |

| Tier | Rows | What it cost |
| --- | ---: | --- |
| Rules | 48 | R0. A known shop: Woolworths, Uber Eats before Uber, City Power. |
| Cache | 226 | R0. This merchant was already labelled. |
| MCC | 12 | R0. The name was generic (`POS PURCHASE`) but the category code was specific. |
| Embedding | 12 | R0. A typo or concatenation, nearest to a labelled merchant. |
| LLM | 2 | R2 each. One call per new merchant, then the cache. |

A 2026 price for the same shape of call, so the R2 is not mistaken for today’s tariff: gpt-4o-mini at $0.15 / $0.60 per million tokens, about 180 tokens in and 8 out, at R18.50 to the dollar. That is about **R0.0006 a call**.

| Approach | This statement |
| --- | ---: |
| gpt-4o-mini on every row | R0.1765 |
| gpt-4o-mini through this pipeline (2 calls) | R0.0012 |
| Actual API spend in this demo | R0.00 |

The structure is the part that still matters when the call itself is cheap: do not pay for a merchant you have already met.

## Architecture

```mermaid
flowchart LR
  csv[CSV or Investec-shaped JSON] --> api[Node API]
  api --> cache[1. Cache, rules, MCC]
  cache -->|miss| embed[2. Local embeddings]
  embed -->|miss| llm[3. LLM, once per merchant]
  cache --> db[(Postgres or Supabase)]
  embed --> db
  llm --> db
  db --> ui[React dashboard]
  hook[n8n webhook] --> cache
  hook --> db
```

Tier 1 is free and explainable. Tier 2 is a local feature bag: the compacted merchant string, the word with its vowels removed, and the word with one character deleted. Cosine is the strongest shared feature, with a small preference for the closer length so `UBR` lands on Uber and not Uber Eats. The threshold is 0.72. True typos in the sample score above 0.88. Tier 3 runs only when that misses, and the label is stored against the normalised name.

Generic network text (`POS PURCHASE`, `CARD NOT PRESENT`) is never cached. The first guess would otherwise paint every later swipe.

## Eval

Forty hand-labelled merchants, run in order through a fresh cache. It checks each tier, including typos, MCC-only purchases, and merchants the rules have never seen. It is not a random holdout from a production stream. The offline stand-in answers the model tier, so the number does not depend on an API key.

`npm run eval` rewrites [`docs/eval-results.json`](docs/eval-results.json).

| Tier | Rows | Correct | Accuracy |
| --- | ---: | ---: | ---: |
| Rules | 17 | 16 | 94.1% |
| Cache | 3 | 3 | 100% |
| MCC | 6 | 6 | 100% |
| Embedding | 12 | 12 | 100% |
| LLM | 2 | 2 | 100% |
| **Overall** | **40** | **39** | **97.5%** |

Tier agreement is 100%: each case landed on the tier it was written for. The miss is Engen Quick Shop. The human label is groceries (MCC 5411). The merchant rule says fuel. That is the row the statement asks you to correct.

![Eval: 97.5 percent, and the one miss](docs/screenshots/eval.png)

## The statement

Columns follow the [Investec Programmable Banking](https://developer.investec.com/programmable-banking) transaction: `uuid`, `accountId`, `type`, `transactionType`, `status`, `description`, `cardNumber`, `postedOrder`, `postingDate`, `valueDate`, `actionDate`, `transactionDate`, `amount`, `runningBalance`. A real feed is `GET /za/pb/v1/accounts/{accountId}/transactions`.

`merchantName` and `mcc` are extra. The public transaction object often has only the narrative in `description`, so this sample copies that narrative into `merchantName` and adds a category code the categoriser can use. Amounts are positive; `type` is `DEBIT` or `CREDIT`, which is how that API reports direction. Currency is ZAR.

The generator is `npm run generate` (`server/scripts/generate-dataset.js`), seeded with `20221011`, the date of the post. It writes `data/transactions.csv` and `data/gold.json`. Merchants are real South African brands used as fixtures. The cardholder, the salary, and the account number are made up. Nothing here is a real person’s spending.

![Spending by category and the six months](docs/screenshots/spending.png)

## n8n

[`n8n/categorise-transaction.workflow.json`](n8n/categorise-transaction.workflow.json) imports into n8n. The readable source is [`n8n/build-workflow.js`](n8n/build-workflow.js); run it to regenerate the export.

The webhook is `POST /webhook/cent-categorise`.

1. Normalise the merchant and apply the same rules and MCC map.
2. Look up `merchant_cache` in Supabase. A hit is free.
3. Otherwise call gpt-4o-mini once, with a short prompt that asks for one label.
4. Upsert the cache (`on_conflict=normalised_name`) and insert the transaction.
5. Reply with `category`, `tier`, `modelledCostZar`, and the normalised name.

Create three n8n variables before you activate it: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE`, `OPENAI_API_KEY`. Use the service role on the server side of n8n. Do not put that key in the browser.

The workflow does not run the embedding index. That stays in the Node service, because it is a local scoring step rather than an HTTP call. A cache hit, a rule, or an MCC still skips the model, which is the cost cut.

Example body:

```json
{
  "uuid": "c0ffee00-0000-4000-8000-000000000099",
  "accountId": "1001284761",
  "type": "DEBIT",
  "transactionType": "CardPurchases",
  "status": "POSTED",
  "description": "THE WHIPPET COFFEE BAR",
  "merchantName": "THE WHIPPET COFFEE BAR",
  "mcc": "",
  "transactionDate": "2026-10-02",
  "amount": 46,
  "currency": "ZAR"
}
```

Leave `mcc` empty if you want this merchant to reach the model. `5814` would be caught by the MCC map first, which is the point of the free tier.

## Tests

```bash
npm test
```

Eleven tests, no database. They cover normalisation, Uber versus Uber Eats, the cache, MCC rows that must not poison each other, the typo neighbours, one model call per merchant, a user correction, the 300-row cost invariant (R4 modelled, not R600), the eval set, and that the n8n export is importable JSON with the webhook in front of the model call.

## Supabase

The schema is `db/migrations/001_init.sql`. It runs on stock Postgres 16, which is what Compose uses, and in the Supabase SQL editor.

1. Run `001_init.sql`.
2. Run `db/supabase/002_rls.sql`. That file is not applied locally: the roles `anon`, `authenticated`, and `service_role` do not exist in the Compose database. The local app connects as the table owner, which bypasses row level security anyway.
3. Point `DATABASE_URL` at the Supabase pooler connection string (the database password, not the anon key).
4. Give n8n the project URL and the service role key.

The policies in `002_rls.sql` are a single-tenant demo: any authenticated user can read and write. A multi-user version would scope rows by `user_id`. The service role, which this API and the workflow use, bypasses RLS.

## Vercel

The UI is a static Vite build and deploys to Vercel as the `web` directory (`npm run build` there, output `dist`). The API is a long-running Express process with a Postgres connection, so it wants a host that keeps a process up (Fly, Railway, Render) or a small adaptation into serverless functions. It is not a drop-in Vercel function as written.

Once the API has a public URL, a rewrite keeps the browser on one origin:

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://YOUR_API_HOST/api/:path*" }
  ]
}
```

Put that in `web/vercel.json` if you deploy the UI on its own. The database in that setup is Supabase, using the steps above. Do not ship `OPENAI_API_KEY` or the service role key to the browser. Both stay on the API and in n8n.

## Limitations

- The statement is synthetic. There is no live Investec connection.
- MCC is an enrichment. Many real `description` lines will not have one, and those rows depend on rules, embeddings, or the model.
- The offline LLM tier is a keyword list, not a language model. With `OPENAI_API_KEY` the same tier calls gpt-4o-mini and still caches the label. If the call fails, the stand-in answers and actual spend stays zero.
- Embeddings catch edits and concatenations (`WOLWORTHS`, `TAKEL0T`, `UBR TRIP`). They do not know that The Whippet is a café. That is the model’s job, on purpose.
- Engen Quick Shop is classified as fuel. A convenience store on a fuel brand is the case a person fixes once.
- Modelled R2 is the 2022 article’s figure. The modern table uses published gpt-4o-mini rates and a fixed R18.50 planning rate, not a live FX quote.
- One tenant, no auth. The Supabase policies are a starting point.
- The n8n workflow does not run the embedding index.

## Layout

```
server/src/pipeline.js     tier order and cost
server/src/embeddings.js   local nearest neighbour
data/transactions.csv      300 fictional rows
data/eval-set.json         labelled subset
db/migrations/001_init.sql Postgres and Supabase
n8n/                       importable workflow
web/                       React, Vite, Tailwind
```
