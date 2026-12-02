-- Domov – schéma pro Supabase.
-- Spusť celé v Supabase: SQL Editor → New query → vložit → Run. Skript jde spustit opakovaně.
--
-- Model: domácnost (households) má členy (members, nejvýš dva: osoba 'a' a 'b').
-- Všechna data jsou v tabulce records: jeden řádek = jeden záznam (položka, událost, úkol, recept, obchod),
-- smazaný záznam zůstává jako náhrobek (deleted = true). Kdo má novější razítko m, vyhrává.
-- Aplikace zapisuje a čte jen přes funkce níže (security definer), které vždy pracují s domácností
-- přihlášeného uživatele. Přímé čtení records je povolené jen kvůli Realtime (upozornění na změny).

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  household_id uuid not null references public.households on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  person text not null check (person in ('a','b')),
  email text,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id),
  unique (user_id),                 -- každý uživatel je nejvýš v jedné domácnosti
  unique (household_id, person)     -- osoba 'a' i 'b' je v domácnosti jen jednou
);

-- přezdívka člena (zobrazuje se místo „Já“ / „Manželka“); mění si ji každý sám
alter table public.members add column if not exists nickname text check (length(nickname) <= 40);

create table if not exists public.invites (
  household_id uuid not null references public.households on delete cascade,
  email text not null,
  person text not null check (person in ('a','b')),
  created_at timestamptz not null default now(),
  primary key (household_id, email)
);

create table if not exists public.records (
  household_id uuid not null references public.households on delete cascade,
  id text not null check (length(id) between 1 and 100),
  coll text not null default '' check (length(coll) <= 30),
  data jsonb,
  m bigint not null default 0,        -- čas poslední změny na zařízení (ms od 1970)
  deleted boolean not null default false,
  srv timestamptz not null default now(),  -- čas zápisu na serveru, podle něj se stahují novinky
  primary key (household_id, id)
);
create index if not exists records_pull on public.records (household_id, srv, id);

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.records enable row level security;

-- domácnost přihlášeného uživatele (nebo null)
create or replace function public.my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.members where user_id = auth.uid()
$$;

-- jen čtení vlastní domácnosti; zápisy jdou výhradně přes funkce níže
drop policy if exists "records: vlastní domácnost" on public.records;
create policy "records: vlastní domácnost" on public.records
  for select to authenticated using (household_id = public.my_household());
drop policy if exists "members: vlastní domácnost" on public.members;
create policy "members: vlastní domácnost" on public.members
  for select to authenticated using (household_id = public.my_household());
drop policy if exists "households: vlastní" on public.households;
create policy "households: vlastní" on public.households
  for select to authenticated using (id = public.my_household());
drop policy if exists "invites: vlastní domácnost" on public.invites;
create policy "invites: vlastní domácnost" on public.invites
  for select to authenticated using (household_id = public.my_household());

revoke all on public.households, public.members, public.invites, public.records from anon;
revoke insert, update, delete on public.households, public.members, public.invites, public.records from authenticated;

create or replace function public.my_email() returns text
language sql stable set search_path = '' as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

