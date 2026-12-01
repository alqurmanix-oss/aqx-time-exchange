import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => {
  assert.ok(existsSync(path), `Missing required file: ${path}`);
  return readFileSync(path, "utf8");
};

const html = read("app/index.html");
const css = read("app/styles.css");
const js = read("app/app.js");

assert.match(html, /<html lang="ar" dir="rtl">/);
assert.match(html, /<script type="module" src="\.\/app\.js"><\/script>/);
assert.match(html, /<link rel="stylesheet" href="\.\/styles\.css">/);
assert.match(html, /class="skip-link" href="#market"/);
assert.match(html, /class="sr-only">ابحث باسم الخدمة أو المهارة/);
assert.match(html, /id="search" type="search" maxlength="80"/);
assert.match(html, /id="offers"[^>]*aria-live="polite"[^>]*aria-busy="true"/);
assert.match(html, /id="result-count"[^>]*aria-live="polite"/);

for (const id of [
  "search", "search-button", "categories", "offers",
  "result-count", "toast"
]) {
  assert.ok(html.includes(`id="${id}"`), `Missing UI element: ${id}`);
}

assert.match(css, /@media\s*\(/);
assert.match(css, /:root\s*\{/);
assert.match(css, /:focus-visible/);
assert.match(css, /prefers-reduced-motion/);
assert.ok(js.includes("functions/v1/aqx-time-exchange-api"));
assert.match(js, /\/catalog/);
assert.match(js, /new AbortController\(\)/);
assert.match(js, /requestId !== state\.requestId/);
assert.match(js, /\.slice\(0, 80\)/);
assert.match(js, /el\.textContent = String\(text\)/);
assert.match(js, /aria-pressed/);
assert.match(js, /لا توجد خدمات مطابقة حاليًا/);
assert.doesNotMatch(js, /\.innerHTML\s*=/i);
assert.doesNotMatch(js, /service_role|sb_secret_/i);
assert.doesNotMatch(html + js, /type="password"|signInWithPassword|\.signUp\(/i);
assert.match(js, /sb_publishable_[A-Za-z0-9_-]+/);


const dashboardHtml = read("app/dashboard.html");
const dashboardCss = read("app/dashboard.css");
const dashboardJs = read("app/dashboard.js");
assert.match(dashboardHtml, /<html lang="ar" dir="rtl">/);
assert.match(dashboardHtml, /id="dashboard-main"/);
assert.match(dashboardHtml, /id="overview"/);
for (const section of ["bookings", "offers", "ledger", "reviews", "membership"]) {
  assert.ok(dashboardHtml.includes(`id="${section}"`), `Missing dashboard section: ${section}`);
}
assert.match(dashboardHtml, /رصيد الوقت المتاح/);
assert.match(dashboardHtml, /لن نعرض أرصدة أو حجوزات افتراضية/);
assert.match(dashboardHtml, /الأساس مجاني دائمًا/);
assert.match(dashboardHtml, /لا يُشترى/);
assert.match(dashboardCss, /@media\s*\(/);
assert.match(dashboardCss, /:focus-visible/);
assert.match(dashboardJs, /does not guess the AQX Identity/);
assert.doesNotMatch(dashboardHtml + dashboardJs, /type="password"|signInWithPassword|\.signUp\(/i);

console.log("AQX Time Exchange frontend checks passed.");

assert.match(html, /id="membership"/);
assert.match(html, /التبادل الأساسي مجاني دائمًا/);
assert.match(html, /لا يمكن شراء الساعات أو بيعها أو سحبها أو تحويلها إلى أموال/);
assert.match(html, /اختياري ومدفوع/);
assert.match(html, /الأسعار وحدود كل باقة تُعتمد لاحقًا/);
