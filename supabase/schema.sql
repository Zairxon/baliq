-- Qumabad Baliq: one canteen. Tables are closed; everything goes through the SECURITY DEFINER functions below.
create table public.baliq_cfg(
  one boolean primary key default true check (one),
  pass_hash text not null,
  fish jsonb not null,
  tel text not null default '',
  fails int not null default 0,
  locked_until timestamptz,
  rev bigint not null default 1);
create table public.baliq_sessions(
  token uuid primary key default gen_random_uuid(),
  expires_at timestamptz not null);
create table public.baliq_orders(
  id text primary key check (id ~ '^[a-z0-9]{6,24}$'),
  no int not null,
  st text not null check (st in ('new','open','done','del')),
  src text not null check (src in ('desk','app')),
  lines jsonb not null,
  phone text not null default '',
  name text not null default '',
  at timestamptz not null default now(),
  done timestamptz,
  rev bigint not null);
create index baliq_orders_rev on public.baliq_orders(rev);
create index baliq_orders_at on public.baliq_orders(at);
create sequence public.baliq_rev start 2;

alter table public.baliq_cfg enable row level security;
alter table public.baliq_sessions enable row level security;
alter table public.baliq_orders enable row level security;
revoke all on public.baliq_cfg, public.baliq_sessions, public.baliq_orders from public, anon, authenticated;
revoke all on sequence public.baliq_rev from public, anon, authenticated;

create function public.baliq_auth(p_token uuid) returns boolean
language sql security definer set search_path='' stable as $$
  select exists(select 1 from public.baliq_sessions where token=p_token and expires_at>now()) $$;

-- Every writer takes this lock, so revisions become visible in order and no reader can skip one.
create function public.baliq_lock() returns void
language sql security definer set search_path='' as $$ select pg_advisory_xact_lock(724190311) $$;

create function public.baliq_next_no() returns int
language sql security definer set search_path='' stable as $$
  select coalesce(max(no),0)+1 from public.baliq_orders
   where st in ('new','open') or (at at time zone 'Asia/Tashkent')::date=(now() at time zone 'Asia/Tashkent')::date $$;

-- Clean list of {f,kg,p,c}: item, weight (or pieces for extras, x:1), price and cost at the time of the order; null when anything is wrong.
-- p_live (customer order): only items on sale now, price and cost always come from the settings.
create function public.baliq_lines(p jsonb, p_live boolean) returns jsonb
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
      || case when jsonb_typeof(s->'c')='number' and (s->>'c')::numeric between 0 and 1e9 then jsonb_build_object('c',s->'c') else '{}' end);
  end loop;
  return r;
end $$;

create function public.baliq_phone(p text) returns text
language sql immutable set search_path='' as $$
  select case when p ~ '^\+998 \d{2} \d{3} \d{2} \d{2}$' then p else '' end $$;

