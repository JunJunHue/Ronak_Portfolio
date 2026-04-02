/**
 * Owner edit mode: password gate (SHA-256), drawer forms, localStorage + JSON file workflow.
 * Password hash corresponds to the secret shown once to the site owner (not stored in JSON).
 */
const EDIT_SESSION_KEY = "ronak_portfolio_edit_until";
const PASSWORD_SHA256_HEX =
  "edada73c1226a422efb43601eb199d6e12fc8ac28e331d48d7179d1bdea88d21";
const SESSION_MS = 8 * 60 * 60 * 1000;

async function sha256Hex(message) {
  const buf = new TextEncoder().encode(message);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function isEditSessionValid() {
  const raw = sessionStorage.getItem(EDIT_SESSION_KEY);
  if (!raw) return false;
  const until = parseInt(raw, 10);
  return Number.isFinite(until) && Date.now() < until;
}

function startEditSession() {
  sessionStorage.setItem(EDIT_SESSION_KEY, String(Date.now() + SESSION_MS));
}

function endEditSession() {
  sessionStorage.removeItem(EDIT_SESSION_KEY);
}

function openModal(el) {
  el.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal(el) {
  el.hidden = true;
  document.body.style.overflow = "";
}

function openDrawer(drawer, scrim) {
  drawer.hidden = false;
  scrim.hidden = false;
  drawer.setAttribute("aria-hidden", "false");
}

function closeDrawer(drawer, scrim) {
  drawer.hidden = true;
  scrim.hidden = true;
  drawer.setAttribute("aria-hidden", "true");
}

function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function parseBullets(text) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function buildProfilePanel(data) {
  const p = data.profile;
  const links = p.links || [];
  return `
    <p class="help-text">Update the top of the page: name, headline, tagline, and contact links (one per line: Label | https://url).</p>
    <div class="editor-card">
      <h4>Profile</h4>
      <div class="editor-row"><label>Name</label><input class="editor-input" data-field="profile.name" value="${escapeAttr(p.name)}" /></div>
      <div class="editor-row"><label>Headline (eyebrow)</label><input class="editor-input" data-field="profile.headline" value="${escapeAttr(p.headline)}" /></div>
      <div class="editor-row"><label>Tagline</label><textarea class="editor-textarea" data-field="profile.tagline">${escapeHtml(p.tagline || "")}</textarea></div>
      <div class="editor-row"><label>Email</label><input class="editor-input" data-field="profile.email" value="${escapeAttr(p.email)}" /></div>
      <div class="editor-row"><label>Phone</label><input class="editor-input" data-field="profile.phone" value="${escapeAttr(p.phone)}" /></div>
      <div class="editor-row"><label>Location</label><input class="editor-input" data-field="profile.location" value="${escapeAttr(p.location)}" /></div>
      <div class="editor-row"><label>Links (Label | url per line)</label>
        <textarea class="editor-textarea" data-field="profile.links">${escapeHtml(
          links.map((l) => `${l.label} | ${l.url}`).join("\n")
        )}</textarea>
      </div>
      <div class="editor-row"><label>Site title (browser tab)</label><input class="editor-input" data-field="meta.siteTitle" value="${escapeAttr(
        data.meta?.siteTitle || ""
      )}" /></div>
    </div>
  `;
}

function bindProfilePanel(root, data, onChange) {
  root.querySelectorAll("[data-field]").forEach((input) => {
    input.addEventListener("input", () => {
      const field = input.dataset.field;
      if (field === "profile.name") data.profile.name = input.value;
      if (field === "profile.headline") data.profile.headline = input.value;
      if (field === "profile.tagline") data.profile.tagline = input.value;
      if (field === "profile.email") data.profile.email = input.value;
      if (field === "profile.phone") data.profile.phone = input.value;
      if (field === "profile.location") data.profile.location = input.value;
      if (field === "meta.siteTitle") {
        data.meta = data.meta || {};
        data.meta.siteTitle = input.value;
      }
      if (field === "profile.links") {
        data.profile.links = input.value
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const [label, ...rest] = line.split("|").map((x) => x.trim());
            const url = rest.join("|").trim();
            return label && url ? { label, url } : null;
          })
          .filter(Boolean);
      }
      onChange();
    });
  });
}

