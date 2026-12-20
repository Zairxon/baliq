-- Push notifications to the customer about their own order. Run after stock.sql.
-- A phone is attached to an order by whoever knows the order's random id.
create table public.baliq_cpush(
  id text primary key references public.baliq_orders(id) on delete cascade,
  endpoint text not null,
  p256dh text not null check (length(p256dh)<200),
  auth text not null check (length(auth)<100),
  lang text not null check (lang in ('uzc','uzl','ru','en')));
alter table public.baliq_cpush enable row level security;
revoke all on public.baliq_cpush from public, anon, authenticated;

create function public.baliq_client_push(p_ids text[], p_endpoint text, p_p256dh text, p_auth text, p_lang text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  -- only the browsers' own push services, so the server cannot be made to call any other address
  if length(coalesce(p_endpoint,''))>1000 or coalesce(p_endpoint,'') !~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'
    then return jsonb_build_object('err','bad'); end if;
  delete from public.baliq_cpush c using public.baliq_orders o where o.id=c.id and o.st in ('done','del') and o.at<now()-interval '1 day';
  insert into public.baliq_cpush select id,p_endpoint,p_p256dh,p_auth,p_lang from public.baliq_orders where id=any(p_ids[1:30]) and src='app' and st in ('new','open')
    on conflict (id) do update set endpoint=excluded.endpoint, p256dh=excluded.p256dh, auth=excluded.auth, lang=excluded.lang;
  return jsonb_build_object('ok',true);
end $$;

-- Accepted, ready time changed, or cancelled by the reception. A failure here must never lose the change itself.
create function public.baliq_client_note() returns trigger
language plpgsql security definer set search_path='' as $$
declare k text;
begin
  begin
    k := case when new.st='del' and old.st<>'del' then 'del' when new.st='open' and old.st='new' then 'acc'
      when new.st='open' and old.st='open' and new.rdy is not null and new.rdy is distinct from old.rdy then 'time' end;
    if k is not null and exists(select 1 from public.baliq_cpush where id=new.id) then perform public.baliq_push_call(jsonb_build_object('client',new.id,'k',k)); end if;
  exception when others then raise warning 'baliq client push: %', sqlerrm;
  end;
  return null;
end $$;
create trigger baliq_client_note after update on public.baliq_orders for each row when (new.src='app') execute function public.baliq_client_note();

-- The customer knows about their own cancellation.
create or replace function public.baliq_client_cancel(p_id text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform public.baliq_lock();
  delete from public.baliq_cpush where id=(select id from public.baliq_orders where id=p_id and src='app' and st='new');
  update public.baliq_orders set st='del', rev=nextval('public.baliq_rev') where id=p_id and src='app' and st='new';
  return jsonb_build_object('ok',found);
end $$;

create or replace function public.baliq_push_data(p_hook text, p_id text) returns jsonb
language sql security definer set search_path='' stable as $$
  select jsonb_build_object('pub',s.pub,'priv',s.priv,
    'subs',coalesce((select jsonb_agg(jsonb_build_object('endpoint',p.endpoint,'lang',p.lang,'keys',jsonb_build_object('p256dh',p.p256dh,'auth',p.auth)))
      from public.baliq_push p join public.baliq_sessions x on x.token=p.token and x.expires_at>now()),'[]'),
    'csubs',coalesce((select jsonb_agg(jsonb_build_object('endpoint',c.endpoint,'lang',c.lang,'keys',jsonb_build_object('p256dh',c.p256dh,'auth',c.auth)))
      from public.baliq_cpush c where c.id=p_id),'[]'),
    'fish',(select fish from public.baliq_cfg),'stock',(select items from public.baliq_stock),
    'order',(select jsonb_build_object('id',id,'no',no,'st',st,'lines',lines,'phone',phone,'name',name,'rdy',floor(extract(epoch from rdy)*1000)) from public.baliq_orders where id=p_id))
  from public.baliq_secret s where s.hook=p_hook $$;
create or replace function public.baliq_push_gone(p_hook text, p_endpoint text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.baliq_secret where hook=p_hook) then return; end if;
  delete from public.baliq_push where endpoint=p_endpoint;
  delete from public.baliq_cpush where endpoint=p_endpoint;
end $$;

revoke execute on function public.baliq_client_push(text[],text,text,text,text), public.baliq_client_note() from public, anon, authenticated;
grant execute on function public.baliq_client_push(text[],text,text,text,text) to anon;
