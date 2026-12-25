-- AQX Phase 1: member-to-member safety blocks.
-- Private backend-only table. All access is mediated by the authenticated Edge Function.
create table if not exists app_private.member_blocks (
  blocker_user_id uuid not null references app_private.member_profiles(user_id) on delete cascade,
  blocked_user_id uuid not null references app_private.member_profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint member_blocks_pk primary key (blocker_user_id, blocked_user_id),
  constraint member_blocks_no_self check (blocker_user_id <> blocked_user_id)
);
create index if not exists member_blocks_blocked_user_idx
  on app_private.member_blocks (blocked_user_id, blocker_user_id);
alter table app_private.member_blocks enable row level security;
revoke all on table app_private.member_blocks from public, anon, authenticated;
grant all on table app_private.member_blocks to service_role;