create function public.baliq_login(p_pass text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.baliq_cfg; tok uuid;
begin
  select * into c from public.baliq_cfg for update;
  if c.locked_until>now() then return jsonb_build_object('err','locked'); end if;
  if c.pass_hash=extensions.crypt(coalesce(p_pass,''),c.pass_hash) then
    update public.baliq_cfg set fails=0, locked_until=null where one;
    delete from public.baliq_sessions where expires_at<now();
    insert into public.baliq_sessions(expires_at) values(now()+interval '180 days') returning token into tok;
    return jsonb_build_object('token',tok);
  end if;
  update public.baliq_cfg set locked_until=case when fails+1>=8 then now()+interval '10 minutes' end,
    fails=case when fails+1>=8 then 0 else fails+1 end where one;
  return jsonb_build_object('err','bad');
end $$;

create function public.baliq_pass(p_token uuid, p_old text, p_new text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.baliq_cfg;
begin
  if not public.baliq_auth(p_token) then return jsonb_build_object('err','auth'); end if;
  if length(coalesce(p_new,'')) not between 6 and 64 then return jsonb_build_object('err','short'); end if;
  select * into c from public.baliq_cfg for update;
  if c.pass_hash<>extensions.crypt(coalesce(p_old,''),c.pass_hash) then return jsonb_build_object('err','bad'); end if;
  update public.baliq_cfg set pass_hash=extensions.crypt(p_new,extensions.gen_salt('bf')) where one;
  delete from public.baliq_sessions where token<>p_token;
  return jsonb_build_object('ok',true);
end $$;

-- Reception: send local changes, get everything newer than p_since. Safe to repeat.
create function public.baliq_sync(p_token uuid, p_orders jsonb, p_cfg jsonb, p_since bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o jsonb; l jsonb; r bigint; res jsonb;
begin
  if not public.baliq_auth(p_token) then return jsonb_build_object('err','auth'); end if;
  if (jsonb_typeof(p_orders)='array' and jsonb_array_length(p_orders)>0) or jsonb_typeof(p_cfg)='object' then
    if length(p_orders::text)>500000 then return jsonb_build_object('err','big'); end if;
    perform public.baliq_lock();
    if jsonb_typeof(p_cfg)='object' and jsonb_typeof(p_cfg->'fish')='array' and length(p_cfg::text)<40000 then
      update public.baliq_cfg set fish=p_cfg->'fish', tel=public.baliq_phone(p_cfg->>'tel'), rev=nextval('public.baliq_rev') where one;
    end if;
    for o in select * from jsonb_array_elements(coalesce(p_orders,'[]')) loop
      l := public.baliq_lines(o->'lines',false);
      continue when l is null or coalesce(o->>'id','') !~ '^[a-z0-9]{6,24}$' or coalesce(o->>'st','') not in ('open','done','del');
      if exists(select 1 from public.baliq_orders where id=o->>'id') then
        -- a cancelled order stays cancelled
        update public.baliq_orders set st=o->>'st', lines=l, phone=public.baliq_phone(o->>'phone'), name=left(coalesce(o->>'name',''),60),
          done=case when o->>'st'='done' then to_timestamp(coalesce((o->>'done')::numeric/1000,extract(epoch from now()))) end,
          rev=nextval('public.baliq_rev') where id=o->>'id' and st<>'del';
      else
        insert into public.baliq_orders(id,no,st,src,lines,phone,name,at,done,rev) values(o->>'id',
          coalesce((o->>'no')::int,public.baliq_next_no()),o->>'st','desk',l,public.baliq_phone(o->>'phone'),left(coalesce(o->>'name',''),60),
          least(now(),to_timestamp(coalesce((o->>'at')::numeric/1000,extract(epoch from now())))),
          case when o->>'st'='done' then to_timestamp(coalesce((o->>'done')::numeric/1000,extract(epoch from now()))) end,nextval('public.baliq_rev'));
      end if;
    end loop;
  end if;
  select greatest(p_since,coalesce((select max(rev) from public.baliq_orders),0),(select rev from public.baliq_cfg)) into r;
  select jsonb_build_object('rev',r,
    'cfg',(select jsonb_build_object('fish',fish,'tel',tel) from public.baliq_cfg where rev>p_since),
    'orders',coalesce((select jsonb_agg(jsonb_build_object('id',id,'no',no,'st',st,'src',src,'lines',lines,'phone',phone,'name',name,
        'at',floor(extract(epoch from at)*1000),'done',floor(extract(epoch from done)*1000)))
      from public.baliq_orders where rev>p_since and (p_since>0 or (st<>'del' and (st in ('new','open') or at>now()-interval '60 days')))),'[]')) into res;
  return res;
end $$;

-- Customer side. An order is readable only by its own random id; phones and names are never returned.
create function public.baliq_client_get(p_ids text[]) returns jsonb
language sql security definer set search_path='' stable as $$
  select jsonb_build_object(
    'fish',coalesce((select jsonb_agg(v-'c' order by i) from jsonb_array_elements(c.fish) with ordinality q(v,i) where not v ? 'x'),'[]'),
    'extra',coalesce((select jsonb_agg(v-'c' order by i) from jsonb_array_elements(c.fish) with ordinality q(v,i) where v ? 'x'),'[]'),
    'tel',c.tel,'orders',coalesce((select jsonb_agg(jsonb_build_object('id',id,'no',no,'st',st,
      'lines',(select jsonb_agg(v-'c' order by i) from jsonb_array_elements(lines) with ordinality q(v,i)),
      'at',floor(extract(epoch from at)*1000)) order by at desc) from public.baliq_orders where src='app' and id=any(p_ids[1:30])),'[]'))
    from public.baliq_cfg c $$;

create function public.baliq_client_order(p_id text, p_lines jsonb, p_phone text, p_name text) returns jsonb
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
  if (select count(*) from public.baliq_orders where phone=p_phone and st='new')>=3 then return jsonb_build_object('err','many'); end if;
  if (select count(*) from public.baliq_orders where src='app' and at>now()-interval '10 minutes')>=60 then return jsonb_build_object('err','busy'); end if;
  insert into public.baliq_orders(id,no,st,src,lines,phone,name,rev)
    values(p_id,public.baliq_next_no(),'new','app',l,p_phone,left(trim(coalesce(p_name,'')),60),nextval('public.baliq_rev')) returning no into n;
  return jsonb_build_object('no',n);
end $$;

create function public.baliq_client_cancel(p_id text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform public.baliq_lock();
  update public.baliq_orders set st='del', rev=nextval('public.baliq_rev') where id=p_id and src='app' and st='new';
  return jsonb_build_object('ok',found);
end $$;

revoke execute on function public.baliq_auth(uuid), public.baliq_lock(), public.baliq_next_no(), public.baliq_lines(jsonb,boolean), public.baliq_phone(text),
  public.baliq_login(text), public.baliq_pass(uuid,text,text), public.baliq_sync(uuid,jsonb,jsonb,bigint), public.baliq_client_get(text[]),
  public.baliq_client_order(text,jsonb,text,text), public.baliq_client_cancel(text) from public, anon, authenticated;
grant execute on function public.baliq_login(text), public.baliq_pass(uuid,text,text), public.baliq_sync(uuid,jsonb,jsonb,bigint),
  public.baliq_client_get(text[]), public.baliq_client_order(text,jsonb,text,text), public.baliq_client_cancel(text) to anon;

-- The password is random here and set separately, outside this file.
insert into public.baliq_cfg(pass_hash,fish) values(extensions.crypt(gen_random_uuid()::text,extensions.gen_salt('bf')),
 '[{"id":"carp","n":["Зоғора балиқ","Zog‘ora baliq","Сазан","Carp"]},{"id":"silver","n":["Дўнгпешона","Do‘ngpeshona","Толстолобик","Silver carp"]},{"id":"amur","n":["Оқ амур","Oq amur","Белый амур","Grass carp"]},{"id":"catfish","n":["Лаққа","Laqqa","Сом","Catfish"]},{"id":"zander","n":["Судак","Sudak","Судак","Zander"]},{"id":"trout","n":["Гулмоҳи","Gulmohi","Форель","Trout"]},{"id":"sauce","x":1,"n":["Соус","Sous","Соус","Sauce"]},{"id":"bread","x":1,"n":["Нон","Non","Хлеб","Bread"]}]');