function buildAboutPanel(data) {
  return `
    <p class="help-text">Use blank lines to separate paragraphs on the site.</p>
    <div class="editor-card">
      <h4>About</h4>
      <div class="editor-row"><label>Body</label>
        <textarea class="editor-textarea" data-about-body style="min-height:200px">${escapeHtml(data.about?.body || "")}</textarea>
      </div>
    </div>
  `;
}

function bindAboutPanel(root, data, onChange) {
  const ta = root.querySelector("[data-about-body]");
  ta?.addEventListener("input", () => {
    data.about = data.about || {};
    data.about.body = ta.value;
    onChange();
  });
}

function buildEducationPanel(data) {
  const ed = data.education || {};
  return `
    <p class="help-text">Each highlight is one bullet on the education card (one per line).</p>
    <div class="editor-card">
      <h4>Education</h4>
      <div class="editor-row"><label>School</label><input class="editor-input" data-ed-school value="${escapeAttr(ed.school)}" /></div>
      <div class="editor-row"><label>Degree</label><input class="editor-input" data-ed-degree value="${escapeAttr(ed.degree)}" /></div>
      <div class="editor-row"><label>Location</label><input class="editor-input" data-ed-loc value="${escapeAttr(ed.location)}" /></div>
      <div class="editor-row"><label>Expected / dates</label><input class="editor-input" data-ed-exp value="${escapeAttr(ed.expected)}" /></div>
      <div class="editor-row"><label>Highlights (one per line)</label>
        <textarea class="editor-textarea" data-ed-highlights>${escapeHtml((ed.highlights || []).join("\n"))}</textarea>
      </div>
    </div>
  `;
}

function bindEducationPanel(root, data, onChange) {
  data.education = data.education || {};
  const ed = data.education;
  const bind = (sel, fn) => {
    const el = root.querySelector(sel);
    el?.addEventListener("input", () => {
      fn(el.value);
      onChange();
    });
  };
  bind("[data-ed-school]", (v) => {
    ed.school = v;
  });
  bind("[data-ed-degree]", (v) => {
    ed.degree = v;
  });
  bind("[data-ed-loc]", (v) => {
    ed.location = v;
  });
  bind("[data-ed-exp]", (v) => {
    ed.expected = v;
  });
  const hi = root.querySelector("[data-ed-highlights]");
  hi?.addEventListener("input", () => {
    ed.highlights = parseBullets(hi.value);
    onChange();
  });
}

function buildExperiencesPanel(data) {
  const exps = data.experiences || [];
  return `
    <p class="help-text">Reorder with Move up / down. Bullets: one per line.</p>
    <div class="editor-stack" id="exp-editor-list">
      ${exps
        .map(
          (exp, i) => `
        <div class="editor-card" data-exp-index="${i}">
          <h4>Role ${i + 1}</h4>
          <div class="editor-row"><label>Company</label><input class="editor-input" data-k="company" value="${escapeAttr(exp.company)}" /></div>
          <div class="editor-row"><label>Title</label><input class="editor-input" data-k="role" value="${escapeAttr(exp.role)}" /></div>
          <div class="editor-row"><label>Location</label><input class="editor-input" data-k="location" value="${escapeAttr(exp.location)}" /></div>
          <div class="editor-row"><label>Start</label><input class="editor-input" data-k="start" value="${escapeAttr(exp.start)}" /></div>
          <div class="editor-row"><label>End</label><input class="editor-input" data-k="end" value="${escapeAttr(exp.end)}" /></div>
          <div class="editor-row bullet-list-editor"><label>Bullets</label><textarea data-k="bullets">${escapeHtml((exp.bullets || []).join("\n"))}</textarea></div>
          <div class="editor-actions">
            <button type="button" class="btn btn--small" data-exp-up>Move up</button>
            <button type="button" class="btn btn--small" data-exp-down>Move down</button>
            <button type="button" class="btn btn--small" data-exp-del>Remove</button>
          </div>
        </div>
      `
        )
        .join("")}
    </div>
    <button type="button" class="btn btn--small btn--primary" id="exp-add" style="margin-top:0.5rem">Add experience</button>
  `;
}

