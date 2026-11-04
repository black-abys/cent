-- Supabase only. Do not run this against the local Docker role: anon,
-- authenticated, and service_role do not exist there.
--
-- The Node API and the n8n workflow should use the service role, which bypasses
-- RLS. These policies are a single-tenant demo, not a multi-user design.

alter table public.merchant_cache enable row level security;
alter table public.transactions enable row level security;
alter table public.llm_calls enable row level security;

drop policy if exists "demo read merchant cache" on public.merchant_cache;
create policy "demo read merchant cache" on public.merchant_cache
  for select to authenticated using (true);

drop policy if exists "demo write merchant cache" on public.merchant_cache;
create policy "demo write merchant cache" on public.merchant_cache
  for all to authenticated using (true) with check (true);

drop policy if exists "demo read transactions" on public.transactions;
create policy "demo read transactions" on public.transactions
  for select to authenticated using (true);

drop policy if exists "demo write transactions" on public.transactions;
create policy "demo write transactions" on public.transactions
  for all to authenticated using (true) with check (true);

drop policy if exists "demo read llm calls" on public.llm_calls;
create policy "demo read llm calls" on public.llm_calls
  for select to authenticated using (true);

drop policy if exists "demo write llm calls" on public.llm_calls;
create policy "demo write llm calls" on public.llm_calls
  for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.merchant_cache, public.transactions, public.llm_calls
  to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
