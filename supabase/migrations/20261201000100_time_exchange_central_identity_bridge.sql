-- DRAFT ONLY — DO NOT APPLY TO AQX-ENGINE WITHOUT EXPLICIT APPROVAL.
-- Central AQX Identity UUIDs do not exist in the separate AQX-Engine auth.users table.
-- This migration replaces Time Exchange's local-auth foreign-key dependency with
-- a minimal central-identity member registry. It does not create Auth users.

begin;

create table if not exists public.aqx_time_exchange_members (
  user_id uuid primary key,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

comment on table public.aqx_time_exchange_members is
  'Minimal internal reference to a central AQX Identity user. Not an Auth account and contains no profile data.';
comment on column public.aqx_time_exchange_members.user_id is
  'Authoritative UUID returned by the AQX Identity service-session resolver.';

alter table public.aqx_time_exchange_members enable row level security;
revoke all on table public.aqx_time_exchange_members from public, anon, authenticated;

-- Do not import IDs from this project's local auth.users. Only a validated
-- central AQX Identity service session may register a member via member_touch.

-- The Time Exchange project currently has zero Auth users and zero rows in
-- its Time Exchange member tables. These FK changes allow central Identity
-- UUIDs without creating a parallel auth.users account.
alter table public.aqx_time_exchange_offers
  drop constraint if exists aqx_time_exchange_offers_provider_id_fkey;
alter table public.aqx_time_exchange_offers
  add constraint aqx_time_exchange_offers_provider_member_fkey
  foreign key (provider_id) references public.aqx_time_exchange_members(user_id)
  on delete restrict;

alter table public.aqx_time_exchange_bookings
  drop constraint if exists aqx_time_exchange_bookings_requester_id_fkey;
alter table public.aqx_time_exchange_bookings
  add constraint aqx_time_exchange_bookings_requester_member_fkey
  foreign key (requester_id) references public.aqx_time_exchange_members(user_id)
  on delete restrict;

alter table public.aqx_time_exchange_bookings
  drop constraint if exists aqx_time_exchange_bookings_provider_id_fkey;
alter table public.aqx_time_exchange_bookings
  add constraint aqx_time_exchange_bookings_provider_member_fkey
  foreign key (provider_id) references public.aqx_time_exchange_members(user_id)
  on delete restrict;

alter table public.aqx_time_exchange_ledger
  drop constraint if exists aqx_time_exchange_ledger_user_id_fkey;
alter table public.aqx_time_exchange_ledger
  add constraint aqx_time_exchange_ledger_user_member_fkey
  foreign key (user_id) references public.aqx_time_exchange_members(user_id)
  on delete restrict;

alter table public.aqx_time_exchange_reviews
  drop constraint if exists aqx_time_exchange_reviews_reviewer_id_fkey;
alter table public.aqx_time_exchange_reviews
  add constraint aqx_time_exchange_reviews_reviewer_member_fkey
  foreign key (reviewer_id) references public.aqx_time_exchange_members(user_id)
  on delete restrict;

alter table public.aqx_time_exchange_reviews
  drop constraint if exists aqx_time_exchange_reviews_reviewee_id_fkey;
alter table public.aqx_time_exchange_reviews
  add constraint aqx_time_exchange_reviews_reviewee_member_fkey
  foreign key (reviewee_id) references public.aqx_time_exchange_members(user_id)
  on delete restrict;

alter table public.aqx_time_exchange_disputes
  drop constraint if exists aqx_time_exchange_disputes_opened_by_fkey;
alter table public.aqx_time_exchange_disputes
  add constraint aqx_time_exchange_disputes_opened_by_member_fkey
  foreign key (opened_by) references public.aqx_time_exchange_members(user_id)
  on delete restrict;

create or replace function public.aqx_time_exchange_member_touch(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'service_role_required' using errcode='42501';
  end if;
  if p_user_id is null then
    raise exception 'central_user_id_required' using errcode='22023';
  end if;

  insert into public.aqx_time_exchange_members(user_id,last_seen_at)
  values(p_user_id,now())
  on conflict(user_id) do update set last_seen_at=excluded.last_seen_at;

  return true;
end;
$function$;

revoke all on function public.aqx_time_exchange_member_touch(uuid) from public, anon, authenticated;
grant execute on function public.aqx_time_exchange_member_touch(uuid) to service_role;

create or replace function private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'service_role_required' using errcode='42501';
  end if;
  if p_actor_user_id is null then
    raise exception 'central_user_id_required' using errcode='22023';
  end if;
  if not exists (
    select 1 from public.aqx_time_exchange_members m
    where m.user_id=p_actor_user_id
  ) then
    raise exception 'time_exchange_member_not_registered' using errcode='42501';
  end if;

  -- auth.uid() reads this setting first. auth.jwt() continues to identify
  -- the original caller as service_role; only the actor UUID is projected.
  perform set_config('request.jwt.claim.sub',p_actor_user_id::text,true);
end;
$function$;

revoke all on function private.aqx_time_exchange_bridge_assert_actor(uuid)
  from public, anon, authenticated, service_role;

create or replace function public.aqx_time_exchange_bridge_balance(p_actor_user_id uuid)
returns numeric
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id);
  return public.aqx_time_exchange_balance(p_actor_user_id);
end;
$function$;

create or replace function public.aqx_time_exchange_bridge_dashboard(p_actor_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_balance numeric;
begin
  perform private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id);
  v_balance := public.aqx_time_exchange_balance(p_actor_user_id);

  return jsonb_build_object(
    'ok',true,
    'balance',v_balance,
    'bookings',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',b.id,'offer_id',b.offer_id,
        'is_requester',b.requester_id=p_actor_user_id,
        'is_provider',b.provider_id=p_actor_user_id,
        'scheduled_start',b.scheduled_start,
        'scheduled_end',b.scheduled_end,'duration_minutes',b.duration_minutes,
        'credits',b.credits,'notes',b.notes,'status',b.status,
        'requester_confirmed',b.requester_confirmed,
        'provider_confirmed',b.provider_confirmed,
        'completed_at',b.completed_at,'created_at',b.created_at
      ) order by b.created_at desc)
      from public.aqx_time_exchange_bookings b
      where b.requester_id=p_actor_user_id or b.provider_id=p_actor_user_id
    ),'[]'::jsonb),
    'offers',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',o.id,'category_id',o.category_id,'title',o.title,
        'description',o.description,'delivery_mode',o.delivery_mode,
        'country_code',o.country_code,'city',o.city,
        'duration_minutes',o.duration_minutes,'status',o.status,
        'created_at',o.created_at
      ) order by o.created_at desc)
      from public.aqx_time_exchange_offers o
      where o.provider_id=p_actor_user_id
    ),'[]'::jsonb),
    'ledger',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',l.id,'booking_id',l.booking_id,'entry_type',l.entry_type,
        'amount',l.amount,'description',l.description,'created_at',l.created_at
      ) order by l.created_at desc)
      from public.aqx_time_exchange_ledger l
      where l.user_id=p_actor_user_id
    ),'[]'::jsonb)
  );
