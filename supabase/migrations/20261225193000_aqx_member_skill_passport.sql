-- AQX member skill passport: member-owned declarations, never self-verified.
create table if not exists app_private.member_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_private.member_profiles(user_id) on delete cascade,
  skill_name text not null check (char_length(btrim(skill_name)) between 2 and 60),
  evidence_url text,
  verification_status text not null default 'self_declared'
    check (verification_status in ('self_declared','evidence_submitted','verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint member_skills_evidence_https check (
    evidence_url is null or evidence_url ~* '^https://'
  )
);

create unique index if not exists member_skills_user_skill_unique
  on app_private.member_skills(user_id, lower(skill_name));
create index if not exists member_skills_user_created_idx
  on app_private.member_skills(user_id, created_at desc);

alter table app_private.member_skills enable row level security;
revoke all on table app_private.member_skills from public, anon, authenticated;
grant all on table app_private.member_skills to service_role;
