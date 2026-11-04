-- Cent ledger. Runs on stock Postgres 16 and on Supabase.
-- The Investec Programmable Banking transaction is stored in its own columns
-- (uuid, type, description, amount, transaction_date, running_balance) plus
-- merchant_name and mcc, which the public transaction payload does not always carry.

create table if not exists merchant_cache (
  normalised_name text primary key,
  display_name text not null,
  category text not null,
  source text not null check (source in ('rules', 'mcc', 'embedding', 'llm', 'user')),
  confidence numeric(6, 4) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists transactions (
  id bigint generated always as identity primary key,
  uuid text not null unique,
  account_id text not null,
  type text not null check (type in ('DEBIT', 'CREDIT')),
  transaction_type text,
  status text,
  description text,
  merchant_name text not null,
  normalised_merchant text not null,
  mcc text,
  card_number text,
  posted_order integer,
  posting_date date,
  value_date date,
  action_date date,
  transaction_date date not null,
  amount numeric(14, 2) not null check (amount >= 0),
  running_balance numeric(14, 2),
  currency text not null default 'ZAR',
  category text,
  tier text,
  tier_detail text,
  confidence numeric(6, 4),
  modelled_cost_zar numeric(12, 4) not null default 0,
  actual_cost_zar numeric(14, 6) not null default 0,
  corrected boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists transactions_date_idx on transactions (transaction_date desc, posted_order desc);
create index if not exists transactions_merchant_idx on transactions (normalised_merchant);
create index if not exists transactions_category_idx on transactions (category);

create table if not exists llm_calls (
  id bigint generated always as identity primary key,
  normalised_merchant text not null,
  category text,
  provider text not null,
  modelled_cost_zar numeric(12, 4) not null,
  actual_cost_zar numeric(14, 6) not null default 0,
  prompt_tokens integer,
  completion_tokens integer,
  created_at timestamptz not null default now()
);

comment on table merchant_cache is 'One label per merchant. The second swipe is free.';
comment on column transactions.modelled_cost_zar is 'R2 when this row was the first time that merchant reached the LLM tier, else 0. The R2 is the 2022 article figure.';
comment on column transactions.tier is 'rules, cache, mcc, embedding, llm, or unresolved.';
