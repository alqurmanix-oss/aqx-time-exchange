import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const path = "supabase/functions/aqx-time-exchange-api/index.ts";
assert.ok(existsSync(path), "Missing isolated Time Exchange bridge scaffold");
const source = readFileSync(path, "utf8");

assert.match(source, /https:\/\/time\.alqurmanix\.com/);
assert.match(source, /req\.headers\.get\(["']origin["']\) === SERVICE_ORIGIN/);
assert.match(source, /authorization, apikey, x-client-info, content-type, x-aqx-service-session/);
assert.match(source, /x-aqx-service-session/);
assert.match(source, /crypto\.subtle\.digest\(/);
assert.match(source, /SHA-256/);
assert.match(source, /aqx_points_service_session_user/);
assert.match(source, /aqx_time_exchange_member_touch/);
assert.match(source, /SUPABASE_SECRET_KEYS/);
assert.match(source, /p_token_hash_hex/);
assert.match(source, /p_service_origin/);
assert.match(source, /p_actor_user_id: userId/);
assert.match(source, /req\.method === "GET" && route === "\/catalog"/);
assert.match(source, /Deliberately omit provider_id/);
assert.doesNotMatch(source, /select\(["\x27][^"]*provider_id/);
assert.doesNotMatch(source, /body\.reviewee_id/);
assert.match(source, /Access-Control-Allow-Methods": "GET, POST, OPTIONS"/);
assert.match(source, /\/member\/dashboard/);
assert.match(source, /\/member\/offers/);
assert.match(source, /\/member\/bookings/);
assert.match(source, /\/member\/reviews/);
assert.match(source, /\/member\/disputes/);
assert.match(source, /MAX_BODY_BYTES/);
assert.ok(source.includes("application/json"));
assert.ok(source.includes("[0-9a-f]{8}-[0-9a-f]{4}"));
assert.match(source, /central user UUID is deliberately never returned/);
assert.match(source, /Cache-Control["']?\s*:\s*["']?no-store/i);
assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY.{0,30}sb_secret_|console\.log\(.*token/i);
assert.doesNotMatch(source, /body\.user_id|body\.actor_user_id/);

console.log("AQX Time Exchange bridge API checks passed.");
