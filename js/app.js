import { initEditor } from "./editor.js";

export const STORAGE_KEY = "ronak_portfolio_v1";

let defaultData = null;
let data = null;

export function getPortfolio() {
  return data;
}

export function getDefaultPortfolio() {
  return defaultData;
}

export function setPortfolio(next) {
  data = next;
}

export function persistPortfolio() {
  if (!data) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function validatePortfolio(obj) {
  return (
    obj &&
    typeof obj === "object" &&
    obj.profile &&
    typeof obj.profile === "object" &&
    Array.isArray(obj.experiences) &&
    Array.isArray(obj.works)
  );
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderHero() {
  const p = data.profile;
  document.getElementById("hero-eyebrow").textContent = p.headline || "";
  document.getElementById("hero-heading").textContent = p.name || "";
  document.getElementById("hero-tagline").textContent = p.tagline || "";

  const linksEl = document.getElementById("hero-links");
  linksEl.innerHTML = "";
  const metaBits = [p.location, p.phone].filter(Boolean);
  if (metaBits.length) {
    const li = document.createElement("li");
    li.innerHTML = `<span class="hero-meta">${escapeHtml(metaBits.join(" · "))}</span>`;
    linksEl.appendChild(li);
  }
  (p.links || []).forEach((link) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = link.url;
    a.textContent = link.label;
    if (link.url.startsWith("http")) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    li.appendChild(a);
    linksEl.appendChild(li);
  });
}

function renderAbout() {
  const bodyEl = document.getElementById("about-body");
  const text = data.about?.body || "";
  bodyEl.innerHTML = text
    .split(/\n\n+/)
    .map((para) => `<p>${escapeHtml(para.trim())}</p>`)
    .join("");
}

function renderEducation() {
  const section = document.getElementById("education");
  const ed = data.education;
  if (!ed || !ed.school) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  const body = document.getElementById("education-body");
  const highlights = (ed.highlights || []).map((h) => `<li>${escapeHtml(h)}</li>`).join("");
  body.innerHTML = `
    <article class="edu-card">
      <h3>${escapeHtml(ed.school)}</h3>
      <p class="meta">${escapeHtml([ed.degree, ed.location, ed.expected].filter(Boolean).join(" · "))}</p>
      ${highlights ? `<ul>${highlights}</ul>` : ""}
    </article>
  `;
}

function renderExperience() {
  const root = document.getElementById("experience-cards");
  root.innerHTML = "";
  (data.experiences || []).forEach((exp) => {
    const article = document.createElement("article");
    article.className = "exp-card";
    article.dataset.expId = exp.id;
    const bullets = (exp.bullets || []).map((b) => `<li>${escapeHtml(b)}</li>`).join("");
    article.innerHTML = `
      <div class="exp-card__top">
        <div>
          <h3 class="exp-card__company">${escapeHtml(exp.company)}</h3>
          <p class="exp-card__role">${escapeHtml(exp.role)}</p>
        </div>
        <p class="exp-card__meta">${escapeHtml([exp.start, exp.end].filter(Boolean).join(" — "))} · ${escapeHtml(exp.location || "")}</p>
      </div>
      <ul>${bullets}</ul>
    `;
    root.appendChild(article);
  });
}

function renderWorks() {
  const root = document.getElementById("works-cards");
  root.innerHTML = "";
  (data.works || []).forEach((w) => {
    const article = document.createElement("article");
    article.className = "work-card";
    article.dataset.workId = w.id;
    const tags = (w.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("");
    const bullets = (w.bullets || []).map((b) => `<li>${escapeHtml(b)}</li>`).join("");
    const link =
      w.url && String(w.url).trim()
        ? `<a class="outbound" href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer">View link →</a>`
        : "";
    article.innerHTML = `
      <div class="work-card__tags">${tags}</div>
      <h3>${escapeHtml(w.title)}</h3>
      <p class="org">${escapeHtml(w.organization)} — ${escapeHtml(w.role)}</p>
      <p class="period">${escapeHtml(w.period)}</p>
      ${w.summary ? `<p class="summary">${escapeHtml(w.summary)}</p>` : ""}
      <ul>${bullets}</ul>
      ${link}
    `;
    root.appendChild(article);
  });
}

function renderSkills() {
  const root = document.getElementById("skills-body");
  const sk = data.skills || {};
  const lang = (sk.languages || []).join(", ");
  const tech = (sk.technical || []).join(", ");
  const interests = (sk.interests || []).join(", ");
  root.innerHTML = `
    <div class="skill-block">
      <h3>Languages</h3>
      <p>${escapeHtml(lang)}</p>
    </div>
    <div class="skill-block">
      <h3>Technical</h3>
      <p>${escapeHtml(tech)}</p>
    </div>
    <div class="skill-block">
      <h3>Interests</h3>
      <p>${escapeHtml(interests)}</p>
    </div>
  `;
}

function renderFooter() {
  const p = data.profile;
  document.getElementById("footer-line").textContent =
    [p.name, p.email].filter(Boolean).join(" · ") || "";
  const title = data.meta?.siteTitle || p.name || "Portfolio";
  document.title = title;
}

export function renderPage() {
  if (!data) return;
  renderHero();
  renderAbout();
  renderEducation();
  renderExperience();
  renderWorks();
  renderSkills();
  renderFooter();
}

function wireNav() {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      const href = el.getAttribute("href");
      if (href?.startsWith("#")) {
        e.preventDefault();
        const target = document.querySelector(href);
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

async function loadJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}`);
  return res.json();
}

async function init() {
  try {
    defaultData = await loadJson("data/portfolio.json");
  } catch {
    document.body.innerHTML =
      "<p style='padding:2rem;font-family:system-ui'>Could not load data/portfolio.json. Serve this folder over HTTP (for example: python3 -m http.server).</p>";
    return;
  }

  const savedRaw = localStorage.getItem(STORAGE_KEY);
  let saved = null;
  try {
    saved = savedRaw ? JSON.parse(savedRaw) : null;
  } catch {
    saved = null;
  }

  data = validatePortfolio(saved) ? saved : structuredClone(defaultData);

  document.title = data.meta?.siteTitle || data.profile?.name || "Portfolio";
  renderPage();
  wireNav();
  initEditor({
    getPortfolio,
    setPortfolio,
    getDefaultPortfolio,
    persistPortfolio,
    renderPage,
    storageKey: STORAGE_KEY,
  });
}

init();