function bindExperiencesPanel(root, data, rerenderEditor, onChange) {
  const list = root.querySelector("#exp-editor-list");
  const bindCard = (card) => {
    const i = parseInt(card.dataset.expIndex, 10);
    const exp = data.experiences[i];
    if (!exp) return;
    card.querySelectorAll("input[data-k], textarea[data-k]").forEach((el) => {
      el.addEventListener("input", () => {
        const k = el.dataset.k;
        if (k === "bullets") exp.bullets = parseBullets(el.value);
        else exp[k] = el.value;
        onChange();
      });
    });
    card.querySelector("[data-exp-up]")?.addEventListener("click", () => {
      if (i <= 0) return;
      const arr = data.experiences;
      [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      rerenderEditor();
      onChange();
    });
    card.querySelector("[data-exp-down]")?.addEventListener("click", () => {
      const arr = data.experiences;
      if (i >= arr.length - 1) return;
      [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      rerenderEditor();
      onChange();
    });
    card.querySelector("[data-exp-del]")?.addEventListener("click", () => {
      data.experiences.splice(i, 1);
      rerenderEditor();
      onChange();
    });
  };
  list?.querySelectorAll(".editor-card").forEach(bindCard);
  root.querySelector("#exp-add")?.addEventListener("click", () => {
    data.experiences.push({
      id: uid("exp"),
      company: "New company",
      role: "Role",
      location: "",
      start: "",
      end: "",
      bullets: ["First bullet point"],
    });
    rerenderEditor();
    onChange();
  });
}

function buildWorksPanel(data) {
  const works = data.works || [];
  return `
    <p class="help-text">Tags: comma-separated. Optional link must start with http(s)://</p>
    <div class="editor-stack" id="works-editor-list">
      ${works
        .map(
          (w, i) => `
        <div class="editor-card" data-work-index="${i}">
          <h4>Work ${i + 1}</h4>
          <div class="editor-row"><label>Title</label><input class="editor-input" data-k="title" value="${escapeAttr(w.title)}" /></div>
          <div class="editor-row"><label>Organization</label><input class="editor-input" data-k="organization" value="${escapeAttr(w.organization)}" /></div>
          <div class="editor-row"><label>Your role</label><input class="editor-input" data-k="role" value="${escapeAttr(w.role)}" /></div>
          <div class="editor-row"><label>Period</label><input class="editor-input" data-k="period" value="${escapeAttr(w.period)}" /></div>
          <div class="editor-row"><label>Summary (optional)</label><textarea class="editor-textarea" data-k="summary">${escapeHtml(w.summary || "")}</textarea></div>
          <div class="editor-row bullet-list-editor"><label>Bullets</label><textarea data-k="bullets">${escapeHtml((w.bullets || []).join("\n"))}</textarea></div>
          <div class="editor-row"><label>Link (optional)</label><input class="editor-input" data-k="url" value="${escapeAttr(w.url)}" /></div>
          <div class="editor-row"><label>Tags (comma-separated)</label><input class="editor-input" data-k="tags" value="${escapeAttr((w.tags || []).join(", "))}" /></div>
          <div class="editor-actions">
            <button type="button" class="btn btn--small" data-work-up>Move up</button>
            <button type="button" class="btn btn--small" data-work-down>Move down</button>
            <button type="button" class="btn btn--small" data-work-del>Remove</button>
          </div>
        </div>
      `
        )
        .join("")}
    </div>
    <button type="button" class="btn btn--small btn--primary" id="work-add" style="margin-top:0.5rem">Add published work</button>
  `;
}

function bindWorksPanel(root, data, rerenderEditor, onChange) {
  const list = root.querySelector("#works-editor-list");
  const bindCard = (card) => {
    const i = parseInt(card.dataset.workIndex, 10);
    const w = data.works[i];
    if (!w) return;
    card.querySelectorAll("input[data-k], textarea[data-k]").forEach((el) => {
      el.addEventListener("input", () => {
        const k = el.dataset.k;
        if (k === "bullets") w.bullets = parseBullets(el.value);
        else if (k === "tags")
          w.tags = el.value
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
        else w[k] = el.value;
        onChange();
      });
    });
    card.querySelector("[data-work-up]")?.addEventListener("click", () => {
      if (i <= 0) return;
      const arr = data.works;
      [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      rerenderEditor();
      onChange();
    });
    card.querySelector("[data-work-down]")?.addEventListener("click", () => {
      const arr = data.works;
      if (i >= arr.length - 1) return;
      [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      rerenderEditor();
      onChange();
    });
    card.querySelector("[data-work-del]")?.addEventListener("click", () => {
      data.works.splice(i, 1);
      rerenderEditor();
      onChange();
    });
  };
  list?.querySelectorAll(".editor-card").forEach(bindCard);
  root.querySelector("#work-add")?.addEventListener("click", () => {
    data.works.push({
      id: uid("work"),
      title: "New project",
      organization: "",
      role: "",
      period: "",
      summary: "",
      bullets: ["Impact or responsibility"],
      url: "",
      tags: [],
    });
    rerenderEditor();
    onChange();
  });
}

function buildSkillsPanel(data) {
  const sk = data.skills || {};
  return `
    <p class="help-text">Comma-separated lists for each column.</p>
    <div class="editor-card">
      <h4>Skills</h4>
      <div class="editor-row"><label>Languages</label><input class="editor-input" data-sk-lang value="${escapeAttr((sk.languages || []).join(", "))}" /></div>
      <div class="editor-row"><label>Technical</label><input class="editor-input" data-sk-tech value="${escapeAttr((sk.technical || []).join(", "))}" /></div>
      <div class="editor-row"><label>Interests</label><input class="editor-input" data-sk-int value="${escapeAttr((sk.interests || []).join(", "))}" /></div>
    </div>
  `;
}

function bindSkillsPanel(root, data, onChange) {
  data.skills = data.skills || {};
  const bindList = (sel, key) => {
    const el = root.querySelector(sel);
    el?.addEventListener("input", () => {
      data.skills[key] = el.value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      onChange();
    });
  };
  bindList("[data-sk-lang]", "languages");
  bindList("[data-sk-tech]", "technical");
  bindList("[data-sk-int]", "interests");
}

function validateImported(obj) {
  return (
    obj &&
    typeof obj === "object" &&
    obj.profile &&
    Array.isArray(obj.experiences) &&
    Array.isArray(obj.works)
  );
}

export function initEditor(api) {
  const {
    getPortfolio,
    setPortfolio,
    getDefaultPortfolio,
    persistPortfolio,
    renderPage,
    storageKey,
  } = api;

  const modal = document.getElementById("password-modal");
  const passwordForm = document.getElementById("password-form");
  const passwordInput = document.getElementById("password-input");
  const passwordError = document.getElementById("password-error");
  const ownerTrigger = document.getElementById("owner-trigger");
  const editBar = document.getElementById("edit-bar");
  const drawer = document.getElementById("editor-drawer");
  const scrim = document.getElementById("drawer-scrim");
  const drawerClose = document.getElementById("drawer-close");

  let activeTab = "profile";

  function updateEditChrome() {
    const on = isEditSessionValid();
    editBar.hidden = !on;
    if (on) {
      const until = parseInt(sessionStorage.getItem(EDIT_SESSION_KEY), 10);
      const mins = Math.max(0, Math.round((until - Date.now()) / 60000));
      document.getElementById("edit-status").textContent = `Edit mode · session ~${mins} min left`;
    }
  }

  function onDataChanged() {
    renderPage();
  }

  function syncDrawerTabs() {
    document.querySelectorAll(".drawer__tab").forEach((t) => {
      const tab = t.dataset.tab;
      t.classList.toggle("is-active", tab === activeTab);
      t.setAttribute("aria-selected", tab === activeTab ? "true" : "false");
    });
    const panelIds = {
      profile: "panel-profile",
      about: "panel-about",
      education: "panel-education",
      experiences: "panel-experiences",
      works: "panel-works",
      skills: "panel-skills",
    };
    Object.entries(panelIds).forEach(([key, id]) => {
      const el = document.getElementById(id);
      if (el) el.hidden = key !== activeTab;
    });
  }

  function refreshDrawerContent() {
    const portfolio = getPortfolio();
    const pProfile = document.getElementById("panel-profile");
    const pAbout = document.getElementById("panel-about");
    const pEd = document.getElementById("panel-education");
    const pEx = document.getElementById("panel-experiences");
    const pWo = document.getElementById("panel-works");
    const pSk = document.getElementById("panel-skills");

    pProfile.innerHTML = buildProfilePanel(portfolio);
    bindProfilePanel(pProfile, portfolio, onDataChanged);

    pAbout.innerHTML = buildAboutPanel(portfolio);
    bindAboutPanel(pAbout, portfolio, onDataChanged);

    pEd.innerHTML = buildEducationPanel(portfolio);
    bindEducationPanel(pEd, portfolio, onDataChanged);

    pEx.innerHTML = buildExperiencesPanel(portfolio);
    bindExperiencesPanel(pEx, portfolio, refreshDrawerContent, onDataChanged);

    pWo.innerHTML = buildWorksPanel(portfolio);
    bindWorksPanel(pWo, portfolio, refreshDrawerContent, onDataChanged);

    pSk.innerHTML = buildSkillsPanel(portfolio);
    bindSkillsPanel(pSk, portfolio, onDataChanged);

    syncDrawerTabs();
  }

  document.querySelectorAll(".drawer__tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      syncDrawerTabs();
    });
  });

  ownerTrigger.addEventListener("click", () => {
    passwordError.hidden = true;
    passwordInput.value = "";
    openModal(modal);
    queueMicrotask(() => passwordInput.focus());
  });

  modal.querySelectorAll("[data-close-modal]").forEach((el) => {
    el.addEventListener("click", () => closeModal(modal));
  });

  passwordForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const entered = passwordInput.value;
    const hash = await sha256Hex(entered);
    if (hash !== PASSWORD_SHA256_HEX) {
      passwordError.textContent = "That password is not correct.";
      passwordError.hidden = false;
      return;
    }
    startEditSession();
    closeModal(modal);
    updateEditChrome();
  });

  document.getElementById("btn-open-editor").addEventListener("click", () => {
    refreshDrawerContent();
    openDrawer(drawer, scrim);
  });

  drawerClose.addEventListener("click", () => closeDrawer(drawer, scrim));
  scrim.addEventListener("click", () => closeDrawer(drawer, scrim));

  document.getElementById("btn-save-local").addEventListener("click", () => {
    persistPortfolio();
    const status = document.getElementById("edit-status");
    const prev = status.textContent;
    status.textContent = "Saved in this browser.";
    setTimeout(() => updateEditChrome(), 1600);
    setTimeout(() => {
      status.textContent = prev;
      updateEditChrome();
    }, 2800);
  });

  document.getElementById("btn-export-json").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(getPortfolio(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "portfolio.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  document.getElementById("import-json").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        if (!validateImported(obj)) {
          alert("That file does not look like a portfolio JSON. Keep profile, experiences, and works.");
          return;
        }
        obj.meta = obj.meta || {};
        obj.meta.version = obj.meta.version || 1;
        setPortfolio(obj);
        persistPortfolio();
        renderPage();
        if (!drawer.hidden) refreshDrawerContent();
      } catch {
        alert("Could not read JSON.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  document.getElementById("btn-reset-site").addEventListener("click", () => {
    if (!confirm("Reset all content to the copy that ships with the site? Your browser-stored edits will be cleared.")) return;
    const fresh = structuredClone(getDefaultPortfolio());
    setPortfolio(fresh);
    localStorage.removeItem(storageKey);
    renderPage();
    if (!drawer.hidden) refreshDrawerContent();
  });

  document.getElementById("btn-sign-out").addEventListener("click", () => {
    endEditSession();
    closeDrawer(drawer, scrim);
    updateEditChrome();
  });

  updateEditChrome();
  setInterval(updateEditChrome, 60_000);
}