end;
$function$;

create or replace function public.aqx_time_exchange_bridge_request_booking(
  p_actor_user_id uuid,
  p_offer_id uuid,
  p_scheduled_start timestamptz default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id);
  return private.aqx_time_exchange_request_booking_impl(
    p_offer_id,p_scheduled_start,p_notes
  );
end;
$function$;

create or replace function public.aqx_time_exchange_bridge_update_booking(
  p_actor_user_id uuid,
  p_booking_id uuid,
  p_action text
)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id);
  return private.aqx_time_exchange_update_booking_impl(p_booking_id,p_action);
end;
$function$;

create or replace function public.aqx_time_exchange_bridge_create_offer(
  p_actor_user_id uuid,
  p_category_id uuid,
  p_title text,
  p_description text,
  p_delivery_mode text default 'online',
  p_country_code text default null,
  p_city text default null,
  p_duration_minutes integer default 60,
  p_languages text[] default '{}'::text[]
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_offer public.aqx_time_exchange_offers%rowtype;
begin
  perform private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id);

  if p_title is null or char_length(btrim(p_title)) not between 5 and 140
     or p_description is null or char_length(btrim(p_description)) not between 20 and 5000
     or p_delivery_mode is null or p_delivery_mode not in ('online','in_person','both')
     or p_duration_minutes is null or p_duration_minutes not between 15 and 480
     or mod(p_duration_minutes,15)<>0
     or (p_country_code is not null and p_country_code !~* '^[a-z]{2}$')
     or (p_city is not null and char_length(btrim(p_city))>100)
     or cardinality(coalesce(p_languages,'{}'::text[]))>10
     or exists (
       select 1 from unnest(coalesce(p_languages,'{}'::text[])) as t(x)
       where x is null or char_length(btrim(x)) not between 1 and 35
     ) then
    raise exception 'invalid_offer_data' using errcode='22023';
  end if;

  if not exists (
    select 1 from public.aqx_time_exchange_categories c
    where c.id=p_category_id and c.is_active=true
  ) then
    raise exception 'active_category_required' using errcode='22023';
  end if;

  insert into public.aqx_time_exchange_offers(
    provider_id,category_id,title,description,delivery_mode,
    country_code,city,duration_minutes,credits_per_hour,languages,status
  ) values (
    p_actor_user_id,p_category_id,btrim(p_title),btrim(p_description),
    p_delivery_mode,upper(p_country_code),nullif(btrim(p_city),''),
    p_duration_minutes,1.00,
    coalesce(array(
      select btrim(x) from unnest(coalesce(p_languages,'{}'::text[]))
        with ordinality as t(x,n) order by n
    ),'{}'::text[]),
    'active'
  )
  returning * into v_offer;

  return jsonb_build_object(
    'id',v_offer.id,'title',v_offer.title,'status',v_offer.status,
    'category_id',v_offer.category_id,'duration_minutes',v_offer.duration_minutes,
    'credits_per_hour',v_offer.credits_per_hour
  );
