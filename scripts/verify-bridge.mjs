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
assert.match(source, /aqx_points_service_session_user/);\nassert.match(source, /aqx_time_exchange_member_touch/);\nassert.match(source, /SUPABASE_SECRET_KEYS/);
assert.match(source, /p_token_hash_hex/);
assert.match(source, /p_service_origin/);
assert.match(source, /authenticated: true/);
assert.match(source, /The central user ID is deliberately not returned/);
assert.match(source, /Cache-Control["']?\s*:\s*["']?no-store/i);
assert.match(source, /functions\/v1\/aqx-time-exchange-api\/session\/check/);
assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY|sb_secret_|console\.log\(.*token/i);

console.log("AQX Time Exchange bridge scaffold checks passed.");
