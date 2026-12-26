-- AQX availability actor binding and atomic weekly window creation.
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
 if p_actor_user_id is distinct from b.requester_user_id and p_actor_user_id is distinct from b.provider_user_id then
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

revoke all on function app_private.get_booking_time_suggestions(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function app_private.get_booking_time_suggestions(uuid,uuid,integer) to service_role;
create or replace function app_private.propose_booking_schedule(p_booking_id uuid,p_actor_user_id uuid,p_scheduled_start_at timestamptz,p_timezone text)
returns jsonb language plpgsql security definer set search_path=''
as $fn$
declare b app_private.bookings%rowtype; o app_private.service_offers%rowtype; v_end timestamptz; v_conflicts integer;
 v_req_has_windows boolean; v_prov_has_windows boolean;
begin
 if p_scheduled_start_at is null or p_scheduled_start_at<=now() then raise exception 'A future appointment is required' using errcode='22023'; end if;
 if p_timezone is null or length(trim(p_timezone))>80 or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then
  raise exception 'Unknown IANA timezone' using errcode='22023'; end if;
 select * into b from app_private.bookings where id=p_booking_id for update;
 if not found then raise exception 'Booking not found' using errcode='P0002'; end if;
 if p_actor_user_id is distinct from b.provider_user_id then raise exception 'Only the provider can propose an appointment' using errcode='42501'; end if;
 if b.status<>'accepted' then raise exception 'Only an accepted booking can receive an appointment proposal' using errcode='55000'; end if;
 select * into o from app_private.service_offers where id=b.offer_id;
 if not found then raise exception 'Service offer not found' using errcode='P0002'; end if;
 if p_scheduled_start_at<now()+make_interval(mins=>o.min_notice_minutes) or p_scheduled_start_at>now()+make_interval(days=>o.max_advance_days) then
  raise exception 'Proposed time is outside the offer booking window' using errcode='22023'; end if;
 v_end:=p_scheduled_start_at+make_interval(mins=>b.agreed_minutes);
 select exists(select 1 from app_private.member_availability_windows where user_id=b.requester_user_id and is_active),
  exists(select 1 from app_private.member_availability_windows where user_id=b.provider_user_id and is_active)
 into v_req_has_windows,v_prov_has_windows;
 if v_prov_has_windows and not exists(select 1 from app_private.member_availability_windows w
  where w.user_id=b.provider_user_id and w.is_active
   and w.weekday=extract(dow from (p_scheduled_start_at at time zone w.timezone))::smallint
   and (p_scheduled_start_at at time zone w.timezone)::time>=w.start_time
   and (v_end at time zone w.timezone)::date=(p_scheduled_start_at at time zone w.timezone)::date
   and (v_end at time zone w.timezone)::time<=w.end_time) then
  raise exception 'Proposed time is outside provider availability' using errcode='22023'; end if;
 if v_req_has_windows and not exists(select 1 from app_private.member_availability_windows w
  where w.user_id=b.requester_user_id and w.is_active
   and w.weekday=extract(dow from (p_scheduled_start_at at time zone w.timezone))::smallint
   and (p_scheduled_start_at at time zone w.timezone)::time>=w.start_time
   and (v_end at time zone w.timezone)::date=(p_scheduled_start_at at time zone w.timezone)::date
   and (v_end at time zone w.timezone)::time<=w.end_time) then
  raise exception 'Proposed time is outside requester availability' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(b.requester_user_id::text,b.provider_user_id::text),0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(greatest(b.requester_user_id::text,b.provider_user_id::text),0));
 select count(*) into v_conflicts from app_private.bookings x
  where x.id<>b.id and x.status in ('requested','accepted','in_progress')
   and (x.requester_user_id in (b.requester_user_id,b.provider_user_id) or x.provider_user_id in (b.requester_user_id,b.provider_user_id))
   and x.scheduled_start_at is not null and x.scheduled_end_at is not null
   and x.scheduled_start_at<v_end and x.scheduled_end_at>p_scheduled_start_at;
 if v_conflicts>0 then raise exception 'One of the members already has a booking at this time' using errcode='23P01'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(b.offer_id::text,0));
 select count(*) into v_conflicts from app_private.bookings x where x.offer_id=b.offer_id and x.id<>b.id
  and x.status in ('requested','accepted','in_progress') and x.scheduled_start_at<v_end and x.scheduled_end_at>p_scheduled_start_at;
 if v_conflicts>=o.capacity then raise exception 'This time slot is fully booked' using errcode='23P01'; end if;
 update app_private.bookings set scheduled_start_at=p_scheduled_start_at,scheduled_end_at=v_end,timezone=p_timezone,
  schedule_confirmed_at=null,schedule_confirmed_by_user_id=null,updated_at=now() where id=p_booking_id;
 insert into app_private.booking_status_events(booking_id,actor_user_id,old_status,new_status,note)
 values(p_booking_id,p_actor_user_id,'accepted','accepted','Provider proposed an appointment within shared availability; requester confirmation required');
 insert into app_private.outbox_events(event_type,aggregate_type,aggregate_id,payload)
 values('booking.schedule_proposed','booking',p_booking_id,jsonb_build_object('booking_id',p_booking_id,'scheduled_start_at',p_scheduled_start_at,'timezone',p_timezone));
 return jsonb_build_object('booking_id',p_booking_id,'status','accepted','schedule_confirmed',false);
end;
$fn$;
revoke all on function app_private.propose_booking_schedule(uuid,uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function app_private.propose_booking_schedule(uuid,uuid,timestamptz,text) to service_role;

create or replace function app_private.save_member_availability(
 p_actor_user_id uuid,p_weekday smallint,p_start_time time,p_end_time time,p_timezone text
) returns jsonb language plpgsql security definer set search_path=''
as $fn$
declare v_count integer; v_row app_private.member_availability_windows%rowtype;
begin
 if p_actor_user_id is null then raise exception 'Authenticated member required' using errcode='42501'; end if;
 if p_weekday is null or p_weekday<0 or p_weekday>6 then raise exception 'Invalid weekday' using errcode='22023'; end if;
 if p_start_time is null or p_end_time is null or p_start_time>=p_end_time then raise exception 'Availability start and end times are invalid' using errcode='22023'; end if;
 if p_timezone is null or length(trim(p_timezone))>80 or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then
  raise exception 'Unknown IANA timezone' using errcode='22023'; end if;
 if not exists(select 1 from app_private.member_profiles where user_id=p_actor_user_id and account_status='active') then
  raise exception 'Active member profile required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor_user_id::text,0));
 select count(*) into v_count from app_private.member_availability_windows where user_id=p_actor_user_id;
 if v_count>=14 then raise exception 'Maximum of 14 weekly availability windows reached' using errcode='22023'; end if;
 insert into app_private.member_availability_windows(user_id,weekday,start_time,end_time,timezone,is_active)
 values(p_actor_user_id,p_weekday,p_start_time,p_end_time,p_timezone,true) returning * into v_row;
 return jsonb_build_object('id',v_row.id,'weekday',v_row.weekday,'start_time',v_row.start_time,'end_time',v_row.end_time,'timezone',v_row.timezone,'is_active',v_row.is_active);
end;
$fn$;
revoke all on function app_private.save_member_availability(uuid,smallint,time,time,text) from public,anon,authenticated;
grant execute on function app_private.save_member_availability(uuid,smallint,time,time,text) to service_role;
