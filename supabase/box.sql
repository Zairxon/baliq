-- Branded boxes. Run after oil.sql.
-- Item 'box' (u:1 not sold, b:1 box, cap: kilograms of fish in one box). How many went into an order is kept in the order itself,
-- leaves the stock with it, and is never sent to the customer.
alter table public.baliq_orders add column boxes int, add column box_c numeric; -- how many, and the cost of one at that moment

create function public.baliq_num(p jsonb, p_max numeric) returns numeric
language sql immutable set search_path='' as $$ select case when jsonb_typeof(p)='number' and (p#>>'{}')::numeric between 0 and p_max then (p#>>'{}')::numeric end $$;
revoke execute on function public.baliq_num(jsonb,numeric) from public, anon, authenticated;

-- Small changes to functions that are already there; stops when a function is not what is expected.
do $do$
declare e text[]; d text;
begin
  foreach e slice 1 in array array[
    ['baliq_sync', $$done=case when o->>'st'='done'$$, $$boxes=case when o ? 'box' then trunc(public.baliq_num(o->'box',999))::int else boxes end, box_c=case when o ? 'boxc' then public.baliq_num(o->'boxc',1e9) else box_c end,
          done=case when o->>'st'='done'$$],
    ['baliq_sync', $$want,start_at,cook,done,rev) values($$, $$want,start_at,cook,boxes,box_c,done,rev) values($$],
    ['baliq_sync', $$public.baliq_ts(o->'cook'),$$, $$public.baliq_ts(o->'cook'),trunc(public.baliq_num(o->'box',999))::int,public.baliq_num(o->'boxc',1e9),$$],
    ['baliq_sync', $$'cook',floor(extract(epoch from cook)*1000),$$, $$'cook',floor(extract(epoch from cook)*1000),'box',boxes,'boxc',box_c,$$],
    ['baliq_stock_calc', $$mv.q-coalesce(so.q,0) l$$, $$mv.q-coalesce(so.q,0)-case when it.v ? 'b' then coalesce((select sum(o.boxes) from public.baliq_orders o where o.st<>'del' and o.at>=mv.since),0) else 0 end l$$]
  ] loop
    select pg_get_functiondef(oid) into strict d from pg_proc where pronamespace='public'::regnamespace and proname=e[1];
    if length(replace(d,e[2],''))<>length(d)-length(e[2]) then raise exception '%: expected text not found once: %',e[1],e[2]; end if;
    execute replace(d,e[2],e[3]);
  end loop;
end $do$;

update public.baliq_cfg set fish=fish||'[{"id":"box","n":["Фирма қутиси","Firma qutisi","Фирменная коробка","Branded box"],"x":1,"u":1,"b":1}]', rev=nextval('public.baliq_rev')
  where one and not exists(select 1 from jsonb_array_elements(fish) v where v->>'id'='box');
notify pgrst, 'reload schema';
