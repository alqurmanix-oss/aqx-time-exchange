CREATE OR REPLACE FUNCTION app_private.get_booking_time_suggestions(p_booking_id uuid, p_actor_user_id uuid, p_days integer DEFAULT 14)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare b app_private.bookings%rowtype; req_tz text; prov_tz text; req_ready boolean; prov_ready boolean;
 slots jsonb; v_days integer:=greatest(1,least(coalesce(p_days,14),21)); v_first timestamptz;
begin
 select * into b from app_private.bookings where id=p_booking_id;
 if not found then raise exception 'Booking not found' using errcode='P0002'; end if;
 if p_actor_user_id not in (b.requester_user_id,b.provider_user_id) then
  raise exception 'Only booking participants can view shared time suggestions' using errcode='42501';
 end if;
 if b.status<>'accepted' then raise exception 'Time suggestions are available after a booking is accepted' using errcode='55000'; end if;
 select timezone into req_tz from app_private.member_profiles where user_id=b.requester_user_id and account_status='active';
 select timezone into prov_tz from app_private.member_profiles where user_id=b.provider_user_id and account_status='active';
 if req_tz is null or prov_tz is null then raise exception 'Both member profiles must be active' using errcode='42501'; end if;
 select exists(select 1 from app_private.member_availability_windows where user_id=b.requester_user_id and is_active),
  exists(select 1 from app_private.member_availability_windows where user_id=b.provider_user_id and is_active)
 into req_ready,prov_ready;
 if not req_ready or not prov_ready then
  return jsonb_build_object('slots','[]'::jsonb,'requester_has_availability',req_ready,'provider_has_availability',prov_ready,
   'requester_timezone',req_tz,'provider_timezone',prov_tz,'message','Both members need to add weekly availability first.');
 end if;
 v_first:=date_trunc('hour',now())+make_interval(mins=>((floor(extract(minute from now())/15)::integer)+1)*15);
 select coalesce(jsonb_agg(jsonb_build_object(
  'start_at',to_char(c.slot at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'requester_time',to_char(c.slot at time zone c.req_zone,'YYYY-MM-DD HH24:MI'),
  'provider_time',to_char(c.slot at time zone c.prov_zone,'YYYY-MM-DD HH24:MI'),
  'requester_timezone',c.req_zone,'provider_timezone',c.prov_zone
 ) order by c.slot),'[]'::jsonb) into slots
 from (
  select g.slot,
   (select w.timezone from app_private.member_availability_windows w where w.user_id=b.requester_user_id and w.is_active
    and w.weekday=extract(dow from (g.slot at time zone w.timezone))::smallint
    and (g.slot at time zone w.timezone)::time>=w.start_time
    and ((g.slot+make_interval(mins=>b.agreed_minutes)) at time zone w.timezone)::date=(g.slot at time zone w.timezone)::date
    and ((g.slot+make_interval(mins=>b.agreed_minutes)) at time zone w.timezone)::time<=w.end_time order by w.start_time limit 1) as req_zone,
   (select w.timezone from app_private.member_availability_windows w where w.user_id=b.provider_user_id and w.is_active
    and w.weekday=extract(dow from (g.slot at time zone w.timezone))::smallint
    and (g.slot at time zone w.timezone)::time>=w.start_time
    and ((g.slot+make_interval(mins=>b.agreed_minutes)) at time zone w.timezone)::date=(g.slot at time zone w.timezone)::date
    and ((g.slot+make_interval(mins=>b.agreed_minutes)) at time zone w.timezone)::time<=w.end_time order by w.start_time limit 1) as prov_zone
  from pg_catalog.generate_series(v_first,now()+make_interval(days=>v_days),interval '15 minutes') g(slot)
  where exists(select 1 from app_private.member_availability_windows w where w.user_id=b.requester_user_id and w.is_active
   and w.weekday=extract(dow from (g.slot at time zone w.timezone))::smallint
   and (g.slot at time zone w.timezone)::time>=w.start_time
   and ((g.slot+make_interval(mins=>b.agreed_minutes)) at time zone w.timezone)::date=(g.slot at time zone w.timezone)::date
   and ((g.slot+make_interval(mins=>b.agreed_minutes)) at time zone w.timezone)::time<=w.end_time)
  and exists(select 1 from app_private.member_availability_windows w where w.user_id=b.provider_user_id and w.is_active
   and w.weekday=extract(dow from (g.slot at time zone w.timezone))::smallint
   and (g.slot at time zone w.timezone)::time>=w.start_time
   and ((g.slot+make_interval(mins=>b.agreed_minutes)) at time zone w.timezone)::date=(g.slot at time zone w.timezone)::date
   and ((g.slot+make_interval(mins=>b.agreed_minutes)) at time zone w.timezone)::time<=w.end_time)
  and not exists(select 1 from app_private.bookings x where x.id<>b.id and x.status in ('requested','accepted','in_progress')
   and (x.requester_user_id in (b.requester_user_id,b.provider_user_id) or x.provider_user_id in (b.requester_user_id,b.provider_user_id))
   and x.scheduled_start_at is not null and x.scheduled_end_at is not null
   and x.scheduled_start_at<g.slot+make_interval(mins=>b.agreed_minutes) and x.scheduled_end_at>g.slot)
  order by g.slot limit 16
 ) c;
 return jsonb_build_object('slots',slots,'requester_has_availability',req_ready,'provider_has_availability',prov_ready,
  'requester_timezone',req_tz,'provider_timezone',prov_tz,'duration_minutes',b.agreed_minutes);
end;
$function$;

revoke all on function app_private.get_booking_time_suggestions(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function app_private.get_booking_time_suggestions(uuid,uuid,integer) to service_role;
