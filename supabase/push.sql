-- Push notifications to the reception phones. The keys are inserted separately, never from this file.
create extension if not exists pg_net;

create table public.baliq_secret(
  one boolean primary key default true check (one),
  hook text not null,
  pub text not null,
  priv text not null);
create table public.baliq_push(
  endpoint text primary key check (endpoint ~ '^https://' and length(endpoint)<1000),
  token uuid not null references public.baliq_sessions(token) on delete cascade, -- signing out stops the signal
  p256dh text not null check (length(p256dh)<200),
  auth text not null check (length(auth)<100),
  lang text not null default 'ru' check (lang in ('uzc','uzl','ru','en')));
create index baliq_push_token on public.baliq_push(token);
alter table public.baliq_secret enable row level security;
alter table public.baliq_push enable row level security;
revoke all on public.baliq_secret, public.baliq_push from public, anon, authenticated;

create function public.baliq_push_on(p_token uuid, p_endpoint text, p_p256dh text, p_auth text, p_lang text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if not public.baliq_auth(p_token) then return jsonb_build_object('err','auth'); end if;
  insert into public.baliq_push(endpoint,token,p256dh,auth,lang) values(p_endpoint,p_token,p_p256dh,p_auth,p_lang)
    on conflict (endpoint) do update set token=excluded.token, p256dh=excluded.p256dh, auth=excluded.auth, lang=excluded.lang;
  return jsonb_build_object('ok',true);
end $$;

create function public.baliq_push_call(p_body jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform net.http_post(url:='https://tzxflegbfqqdbzdnhbnz.supabase.co/functions/v1/baliq-push',
    body:=p_body||jsonb_build_object('hook',(select hook from public.baliq_secret)),
    headers:='{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds:=10000);
end $$;

create function public.baliq_push_test(p_token uuid, p_endpoint text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if not public.baliq_auth(p_token) then return jsonb_build_object('err','auth'); end if;
  if not exists(select 1 from public.baliq_push where endpoint=p_endpoint) then return jsonb_build_object('err','none'); end if;
  perform public.baliq_push_call(jsonb_build_object('test',p_endpoint));
  return jsonb_build_object('ok',true);
end $$;

-- A new customer order rings the phones. A failure here must never lose the order itself.
create function public.baliq_order_push() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  begin
    if exists(select 1 from public.baliq_push) then perform public.baliq_push_call(jsonb_build_object('id',new.id)); end if;
  exception when others then raise warning 'baliq push: %', sqlerrm;
  end;
  return null;
end $$;
create trigger baliq_order_push after insert on public.baliq_orders
  for each row when (new.st='new') execute function public.baliq_order_push();

-- For the edge function only: everything it needs, if it knows the hook secret.
create function public.baliq_push_data(p_hook text, p_id text) returns jsonb
language sql security definer set search_path='' stable as $$
  select jsonb_build_object('pub',s.pub,'priv',s.priv,
    'subs',coalesce((select jsonb_agg(jsonb_build_object('endpoint',p.endpoint,'lang',p.lang,'keys',jsonb_build_object('p256dh',p.p256dh,'auth',p.auth)))
      from public.baliq_push p join public.baliq_sessions x on x.token=p.token and x.expires_at>now()),'[]'),
    'fish',(select fish from public.baliq_cfg),
    'order',(select jsonb_build_object('id',id,'no',no,'st',st,'lines',lines,'phone',phone,'name',name) from public.baliq_orders where id=p_id))
  from public.baliq_secret s where s.hook=p_hook $$;
create function public.baliq_push_gone(p_hook text, p_endpoint text) returns void
language sql security definer set search_path='' as $$
  delete from public.baliq_push where endpoint=p_endpoint and exists(select 1 from public.baliq_secret where hook=p_hook) $$;

revoke execute on function public.baliq_push_on(uuid,text,text,text,text), public.baliq_push_call(jsonb), public.baliq_push_test(uuid,text),
  public.baliq_order_push(), public.baliq_push_data(text,text), public.baliq_push_gone(text,text) from public, anon, authenticated;
grant execute on function public.baliq_push_on(uuid,text,text,text,text), public.baliq_push_test(uuid,text) to anon;
grant execute on function public.baliq_push_data(text,text), public.baliq_push_gone(text,text) to service_role;
