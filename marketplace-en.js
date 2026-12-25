import { requireAQXSession } from "./auth-guard.js?v=20261211-bridgefix3";

const auth = await requireAQXSession();
if (!auth) throw new Error("An active AQX session is required.");

const live = auth.data;
const api = auth.request;
const currentUserId = live.user_id;
const $ = (selector) => document.querySelector(selector);
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const formatHours = (value) => Number(value || 0).toFixed(2);
const categories = ["All categories", ...Array.from(new Set((live.categories || []).map((item) => categoryLabel(item.name))))];
const offers = (live.offers || []).filter((item) => item.status === "active");
const state = { category: "All categories", query: "" };

function categoryLabel(name) {
  if (!name) return "Other services";
  const known = {
    "الكل": "All categories",
    "خدمات": "Services",
    "تصميم": "Design",
    "برمجة": "Development",
    "تعليم": "Education",
    "ترجمة": "Translation",
    "كتابة": "Writing",
    "تسويق": "Marketing",
    "استشارات": "Consulting"
  };
  return known[name] || "Community services";
}

function render() {
  const visible = offers.filter((offer) => {
    const category = offer.category?.name || "Other services";
    const matchesCategory = state.category === "All categories" || categoryLabel(category) === state.category;
    const haystack = [offer.title, offer.description, category].join(" ").toLocaleLowerCase();
    return matchesCategory && haystack.includes(state.query.toLocaleLowerCase());
  });

  $("#app").innerHTML = `
    <section class="market-intro">
      <div>
        <span class="eyebrow">SHARE WHAT YOU KNOW. GAIN WHAT YOU NEED.</span>
        <h1>Explore the Service Marketplace</h1>
        <p>Find a skill, request a service, and agree on a time that works for both of you.</p>
      </div>
      <a class="primary-action" href="./offers.html">List your service <span aria-hidden="true">↗</span></a>
    </section>
    <section class="panel search-panel" aria-label="Marketplace filters">
      <div class="market-toolbar">
        <input id="market-search" type="search" placeholder="Search services, skills, or keywords…" value="${escapeHTML(state.query)}" aria-label="Search the marketplace">
        <select id="market-category" aria-label="Filter by category">
          ${categories.map((item) => `<option value="${escapeHTML(categoryLabel(item))}" ${state.category === categoryLabel(item) ? "selected" : ""}>${escapeHTML(categoryLabel(item))}</option>`).join("")}
        </select>
        <span class="market-count" aria-live="polite">${visible.length} ${visible.length === 1 ? "service" : "services"} available</span>
      </div>
    </section>
    <section class="service-grid" id="service-grid">
      ${visible.map((offer) => `
        <article class="service-card">
          <div class="service-top">
            <span class="service-category">${escapeHTML(categoryLabel(offer.category?.name))}</span>
            <span class="rating">TIME-BASED EXCHANGE</span>
          </div>
          <h2>${escapeHTML(offer.title || "Untitled service")}</h2>
          <p>${escapeHTML(offer.description || "Contact the provider to learn more about this service.")}</p>
          <div class="provider-line">
            <span class="mini-avatar" aria-hidden="true">${escapeHTML(String(offer.provider_id || "A").slice(0, 1).toUpperCase())}</span>
            <span>Provided by<strong>${escapeHTML(String(offer.provider_id || "").slice(0, 8))}</strong></span>
          </div>
          <div class="service-bottom">
            <span><b>${formatHours(Number(offer.duration_minutes || 0) / 60)}</b> service hours</span>
            <button class="primary-action small" type="button" data-request="${escapeHTML(offer.id)}">Request service</button>
          </div>
        </article>
      `).join("") || `<div class="market-empty"><strong>No matching services yet.</strong><br>Try another search or choose a different category.</div>`}
    </section>
    <p class="market-status">Requests are securely submitted to the AQX Time Exchange engine and recorded in the platform database.</p>
  `;

  $("#market-search").addEventListener("input", (event) => {
    state.query = event.target.value;
    const cursor = state.query.length;
    render();

    $("#market-search").focus();
    $("#market-search").setSelectionRange(cursor, cursor);
  });
  $("#market-category").addEventListener("change", (event) => {
    state.category = event.target.value;
    render();
  });
  document.querySelectorAll("[data-request]").forEach((button) => {
    button.addEventListener("click", async () => {
      const offerId = button.dataset.request;
      const notes = window.prompt("Add a note for the service provider (optional):") || "";
      button.disabled = true;
      try {
        const result = await api("request_booking", { offer_id: offerId, notes });
        if (result?.success) {
          notify("Your request has been submitted successfully.");
          window.location.reload();
        } else {
          notify(result?.error || "We couldn't submit your request. Please try again.");
          button.disabled = false;
        }
      } catch (error) {
        notify(error?.message || "Something went wrong. Please try again.");
        button.disabled = false;
      }
    });
  });
}

function notify(message) {
  const element = $("#toast");
  if (!element) return;
  element.textContent = message;
  element.classList.add("show");
  window.setTimeout(() => element.classList.remove("show"), 2600);
}


document.addEventListener("click", (event) => {
  const logout = event.target.closest("[data-reset-demo]");
  if (logout) {
    event.preventDefault();
    sessionStorage.removeItem("aqx_time_exchange_service_session");
    location.replace("https://id.alqurmanix.com/login.html?return_to=" + encodeURIComponent(location.origin + "/dashboard.html"));
    return;
  }
  const menu = event.target.closest("[data-menu-toggle]");
  if (menu) {
    const sidebar = $("#member-sidebar");
    const isOpen = sidebar?.classList.toggle("is-open") || false;
    menu.setAttribute("aria-expanded", String(isOpen));
    document.body.classList.toggle("menu-open", isOpen);
    return;
  }
  if (event.target.closest("[data-menu-close]")) {
    $("#member-sidebar")?.classList.remove("is-open");
    document.querySelector("[data-menu-toggle]")?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    $("#member-sidebar")?.classList.remove("is-open");
    document.querySelector("[data-menu-toggle]")?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  }
});
render();
