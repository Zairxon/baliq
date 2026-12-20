-- Where the canteen is (baliq_cfg.loc) and where to bring an order (baliq_orders.dlv, null = takeaway).
-- Both are {a: address text, lat, lng}. Run last, once: it extends the functions made by the earlier files.
alter table public.baliq_cfg add column if not exists loc jsonb;
alter table public.baliq_orders add column if not exists dlv jsonb;

create or replace function public.baliq_loc(p jsonb) returns jsonb language plpgsql immutable set search_path to '' as $f$
begin
  if jsonb_typeof(p) is distinct from 'object' then return null; end if;
  return jsonb_build_object('a',left(trim(coalesce(p->>'a','')),300))
    || case when jsonb_typeof(p->'lat')='number' and jsonb_typeof(p->'lng')='number' and abs((p->>'lat')::numeric)<=90 and abs((p->>'lng')::numeric)<=180
      then jsonb_build_object('lat',round((p->>'lat')::numeric,6),'lng',round((p->>'lng')::numeric,6)) else '{}'::jsonb end;
end $f$;
revoke execute on function public.baliq_loc(jsonb) from public, anon, authenticated;

do $do$
declare d text; r text[]; fn text;
  reps text[][] := array[
    ['baliq_sync','tel=public.baliq_phone(p_cfg->>''tel''),','tel=public.baliq_phone(p_cfg->>''tel''), loc=case when p_cfg ? ''loc'' then public.baliq_loc(p_cfg->''loc'') else loc end,'],
    ['baliq_sync','name=left(coalesce(o->>''name'',''''),60), rdy=case','name=left(coalesce(o->>''name'',''''),60), dlv=case when o ? ''dlv'' then public.baliq_loc(o->''dlv'') else dlv end, rdy=case'],
    ['baliq_sync','(id,no,st,src,lines,phone,name,at,rdy,done,rev)','(id,no,st,src,dlv,lines,phone,name,at,rdy,done,rev)'],
    ['baliq_sync','o->>''st'',''desk'',l,','o->>''st'',''desk'',public.baliq_loc(o->''dlv''),l,'],
    ['baliq_sync','''tel'',tel)','''tel'',tel,''loc'',loc)'],
    ['baliq_sync','''phone'',phone,''name'',name,','''phone'',phone,''name'',name,''dlv'',dlv,'],
    ['baliq_client_get','''tel'',c.tel,','''tel'',c.tel,''loc'',c.loc,'],
    ['baliq_client_get','''no'',no,''st'',st,','''no'',no,''st'',st,''dlv'',dlv is not null,'],
    ['baliq_client_order','p_name text)','p_name text, p_dlv jsonb DEFAULT NULL::jsonb)'],
    ['baliq_client_order','(id,no,st,src,lines,phone,name,rev)','(id,no,st,src,lines,phone,name,rev,dlv)'],
    ['baliq_client_order','nextval(''public.baliq_rev'')) returning','nextval(''public.baliq_rev''),public.baliq_loc(p_dlv)) returning']];
begin
  foreach fn in array array['baliq_sync','baliq_client_get','baliq_client_order'] loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=fn;
    foreach r slice 1 in array reps loop
      continue when r[1]<>fn;
      if length(d)-length(replace(d,r[2],''))<>length(r[2]) then raise exception 'not exactly once in %: %', fn, r[2]; end if;
      d := replace(d,r[2],r[3]);
    end loop;
    execute d;
  end loop;
end $do$;
drop function public.baliq_client_order(text,jsonb,text,text); -- replaced by the one with p_dlv
revoke execute on function public.baliq_client_order(text,jsonb,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.baliq_client_order(text,jsonb,text,text,jsonb) to anon;
