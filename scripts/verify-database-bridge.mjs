import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const migrationPath = "supabase/migrations/20261201000100_time_exchange_central_identity_bridge.sql";
assert.ok(existsSync(migrationPath), "Missing central identity bridge migration draft");
const sql = readFileSync(migrationPath, "utf8");

assert.match(sql, /create table if not exists public\.aqx_time_exchange_members/);
assert.match(sql, /auth\.jwt\(\)->>'role'/);
assert.match(sql, /service_role_required/);
assert.match(sql, /set_config\('request\.jwt\.claim\.sub'/);
assert.match(sql, /references public\.aqx_time_exchange_members\(user_id\)/);
assert.match(sql, /aqx_time_exchange_request_booking_impl/);
assert.match(sql, /aqx_time_exchange_update_booking_impl/);
assert.match(sql, /'is_requester',b\.requester_id=p_actor_user_id/);
assert.match(sql, /'is_provider',b\.provider_id=p_actor_user_id/);
assert.match(sql, /v_expected_reviewee/);
assert.doesNotMatch(sql, /p_reviewee_id/);
assert.match(sql, /on conflict\(user_id\) do update/);
assert.match(sql, /select id from auth\.users/);
assert.match(sql, /revoke all on function public\.aqx_time_exchange_bridge_dashboard/);
assert.match(sql, /grant execute on function public\.aqx_time_exchange_bridge_dashboard\(uuid\) to service_role/);
assert.doesNotMatch(sql, /insert into auth\.users|create user|supabase_auth_admin/i);
assert.match(sql, /DRAFT ONLY — DO NOT APPLY/);

console.log("AQX Time Exchange SQL bridge draft checks passed.");
