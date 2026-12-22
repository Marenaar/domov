-- Test schématu: spouští se po supabase-stub.sql a supabase/schema.sql (viz .github/workflows/test.yml).
\set ON_ERROR_STOP 1
create or replace function pg_temp.as_user(u text, mail text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'email', mail)::text, false), null::void
$$;
create or replace function pg_temp.check(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'TEST SELHAL: %', msg; end if; end $$;

set role authenticated;

-- Martin založí domácnost a pozve manželku
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000a', 'email', 'Martin@example.com',
  'user_metadata', json_build_object('full_name', 'Martin Procházka'))::text, false);
select pg_temp.check(public.create_household() is not null, 'create_household');
select pg_temp.check(public.create_household() = public.my_household(), 'druhé založení vrátí stejnou domácnost');
select pg_temp.check((public.my_info() -> 'members' -> 0 ->> 'nickname') = 'Martin', 'výchozí přezdívka z Google jména');
select public.set_nickname('  Marťa ');
select pg_temp.check((public.my_info() -> 'members' -> 0 ->> 'nickname') = 'Marťa', 'set_nickname');
do $$ begin
  perform public.set_nickname('');
  raise exception 'prázdná přezdívka měla selhat';
exception when others then if sqlerrm not like '%1 až 40%' then raise; end if; end $$;
select public.invite('Zena@Example.com');
select pg_temp.check((public.my_info() -> 'invites' -> 0 ->> 'person') = 'b', 'pozvánka pro osobu b');
select pg_temp.check(public.push_records('[{"id":"i1","coll":"items","data":{"id":"i1","n":"mléko"},"m":100},
                                          {"id":"i2","coll":"items","data":{"id":"i2","n":"chléb"},"m":100}]') = 2, 'push 2 záznamů');

-- Cizí uživatel nic nevidí a nic nezapíše
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'cizi@example.com');
select pg_temp.check(public.accept_invite() is null, 'cizí nemá pozvánku');
do $$ begin
  perform public.set_nickname('hack');
  raise exception 'cizí neměl nastavit přezdívku';
exception when others then if sqlerrm not like '%domácnosti%' then raise; end if; end $$;
select pg_temp.check((select count(*) from public.pull_records()) = 0, 'cizí nic nestáhne');
select pg_temp.check((select count(*) from public.records) = 0, 'cizí nic nepřečte přímo');
do $$ begin
  perform public.push_records('[{"id":"x","m":1}]');
  raise exception 'cizí neměl zapsat';
exception when others then
  if sqlerrm like 'cizí neměl%' then raise; end if;
end $$;
do $$ begin
  insert into public.records (household_id, id) select id, 'hack' from public.households;
  raise exception 'přímý insert měl selhat';
exception when insufficient_privilege then null; end $$;

-- Manželka přijme pozvánku a vidí data
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'zena@example.com');
select pg_temp.check(public.accept_invite() is not null, 'přijetí pozvánky');
select pg_temp.check((public.my_info() ->> 'person') = 'b', 'manželka je osoba b');
select pg_temp.check((public.my_info() -> 'members' -> 1 ->> 'nickname') = 'zena', 'výchozí přezdívka z e-mailu');
select pg_temp.check((public.my_info() -> 'members' -> 0 ->> 'nickname') = 'Marťa', 'vidí přezdívku partnera');
select pg_temp.check(jsonb_array_length(public.my_info() -> 'members') = 2, 'dva členové');
select pg_temp.check(jsonb_array_length(public.my_info() -> 'invites') = 0, 'pozvánka spotřebována');
select pg_temp.check((select count(*) from public.pull_records()) = 2, 'manželka stáhne 2 záznamy');
select pg_temp.check((select count(*) from public.records) = 2, 'Realtime pravidlo: přímé čtení vlastní domácnosti');

-- Novější vyhrává, starší se ignoruje, náhrobek si drží kolekci
select pg_temp.check(public.push_records('[{"id":"i1","coll":"items","data":{"id":"i1","n":"mléko 2"},"m":200},
                                          {"id":"i2","coll":"items","data":{"id":"i2","n":"staré"},"m":50}]') = 1, 'jen novější se zapíše');
select pg_temp.check((select data ->> 'n' from public.pull_records() where id = 'i2') = 'chléb', 'starší nepřepsal');
select pg_temp.check(public.push_records('[{"id":"i2","deleted":true,"m":300}]') = 1, 'náhrobek');
select pg_temp.check((select coll from public.pull_records() where id = 'i2') = 'items', 'náhrobek drží kolekci');
select pg_temp.check((select data from public.pull_records() where id = 'i2') is null, 'náhrobek bez dat');

-- Stránkování podle (srv, id)
select pg_temp.check((select count(*) from public.pull_records(null, '', 1)) = 1, 'limit');
select pg_temp.check((select count(*) from public.pull_records(
  (select srv from public.pull_records(null, '', 1)), (select id from public.pull_records(null, '', 1)), 10)) = 1, 'další stránka');

-- Třetí člen nejde pozvat
do $$ begin
  perform public.invite('dalsi@example.com');
  raise exception 'třetí pozvánka neměla projít';
exception when others then
  if sqlerrm not like '%dva členy%' then raise; end if;
end $$;

-- Nepřihlášený smí zavolat jen neškodné my_email() (používá ho .github/workflows/supabase-keepalive.yml)
reset role;
select set_config('request.jwt.claims', '', false);
set role anon;
select pg_temp.check(public.my_email() = '', 'my_email bez přihlášení vrátí prázdný text');

reset role;
select 'VŠECHNY TESTY SCHÉMATU PROŠLY' as vysledek;
