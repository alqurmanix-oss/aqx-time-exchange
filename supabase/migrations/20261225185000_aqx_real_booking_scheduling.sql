-- AQX Phase 2: real appointment proposals and requester confirmation.
alter table app_private.bookings
  add column if not exists schedule_confirmed_at timestamptz,
  add column if not exists schedule_confirmed_by_user_id uuid references app_private.member_profiles(user_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='app_private.bookings'::regclass
      and conname='bookings_schedule_confirmation_consistency'
  ) then
    alter table app_private.bookings
      add constraint bookings_schedule_confirmation_consistency
      check (
        (schedule_confirmed_at is null and schedule_confirmed_by_user_id is null)
        or
        (schedule_confirmed_at is not null and schedule_confirmed_by_user_id=requester_user_id)
      );
  end if;
end $$;

create or replace function app_private.request_booking(
  p_offer_id uuid,
  p_requester_user_id uuid,
  p_scheduled_start_at timestamptz,
  p_timezone text,
  p_note text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'app_private'
as $function$
declare
  o app_private.service_offers%rowtype;
  v_end timestamptz;
  v_conflicts integer;
  v_booking_id uuid;
  v_hash text;
  v_existing app_private.idempotency_keys%rowtype;
begin
  if p_idempotency_key is null or length(trim(p_idempotency_key)) < 12 then
    raise exception 'A valid idempotency key is required' using errcode='22023';
  end if;
  if p_scheduled_start_at is not null and p_scheduled_start_at <= now() then
    raise exception 'A future start time is required' using errcode='22023';
  end if;
  if p_timezone is null or length(trim(p_timezone)) > 80 then
    raise exception 'A valid IANA timezone is required' using errcode='22023';
  end if;
  if not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then
    raise exception 'Unknown timezone' using errcode='22023';
  end if;

  v_hash := md5(jsonb_build_object('offer_id',p_offer_id,'requester',p_requester_user_id,
    'start',p_scheduled_start_at,'timezone',p_timezone,'note',coalesce(p_note,''))::text);

  select * into v_existing from app_private.idempotency_keys
  where scope='booking_request' and idempotency_key=p_idempotency_key
  for update;
  if found then
    if v_existing.request_hash <> v_hash then
      raise exception 'Idempotency key reused with different request data' using errcode='23505';
    end if;
    return coalesce(v_existing.response_body,'{}'::jsonb) || jsonb_build_object('replayed',true);
  end if;

  select * into o from app_private.service_offers where id=p_offer_id and status='published';
  if not found then raise exception 'Offer is not available' using errcode='P0002'; end if;
  if o.provider_user_id=p_requester_user_id then
    raise exception 'You cannot book your own offer' using errcode='22023';
  end if;
  if not exists(select 1 from app_private.member_profiles where user_id=p_requester_user_id and account_status='active') then
    raise exception 'Requester account is not active' using errcode='42501';
  end if;
  if not exists(select 1 from app_private.member_profiles where user_id=o.provider_user_id and account_status='active') then
    raise exception 'Provider account is not active' using errcode='42501';
  end if;

  if p_scheduled_start_at is not null then
    if p_scheduled_start_at < now() + make_interval(mins => o.min_notice_minutes)
       or p_scheduled_start_at > now() + make_interval(days => o.max_advance_days) then
      raise exception 'Requested time is outside the offer booking window' using errcode='22023';
    end if;
    v_end := p_scheduled_start_at + make_interval(mins => o.duration_minutes);
    perform pg_advisory_xact_lock(hashtextextended(p_offer_id::text,0));
    select count(*) into v_conflicts
    from app_private.bookings b
    where b.offer_id=p_offer_id
      and b.status in ('requested','accepted','in_progress')
      and b.scheduled_start_at < v_end
      and b.scheduled_end_at > p_scheduled_start_at;
    if v_conflicts >= o.capacity then
      raise exception 'This time slot is fully booked' using errcode='23P01';
    end if;
  end if;

  insert into app_private.bookings
    (offer_id,requester_user_id,provider_user_id,scheduled_start_at,scheduled_end_at,timezone,agreed_minutes,requester_note)
  values
    (p_offer_id,p_requester_user_id,o.provider_user_id,p_scheduled_start_at,v_end,p_timezone,o.duration_minutes,left(coalesce(p_note,''),4000))
  returning id into v_booking_id;

  insert into app_private.booking_status_events(booking_id,actor_user_id,new_status,note)
  values(v_booking_id,p_requester_user_id,'requested','Booking request created; appointment to be proposed by provider');

  insert into app_private.conversations(booking_id) values(v_booking_id);
  insert into app_private.conversation_members(conversation_id,user_id)
  select id,p_requester_user_id from app_private.conversations where booking_id=v_booking_id;
  insert into app_private.conversation_members(conversation_id,user_id)
  select id,o.provider_user_id from app_private.conversations where booking_id=v_booking_id;

  insert into app_private.idempotency_keys(scope,idempotency_key,request_hash,response_body)
  values('booking_request',p_idempotency_key,v_hash,jsonb_build_object('booking_id',v_booking_id,'status','requested'));

  insert into app_private.outbox_events(event_type,aggregate_type,aggregate_id,payload)
  values('booking.requested','booking',v_booking_id,jsonb_build_object('booking_id',v_booking_id,'offer_id',p_offer_id,'provider_user_id',o.provider_user_id));

  return jsonb_build_object('booking_id',v_booking_id,'status','requested','replayed',false);
end;
$function$;

create or replace function app_private.propose_booking_schedule(
  p_booking_id uuid,
  p_actor_user_id uuid,
  p_scheduled_start_at timestamptz,
  p_timezone text
) returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'app_private'
as $function$
declare
  b app_private.bookings%rowtype;
  o app_private.service_offers%rowtype;
  v_end timestamptz;
  v_conflicts integer;
begin
  if p_scheduled_start_at is null or p_scheduled_start_at <= now() then
    raise exception 'A future appointment is required' using errcode='22023';
  end if;
  if p_timezone is null or length(trim(p_timezone)) > 80
     or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then
    raise exception 'Unknown IANA timezone' using errcode='22023';
  end if;

  select * into b from app_private.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found' using errcode='P0002'; end if;
  if b.provider_user_id <> p_actor_user_id then
    raise exception 'Only the provider can propose an appointment' using errcode='42501';
  end if;
  if b.status <> 'accepted' then
    raise exception 'Only an accepted booking can receive an appointment proposal' using errcode='55000';
  end if;

  select * into o from app_private.service_offers where id=b.offer_id;
  if not found then raise exception 'Service offer not found' using errcode='P0002'; end if;
  if p_scheduled_start_at < now() + make_interval(mins => o.min_notice_minutes)
     or p_scheduled_start_at > now() + make_interval(days => o.max_advance_days) then
    raise exception 'Proposed time is outside the offer booking window' using errcode='22023';
  end if;

  v_end := p_scheduled_start_at + make_interval(mins => b.agreed_minutes);
  perform pg_advisory_xact_lock(hashtextextended(b.offer_id::text,0));
  select count(*) into v_conflicts
  from app_private.bookings x
  where x.offer_id=b.offer_id
    and x.id<>b.id
    and x.status in ('requested','accepted','in_progress')
    and x.scheduled_start_at < v_end
    and x.scheduled_end_at > p_scheduled_start_at;
  if v_conflicts >= o.capacity then
    raise exception 'This time slot is fully booked' using errcode='23P01';
  end if;

  update app_private.bookings
  set scheduled_start_at=p_scheduled_start_at,
      scheduled_end_at=v_end,
      timezone=p_timezone,
      schedule_confirmed_at=null,
      schedule_confirmed_by_user_id=null,
      updated_at=now()
  where id=p_booking_id;

  insert into app_private.booking_status_events(booking_id,actor_user_id,old_status,new_status,note)
  values(p_booking_id,p_actor_user_id,'accepted','accepted','Provider proposed an appointment; requester confirmation required');
  insert into app_private.outbox_events(event_type,aggregate_type,aggregate_id,payload)
  values('booking.schedule_proposed','booking',p_booking_id,
    jsonb_build_object('booking_id',p_booking_id,'scheduled_start_at',p_scheduled_start_at,'timezone',p_timezone));

  return jsonb_build_object('booking_id',p_booking_id,'status','accepted','schedule_confirmed',false);
end;
$function$;

create or replace function app_private.confirm_booking_schedule(
  p_booking_id uuid,
  p_actor_user_id uuid
) returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'app_private'
as $function$
declare b app_private.bookings%rowtype;
begin
  select * into b from app_private.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found' using errcode='P0002'; end if;
  if b.requester_user_id <> p_actor_user_id then
    raise exception 'Only the requester can confirm the proposed appointment' using errcode='42501';
  end if;
  if b.status <> 'accepted' or b.scheduled_start_at is null then
    raise exception 'There is no active appointment proposal to confirm' using errcode='55000';
  end if;
  if b.schedule_confirmed_at is not null then
    return jsonb_build_object('booking_id',p_booking_id,'schedule_confirmed',true,'replayed',true);
  end if;

  update app_private.bookings
  set schedule_confirmed_at=now(),
      schedule_confirmed_by_user_id=p_actor_user_id,
      updated_at=now()
  where id=p_booking_id;

  insert into app_private.booking_status_events(booking_id,actor_user_id,old_status,new_status,note)
  values(p_booking_id,p_actor_user_id,'accepted','accepted','Requester confirmed the proposed appointment');
  insert into app_private.outbox_events(event_type,aggregate_type,aggregate_id,payload)
  values('booking.schedule_confirmed','booking',p_booking_id,
    jsonb_build_object('booking_id',p_booking_id,'confirmed_by_user_id',p_actor_user_id));

  return jsonb_build_object('booking_id',p_booking_id,'schedule_confirmed',true,'replayed',false);
end;
$function$;

create or replace function app_private.start_booking(p_booking_id uuid, p_actor_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'app_private'
as $function$
declare b app_private.bookings%rowtype;
begin
  select * into b from app_private.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found' using errcode='P0002'; end if;
  if b.provider_user_id <> p_actor_user_id then
    raise exception 'Only the provider can start this service' using errcode='42501';
  end if;
  if b.status <> 'accepted' then
    raise exception 'Booking must be accepted before it starts' using errcode='55000';
  end if;
  if b.scheduled_start_at is null or b.schedule_confirmed_at is null then
    raise exception 'The requester must confirm the appointment before service starts' using errcode='55000';
  end if;

  update app_private.bookings set status='in_progress',started_at=now(),updated_at=now() where id=p_booking_id;
  insert into app_private.booking_status_events(booking_id,actor_user_id,old_status,new_status,note)
  values(p_booking_id,p_actor_user_id,'accepted','in_progress','Provider started service after schedule confirmation');
  insert into app_private.outbox_events(event_type,aggregate_type,aggregate_id,payload)
  values('booking.started','booking',p_booking_id,jsonb_build_object('booking_id',p_booking_id));
  return jsonb_build_object('booking_id',p_booking_id,'status','in_progress');
end;
$function$;

revoke all on function app_private.request_booking(uuid,uuid,timestamptz,text,text,text) from public, anon, authenticated;
grant execute on function app_private.request_booking(uuid,uuid,timestamptz,text,text,text) to service_role;
revoke all on function app_private.propose_booking_schedule(uuid,uuid,timestamptz,text) from public, anon, authenticated;
grant execute on function app_private.propose_booking_schedule(uuid,uuid,timestamptz,text) to service_role;
revoke all on function app_private.confirm_booking_schedule(uuid,uuid) from public, anon, authenticated;
grant execute on function app_private.confirm_booking_schedule(uuid,uuid) to service_role;
revoke all on function app_private.start_booking(uuid,uuid) from public, anon, authenticated;
grant execute on function app_private.start_booking(uuid,uuid) to service_role;
