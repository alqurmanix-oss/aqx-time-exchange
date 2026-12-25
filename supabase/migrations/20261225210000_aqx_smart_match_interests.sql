-- AQX Smart Matching: member-declared skills they want to learn or hire for.
-- Private data is accessed only through the identity-checked Edge Function.
create table if not exists app_private.member_skill_interests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_private.member_profiles(user_id) on delete cascade,
  skill_name text not null check (char_length(btrim(skill_name)) between 2 and 80),
  created_at timestamptz not null default now()
);
create unique index if not exists member_skill_interests_user_skill_unique
  on app_private.member_skill_interests(user_id, lower(skill_name));
create index if not exists member_skill_interests_user_created_idx
  on app_private.member_skill_interests(user_id, created_at desc);
alter table app_private.member_skill_interests enable row level security;
revoke all on table app_private.member_skill_interests from public, anon, authenticated;
grant all on table app_private.member_skill_interests to service_role;
comment on table app_private.member_skill_interests is
  'Member-declared skills sought for matching; never directly exposed to client roles.';