-- výchozí přezdívka: křestní jméno z Google účtu, jinak část e-mailu před @
create or replace function public.default_nickname() returns text
language sql stable set search_path = '' as $$
  select left(coalesce(
    nullif(split_part(coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', auth.jwt() -> 'user_metadata' ->> 'name', ''), ' ', 1), ''),
    nullif(split_part(public.my_email(), '@', 1), ''), 'Já'), 40)
$$;

-- Založí domácnost (přihlášený je osoba 'a'). Pokud už v nějaké je, vrátí ji.
create or replace function public.create_household() returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'nepřihlášen'; end if;
  h := public.my_household();
  if h is not null then return h; end if;
  insert into public.households default values returning id into h;
  insert into public.members (household_id, user_id, person, email, nickname) values (h, auth.uid(), 'a', public.my_email(), public.default_nickname());
  return h;
end $$;

-- Přijme pozvánku poslanou na e-mail přihlášeného uživatele. Vrací domácnost nebo null.
create or replace function public.accept_invite() returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.invites;
begin
  if auth.uid() is null then raise exception 'nepřihlášen'; end if;
  if public.my_household() is not null then return public.my_household(); end if;
  select * into inv from public.invites where email = public.my_email() and public.my_email() <> '' order by created_at limit 1;
  if not found then return null; end if;
  insert into public.members (household_id, user_id, person, email, nickname) values (inv.household_id, auth.uid(), inv.person, public.my_email(), public.default_nickname());
  delete from public.invites where household_id = inv.household_id and email = inv.email;
  return inv.household_id;
end $$;

-- Pozve druhou osobu podle e-mailu (Google účtu). Domácnost má nejvýš dva členy.
create or replace function public.invite(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid := public.my_household(); free text;
begin
  if h is null then raise exception 'nejste v žádné domácnosti'; end if;
  if coalesce(trim(p_email), '') !~ '^[^@\s]+@[^@\s]+$' then raise exception 'neplatný e-mail'; end if;
  select p into free from unnest(array['a','b']) p
    where p not in (select person from public.members where household_id = h) limit 1;
  if free is null then raise exception 'domácnost už má dva členy'; end if;
  delete from public.invites where household_id = h;   -- platí vždy jen poslední pozvánka
  insert into public.invites (household_id, email, person) values (h, lower(trim(p_email)), free);
end $$;

-- Přehled pro nastavení: domácnost, moje osoba, členové a čekající pozvánka.
create or replace function public.my_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'household', public.my_household(),
    'email', public.my_email(),
    'person', (select person from public.members where user_id = auth.uid()),
    'members', coalesce((select jsonb_agg(jsonb_build_object('person', person, 'email', email, 'nickname', nickname) order by person)
                         from public.members where household_id = public.my_household()), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('person', person, 'email', email))
                         from public.invites where household_id = public.my_household()), '[]'::jsonb))
$$;

-- Nastaví přezdívku přihlášeného uživatele (1–40 znaků).
create or replace function public.set_nickname(p_nickname text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_household() is null then raise exception 'nejste v žádné domácnosti'; end if;
  if length(trim(coalesce(p_nickname, ''))) not between 1 and 40 then raise exception 'přezdívka musí mít 1 až 40 znaků'; end if;
  update public.members set nickname = trim(p_nickname) where user_id = auth.uid();
end $$;

-- Uloží změněné záznamy. Starší verze záznamu nepřepíše novější (porovnává se m).
-- rows = [{id, coll, data, m, deleted}], nejvýš 2000 najednou.
create or replace function public.push_records(rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare h uuid := public.my_household(); n int;
begin
  if h is null then raise exception 'nejste v žádné domácnosti'; end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 2000 then raise exception 'neplatná data'; end if;
  insert into public.records as r (household_id, id, coll, data, m, deleted, srv)
  select h, x.id, coalesce(x.coll, ''), case when coalesce(x.deleted, false) then null else x.data end,
         coalesce(x.m, 0), coalesce(x.deleted, false), now()
  from jsonb_to_recordset(rows) as x(id text, coll text, data jsonb, m bigint, deleted boolean)
  where x.id is not null
  on conflict (household_id, id) do update
    set data = excluded.data, m = excluded.m, deleted = excluded.deleted, srv = now(),
        coll = case when excluded.coll = '' then r.coll else excluded.coll end
    where r.m < excluded.m;
  get diagnostics n = row_count;
  return n;
end $$;

-- Stáhne záznamy zapsané po (since_srv, since_id), seřazené podle srv a id (stránkování).
create or replace function public.pull_records(since_srv timestamptz default null, since_id text default '', lim int default 1000)
returns table (id text, coll text, data jsonb, m bigint, deleted boolean, srv timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.coll, r.data, r.m, r.deleted, r.srv from public.records r
  where r.household_id = public.my_household()
    and (since_srv is null or (r.srv, r.id) > (since_srv, coalesce(since_id, '')))
  order by r.srv, r.id
  limit least(greatest(coalesce(lim, 1000), 1), 5000)
$$;

revoke all on function public.my_household(), public.create_household(), public.accept_invite(),
  public.invite(text), public.my_info(), public.set_nickname(text), public.push_records(jsonb), public.pull_records(timestamptz, text, int) from public, anon;
grant execute on function public.my_household(), public.create_household(), public.accept_invite(),
  public.invite(text), public.my_info(), public.set_nickname(text), public.push_records(jsonb), public.pull_records(timestamptz, text, int) to authenticated;

-- Realtime: druhé zařízení se o změně dozví hned (respektuje pravidlo pro čtení výše).
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null; when undefined_object then null;
end $$;
