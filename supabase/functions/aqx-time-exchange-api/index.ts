import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SERVICE_ORIGIN = "https://time.alqurmanix.com";
const ENGINE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const IDENTITY_URL = Deno.env.get("AQX_IDENTITY_SUPABASE_URL") ?? "";
const IDENTITY_SERVICE_KEY = Deno.env.get("AQX_IDENTITY_SERVICE_ROLE_KEY") ?? "";
const MIN_TOKEN_LENGTH = 40;
const MAX_TOKEN_LENGTH = 200;

const corsHeaders = {
  "Access-Control-Allow-Origin": SERVICE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, x-aqx-service-session",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "600",
  "Vary": "Origin",
  "Cache-Control": "no-store",
  "Pragma": "no-cache",
  "X-Content-Type-Options": "nosniff",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function originAllowed(req: Request): boolean {
  return req.headers.get("origin") === SERVICE_ORIGIN;
}

function engineServiceKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed.default === "string") return parsed.default;
    } catch {
      // Fall back to the legacy Supabase Edge Function secret name.
    }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function validOpaqueSession(value: string): boolean {
  return value.length >= MIN_TOKEN_LENGTH &&
    value.length <= MAX_TOKEN_LENGTH &&
    value.trim() === value &&
    !/[\u0000-\u0020\u007f]/.test(value);
}

function createIdentityClient() {
  if (!IDENTITY_URL || !IDENTITY_SERVICE_KEY) {
    throw new Error("identity_bridge_not_configured");
  }
  return createClient(IDENTITY_URL, IDENTITY_SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function createEngineClient() {
  const key = engineServiceKey();
  if (!ENGINE_URL || !key) {
    throw new Error("engine_bridge_not_configured");
  }
  return createClient(ENGINE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

Deno.serve(async (req: Request) => {
  if (!originAllowed(req)) {
    return json({ ok: false, error: "origin_not_allowed" }, 403);
  }

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  const path = new URL(req.url).pathname.replace(/\/+$/, "");
  if (!path.endsWith("/functions/v1/aqx-time-exchange-api/session/check")) {
    return json({ ok: false, error: "route_not_found" }, 404);
  }

  const token = req.headers.get("x-aqx-service-session") ?? "";
  if (!validOpaqueSession(token)) {
    return json({ ok: false, error: "aqx_identity_session_invalid" }, 401);
  }

  try {
    const identity = createIdentityClient();
    const { data: userId, error } = await identity.rpc(
      "aqx_points_service_session_user",
      {
        p_token_hash_hex: await sha256Hex(token),
        p_service_origin: SERVICE_ORIGIN,
      },
    );

    if (error || typeof userId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
      return json({ ok: false, error: "aqx_identity_session_invalid" }, 401);
    }

    // Register only the central UUID after Identity has validated its session.
    const engine = createEngineClient();
    const { data: registered, error: registerError } = await engine.rpc(
      "aqx_time_exchange_member_touch",
      { p_user_id: userId },
    );
    if (registerError || registered !== true) {
      console.error("AQX Time Exchange member registry failed", registerError?.code ?? "unknown");
      return json({ ok: false, error: "member_registry_unavailable" }, 503);
    }

    // The central user ID is deliberately not returned to the browser.
    return json({ ok: true, authenticated: true });
  } catch (error) {
    // Do not log the opaque session, user ID, or provider error message.
    console.error("AQX Time Exchange session bridge error", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, error: "identity_bridge_unavailable" }, 503);
  }
});
