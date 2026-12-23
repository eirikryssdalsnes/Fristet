-- Databasen Fristet synkroniserer med. Er allerede kjørt i Supabase (migrering create_records).

-- Alt appen lagrer, én rad per post. data er posten slik den ligger på telefonen.
create sequence public.records_rev_seq;

create table public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  store      text        not null check (store ~ '^[a-z]{1,40}$'),
  id         uuid        not null,
  data       jsonb       not null check (octet_length(data::text) <= 20000),
  updated_at timestamptz not null,
  -- Løpenummer satt av databasen. Enhetene spør etter alt med høyere nummer enn det de har sett.
  rev        bigint      not null,
  primary key (user_id, store, id)
);
create index records_user_rev on public.records (user_id, rev);

create function public.stamp_record() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Én skriving om gangen per bruker, så løpenumrene alltid blir synlige i rekkefølge.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));
  -- Den nyeste endringen vinner. En eldre blir hoppet over.
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;
  end if;
  new.rev := pg_catalog.nextval('public.records_rev_seq'::pg_catalog.regclass);
  return new;
end $$;

create trigger stamp_record before insert or update on public.records
  for each row execute function public.stamp_record();

alter table public.records enable row level security;
create policy "Leser egne" on public.records for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Legger til egne" on public.records for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Endrer egne" on public.records for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Bare innloggede slipper til, og ingen kan slette rader fra appen.
revoke all on public.records from anon, authenticated;
revoke all on sequence public.records_rev_seq from anon, authenticated;
revoke execute on function public.stamp_record() from public, anon, authenticated;
grant select, insert, update on public.records to authenticated;
grant usage on sequence public.records_rev_seq to authenticated;
