-- Frying oil. Run after plan.sql.
-- Item with u:1 is used in the kitchen and never sold: customers do not get it and it cannot be ordered. x:1 and v:1 keep it in litres.
-- Move 'use': oil poured into a pot, q is negative, pr is the cost of a litre at that moment.
alter table public.baliq_moves drop constraint baliq_moves_k_check;
alter table public.baliq_moves add constraint baliq_moves_k_check check (k in ('in','adj','use'));

-- Small changes to functions that are already there; stops when a function is not what is expected.
do $do$
declare e text[]; d text;
begin
  foreach e slice 1 in array array[
    ['baliq_sync', $$not in ('in','adj')$$, $$not in ('in','adj','use')$$],
    ['baliq_sync', $$(o->>'k'='in' and (o->>'q')::numeric<=0)$$, $$(o->>'k'='in' and (o->>'q')::numeric<=0) or (o->>'k'='use' and (o->>'q')::numeric>=0)$$],
    ['baliq_stock_calc', $$case when v ? 'x' then floor$$, $$case when v ? 'x' and not v ? 'u' then floor$$],
    ['baliq_lines', $$and coalesce(v->>'off','')='';$$, $$and coalesce(v->>'off','')='' and not v ? 'u';$$],
    ['baliq_client_get', $$where v ? 'x')$$, $$where v ? 'x' and not v ? 'u')$$],
    ['baliq_client_get', $$jsonb_each(items))$$, $$jsonb_each(items) where not exists(select 1 from jsonb_array_elements(c.fish) u where u->>'id'=key and u ? 'u'))$$]
  ] loop
    select pg_get_functiondef(oid) into strict d from pg_proc where pronamespace='public'::regnamespace and proname=e[1];
    if length(replace(d,e[2],''))<>length(d)-length(e[2]) then raise exception '%: expected text not found once: %',e[1],e[2]; end if;
    execute replace(d,e[2],e[3]);
  end loop;
end $do$;

update public.baliq_cfg set fish=fish||'[{"id":"oil","n":["Ёғ","Yog‘","Масло","Oil"],"x":1,"v":1,"u":1}]', rev=nextval('public.baliq_rev')
  where one and not exists(select 1 from jsonb_array_elements(fish) v where v->>'id'='oil');
notify pgrst, 'reload schema';
