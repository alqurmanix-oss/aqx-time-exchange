import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SERVICE_ORIGIN = "https://time.alqurmanix.com";
const ENGINE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const IDENTITY_URL = Deno.env.get("AQX_IDENTITY_SUPABASE_URL") ?? "";
const IDENTITY_SERVICE_KEY = Deno.env.get("AQX_IDENTITY_SERVICE_ROLE_KEY") ?? "";
const MIN_TOKEN_LENGTH = 40;
const MAX_TOKEN_LENGTH = 200;
const MAX_BODY_BYTES = 16_384;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const corsHeaders = {
  "Access-Control-Allow-Origin": SERVICE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, x-aqx-service-session",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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

async function resolveCentralActor(req: Request) {
  const token = req.headers.get("x-aqx-service-session") ?? "";
  if (!validOpaqueSession(token)) {
    return { ok: false as const, response: json({ ok: false, error: "aqx_identity_session_invalid" }, 401) };
  }

  const identity = createIdentityClient();
  const { data: userId, error } = await identity.rpc(
    "aqx_points_service_session_user",
    {
      p_token_hash_hex: await sha256Hex(token),
      p_service_origin: SERVICE_ORIGIN,
    },
  );

  if (error || typeof userId !== "string" || !UUID_RE.test(userId)) {
    return { ok: false as const, response: json({ ok: false, error: "aqx_identity_session_invalid" }, 401) };
  }

  const engine = createEngineClient();
  const { data: registered, error: registerError } = await engine.rpc(
    "aqx_time_exchange_member_touch",
    { p_user_id: userId },
  );

  if (registerError || registered !== true) {
    console.error("AQX Time Exchange member registry failed", registerError?.code ?? "unknown");
    return { ok: false as const, response: json({ ok: false, error: "member_registry_unavailable" }, 503) };
  }

  return { ok: true as const, userId, engine };
}

async function readJsonBody(req: Request): Promise<Record<string, unknown> | null> {
  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) return null;
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) return null;
  const raw = await req.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return null;
  if (!raw) return {};
  const value = JSON.parse(raw);
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function rpcFailure(error: { code?: string; message?: string } | null, fallback = "member_operation_failed") {
  const message = String(error?.message ?? "");
  const code = String(error?.code ?? "");
  const known: Array<[RegExp, string, number]> = [
    [/insufficient time credits/i, "insufficient_time_balance", 409],
    [/offer unavailable/i, "offer_unavailable", 409],
    [/cannot book your own offer/i, "self_booking_not_allowed", 400],
    [/scheduling conflict/i, "schedule_conflict", 409],
    [/booking not found/i, "booking_not_found", 404],
    [/offer_not_found/i, "offer_not_found", 404],
    [/review_not_allowed/i, "review_not_allowed", 403],
    [/dispute_not_allowed/i, "dispute_not_allowed", 403],
    [/not allowed|service_role_required/i, "operation_not_allowed", 403],
    [/invalid_offer_data|active_category_required/i, "invalid_offer_data", 400],
    [/invalid_offer_status/i, "invalid_offer_status", 400],
    [/invalid_review/i, "invalid_review", 400],
    [/invalid_dispute_reason/i, "invalid_dispute", 400],
    [/unique_violation|duplicate key/i, "already_submitted", 409],
  ];
  const match = known.find(([pattern]) => pattern.test(message));
  if (match) return json({ ok: false, error: match[1] }, match[2]);
  if (code === "23505") return json({ ok: false, error: "already_submitted" }, 409);
  if (code === "42501") return json({ ok: false, error: "operation_not_allowed" }, 403);
  if (code === "22023") return json({ ok: false, error: "invalid_request" }, 400);
  if (code === "P0002") return json({ ok: false, error: "resource_not_found" }, 404);
  console.error("AQX Time Exchange member RPC failed", code || "unknown");
  return json({ ok: false, error: fallback }, 503);
}

