-- Orders for a later time. Run after delivery.sql.
-- want: when the customer needs it; start_at: when to begin cooking; cook: when the cook really began.
create extension if not exists pg_cron;
alter table public.baliq_orders add column want timestamptz, add column start_at timestamptz, add column cook timestamptz;
alter table public.baliq_cfg add column pot jsonb; -- {n: pots, kg: fish in one pot, min: minutes per load, prep: minutes before frying}

create function public.baliq_ts(p jsonb) returns timestamptz
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(p)='number' and (p#>>'{}')::numeric between 1e12 and 1e13 then to_timestamp((p#>>'{}')::numeric/1000) end $$;
create function public.baliq_pot(p jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select case when public.baliq_pos(p->'n')<=50 and public.baliq_pos(p->'kg')<=1000 and public.baliq_pos(p->'min')<=600
      and jsonb_typeof(p->'prep')='number' and (p->>'prep')::numeric between 0 and 600
    then jsonb_build_object('n',p->'n','kg',p->'kg','min',p->'min','prep',p->'prep') end $$;

-- the customer app of an older version calls it without p_want
drop function public.baliq_client_order(text,jsonb,text,text,jsonb);
create function public.baliq_client_order(p_id text, p_lines jsonb, p_phone text, p_name text, p_dlv jsonb default null, p_want bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare l jsonb; n int; fs jsonb; wt timestamptz := to_timestamp(p_want/1000.0);
begin
  if coalesce(p_id,'') !~ '^[a-z0-9]{20}$' or public.baliq_phone(coalesce(p_phone,''))='' or length(p_lines::text)>4000 then return jsonb_build_object('err','bad'); end if;
  perform public.baliq_lock();
  select no into n from public.baliq_orders where id=p_id;
  if found then return jsonb_build_object('no',n); end if;
  if wt<now() or wt>now()+interval '24 hours' then return jsonb_build_object('err','time'); end if;
  l := public.baliq_lines(p_lines,true);
  select fish into fs from public.baliq_cfg;
  if l is null or not exists(select 1 from jsonb_array_elements(l) e join jsonb_array_elements(fs) x on x->>'id'=e->>'f' where not x ? 'x') then return jsonb_build_object('err','fish'); end if;
  if exists(select 1 from jsonb_array_elements(p_lines) e join jsonb_array_elements(fs) x on x->>'id'=e->>'f'
    where e ? 'p' and e->'p' is distinct from coalesce(x->'p','null')) then return jsonb_build_object('err','price'); end if;
  if exists(select 1 from (select e->>'f' f, sum((e->>'kg')::numeric) q from jsonb_array_elements(l) e group by 1) w, public.baliq_stock s
    where w.q>(s.items->w.f->>'n')::numeric) then return jsonb_build_object('err','stock'); end if;
  if (select count(*) from public.baliq_orders where phone=p_phone and st='new')>=3 then return jsonb_build_object('err','many'); end if;
  if (select count(*) from public.baliq_orders where src='app' and at>now()-interval '10 minutes')>=60 then return jsonb_build_object('err','busy'); end if;
  insert into public.baliq_orders(id,no,st,src,lines,phone,name,rev,dlv,want)
    values(p_id,public.baliq_next_no(),'new','app',l,p_phone,left(trim(coalesce(p_name,'')),60),nextval('public.baliq_rev'),public.baliq_loc(p_dlv),wt) returning no into n;
  return jsonb_build_object('no',n);
end $$;

create or replace function public.baliq_client_get(p_ids text[]) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'fish',coalesce((select jsonb_agg(v-'c'-'m'-'v' order by i) from jsonb_array_elements(c.fish) with ordinality q(v,i) where not v ? 'x'),'[]'),
    'extra',coalesce((select jsonb_agg(v-'c'-'m'-'v' order by i) from jsonb_array_elements(c.fish) with ordinality q(v,i) where v ? 'x'),'[]'),
    'stock',(select coalesce(jsonb_object_agg(key,value-'l'),'{}') from public.baliq_stock, jsonb_each(items)),
    'tel',c.tel,'loc',c.loc,'pot',c.pot,'orders',coalesce((select jsonb_agg(jsonb_build_object('id',id,'no',no,'st',st,'dlv',dlv is not null,
      'lines',(select jsonb_agg(v-'c'-'v' order by i) from jsonb_array_elements(lines) with ordinality q(v,i)),'want',floor(extract(epoch from want)*1000),
      'rdy',floor(extract(epoch from rdy)*1000),'at',floor(extract(epoch from at)*1000)) order by at desc) from public.baliq_orders where src='app' and id=any(p_ids[1:30])),'[]'))
    from public.baliq_cfg c $$;

create or replace function public.baliq_sync(p_token uuid, p_orders jsonb, p_cfg jsonb, p_since bigint, p_moves jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o jsonb; l jsonb; r bigint; res jsonb;
begin
  if not public.baliq_auth(p_token) then return jsonb_build_object('err','auth'); end if;
  if (jsonb_typeof(p_orders)='array' and jsonb_array_length(p_orders)>0) or jsonb_typeof(p_cfg)='object' or (jsonb_typeof(p_moves)='array' and jsonb_array_length(p_moves)>0) then
    if length(p_orders::text)>500000 or length(p_moves::text)>200000 then return jsonb_build_object('err','big'); end if;
    perform public.baliq_lock();
    if jsonb_typeof(p_cfg)='object' and jsonb_typeof(p_cfg->'fish')='array' and length(p_cfg::text)<40000 then
      update public.baliq_cfg set fish=p_cfg->'fish', tel=public.baliq_phone(p_cfg->>'tel'), loc=case when p_cfg ? 'loc' then public.baliq_loc(p_cfg->'loc') else loc end,
        pot=coalesce(public.baliq_pot(p_cfg->'pot'),pot), rev=nextval('public.baliq_rev') where one;
    end if;
    for o in select * from jsonb_array_elements(coalesce(p_orders,'[]')) loop
      l := public.baliq_lines(o->'lines',false);
      continue when l is null or coalesce(o->>'id','') !~ '^[a-z0-9]{6,24}$' or coalesce(o->>'st','') not in ('open','done','del');
      if exists(select 1 from public.baliq_orders where id=o->>'id') then
        -- a cancelled order stays cancelled
        update public.baliq_orders set st=o->>'st', lines=l, phone=public.baliq_phone(o->>'phone'), name=left(coalesce(o->>'name',''),60), dlv=case when o ? 'dlv' then public.baliq_loc(o->'dlv') else dlv end, rdy=case when not o ? 'rdy' then rdy when jsonb_typeof(o->'rdy')='number' then to_timestamp((o->>'rdy')::numeric/1000) end,
          want=case when o ? 'want' then public.baliq_ts(o->'want') else want end, start_at=case when o ? 'start' then public.baliq_ts(o->'start') else start_at end, cook=case when o ? 'cook' then public.baliq_ts(o->'cook') else cook end,
          done=case when o->>'st'='done' then to_timestamp(coalesce((o->>'done')::numeric/1000,extract(epoch from now()))) end,
          rev=nextval('public.baliq_rev') where id=o->>'id' and st<>'del';
      else
        insert into public.baliq_orders(id,no,st,src,dlv,lines,phone,name,at,rdy,want,start_at,cook,done,rev) values(o->>'id',
          coalesce((o->>'no')::int,public.baliq_next_no()),o->>'st','desk',public.baliq_loc(o->'dlv'),l,public.baliq_phone(o->>'phone'),left(coalesce(o->>'name',''),60),
          least(now(),to_timestamp(coalesce((o->>'at')::numeric/1000,extract(epoch from now())))),
          case when jsonb_typeof(o->'rdy')='number' then to_timestamp((o->>'rdy')::numeric/1000) end,
          public.baliq_ts(o->'want'),public.baliq_ts(o->'start'),public.baliq_ts(o->'cook'),
          case when o->>'st'='done' then to_timestamp(coalesce((o->>'done')::numeric/1000,extract(epoch from now()))) end,nextval('public.baliq_rev'));
      end if;
    end loop;
    -- a move is never edited, only deleted
    for o in select * from jsonb_array_elements(coalesce(p_moves,'[]')) loop
      continue when coalesce(o->>'id','') !~ '^[a-z0-9]{6,24}$' or coalesce(o->>'k','') not in ('in','adj') or length(coalesce(o->>'f',''))not between 1 and 24
        or jsonb_typeof(o->'q') is distinct from 'number' or abs((o->>'q')::numeric)>=100000 or (o->>'k'='in' and (o->>'q')::numeric<=0)
        or jsonb_typeof(o->'pr') is distinct from 'number' or (o->>'pr')::numeric not between 0 and 1e9;
      insert into public.baliq_moves(id,f,k,q,pr,c0,c1,at,st,rev) values(o->>'id',o->>'f',o->>'k',round((o->>'q')::numeric,3),(o->>'pr')::numeric,
        (o->>'c0')::numeric,(o->>'c1')::numeric,least(now(),to_timestamp(coalesce((o->>'at')::numeric/1000,extract(epoch from now())))),
        case when o->>'st'='del' then 'del' else 'ok' end,nextval('public.baliq_rev'))
      on conflict (id) do update set st=case when public.baliq_moves.st='del' then 'del' else excluded.st end, rev=excluded.rev;
    end loop;
  end if;
  select greatest(p_since,coalesce((select max(rev) from public.baliq_orders),0),coalesce((select max(rev) from public.baliq_moves),0),(select rev from public.baliq_cfg)) into r;
  select jsonb_build_object('rev',r,
    'cfg',(select jsonb_build_object('fish',fish,'tel',tel,'loc',loc,'pot',pot) from public.baliq_cfg where rev>p_since),
    'stock',(select items from public.baliq_stock where r>p_since),
    'moves',coalesce((select jsonb_agg(jsonb_build_object('id',id,'f',f,'k',k,'q',q,'pr',pr,'c0',c0,'c1',c1,'st',st,'at',floor(extract(epoch from at)*1000)))
      from public.baliq_moves where rev>p_since and (p_since>0 or (st='ok' and at>now()-interval '60 days'))),'[]'),
    'orders',coalesce((select jsonb_agg(jsonb_build_object('id',id,'no',no,'st',st,'src',src,'lines',lines,'phone',phone,'name',name,'dlv',dlv,
        'want',floor(extract(epoch from want)*1000),'start',floor(extract(epoch from start_at)*1000),'cook',floor(extract(epoch from cook)*1000),
        'at',floor(extract(epoch from at)*1000),'rdy',floor(extract(epoch from rdy)*1000),'done',floor(extract(epoch from done)*1000)))
      from public.baliq_orders where rev>p_since and (p_since>0 or (st<>'del' and (st in ('new','open') or at>now()-interval '60 days')))),'[]')) into res;
  return res;
end $$;

create or replace function public.baliq_push_data(p_hook text, p_id text) returns jsonb
language sql security definer set search_path='' stable as $$
  select jsonb_build_object('pub',s.pub,'priv',s.priv,
    'subs',coalesce((select jsonb_agg(jsonb_build_object('endpoint',p.endpoint,'lang',p.lang,'keys',jsonb_build_object('p256dh',p.p256dh,'auth',p.auth)))
      from public.baliq_push p join public.baliq_sessions x on x.token=p.token and x.expires_at>now()),'[]'),
    'csubs',coalesce((select jsonb_agg(jsonb_build_object('endpoint',c.endpoint,'lang',c.lang,'keys',jsonb_build_object('p256dh',c.p256dh,'auth',c.auth)))
      from public.baliq_cpush c where c.id=p_id),'[]'),
    'fish',(select fish from public.baliq_cfg),'stock',(select items from public.baliq_stock),
    'order',(select jsonb_build_object('id',id,'no',no,'st',st,'lines',lines,'phone',phone,'name',name,'rdy',floor(extract(epoch from rdy)*1000),
      'want',floor(extract(epoch from want)*1000),'due',st='open' and want is not null and cook is null and start_at<=now()) from public.baliq_orders where id=p_id))
  from public.baliq_secret s where s.hook=p_hook $$;

-- Every minute: ring about orders that must be started and are not, for an hour at most.
create function public.baliq_due() returns void
language plpgsql security definer set search_path='' as $$
declare i text;
begin
  if not exists(select 1 from public.baliq_push) then return; end if;
  for i in select id from public.baliq_orders where st='open' and want is not null and cook is null and start_at between now()-interval '1 hour' and now() loop
    perform public.baliq_push_call(jsonb_build_object('due',i));
  end loop;
end $$;

revoke execute on function public.baliq_ts(jsonb), public.baliq_pot(jsonb), public.baliq_due(), public.baliq_client_order(text,jsonb,text,text,jsonb,bigint) from public, anon, authenticated;
grant execute on function public.baliq_client_order(text,jsonb,text,text,jsonb,bigint) to anon;
select cron.schedule('baliq-due','* * * * *','select public.baliq_due()');
select cron.schedule('baliq-due-log','17 3 * * *',$$delete from cron.job_run_details where jobid in (select jobid from cron.job where jobname like 'baliq-%') and end_time<now()-interval '2 days'$$);
notify pgrst, 'reload schema';
