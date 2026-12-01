const API_BASE = "https://vuszqzgldbsscuxdfhdz.supabase.co/functions/v1/aqx-engine";
const PUBLISHABLE_KEY = "sb_publishable_cI7C0sL9M4OLvsa-JGAAFQ_KfqlkI7X";
const state = { categories: [], offers: [], categoryId: "", query: "", loading: false };
const $ = (id) => document.getElementById(id);

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = String(text);
  return el;
}
function notify(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2600);
}
function number(value) {
  return new Intl.NumberFormat(document.documentElement.lang || "ar", { maximumFractionDigits: 2 }).format(Number(value || 0));
}
function deliveryLabel(value) {
  return ({ online: "عن بُعد", in_person: "حضوري", both: "عن بُعد أو حضوري" })[value] || "طريقة التقديم حسب الاتفاق";
}
async function requestCatalog() {
  if (state.loading) return;
  state.loading = true;
  $("offers").replaceChildren(node("div", "state-card", "جارٍ تحميل الخدمات…"));
  const params = new URLSearchParams({ limit: "48", offset: "0" });
  if (state.categoryId) params.set("category_id", state.categoryId);
  if (state.query) params.set("q", state.query);
  try {
    const response = await fetch(API_BASE + "/time-exchange/catalog?" + params.toString(), {
      method: "GET",
      headers: { apikey: PUBLISHABLE_KEY, Accept: "application/json" },
      cache: "no-store"
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.message || data.error || "تعذر تحميل السوق.");
    state.categories = Array.isArray(data.categories) ? data.categories : [];
    state.offers = Array.isArray(data.offers) ? data.offers : [];
    renderCategories();
    renderOffers();
    $("result-count").textContent = number(data.count ?? state.offers.length) + " خدمة";
  } catch (error) {
    $("offers").replaceChildren(node("div", "state-card", error.message || "تعذر الاتصال ببورصة الوقت."));
    $("result-count").textContent = "تعذر التحميل";
    notify("تعذر تحميل الخدمات. حاول مرة أخرى.");
  } finally {
    state.loading = false;
  }
}
function renderCategories() {
  const container = $("categories");
  const all = [{ id: "", name: "كل المهارات" }, ...state.categories];
  const fragment = document.createDocumentFragment();
  for (const category of all) {
    const button = node("button", "category" + (state.categoryId === category.id ? " active" : ""), category.name);
    button.type = "button";
    button.dataset.category = category.id;
    button.setAttribute("aria-pressed", String(state.categoryId === category.id));
    fragment.append(button);
  }
  container.replaceChildren(fragment);
}
function offerCard(offer) {
  const article = node("article", "offer-card");
  const tags = node("div", "offer-tags");
  tags.append(node("span", "tag", offer.category?.name || "خدمة"));
  tags.append(node("span", "tag sky", deliveryLabel(offer.delivery_mode)));
  article.append(tags);
  article.append(node("h3", "", offer.title || "خدمة بدون عنوان"));
  article.append(node("p", "", offer.description || "لم يضف مقدم الخدمة وصفًا."));
  const meta = node("div", "offer-meta");
  meta.append(node("span", "", "◷ " + number(offer.duration_minutes) + " دقيقة"));
  meta.append(node("span", "", "◈ " + number(Number(offer.duration_minutes || 0) / 60) + " ساعة رصيد"));
  if (offer.city) meta.append(node("span", "", "⌖ " + offer.city));
  article.append(meta);
  return article;
}
function renderOffers() {
  const container = $("offers");
  if (!state.offers.length) {
    container.replaceChildren(node("div", "state-card", "لا توجد خدمات مطابقة حاليًا. جرّب كلمة بحث أخرى أو تصنيفًا مختلفًا."));
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const offer of state.offers) fragment.append(offerCard(offer));
  container.replaceChildren(fragment);
}
function runSearch() {
  state.query = $("search").value.trim();
  requestCatalog();
}
$("search-button").addEventListener("click", runSearch);
$("search").addEventListener("keydown", (event) => {
  if (event.key === "Enter") runSearch();
});
$("categories").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-category]");
  if (!button) return;
  state.categoryId = button.dataset.category || "";
  renderCategories();
  requestCatalog();
});
requestCatalog();
