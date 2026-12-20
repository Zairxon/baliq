-- Stock. Run after schema.sql and push.sql; replaces some of their functions.
-- Settings per item: p price, c cost of one sold unit, m remind at this stock, v litres in one piece (stock is then kept in litres).
-- An item is tracked from its first delivery on; what is left is always derived: moves minus orders that are not cancelled.
alter table public.baliq_orders add column rdy timestamptz; -- when the order should be ready, shown to the customer
create table public.baliq_moves(
  id text primary key check (id ~ '^[a-z0-9]{6,24}$'),
  f text not null check (length(f)<=24),
  k text not null check (k in ('in','adj')),        -- delivery, or recount difference
  q numeric not null check (abs(q)<100000),
  pr numeric not null default 0 check (pr between 0 and 1e9), -- price of one stock unit
  c0 numeric, c1 numeric,                            -- item cost before and after the delivery
  at timestamptz not null default now(),
  st text not null default 'ok' check (st in ('ok','del')),
  rev bigint not null);
create index baliq_moves_rev on public.baliq_moves(rev);
create table public.baliq_stock(one boolean primary key default true check (one), items jsonb not null default '{}');
insert into public.baliq_stock default values;
alter table public.baliq_moves enable row level security;
alter table public.baliq_stock enable row level security;
revoke all on public.baliq_moves, public.baliq_stock from public, anon, authenticated;