end;
$function$;

create or replace function public.aqx_time_exchange_bridge_update_offer_status(
  p_actor_user_id uuid,
  p_offer_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_offer public.aqx_time_exchange_offers%rowtype;
begin
  perform private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id);
  if p_status is null or p_status not in ('active','paused','closed') then
    raise exception 'invalid_offer_status' using errcode='22023';
  end if;

  update public.aqx_time_exchange_offers
  set status=p_status,updated_at=now()
  where id=p_offer_id and provider_id=p_actor_user_id
  returning * into v_offer;

  if not found then
    raise exception 'offer_not_found' using errcode='P0002';
  end if;

  return jsonb_build_object('id',v_offer.id,'status',v_offer.status);
end;
$function$;

create or replace function public.aqx_time_exchange_bridge_create_review(
  p_actor_user_id uuid,
  p_booking_id uuid,
  p_rating smallint,
  p_comment text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_booking public.aqx_time_exchange_bookings%rowtype;
        v_review public.aqx_time_exchange_reviews%rowtype;
        v_expected_reviewee uuid;
begin
  perform private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id);
  select * into v_booking
  from public.aqx_time_exchange_bookings
  where id=p_booking_id
  for update;

  if not found or v_booking.status<>'completed'
     or p_actor_user_id not in (v_booking.requester_id,v_booking.provider_id) then
    raise exception 'review_not_allowed' using errcode='42501';
  end if;

  v_expected_reviewee := case
    when p_actor_user_id=v_booking.requester_id then v_booking.provider_id
    else v_booking.requester_id
  end;

  if p_rating is null or p_rating not between 1 and 5
     or (p_comment is not null and char_length(p_comment)>2000) then
    raise exception 'invalid_review' using errcode='22023';
  end if;

  insert into public.aqx_time_exchange_reviews(
    booking_id,reviewer_id,reviewee_id,rating,comment
  ) values (
    p_booking_id,p_actor_user_id,v_expected_reviewee,p_rating,nullif(btrim(p_comment),'')
  )
  returning * into v_review;

  return jsonb_build_object(
    'id',v_review.id,'rating',v_review.rating,'created_at',v_review.created_at
  );
