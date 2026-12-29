-- Sauce in two sizes from one stock, containers for it, and closing the day. Run after box.sql.
-- A sold item with s takes v litres per portion from the stock item s and one container d. It has no deliveries of its own:
-- what is left is counted in portions from s and d. g:1 marks the sauce and its containers in the stock list.
create or replace function public.baliq_stock_calc() returns jsonb
language sql security definer set search_path='' stable as $$
  with a as (select v->>'id' id, v from public.baliq_cfg, jsonb_array_elements(fish) v),
  it as (select * from a where coalesce(v->>'off','')=''),
  mv as (select f, min(at) since, sum(q) q from public.baliq_moves where st='ok' group by f),
  ln as (select o.at, l->>'f' f, (l->>'kg')::numeric kg, public.baliq_pos(l->'v') lv, a.v
    from public.baliq_orders o cross join lateral jsonb_array_elements(o.lines) l left join a on a.id=l->>'f' where o.st<>'del'),
  us as (
    select coalesce(v->>'s',f) f, at, kg*coalesce(lv,public.baliq_pos(v->'v'),case when v ? 's' then 0 else 1 end) q from ln
    union all select v->>'d', at, kg from ln where v ? 'd'
    union all select a.id, o.at, o.boxes from public.baliq_orders o join a on a.v ? 'b' where o.st<>'del' and o.boxes>0),
  so as (select mv.f, sum(us.q) q from mv join us on us.f=mv.f and us.at>=mv.since group by mv.f),
  r as (select it.id, it.v, mv.q-coalesce(so.q,0) l from it join mv on mv.f=it.id left join so on so.f=it.id where not it.v ? 's'),
  n as (select r.*, case when v ? 'x' and not v ? 'u' then floor(greatest(l,0)/coalesce(public.baliq_pos(v->'v'),1)) else greatest(l,0) end n from r),
  st as (select id, l, n, case when n<=0 then 2 when l<=public.baliq_pos(v->'m') then 1 else 0 end s from n),
  lk as (select it.id, least(floor(case when x.l<0 then 0 else x.l end/public.baliq_pos(it.v->'v')),floor(case when y.l<0 then 0 else y.l end)) n, greatest(x.s,y.s) s
    from it left join st x on x.id=it.v->>'s' left join st y on y.id=it.v->>'d' where it.v ? 's')
  select coalesce(jsonb_object_agg(id,jsonb_build_object('l',l,'n',n,'s',s)),'{}')
    from (select id,l,n,s from st union all select id,n,n,case when n<=0 then 2 else least(s,1) end from lk where n is not null) z $$;

-- Small changes to functions that are already there; stops when a function is not what is expected.
do $do$
declare e text[]; d text;
begin
  foreach e slice 1 in array array[
    -- the phones ring about the sauce or the containers, not about each size as well
    ['baliq_restock', $$>coalesce((a->key->>'s')::int,0);$$, $$>coalesce((a->key->>'s')::int,0)
        and not exists(select 1 from public.baliq_cfg, jsonb_array_elements(fish) v where v->>'id'=key and v ? 's');$$],
    ['baliq_client_get', $$jsonb_agg(v-'c'-'m'-'v' order by i) from jsonb_array_elements(c.fish) with ordinality q(v,i) where v ? 'x'$$,
      $$jsonb_agg(v-'c'-'m'-'v'-'s'-'d' order by i) from jsonb_array_elements(c.fish) with ordinality q(v,i) where v ? 'x'$$]
  ] loop
    select pg_get_functiondef(oid) into strict d from pg_proc where pronamespace='public'::regnamespace and proname=e[1];
    if length(replace(d,e[2],''))<>length(d)-length(e[2]) then raise exception '%: expected text not found once: %',e[1],e[2]; end if;
    execute replace(d,e[2],e[3]);
  end loop;
end $do$;

update public.baliq_cfg set rev=nextval('public.baliq_rev'), fish=(select jsonb_agg(case v->>'id'
      when 'sauce' then v-'m'||'{"n":["Катта соус","Katta sous","Большой соус","Large sauce"],"s":"sauce_l","d":"pot_b"}'
      when 'fmy75ki5n' then v-'m'||'{"n":["Кичик соус","Kichik sous","Маленький соус","Small sauce"],"s":"sauce_l","d":"pot_s"}'
      else v end order by i) from jsonb_array_elements(fish) with ordinality q(v,i))
    ||'[{"id":"sauce_l","n":["Соус, умумий захира","Sous, umumiy zaxira","Соус, общий запас","Sauce, shared stock"],"x":1,"v":1,"u":1,"g":1,"m":10},
        {"id":"pot_b","n":["Катта соус идиши","Katta sous idishi","Посуда для большого соуса","Large sauce container"],"x":1,"u":1,"g":1},
        {"id":"pot_s","n":["Кичик соус идиши","Kichik sous idishi","Посуда для маленького соуса","Small sauce container"],"x":1,"u":1,"g":1}]'
  where one and not exists(select 1 from jsonb_array_elements(fish) v where v->>'id'='sauce_l');

-- Closed days: the totals as they were when the day was closed. Closing the same day again replaces them.
create table public.baliq_days(day date primary key, at timestamptz not null default now(), data jsonb not null);
alter table public.baliq_days enable row level security;
revoke all on public.baliq_days from public, anon, authenticated;
create function public.baliq_day(p_token uuid, p_day date default null, p_data jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare td date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not public.baliq_auth(p_token) then return jsonb_build_object('err','auth'); end if;
  if p_day is not null then
    if p_day not between td-1 and td or jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>2000 then return jsonb_build_object('err','bad'); end if;
    insert into public.baliq_days(day,data) values(p_day,p_data) on conflict (day) do update set at=now(), data=excluded.data;
  end if;
  return jsonb_build_object('days',coalesce((select jsonb_agg(jsonb_build_object('day',day,'at',floor(extract(epoch from at)*1000),'data',data) order by day desc)
    from (select * from public.baliq_days order by day desc limit 60) x),'[]'));
end $$;
revoke execute on function public.baliq_day(uuid,date,jsonb) from public, anon, authenticated;
grant execute on function public.baliq_day(uuid,date,jsonb) to anon;
notify pgrst, 'reload schema';