create function public.baliq_pos(p jsonb) returns numeric
language sql immutable set search_path='' as $$ select case when jsonb_typeof(p)='number' and (p#>>'{}')::numeric>0 then (p#>>'{}')::numeric end $$;

-- {id:{l: left in stock units, n: left in sold units, s: 0 fine, 1 low, 2 out}}
create function public.baliq_stock_calc() returns jsonb
language sql security definer set search_path='' stable as $$
  with it as (select v->>'id' id, v from public.baliq_cfg, jsonb_array_elements(fish) v where coalesce(v->>'off','')=''),
  mv as (select f, min(at) since, sum(q) q from public.baliq_moves where st='ok' group by f),
  so as (select mv.f, sum((l->>'kg')::numeric*coalesce(public.baliq_pos(l->'v'),public.baliq_pos(it.v->'v'),1)) q
    from public.baliq_orders o cross join lateral jsonb_array_elements(o.lines) l
    join mv on mv.f=l->>'f' and o.at>=mv.since left join it on it.id=mv.f where o.st<>'del' group by mv.f),
  r as (select it.id, it.v, mv.q-coalesce(so.q,0) l from it join mv on mv.f=it.id left join so on so.f=it.id),
  n as (select r.*, case when v ? 'x' then floor(greatest(l,0)/coalesce(public.baliq_pos(v->'v'),1)) else greatest(l,0) end n from r)
  select coalesce(jsonb_object_agg(id,jsonb_build_object('l',l,'n',n,'s',case when n<=0 then 2 when l<=public.baliq_pos(v->'m') then 1 else 0 end)),'{}') from n $$;

-- Keeps baliq_stock current and rings the phones when an item gets low or runs out. Never breaks the order itself.
create function public.baliq_restock() returns trigger
language plpgsql security definer set search_path='' as $$
declare a jsonb; b jsonb; low jsonb;
begin
  begin
    select items into a from public.baliq_stock for update;
    b := public.baliq_stock_calc();
    if a is distinct from b then
      update public.baliq_stock set items=b where one;
      select jsonb_agg(key) into low from jsonb_each(b) where (value->>'s')::int>coalesce((a->key->>'s')::int,0);
      if low is not null and exists(select 1 from public.baliq_push) then perform public.baliq_push_call(jsonb_build_object('low',low)); end if;
    end if;
  exception when others then raise warning 'baliq stock: %', sqlerrm;
  end;
  return null;
end $$;
create trigger baliq_restock after insert or update on public.baliq_orders for each statement execute function public.baliq_restock();
create trigger baliq_restock after insert or update on public.baliq_moves for each statement execute function public.baliq_restock();
create trigger baliq_restock after update of fish on public.baliq_cfg for each statement execute function public.baliq_restock();

create or replace function public.baliq_lines(p jsonb, p_live boolean) returns jsonb
language plpgsql security definer set search_path='' stable as $$
declare e jsonb; r jsonb := '[]'; k numeric; fs jsonb; x jsonb; s jsonb;
begin
  if p is null or jsonb_typeof(p)<>'array' then return null; end if;
  if jsonb_array_length(p) not between 1 and 30 then return null; end if;
  select fish into fs from public.baliq_cfg;
  for e in select * from jsonb_array_elements(p) loop
    if jsonb_typeof(e)<>'object' or jsonb_typeof(e->'f') is distinct from 'string' or jsonb_typeof(e->'kg') is distinct from 'number' or length(e->>'f')>24 then return null; end if;
    k := round((e->>'kg')::numeric,3);
    if k<=0 or k>=1000 then return null; end if;
    s := e;
    if p_live then
      select v into x from jsonb_array_elements(fs) v where v->>'id'=e->>'f' and coalesce(v->>'off','')='';
      if x is null or (x ? 'x' and k<>trunc(k)) then return null; end if;
      s := x;
    end if;
    r := r || (jsonb_build_object('f',e->>'f','kg',k)
      || case when jsonb_typeof(s->'p')='number' and (s->>'p')::numeric between 0 and 1e9 then jsonb_build_object('p',s->'p') else '{}' end
      || case when jsonb_typeof(s->'c')='number' and (s->>'c')::numeric between 0 and 1e9 then jsonb_build_object('c',s->'c') else '{}' end
      || case when public.baliq_pos(s->'v')<=1000 then jsonb_build_object('v',s->'v') else '{}' end);
  end loop;
  return r;
end $$;

drop function public.baliq_sync(uuid,jsonb,jsonb,bigint);
create function public.baliq_sync(p_token uuid, p_orders jsonb, p_cfg jsonb, p_since bigint, p_moves jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o jsonb; l jsonb; r bigint; res jsonb;
begin
  if not public.baliq_auth(p_token) then return jsonb_build_object('err','auth'); end if;
  if (jsonb_typeof(p_orders)='array' and jsonb_array_length(p_orders)>0) or jsonb_typeof(p_cfg)='object' or (jsonb_typeof(p_moves)='array' and jsonb_array_length(p_moves)>0) then
    if length(p_orders::text)>500000 or length(p_moves::text)>200000 then return jsonb_build_object('err','big'); end if;
    perform public.baliq_lock();
    if jsonb_typeof(p_cfg)='object' and jsonb_typeof(p_cfg->'fish')='array' and length(p_cfg::text)<40000 then
      update public.baliq_cfg set fish=p_cfg->'fish', tel=public.baliq_phone(p_cfg->>'tel'), rev=nextval('public.baliq_rev') where one;
    end if;
    for o in select * from jsonb_array_elements(coalesce(p_orders,'[]')) loop
      l := public.baliq_lines(o->'lines',false);
      continue when l is null or coalesce(o->>'id','') !~ '^[a-z0-9]{6,24}$' or coalesce(o->>'st','') not in ('open','done','del');
      if exists(select 1 from public.baliq_orders where id=o->>'id') then
        -- a cancelled order stays cancelled
        update public.baliq_orders set st=o->>'st', lines=l, phone=public.baliq_phone(o->>'phone'), name=left(coalesce(o->>'name',''),60), rdy=case when not o ? 'rdy' then rdy when jsonb_typeof(o->'rdy')='number' then to_timestamp((o->>'rdy')::numeric/1000) end,
          done=case when o->>'st'='done' then to_timestamp(coalesce((o->>'done')::numeric/1000,extract(epoch from now()))) end,
          rev=nextval('public.baliq_rev') where id=o->>'id' and st<>'del';
      else
        insert into public.baliq_orders(id,no,st,src,lines,phone,name,at,rdy,done,rev) values(o->>'id',
          coalesce((o->>'no')::int,public.baliq_next_no()),o->>'st','desk',l,public.baliq_phone(o->>'phone'),left(coalesce(o->>'name',''),60),
          least(now(),to_timestamp(coalesce((o->>'at')::numeric/1000,extract(epoch from now())))),
          case when jsonb_typeof(o->'rdy')='number' then to_timestamp((o->>'rdy')::numeric/1000) end,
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
    'cfg',(select jsonb_build_object('fish',fish,'tel',tel) from public.baliq_cfg where rev>p_since),
    'stock',(select items from public.baliq_stock where r>p_since),
    'moves',coalesce((select jsonb_agg(jsonb_build_object('id',id,'f',f,'k',k,'q',q,'pr',pr,'c0',c0,'c1',c1,'st',st,'at',floor(extract(epoch from at)*1000)))
      from public.baliq_moves where rev>p_since and (p_since>0 or (st='ok' and at>now()-interval '60 days'))),'[]'),
    'orders',coalesce((select jsonb_agg(jsonb_build_object('id',id,'no',no,'st',st,'src',src,'lines',lines,'phone',phone,'name',name,
        'at',floor(extract(epoch from at)*1000),'rdy',floor(extract(epoch from rdy)*1000),'done',floor(extract(epoch from done)*1000)))
      from public.baliq_orders where rev>p_since and (p_since>0 or (st<>'del' and (st in ('new','open') or at>now()-interval '60 days')))),'[]')) into res;
  return res;
end $$;

create or replace function public.baliq_client_get(p_ids text[]) returns jsonb
language sql security definer set search_path='' stable as $$
  select jsonb_build_object(
    'fish',coalesce((select jsonb_agg(v-'c'-'m'-'v' order by i) from jsonb_array_elements(c.fish) with ordinality q(v,i) where not v ? 'x'),'[]'),
    'extra',coalesce((select jsonb_agg(v-'c'-'m'-'v' order by i) from jsonb_array_elements(c.fish) with ordinality q(v,i) where v ? 'x'),'[]'),
    'stock',(select coalesce(jsonb_object_agg(key,value-'l'),'{}') from public.baliq_stock, jsonb_each(items)),
    'tel',c.tel,'orders',coalesce((select jsonb_agg(jsonb_build_object('id',id,'no',no,'st',st,
      'lines',(select jsonb_agg(v-'c'-'v' order by i) from jsonb_array_elements(lines) with ordinality q(v,i)),
      'rdy',floor(extract(epoch from rdy)*1000),'at',floor(extract(epoch from at)*1000)) order by at desc) from public.baliq_orders where src='app' and id=any(p_ids[1:30])),'[]'))
    from public.baliq_cfg c $$;

create or replace function public.baliq_client_order(p_id text, p_lines jsonb, p_phone text, p_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare l jsonb; n int; fs jsonb;
begin
  if coalesce(p_id,'') !~ '^[a-z0-9]{20}$' or public.baliq_phone(coalesce(p_phone,''))='' or length(p_lines::text)>4000 then return jsonb_build_object('err','bad'); end if;
  perform public.baliq_lock();
  select no into n from public.baliq_orders where id=p_id;
  if found then return jsonb_build_object('no',n); end if;
  l := public.baliq_lines(p_lines,true);
  select fish into fs from public.baliq_cfg;
  if l is null or not exists(select 1 from jsonb_array_elements(l) e join jsonb_array_elements(fs) x on x->>'id'=e->>'f' where not x ? 'x') then return jsonb_build_object('err','fish'); end if;
  if exists(select 1 from jsonb_array_elements(p_lines) e join jsonb_array_elements(fs) x on x->>'id'=e->>'f'
    where e ? 'p' and e->'p' is distinct from coalesce(x->'p','null')) then return jsonb_build_object('err','price'); end if;
  if exists(select 1 from (select e->>'f' f, sum((e->>'kg')::numeric) q from jsonb_array_elements(l) e group by 1) w, public.baliq_stock s
    where w.q>(s.items->w.f->>'n')::numeric) then return jsonb_build_object('err','stock'); end if;
  if (select count(*) from public.baliq_orders where phone=p_phone and st='new')>=3 then return jsonb_build_object('err','many'); end if;
  if (select count(*) from public.baliq_orders where src='app' and at>now()-interval '10 minutes')>=60 then return jsonb_build_object('err','busy'); end if;
  insert into public.baliq_orders(id,no,st,src,lines,phone,name,rev)
    values(p_id,public.baliq_next_no(),'new','app',l,p_phone,left(trim(coalesce(p_name,'')),60),nextval('public.baliq_rev')) returning no into n;
  return jsonb_build_object('no',n);
end $$;

create or replace function public.baliq_push_data(p_hook text, p_id text) returns jsonb
language sql security definer set search_path='' stable as $$
  select jsonb_build_object('pub',s.pub,'priv',s.priv,
    'subs',coalesce((select jsonb_agg(jsonb_build_object('endpoint',p.endpoint,'lang',p.lang,'keys',jsonb_build_object('p256dh',p.p256dh,'auth',p.auth)))
      from public.baliq_push p join public.baliq_sessions x on x.token=p.token and x.expires_at>now()),'[]'),
    'fish',(select fish from public.baliq_cfg),'stock',(select items from public.baliq_stock),
    'order',(select jsonb_build_object('id',id,'no',no,'st',st,'lines',lines,'phone',phone,'name',name) from public.baliq_orders where id=p_id))
  from public.baliq_secret s where s.hook=p_hook $$;

revoke execute on function public.baliq_pos(jsonb), public.baliq_stock_calc(), public.baliq_restock(), public.baliq_sync(uuid,jsonb,jsonb,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.baliq_sync(uuid,jsonb,jsonb,bigint,jsonb) to anon;
