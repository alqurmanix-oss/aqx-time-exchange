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

for (const id of [
  "search", "search-button", "categories", "offers",
  "result-count", "toast"
]) {
  assert.ok(html.includes(`id="${id}"`), `Missing UI element: ${id}`);
}

assert.match(css, /@media\s*\(/);
assert.match(css, /:root\s*\{/);
assert.match(js, /\/time-exchange\/catalog/);
assert.match(js, /new AbortController\(\)/);
assert.match(js, /requestId !== state\.requestId/);
assert.match(js, /\.slice\(0, 80\)/);
assert.match(js, /el\.textContent = String\(text\)/);
assert.doesNotMatch(js, /\.innerHTML\s*=/i);
assert.doesNotMatch(js, /service_role|sb_secret_/i);
assert.match(js, /sb_publishable_[A-Za-z0-9_-]+/);

console.log("AQX Time Exchange frontend checks passed.");
