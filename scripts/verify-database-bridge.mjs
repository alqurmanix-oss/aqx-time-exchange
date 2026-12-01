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

// The bridge must expose exactly the intended server-side operation surface.
const bridgeFunctions = [
  ["aqx_time_exchange_bridge_balance", "uuid"],
  ["aqx_time_exchange_bridge_dashboard", "uuid"],
  ["aqx_time_exchange_bridge_request_booking", "uuid,uuid,timestamptz,text"],
  ["aqx_time_exchange_bridge_update_booking", "uuid,uuid,text"],
  ["aqx_time_exchange_bridge_create_offer", "uuid,uuid,text,text,text,text,text,integer,text[]"],
  ["aqx_time_exchange_bridge_update_offer_status", "uuid,uuid,text"],
  ["aqx_time_exchange_bridge_create_review", "uuid,uuid,smallint,text"],
  ["aqx_time_exchange_bridge_create_dispute", "uuid,uuid,text"],
];
for (const [name, signature] of bridgeFunctions) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\assert.match(sql, /DRAFT ONLY — DO NOT APPLY/);
");
  const definition = new RegExp(
    "create or replace function public\\." + escaped + "\\([\\s\\S]*?\\$function\\$;",
    "i",
  );
  assert.match(sql, definition, `Missing bridge RPC: ${name}`);
  assert.match(sql, new RegExp(
    "revoke all on function public\\." + escaped + "\\\\(",
    "i",
  ), `Missing browser-role revoke: ${name}`);
  assert.match(sql, new RegExp(
    "grant execute on function public\\." + escaped + "\\\\(",
    "i",
  ), `Missing service-role grant: ${name}`);
}
assert.equal((sql.match(/foreign key \\(.*?\\) references public\\.aqx_time_exchange_members\\(user_id\\)/gi) ?? []).length, 7,
  "All seven user-reference foreign keys must target the central member registry");
assert.match(sql, /on delete restrict/i,
  "Central member deletion must be blocked while referenced by time-exchange records");
assert.match(sql, /set_config\\('request\\.jwt\\.claim\\.sub',[^,]+,true\\)/,
  "Actor projection must be transaction-local");
assert.match(sql, /auth\\.jwt\\(\\)->>'role'/,
  "Bridge authorization must verify the original JWT role");
assert.doesNotMatch(sql, /grant execute on function private\\.aqx_time_exchange_bridge_assert_actor/i,
  "Private actor assertion helper must not be granted directly");

console.log("AQX Time Exchange SQL bridge draft checks passed.");
