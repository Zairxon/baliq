-- The report for days that are no longer kept on the device (it holds the last 60). Run after sauce.sql.
create function public.baliq_range(p_token uuid, p_from date, p_to date) returns jsonb
language plpgsql security definer stable set search_path='' as $$
declare a timestamptz := p_from::timestamp at time zone 'Asia/Tashkent'; b timestamptz := (p_to+1)::timestamp at time zone 'Asia/Tashkent';
begin
  if not public.baliq_auth(p_token) then return jsonb_build_object('err','auth'); end if;
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>366 then return jsonb_build_object('err','bad'); end if;
  return jsonb_build_object(
    'orders',coalesce((select jsonb_agg(jsonb_build_object('id',id,'st',st,'src',src,'lines',lines,'box',boxes,'boxc',box_c,
        'at',floor(extract(epoch from at)*1000),'done',floor(extract(epoch from done)*1000)))
      from public.baliq_orders where st='done' and done>=a and done<b),'[]'),
    'moves',coalesce((select jsonb_agg(jsonb_build_object('id',id,'f',f,'k',k,'q',q,'pr',pr,'st',st,'at',floor(extract(epoch from at)*1000)))
      from public.baliq_moves where st='ok' and at>=a and at<b),'[]'),
    'days',coalesce((select jsonb_agg(jsonb_build_object('day',day,'at',floor(extract(epoch from at)*1000),'data',data) order by day desc)
      from public.baliq_days where day between p_from and p_to),'[]'));
end $$;
revoke execute on function public.baliq_range(uuid,date,date) from public, anon, authenticated;
grant execute on function public.baliq_range(uuid,date,date) to anon;
notify pgrst, 'reload schema';