end;
$function$;

create or replace function public.aqx_time_exchange_bridge_create_dispute(
  p_actor_user_id uuid,
  p_booking_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_booking public.aqx_time_exchange_bookings%rowtype;
        v_dispute public.aqx_time_exchange_disputes%rowtype;
begin
  perform private.aqx_time_exchange_bridge_assert_actor(p_actor_user_id);
  select * into v_booking
  from public.aqx_time_exchange_bookings
  where id=p_booking_id
  for update;

  if not found
     or p_actor_user_id not in (v_booking.requester_id,v_booking.provider_id)
     or v_booking.status not in ('accepted','in_progress','awaiting_confirmation') then
    raise exception 'dispute_not_allowed' using errcode='42501';
  end if;

  if p_reason is null or char_length(btrim(p_reason)) not between 10 and 3000 then
    raise exception 'invalid_dispute_reason' using errcode='22023';
  end if;

  insert into public.aqx_time_exchange_disputes(booking_id,opened_by,reason)
  values(p_booking_id,p_actor_user_id,btrim(p_reason))
  returning * into v_dispute;

  return jsonb_build_object(
    'id',v_dispute.id,'status',v_dispute.status,'created_at',v_dispute.created_at
  );
end;
$function$;

-- Service-role only: browser JWT roles must never call these bridge functions.
revoke all on function public.aqx_time_exchange_bridge_balance(uuid) from public, anon, authenticated;
revoke all on function public.aqx_time_exchange_bridge_dashboard(uuid) from public, anon, authenticated;
revoke all on function public.aqx_time_exchange_bridge_request_booking(uuid,uuid,timestamptz,text) from public, anon, authenticated;
revoke all on function public.aqx_time_exchange_bridge_update_booking(uuid,uuid,text) from public, anon, authenticated;
revoke all on function public.aqx_time_exchange_bridge_create_offer(uuid,uuid,text,text,text,text,text,integer,text[]) from public, anon, authenticated;
revoke all on function public.aqx_time_exchange_bridge_update_offer_status(uuid,uuid,text) from public, anon, authenticated;
revoke all on function public.aqx_time_exchange_bridge_create_review(uuid,uuid,smallint,text) from public, anon, authenticated;
revoke all on function public.aqx_time_exchange_bridge_create_dispute(uuid,uuid,text) from public, anon, authenticated;

grant execute on function public.aqx_time_exchange_bridge_balance(uuid) to service_role;
grant execute on function public.aqx_time_exchange_bridge_dashboard(uuid) to service_role;
grant execute on function public.aqx_time_exchange_bridge_request_booking(uuid,uuid,timestamptz,text) to service_role;
grant execute on function public.aqx_time_exchange_bridge_update_booking(uuid,uuid,text) to service_role;
grant execute on function public.aqx_time_exchange_bridge_create_offer(uuid,uuid,text,text,text,text,text,integer,text[]) to service_role;
grant execute on function public.aqx_time_exchange_bridge_update_offer_status(uuid,uuid,text) to service_role;
grant execute on function public.aqx_time_exchange_bridge_create_review(uuid,uuid,smallint,text) to service_role;
grant execute on function public.aqx_time_exchange_bridge_create_dispute(uuid,uuid,text) to service_role;

commit;