async function publicCatalog(url: URL): Promise<Response> {
  try {
    const engine = createEngineClient();
    const categoryId = url.searchParams.get("category_id") ?? "";
    const queryText = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
    const limitValue = Number(url.searchParams.get("limit") ?? "24");
    const offsetValue = Number(url.searchParams.get("offset") ?? "0");
    const limit = Number.isInteger(limitValue) ? Math.max(1, Math.min(48, limitValue)) : 24;
    const offset = Number.isInteger(offsetValue) ? Math.max(0, Math.min(10000, offsetValue)) : 0;

    if (categoryId && !UUID_RE.test(categoryId)) {
      return json({ ok: false, error: "invalid_category_id" }, 400);
    }

    const [categories, offers] = await Promise.all([
      engine.from("aqx_time_exchange_categories")
        .select("id,slug,name,description,sort_order")
        .eq("is_active", true)
        .order("sort_order"),
      (() => {
        let query = engine.from("aqx_time_exchange_offers")
          .select("id,category_id,title,description,delivery_mode,country_code,city,duration_minutes,credits_per_hour,languages,created_at,category:aqx_time_exchange_categories(name,slug)", { count: "exact" })
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1);
        if (categoryId) query = query.eq("category_id", categoryId);
        if (queryText) query = query.ilike("title", "%" + queryText.replace(/[%_]/g, "") + "%");
        return query;
      })(),
    ]);

    if (categories.error || offers.error) {
      console.error("AQX Time Exchange catalog query failed", categories.error?.code ?? offers.error?.code ?? "unknown");
      return json({ ok: false, error: "catalog_unavailable" }, 503);
    }

    // Deliberately omit provider_id and every account identifier from public listings.
    return json({
      ok: true,
      categories: categories.data ?? [],
      offers: offers.data ?? [],
      count: offers.count ?? 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error("AQX Time Exchange catalog unavailable", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, error: "catalog_unavailable" }, 503);
  }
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

  const pathname = new URL(req.url).pathname.replace(/\/+$/, "");
  const marker = "/functions/v1/aqx-time-exchange-api";
  const markerIndex = pathname.lastIndexOf(marker);
  if (markerIndex < 0) return json({ ok: false, error: "route_not_found" }, 404);
  const route = pathname.slice(markerIndex + marker.length) || "/";

  if (req.method === "GET" && route === "/catalog") {
    return await publicCatalog(new URL(req.url));
  }

  if (req.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  if (route === "/session/check") {
    const actor = await resolveCentralActor(req).catch((error) => {
      console.error("AQX Time Exchange session bridge error", error instanceof Error ? error.name : "unknown");
      return null;
    });
    if (!actor) return json({ ok: false, error: "identity_bridge_unavailable" }, 503);
    if (!actor.ok) return actor.response;
    // The central user UUID is deliberately never returned to the browser.
    return json({ ok: true, authenticated: true });
  }

  const memberRoutes = new Set([
    "/member/dashboard",
    "/member/offers",
    "/member/bookings",
    "/member/reviews",
    "/member/disputes",
  ]);
  const offerStatusMatch = route.match(/^\/member\/offers\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/status$/i);
  const bookingActionMatch = route.match(/^\/member\/bookings\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/action$/i);
  if (!memberRoutes.has(route) && !offerStatusMatch && !bookingActionMatch) {
    return json({ ok: false, error: "route_not_found" }, 404);
  }

  let body: Record<string, unknown> | null;
  try {
    body = await readJsonBody(req);
  } catch {
    return json({ ok: false, error: "invalid_json_body" }, 400);
  }
  if (body === null) return json({ ok: false, error: "request_body_too_large_or_invalid" }, 413);

  const actor = await resolveCentralActor(req).catch((error) => {
    console.error("AQX Time Exchange session bridge error", error instanceof Error ? error.name : "unknown");
    return null;
  });
  if (!actor) return json({ ok: false, error: "identity_bridge_unavailable" }, 503);
  if (!actor.ok) return actor.response;

  const { engine, userId } = actor;

  if (route === "/member/dashboard") {
    const { data, error } = await engine.rpc(
      "aqx_time_exchange_bridge_dashboard",
      { p_actor_user_id: userId },
    );
    if (error) return rpcFailure(error);
    return json(data);
  }

  if (route === "/member/offers") {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const categoryId = typeof body.category_id === "string" ? body.category_id : "";
    const duration = Number(body.duration_minutes ?? 60);
    const deliveryMode = body.delivery_mode === undefined
      ? "online"
      : typeof body.delivery_mode === "string" ? body.delivery_mode : "__invalid__";
    const countryCode = typeof body.country_code === "string" ? body.country_code : null;
    const city = typeof body.city === "string" ? body.city : null;
    const rawLanguages = body.languages;
    const languagesValid = rawLanguages === undefined ||
      (Array.isArray(rawLanguages) && rawLanguages.every((x) => typeof x === "string"));
    const languages = Array.isArray(rawLanguages) ? rawLanguages as string[] : [];
    const countryCode = body.country_code === undefined || body.country_code === null
      ? null
      : typeof body.country_code === "string" ? body.country_code.trim().toUpperCase() : "__invalid__";
    const city = body.city === undefined || body.city === null
      ? null
      : typeof body.city === "string" ? body.city.trim() : "__invalid__";

    if (title.length < 5 || title.length > 140 || description.length < 20 ||
        description.length > 5000 || !UUID_RE.test(categoryId) ||
        !Number.isInteger(duration) || duration < 15 || duration > 480 ||
        duration % 15 !== 0 || !["online", "in_person", "both"].includes(deliveryMode) ||
        !languagesValid || languages.length > 10 ||
        (countryCode !== null && !/^[A-Z]{2}$/.test(countryCode)) ||
        (city !== null && (city === "__invalid__" || city.length > 100)) ||
        languages.some((language) => language.trim().length < 1 || language.trim().length > 35)) {
      return json({ ok: false, error: "invalid_offer_data" }, 400);
    }

    const { data, error } = await engine.rpc("aqx_time_exchange_bridge_create_offer", {
      p_actor_user_id: userId,
      p_category_id: categoryId,
      p_title: title,
      p_description: description,
      p_delivery_mode: deliveryMode,
      p_country_code: countryCode,
      p_city: city,
      p_duration_minutes: duration,
      p_languages: languages,
    });
    if (error) return rpcFailure(error, "offer_create_failed");
    return json({ ok: true, offer: data }, 201);
  }

  if (offerStatusMatch) {
    const status = typeof body.status === "string" ? body.status : "";
    if (!["active", "paused", "closed"].includes(status)) {
      return json({ ok: false, error: "invalid_offer_status" }, 400);
    }
    const { data, error } = await engine.rpc("aqx_time_exchange_bridge_update_offer_status", {
      p_actor_user_id: userId,
      p_offer_id: offerStatusMatch[1],
      p_status: status,
    });
    if (error) return rpcFailure(error);
    return json({ ok: true, offer: data });
  }

  if (route === "/member/bookings") {
    const offerId = typeof body.offer_id === "string" ? body.offer_id : "";
    const scheduledRaw = body.scheduled_start;
    const scheduledValue = typeof scheduledRaw === "string" ? scheduledRaw : "";
    const scheduledStart = scheduledValue && Number.isFinite(Date.parse(scheduledValue))
      ? new Date(scheduledValue).toISOString()
      : null;
    const notes = body.notes === undefined || body.notes === null
      ? null
      : typeof body.notes === "string" ? body.notes.trim() : "__invalid__";
    if (!UUID_RE.test(offerId) ||
        (scheduledRaw !== undefined && scheduledRaw !== null && typeof scheduledRaw !== "string") ||
        (scheduledValue && !scheduledStart) ||
        (notes !== null && (notes === "__invalid__" || notes.length > 2000))) {
      return json({ ok: false, error: "invalid_booking_request" }, 400);
    }
    const { data, error } = await engine.rpc("aqx_time_exchange_bridge_request_booking", {
      p_actor_user_id: userId,
      p_offer_id: offerId,
      p_scheduled_start: scheduledStart,
      p_notes: notes,
    });
    if (error) return rpcFailure(error);
    return json({ ok: true, booking_id: data }, 201);
  }

  if (bookingActionMatch) {
    const action = typeof body.action === "string" ? body.action : "";
    if (!["accept", "decline", "start", "confirm", "cancel"].includes(action)) {
      return json({ ok: false, error: "invalid_booking_action" }, 400);
    }
    const { data, error } = await engine.rpc("aqx_time_exchange_bridge_update_booking", {
      p_actor_user_id: userId,
      p_booking_id: bookingActionMatch[1],
      p_action: action,
    });
    if (error) return rpcFailure(error);
    return json({ ok: true, result: data });
  }

  if (route === "/member/reviews") {
    const bookingId = typeof body.booking_id === "string" ? body.booking_id : "";
    const rating = Number(body.rating);
    const comment = body.comment === undefined || body.comment === null
      ? null
      : typeof body.comment === "string" ? body.comment.trim() : "__invalid__";
    if (!UUID_RE.test(bookingId) ||
        !Number.isInteger(rating) || rating < 1 || rating > 5 ||
        (comment !== null && (comment === "__invalid__" || comment.length > 2000))) {
      return json({ ok: false, error: "invalid_review" }, 400);
    }
    const { data, error } = await engine.rpc("aqx_time_exchange_bridge_create_review", {
      p_actor_user_id: userId,
      p_booking_id: bookingId,
      p_rating: rating,
      p_comment: comment,
    });
    if (error) return rpcFailure(error);
    return json({ ok: true, review: data }, 201);
  }

  if (route === "/member/disputes") {
    const bookingId = typeof body.booking_id === "string" ? body.booking_id : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!UUID_RE.test(bookingId) || reason.length < 10 || reason.length > 3000) {
      return json({ ok: false, error: "invalid_dispute" }, 400);
    }
    const { data, error } = await engine.rpc("aqx_time_exchange_bridge_create_dispute", {
      p_actor_user_id: userId,
      p_booking_id: bookingId,
      p_reason: reason,
    });
    if (error) return rpcFailure(error);
    return json({ ok: true, dispute: data }, 201);
  }

  return json({ ok: false, error: "route_not_found" }, 404);
});
