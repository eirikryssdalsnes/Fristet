-- Mandagsvarsel på telefonen. Ble kjørt i Supabase (migrering monday_push), men appen bruker det ikke lenger.
-- Hver mandag kl. 17 kaller databasen funksjonen «mandagsvarsel», som sender varselet.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Telefonene som har slått på varselet. Bare adresser hos Apple, Google og Mozilla godtas,
-- så ingen kan få funksjonen til å kalle andre steder.
create table public.push_subscriptions (
  endpoint   text primary key check (
    length(endpoint) <= 1000
    and endpoint ~ '^https://(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com)/'
  ),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  sent_on    date
);
create index push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "Leser egne" on public.push_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Legger til egne" on public.push_subscriptions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Sletter egne" on public.push_subscriptions for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant insert (endpoint) on public.push_subscriptions to authenticated;

-- Det som bare serveren bruker.
create schema private;
revoke all on schema private from public, anon, authenticated;

-- Telefonene som skal varsles: brukeren har kjøp fra tidligere uker som ikke er gått gjennom,
-- eller har ikke importert noe denne uka. Samme regel som weekTask i js/receipts.js.
create function private.push_due() returns table (endpoint text)
language sql stable set search_path = '' as $$
  with week as (
    select pg_catalog.date_trunc('week', pg_catalog.now() at time zone 'Europe/Oslo') as monday
  ), lines as (
    select r.user_id, r.data
    from public.records r
    where r.store = 'transactions' and r.data->>'deletedAt' is null
  )
  select s.endpoint
  from public.push_subscriptions s, week
  where s.sent_on is distinct from (pg_catalog.now() at time zone 'Europe/Oslo')::date
    and (
      exists (
        select 1 from lines l
        where l.user_id = s.user_id and l.data->>'isPurchase' = 'true' and l.data->>'reviewedAt' is null
          and (l.data->>'bookedOn')::date < week.monday::date
      )
      or not exists (
        select 1 from lines l
        where l.user_id = s.user_id
          and (l.data->>'createdAt')::timestamptz >= week.monday at time zone 'Europe/Oslo'
      )
    )
$$;

-- Passordet mellom databasen og funksjonen. Lages her, så ingen ser det.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'mandagsvarsel_token');

create function private.call_push() returns bigint
language sql set search_path = '' as $$
  select net.http_post(
    url := 'https://juuycqfzjrmiisqmelwq.supabase.co/functions/v1/mandagsvarsel',
    headers := pg_catalog.jsonb_build_object('Content-Type', 'application/json', 'x-token',
      (select decrypted_secret from vault.decrypted_secrets where name = 'mandagsvarsel_token')),
    body := '{}'::jsonb
  )
$$;
revoke execute on all functions in schema private from public, anon, authenticated;

-- Cron går etter UTC, så begge timene prøves, og bare den som er kl. 17 i Norge, sender.
select cron.schedule('mandagsvarsel', '0 15,16 * * 1', $$
  select private.call_push() where extract(hour from now() at time zone 'Europe/Oslo') = 17
$$);
