const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const rootDir = path.join(__dirname, "..");
const css = fs.readFileSync(path.join(rootDir, "dashboard.css"), "utf8");
const html = fs.readFileSync(path.join(rootDir, "dashboard.html"), "utf8");
let code = fs.readFileSync(path.join(rootDir, "dashboard.js"), "utf8");
code = code.slice(0, code.lastIndexOf("bootstrapAccessNetworkFromStore();"));

function createStyle() {
  const props = new Map();
  return {
    _props: props,
    setProperty(k, v) { props.set(k, String(v)); },
    getPropertyValue(k) { return props.get(k) || ""; },
    removeProperty(k) { props.delete(k); }
  };
}

function createClassList(el) {
  return {
    add(...names) { names.forEach((n) => el._classes.add(n)); },
    remove(...names) { names.forEach((n) => el._classes.delete(n)); },
    toggle(name, force) {
      const next = force === undefined ? !el._classes.has(name) : Boolean(force);
      if (next) el._classes.add(name);
      else el._classes.delete(name);
      return next;
    },
    contains(name) { return el._classes.has(name); }
  };
}

function createNode(tag = "DIV", id = "") {
  const listeners = new Map();
  const attrs = new Map();
  const node = {
    tagName: tag.toUpperCase(),
    id,
    _classes: new Set(),
    _attrs: attrs,
    _listeners: listeners,
    dataset: {},
    style: createStyle(),
    children: [],
    parentElement: null,
    parent: null,
    innerHTML: "",
    textContent: "",
    value: "",
    hidden: false,
    open: false,
    disabled: false,
    scrollTop: 0,
    scrollHeight: 160,
    offsetTop: 0,
    offsetHeight: 40,
    offsetWidth: 180,
    isConnected: true,
    inert: false,
    animations: [],
    classList: null,
    set className(v) {
      this._classes = new Set(String(v || "").split(/\s+/).filter(Boolean));
    },
    get className() {
      return [...this._classes].join(" ");
    },
    get firstChild() { return this.children[0] || null; },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "id") this.id = String(v);
      if (k.startsWith("data-")) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = String(v);
      }
    },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) {
      attrs.delete(k);
      if (k.startsWith("data-")) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        delete this.dataset[camel];
      }
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      const ev = { target: this, currentTarget: this, type, preventDefault() { this.defaultPrevented = true; }, ...event };
      (listeners.get(type) || []).forEach((fn) => fn(ev));
      return ev;
    },
    appendChild(child) {
      if (!child) return child;
      if (child.parentElement && child.parentElement !== this) child.remove?.();
      else if (child.parentElement === this) return child;
      child.parentElement = this;
      child.parent = this;
      child.isConnected = true;
      this.children.push(child);
      return child;
    },
    replaceChildren(...items) {
      this.children.forEach((c) => { c.parentElement = null; });
      this.children = [];
      items.forEach((c) => this.appendChild(c));
    },
    remove() {
      if (this.parentElement) {
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) this.parentElement.children.splice(idx, 1);
      }
      this.parentElement = null;
      this.isConnected = false;
    },
    contains(other) {
      if (other === this) return true;
      return this.children.some((c) => c.contains?.(other));
    },
    matches(sel) {
      return sel.split(",").some((part) => {
        const s = part.trim();
        if (!s) return false;
        if (s.startsWith("#")) return this.id === s.slice(1);
        const bareAttr = s.match(/^\[data-([a-z-]+)(?:="([^"]*)")?\]$/);
        if (bareAttr) {
          const camel = bareAttr[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          const actual = this.dataset[camel] !== undefined ? this.dataset[camel] : attrs.get(`data-${bareAttr[1]}`);
          if (actual === undefined) return false;
          return bareAttr[2] === undefined ? true : String(actual) === bareAttr[2];
        }
        if (s.startsWith(".")) {
          const m = s.match(/^\.([^.[\]]+)(?:\[data-([a-z-]+)(?:="([^"]*)")?\])?$/);
          if (m) {
            if (!this._classes.has(m[1])) return false;
            if (m[2]) {
              const camel = m[2].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
              const actual = this.dataset[camel] !== undefined ? this.dataset[camel] : attrs.get(`data-${m[2]}`);
              if (actual === undefined) return false;
              if (m[3] !== undefined && String(actual) !== m[3]) return false;
            }
            return true;
          }
          return s.slice(1).split(".").every((c) => this._classes.has(c));
        }
        return this.tagName.toLowerCase() === s.toLowerCase();
      });
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches?.(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children || []) {
          if (c.matches?.(sel)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    getBoundingClientRect() {
      return this._rect || { left: 100, top: 80, width: 120, height: 40, right: 220, bottom: 120 };
    },
    getContext(kind) {
      if (kind !== "2d") return null;
      return {
        scale() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
        fillStyle: "", globalAlpha: 1
      };
    },
    animate(frames, options) {
      let resolve;
      const anim = {
        target: this, frames, options, cancelled: false,
        finished: new Promise((r) => { resolve = r; }),
        finish() { resolve(); },
        cancel() { this.cancelled = true; resolve(); }
      };
      this.animations.push(anim);
      return anim;
    },
    dispatchEvent(ev = {}) { return this.dispatch(ev.type || "change", ev); },
    focus() {},
    blur() {},
    scrollIntoView() {},
    setPointerCapture() {},
    hasPointerCapture() { return false; },
    releasePointerCapture() {}
  };
  node.classList = createClassList(node);
  return node;
}

const stored = new Map();
const docListeners = new Map();
const mediaListeners = new Map();
const rafQueue = new Map();
let rafId = 0;
let timerId = 0;
const timers = new Map();
let reducedMotion = false;
let osDark = false;
let mobileViewport = false;
const androidThemeCalls = [];
let viewTransitionCalls = 0;

const rootEl = createNode("HTML", "root");
const bodyEl = createNode("BODY", "body");
const pageWrap = createNode("MAIN");
pageWrap.className = "page-wrap";
const pageBody = createNode("DIV", "pageBody");
pageBody.className = "page-body";
const contentEl = createNode("SECTION", "content");
contentEl.className = "content-area";
const sessionSlot = createNode("DIV", "androidSessionSlot");
sessionSlot.className = "android-session-slot";
sessionSlot.hidden = true;
pageBody.appendChild(contentEl);
pageBody.appendChild(sessionSlot);
pageWrap.appendChild(pageBody);
bodyEl.appendChild(pageWrap);

const sidebarNav = createNode("NAV");
sidebarNav.className = "sidebar-nav";
const desktopSidebar = createNode("ASIDE");
desktopSidebar.className = "desktop-sidebar";
desktopSidebar.appendChild(sidebarNav);
const sidebarViews = ["overview", "personal", "exams", "mooc", "scores", "all", "curriculum", "settings"];
sidebarViews.forEach((v, idx) => {
  const btn = createNode("BUTTON");
  btn.className = v === "overview" ? "nav-item is-active" : "nav-item";
  btn.dataset.view = v;
  btn.offsetTop = idx * 44;
  btn.offsetHeight = 40;
  sidebarNav.appendChild(btn);
});
bodyEl.appendChild(desktopSidebar);

const mobileNav = createNode("NAV");
mobileNav.className = "mobile-bottom-nav has-indicator";
["overview", "personal", "scores", "exams", "settings"].forEach((v) => {
  const btn = createNode("BUTTON");
  btn.className = v === "overview" ? "mobile-nav-item is-active" : "mobile-nav-item";
  btn.dataset.view = v;
  mobileNav.appendChild(btn);
});
bodyEl.appendChild(mobileNav);

const namedElements = new Map([
  ["pageTitle", createNode("H1", "pageTitle")],
  ["termSelect", createNode("SELECT", "termSelect")],
  ["termCompactLabel", createNode("SPAN", "termCompactLabel")],
  ["connectionStatus", createNode("SPAN", "connectionStatus")],
  ["updatedAt", createNode("SPAN", "updatedAt")],
  ["refreshButton", createNode("BUTTON", "refreshButton")],
  ["openPortal", createNode("BUTTON", "openPortal")],
  ["notice", createNode("DIV", "notice")],
  ["toastRegion", createNode("DIV", "toastRegion")],
  ["pageBody", pageBody],
  ["content", contentEl],
  ["androidSessionSlot", sessionSlot],
  ["commandSearchButton", createNode("BUTTON", "commandSearchButton")],
  ["themeSwitchButton", createNode("BUTTON", "themeSwitchButton")],
  ["bellButton", (() => {
    const bell = createNode("BUTTON", "bellButton");
    bell.className = "icon-button bell-button";
    const svg = createNode("SVG");
    svg.className = "nav-icon bell-icon-svg";
    const dot = createNode("SPAN");
    dot.className = "bell-badge-dot";
    dot.hidden = true;
    bell.appendChild(svg);
    bell.appendChild(dot);
    return bell;
  })()]
]);
namedElements.forEach((el) => {
  if (!el.parentElement && el !== contentEl && el !== pageBody && el !== sessionSlot) {
    bodyEl.appendChild(el);
  }
});

const documentMock = {
  documentElement: rootEl,
  body: bodyEl,
  hidden: false,
  activeElement: null,
  getElementById(id) {
    if (namedElements.has(id)) return namedElements.get(id);
    const walk = (n) => {
      if (n.id === id) return n;
      for (const c of n.children || []) {
        const hit = walk(c);
        if (hit) return hit;
      }
      return null;
    };
    return walk(bodyEl);
  },
  querySelectorAll(sel) {
    if (sel === "[data-view]") {
      return [...sidebarNav.children, ...mobileNav.children];
    }
    if (sel === ".desktop-sidebar .sidebar-nav") return [sidebarNav];
    return bodyEl.querySelectorAll(sel);
  },
  querySelector(sel) {
    if (sel === ".desktop-sidebar .sidebar-nav") return sidebarNav;
    if (sel === ".page-wrap") return pageWrap;
    return bodyEl.querySelector(sel);
  },
  createElement(tag) {
    return createNode(tag);
  },
  addEventListener(type, fn) {
    if (!docListeners.has(type)) docListeners.set(type, []);
    docListeners.get(type).push(fn);
  },
  dispatch(type, event = {}) {
    const ev = { target: bodyEl, type, preventDefault() { this.defaultPrevented = true; }, ...event };
    (docListeners.get(type) || []).forEach((fn) => fn(ev));
    return ev;
  },
  startViewTransition(cb) {
    viewTransitionCalls += 1;
    cb();
    return { finished: Promise.resolve() };
  }
};

let perfNow = 1000;
const context = {
  console,
  URL,
  URLSearchParams,
  Blob,
  TextEncoder,
  TextDecoder,
  performance: { now: () => perfNow },
  navigator: { userAgent: "Mozilla/5.0" },
  location: { href: "chrome-extension://test/dashboard.html" },
  innerWidth: 1280,
  innerHeight: 800,
  devicePixelRatio: 2,
  setTimeout(fn, ms) {
    const id = ++timerId;
    timers.set(id, { fn, ms });
    return id;
  },
  clearTimeout(id) { timers.delete(id); },
  setInterval() { return { unref() {} }; },
  clearInterval() {},
  addEventListener() {},
  requestAnimationFrame(fn) {
    const id = ++rafId;
    rafQueue.set(id, fn);
    return id;
  },
  cancelAnimationFrame(id) { rafQueue.delete(id); },
  getComputedStyle() { return { opacity: "1" }; },
  matchMedia(query) {
    const mql = {
      matches: query.includes("prefers-reduced-motion")
        ? reducedMotion
        : query.includes("prefers-color-scheme: dark")
          ? osDark
          : query.includes("max-width: 899px")
            ? mobileViewport
            : false,
      addEventListener(type, fn) {
        if (!mediaListeners.has(query)) mediaListeners.set(query, []);
        mediaListeners.get(query).push(fn);
      }
    };
    return mql;
  },
  localStorage: {
    getItem: (k) => (stored.has(k) ? stored.get(k) : null),
    setItem: (k, v) => stored.set(k, String(v)),
    removeItem: (k) => stored.delete(k)
  },
  AndroidApi: {
    setThemeMode(mode) { androidThemeCalls.push(mode); }
  },
  document: documentMock,
  fetch: async () => { throw new Error("network disabled in test"); }
};
context.window = context;

const exportScript = `
globalThis.__k = {
  state,
  setThemeMode, toggleThemeSwitch, applyThemeMode, effectiveThemeMode, readThemeMode,
  setConnection, triggerRefreshSuccessMorph, showToast, showUndoToast, dismissUndoToast,
  setToastNotificationsEnabled, toastNotificationsEnabled,
  openCommandPalette, closeCommandPalette, toggleCommandPalette, executeCommandPaletteItem,
  buildCommandPaletteItems, renderCommandPaletteList, getCmdkState: () => cmdkState,
  handleMoocManualDoneAction, toggleMoocTaskManualDone, readMoocManualDoneSet, moocHasManualDonePhase,
  syncBellButtonBadge, triggerBellPendulum, collectUrgentNotifications,
  renderOverviewNotificationStack, renderGpaDistributionStrip,
  renderRollingNumberMarkup, animateRollingNumbers,
  renderSplitFlapMarkup, renderDurationSplitFlap, examCountdownSplitFlap, renderOverviewPriority,
  renderPersonalWeekUptimeWave, renderCurriculum,
  animateSmoothDetailsToggle, closeDetailModal,
  syncDesktopSidebarNavbar, syncSaveButtonsState, triggerSaveButtonMorph,
  shouldExecuteHoldActionImmediately, emptyCard, wrapSearchInputMarkup,
  animateActivityRings, selectDashboardView, render, renderOverview, renderPersonal, renderScores, renderExams, renderSettings,
  renderMoocTaskCard, renderConfirmDialogModal, renderNotificationModal,
  renderDayMovesModal, renderCampusPromptModal, renderMoocAccountModal,
  localScheduleEditorMarkup, renderLocalScheduleTransferModal,
  hasFreshAcademicDataForCurrentTerm, setFreshSyncForTest: (at, term) => { lastLiveAcademicSyncAt = at; lastLiveAcademicSyncTermCode = term; },
  openCustomSelectPicker, closeCustomSelectPicker, isCustomSelectOpen,
  contentActionHandlers, toggleScheduleTools
};
`;

const mainActivity = fs.readFileSync(path.join(rootDir, "android/app/src/main/java/cn/neu/zhizhangdongda/MainActivity.java"), "utf8");

vm.runInNewContext(code + "\n" + exportScript, context, { filename: "dashboard.js" });
const k = context.__k;

function flushRaf(limit = 6) {
  let count = 0;
  while (rafQueue.size && count < limit) {
    const batch = [...rafQueue.entries()];
    rafQueue.clear();
    batch.forEach(([, fn]) => fn(perfNow));
    count += 1;
  }
}

// ── Static CSS/HTML Parity Checks for All 16 Features ────────────────────────
assert.ok(html.includes('id="commandSearchButton"'), "dashboard.html missing #commandSearchButton");
assert.ok(html.includes('id="bellButton"') && html.includes('class="bell-badge-dot"'), "dashboard.html missing #bellButton / .bell-badge-dot");
assert.ok(html.includes('id="themeSwitchButton"'), "dashboard.html missing #themeSwitchButton");
assert.ok(html.includes('class="sidebar-hover-plate"') && html.includes('class="sidebar-active-pill"'), "dashboard.html missing sidebar pill elements");
assert.ok(html.includes('class="refresh-check-path"'), "dashboard.html missing .refresh-check-path");

for (const selector of [
  ":root:not([data-theme=\"light\"])",
  "html[data-theme=\"dark\"]",
  "html[data-theme=\"light\"]",
  "html[data-theme-reveal]::view-transition-new(root)",
  ".sidebar-active-pill",
  ".sidebar-hover-plate",
  ".kokonut-loader-rings",
  ".rolling-number",
  ".kokonut-undo-pill",
  ".cmdk-backdrop",
  ".notification-stack",
  ".gpa-dist-bar",
  ".split-flap",
  ".schedule-uptime-wave",
  ".overview-live-progress",
  ".hold-button",
  ".save-button",
  ".empty-card.empty-card-stacked",
  ".curriculum-activity-card",
  ".search-clear-btn"
]) {
  assert.ok(css.includes(selector), `dashboard.css missing selector: ${selector}`);
}

// ── 1. Theme SwitchButton + Circular View Transitions + AndroidApi ───────────
assert.equal(k.readThemeMode(), "system");
assert.equal(k.effectiveThemeMode("system"), "light");
k.setThemeMode("dark");
assert.equal(rootEl.getAttribute("data-theme"), "dark");
assert.equal(namedElements.get("themeSwitchButton").dataset.themeMode, "dark");
assert.equal(namedElements.get("themeSwitchButton").dataset.effectiveTheme, "dark");
assert.ok(viewTransitionCalls >= 1, "setThemeMode should trigger document.startViewTransition");
assert.ok(rootEl.style.getPropertyValue("--theme-reveal-r").endsWith("px"), "ViewTransition sets --theme-reveal-r");
assert.equal(androidThemeCalls.at(-1), "dark", "AndroidApi.setThemeMode receives dark");

k.setThemeMode("light");
assert.equal(rootEl.getAttribute("data-theme"), "light");
assert.equal(androidThemeCalls.at(-1), "light");

osDark = true;
k.setThemeMode("system");
assert.equal(rootEl.getAttribute("data-theme"), null, "system mode removes data-theme attribute");
assert.equal(k.effectiveThemeMode(), "dark", "system follows OS dark");
assert.equal(androidThemeCalls.at(-1), "system", "AndroidApi.setThemeMode preserves 'system' mode");
osDark = false;
k.setThemeMode("light");

// ── 2. SmoothDrawer Drag-to-Dismiss Logic ────────────────────────────────────
mobileViewport = true;
const backdrop = createNode("DIV");
backdrop.className = "modal-backdrop";
const sheet = createNode("SECTION");
sheet.className = "detail-modal";
sheet.offsetHeight = 400;
const handle = createNode("DIV");
handle.className = "sheet-handle";
const innerBtn = createNode("BUTTON");
sheet.appendChild(handle);
sheet.appendChild(innerBtn);
backdrop.appendChild(sheet);
contentEl.appendChild(backdrop);

// Upward pull rubber-band (dy * 0.28)
documentMock.dispatch("pointerdown", { target: handle, pointerId: 1, clientX: 100, clientY: 300, isPrimary: true, button: 0, timeStamp: 1000 });
documentMock.dispatch("pointermove", { target: handle, pointerId: 1, clientX: 100, clientY: 250, timeStamp: 1020 });
assert.equal(sheet.classList.contains("is-drawer-dragging"), true);
assert.equal(sheet.style.getPropertyValue("--drawer-drag-y"), `${(-50 * 0.28).toFixed(1)}px`);
// Snap back on release
documentMock.dispatch("pointerup", { target: handle, pointerId: 1, clientX: 100, clientY: 250, timeStamp: 1040 });
assert.equal(sheet.classList.contains("is-drawer-dragging"), false);
assert.equal(sheet.style.getPropertyValue("--drawer-drag-y"), "");

// Scroll > 0 on body does NOT hijack scroll
sheet.scrollTop = 48;
documentMock.dispatch("pointerdown", { target: sheet, pointerId: 2, clientX: 100, clientY: 300, isPrimary: true, button: 0, timeStamp: 2000 });
documentMock.dispatch("pointermove", { target: sheet, pointerId: 2, clientX: 100, clientY: 420, timeStamp: 2020 });
assert.equal(sheet.classList.contains("is-drawer-dragging"), false, "scrolled body must not start drawer drag");

// Downward drag beyond threshold dismisses modal
sheet.scrollTop = 0;
k.state.selectedCourse = { name: "编译原理", code: "CS301" };
documentMock.dispatch("pointerdown", { target: handle, pointerId: 3, clientX: 100, clientY: 200, isPrimary: true, button: 0, timeStamp: 3000 });
documentMock.dispatch("pointermove", { target: handle, pointerId: 3, clientX: 100, clientY: 340, timeStamp: 3040 });
assert.equal(sheet.style.getPropertyValue("--drawer-drag-y"), "140.0px");
assert.ok(Number(backdrop.style.getPropertyValue("--drawer-backdrop-opacity")) < 1);
documentMock.dispatch("pointerup", { target: handle, pointerId: 3, clientX: 100, clientY: 340, timeStamp: 3050 });
assert.equal(k.state.selectedCourse, null, "dragging past threshold closes detail modal");
backdrop.remove();
mobileViewport = false;

// ── 3. Smooth <details> Disclosures + [open] Persistence ─────────────────────
const details = createNode("DETAILS");
details.className = "ended-exams";
details.open = false;
const summary = createNode("SUMMARY");
const detailsP = createNode("P");
details.appendChild(summary);
details.appendChild(detailsP);
contentEl.appendChild(details);
k.state.filters.exams = "";
k.state.examHistoryOpen = false;
const handledDetails = k.animateSmoothDetailsToggle(details, { preventDefault() {} });
assert.equal(handledDetails, true);
assert.equal(k.state.examHistoryOpen, true, "<details> toggle persists state.examHistoryOpen");
const animBody = details.querySelector(".kokonut-details-body");
assert.ok(animBody && animBody.animations.length === 1, "<details> creates animated wrapper");
animBody.animations[0].finish();
details.remove();

// .schedule-tools is skipped by animateSmoothDetailsToggle
const toolsDetails = createNode("DETAILS");
toolsDetails.className = "schedule-tools";
assert.equal(k.animateSmoothDetailsToggle(toolsDetails, { preventDefault() {} }), false);

// ── 4. MorphicNavbar Desktop Sidebar Pill + Hover Plate ─────────────────────
k.state.view = "overview";
k.render();
assert.equal(sidebarNav.dataset.pillReady, "1");
assert.equal(sidebarNav.style.getPropertyValue("--active-pill-y"), "0px");

// Switch view: pill MUST glide (requestAnimationFrame updates from 0px -> targetTop)
k.selectDashboardView("scores");
const scoresIdx = sidebarViews.indexOf("scores");
assert.equal(sidebarNav.style.getPropertyValue("--active-pill-y"), "0px", "switch view starts pill from previous position before rAF");
flushRaf();
assert.equal(sidebarNav.style.getPropertyValue("--active-pill-y"), `${scoresIdx * 44}px`, "rAF glides pill to new active item");

// Hover plate follows pointermove and clears on pointerleave
const examsTab = sidebarNav.children[2];
sidebarNav.dispatch("pointermove", { target: examsTab });
assert.equal(sidebarNav.classList.contains("has-hover-plate"), true);
assert.equal(sidebarNav.style.getPropertyValue("--hover-plate-y"), `${2 * 44}px`);
sidebarNav.dispatch("pointerleave", {});
assert.equal(sidebarNav.classList.contains("has-hover-plate"), false);

// ── 5. StatusIsland + Loader + Refresh Check Morph ──────────────────────────
k.state.androidLogin.syncTotal = 4;
k.state.androidLogin.syncCompleted = 2;
k.setConnection("正在同步", "loading");
const connEl = namedElements.get("connectionStatus");
assert.ok(connEl.innerHTML.includes("kokonut-loader-rings"));
assert.ok(connEl.innerHTML.includes("rolling-number") && connEl.innerHTML.includes("2/4"));
k.setConnection("已连接", "ready");
assert.ok(connEl.innerHTML.includes("status-island-dot"));
k.triggerRefreshSuccessMorph();
assert.equal(namedElements.get("refreshButton").classList.contains("is-refresh-success"), true);

// ── 6. PromiseToast + Default-Off Safety + Circular Undo Pill ───────────────
k.setToastNotificationsEnabled(false);
k.showToast("不应显示", "success");
assert.equal(namedElements.get("toastRegion").children.length, 0, "toast remains disabled by default");

k.setToastNotificationsEnabled(true);
k.showToast("已保存设置", "success");
const toastNode = namedElements.get("toastRegion").children[0];
assert.ok(toastNode && toastNode.classList.contains("toast-success"));
assert.ok(toastNode.innerHTML.includes("toast-progress") && toastNode.innerHTML.includes("toast-icon"));
k.setToastNotificationsEnabled(false);

let undoCalled = false;
const undoPill = k.showUndoToast("已完成测试", () => { undoCalled = true; }, 5000);
assert.ok(undoPill && undoPill.classList.contains("kokonut-undo-pill"));
assert.ok(undoPill.innerHTML.includes("undo-ring-progress"));
undoPill.querySelector(".undo-pill-btn").dispatch("click");
assert.equal(undoCalled, true);
assert.equal(documentMock.querySelector(".kokonut-undo-pill"), null);

// ── 7. ActionSearchBar (Ctrl+K, filter, arrows, Enter jump) ─────────────────
k.state.data.courses = [{ name: "操作系统", code: "CS302", teacher: "张教授", weeks: "1-16周", weekday: "周一", section: "1-2节", location: "信息楼 A301" }];
documentMock.dispatch("keydown", { ctrlKey: true, key: "k" });
assert.equal(k.getCmdkState().open, true);
const cmdkOverlay = documentMock.getElementById("cmdkOverlay");
const cmdkInput = cmdkOverlay.querySelector("#cmdkInput");
cmdkInput.value = "操作系统";
cmdkInput.dispatch("input");
assert.ok(k.getCmdkState().items.some((item) => item.title === "操作系统"));
cmdkInput.dispatch("keydown", { key: "ArrowDown" });
assert.equal(k.getCmdkState().activeIndex, k.getCmdkState().items.length > 1 ? 1 : 0);
cmdkInput.value = "考试安排";
cmdkInput.dispatch("input");
cmdkInput.dispatch("keydown", { key: "Enter" });
assert.equal(k.getCmdkState().open, false);
assert.equal(k.state.view, "exams");

// ── 8. MOOC Manual Done + Undo Pill + Sync Test Safety ──────────────────────
k.state.mooc.memberId = "qa-user";
k.state.mooc.tasks = [{ tid: 777, title: "图论测验", courseName: "离散数学", statusKey: "todo", urgent: true, activeDeadline: Date.now() + 3600000 }];
const fakeMoocBtn = createNode("BUTTON");
fakeMoocBtn.dataset.moocTid = "777";
// Untrusted / synchronous Node test mode
assert.equal(k.handleMoocManualDoneAction(fakeMoocBtn, { isTrusted: false }), true);
assert.equal(k.moocHasManualDonePhase(k.readMoocManualDoneSet("qa-user"), 777, "submit"), true);
// Reset via trusted click (unmarking) then mark done via trusted interactive click
assert.equal(k.handleMoocManualDoneAction(fakeMoocBtn, { isTrusted: true }), false);
assert.equal(k.moocHasManualDonePhase(k.readMoocManualDoneSet("qa-user"), 777, "submit"), false);
const cardWrap = createNode("ARTICLE");
cardWrap.className = "mooc-task-card";
cardWrap.appendChild(fakeMoocBtn);
assert.equal(k.handleMoocManualDoneAction(fakeMoocBtn, { isTrusted: true }), true);
assert.equal(cardWrap.classList.contains("is-completing"), true);
const moocUndoPill = documentMock.querySelector(".kokonut-undo-pill");
assert.ok(moocUndoPill, "MOOC completion shows circular undo pill");
moocUndoPill.querySelector(".undo-pill-btn").dispatch("click");
assert.equal(k.moocHasManualDonePhase(k.readMoocManualDoneSet("qa-user"), 777, "submit"), false, "Undo restores MOOC task state");

// ── 9. BellButton Badge + NotificationStack in Overview ─────────────────────
const today = new Date();
const in2Days = new Date(today.getTime() + 2 * 86400000);
const pad2 = (n) => String(n).padStart(2, "0");
k.state.data.exams = [
  { name: "编译原理", date: `${in2Days.getFullYear()}-${pad2(in2Days.getMonth() + 1)}-${pad2(in2Days.getDate())}`, dateDay: pad2(in2Days.getDate()), dateMonth: String(in2Days.getMonth() + 1), status: "未开始", countdown: "还有2天" }
];
k.syncBellButtonBadge();
const bellDot = namedElements.get("bellButton").querySelector(".bell-badge-dot");
assert.equal(bellDot.hidden, false);
assert.equal(Number(bellDot.dataset.count) >= 2, true, "Bell badge counts urgent MOOC + exam");
assert.equal(namedElements.get("bellButton").classList.contains("has-unread"), true, "Bell button gets .has-unread when count > 0");
assert.equal(Number(namedElements.get("bellButton").dataset.unread) >= 2, true);
k.triggerBellPendulum();
flushRaf(2);
assert.ok(namedElements.get("bellButton").querySelector(".bell-icon-svg").style.transform.includes("rotate("));

const stackHtml = k.renderOverviewNotificationStack();
assert.ok(stackHtml.includes("notification-stack") && stackHtml.includes("--stack-index: 0"));
assert.equal(stackHtml.includes("<=48h"), false, "No raw <=48h programmer string in notification stack");
assert.ok(stackHtml.includes("notif-time-pill") && stackHtml.includes("notif-source-tag") && stackHtml.includes("展开全部"));
k.contentActionHandlers["toggle-notification-stack"]();
assert.equal(k.state.overviewNotificationsExpanded, true);
assert.ok(k.renderOverviewNotificationStack().includes("notification-stack is-expanded"));

// Single notification omits 展开全部 and renders direct clickable .notification-stack-card.is-single
const singleStackHtml = k.renderOverviewNotificationStack([k.collectUrgentNotifications()[0]]);
assert.equal(singleStackHtml.includes("展开全部"), false, "Single notification omits toggle button");
assert.ok(singleStackHtml.includes("notification-stack-card is-single") && singleStackHtml.includes('data-action="'));

// Zero notifications clears .has-unread
const prevExams = k.state.data.exams;
const prevTasks = k.state.mooc.tasks;
k.state.data.exams = [];
k.state.mooc.tasks = [];
k.syncBellButtonBadge();
assert.equal(namedElements.get("bellButton").classList.contains("has-unread"), false, "Zero unread clears .has-unread");
assert.equal(namedElements.get("bellButton").dataset.unread, "0");
k.state.data.exams = prevExams;
k.state.mooc.tasks = prevTasks;
k.syncBellButtonBadge();

// ── 10. MetricCard RollingNumber + GPA Distribution + SplitFlapText ─────────
k.state.data.gpa = "3.92";
k.state.data.scores = [{ name: "SingleCourse", score: "95", credit: "3" }];
const singleScoreHtml = k.renderScores();
assert.equal(singleScoreHtml.includes("gpa-dist-card"), false, "Single score omits distribution strip card");
assert.ok(singleScoreHtml.includes('class="score-count-badge">1 / 1 条</span>'), "Score count sits inside heading");

k.state.data.scores = [
  { name: "A", score: "95", credit: "3" },
  { name: "B", score: "84", credit: "3" },
  { name: "C", score: "75", credit: "2" },
  { name: "D", score: "64", credit: "2" },
  { name: "E", score: "52", credit: "1" }
];
const scoresHtml = k.renderScores();
assert.ok(scoresHtml.includes("rolling-number") && scoresHtml.includes("data-value=\"3.92\""));
assert.ok(scoresHtml.includes("gpa-dist-bar"));
assert.ok(scoresHtml.includes('class="score-count-badge">5 / 5 条</span>'));
for (const band of ["90+", "80-89", "70-79", "60-69", "<60"]) {
  assert.ok(scoresHtml.includes(`data-band="${band}"`), `GPA distribution bar includes ${band}`);
}
const examsHtml = k.renderExams();
assert.ok(examsHtml.includes("split-flap") && examsHtml.includes("split-flap-chip"));
assert.ok(examsHtml.includes("exam-countdown-inline") && !examsHtml.includes("距考试 2 天"), "Priority exam avoids duplicating countdown text alongside split-flap");

// Overview priority & timeline dot CSS/HTML deduplication checks
assert.ok(css.includes(".overview-timeline-copy > span") && css.includes(".exam-fact > span"), "Nested spans inside timeline copy and exam facts do not inherit label rules");
assert.ok(/\.overview-live-progress-dot\s*\{[^}]*left:\s*clamp\(4px,[^}]*margin:\s*0;/.test(css), ".overview-live-progress-dot resets margin and clamps horizontal travel");
const activeCourse = { name: "大学物理(二)", code: "PHY2", weeks: "1-16周", weekday: "周二", section: "第3-4节", startTime: "10:00", endTime: "11:40", location: "大成201", teacher: "王强" };
const priorityActiveHtml = k.renderOverviewPriority({ state: "active", course: activeCourse, elapsed: 4 });
assert.ok(priorityActiveHtml.includes("overview-priority-countdown") && priorityActiveHtml.includes(">4<"), "Active priority card renders single unified split-flap countdown");
assert.equal(priorityActiveHtml.includes("已开始 4分钟"), false, "Active priority card does not duplicate elapsed minutes in plain text");
assert.equal(priorityActiveHtml.includes("结束 11:40"), false, "Active priority card does not duplicate end time alongside left column");
const priorityUpcomingHtml = k.renderOverviewPriority({ state: "next", course: activeCourse, until: 85 });
assert.ok(priorityUpcomingHtml.includes(">1<") && priorityUpcomingHtml.includes(">时<") && priorityUpcomingHtml.includes(">2<") && priorityUpcomingHtml.includes(">5<") && priorityUpcomingHtml.includes(">分<"), "Upcoming >=60m renders hours+minutes split-flap");
assert.equal(priorityUpcomingHtml.includes("还有 1小时25分钟"), false, "Upcoming priority card avoids duplicate duration text");

// ── 11. Personal Schedule Stepper + UptimeCard Wave + MorphPopover ──────────
k.state.scheduleDisplay.personal = "week";
k.state.scheduleWeek.personal = "2";
const waveHtml = k.renderPersonalWeekUptimeWave(k.state.data.courses);
assert.equal((waveHtml.match(/class="uptime-bar/g) || []).length, 20, "UptimeCard renders 20 weeks");
k.contentActionHandlers["next-personal-week"]();
assert.equal(k.state.scheduleWeek.personal, "3");
k.contentActionHandlers["prev-personal-week"]();
assert.equal(k.state.scheduleWeek.personal, "2");

// MorphPopover schedule tools
const toolsEl = createNode("DETAILS");
toolsEl.className = "schedule-tools";
const toolsSummary = createNode("SUMMARY");
const toolsBody = createNode("DIV");
toolsBody.className = "schedule-tools-body";
const toolsPanel = createNode("DIV");
toolsPanel.className = "schedule-tools-panel";
toolsBody.appendChild(toolsPanel);
toolsEl.appendChild(toolsSummary);
toolsEl.appendChild(toolsBody);
k.state.personalUi.toolsOpen = false;
k.toggleScheduleTools(toolsEl);
assert.equal(k.state.personalUi.toolsOpen, true);
assert.equal(toolsPanel.animations.length, 1, "MorphPopover animates .schedule-tools-panel");

// Personal Day view: clean week label without stray leading dot, 1-line course records summary, uniform ghost tools
k.state.scheduleDisplay.personal = "days";
const personalDaysHtml = k.renderPersonal();
assert.equal(personalDaysHtml.includes('class="tag">· 第'), false, "No stray leading dot in daily week badge");
assert.ok(personalDaysHtml.includes("details-count-pill"), "Course records summary uses single-line count pill");
const toolsPanelMatch = personalDaysHtml.match(/<div class="schedule-tools-panel">([\s\S]*?)<\/div><\/div><\/details>/);
assert.ok(toolsPanelMatch, "Personal view renders .schedule-tools-panel");
assert.equal(/button-(primary|soft)/.test(toolsPanelMatch[1]), false, "Schedule tools buttons use uniform ghost style");

// ── 12. Overview Live Course Elapsed Progress Bar ───────────────────────────
const now = new Date();
const nowMins = now.getHours() * 60 + now.getMinutes();
const sMin = Math.max(60, nowMins - 20);
const eMin = Math.min(1430, sMin + 90);
const fmtT = (m) => `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
const wdNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const sun = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
k.state.calendar.firstWeekStart = `${sun.getFullYear()}-${pad2(sun.getMonth() + 1)}-${pad2(sun.getDate())}`;
k.state.campus.code = "hunnan";
k.state.data.courses = [];
const emptyOverviewHtml = k.renderOverview();
assert.equal(emptyOverviewHtml.includes("今日时间线"), false, "Empty today schedule omits duplicate 今日时间线 when week is known");
k.state.data.courses = [{ name: "进行中课程", code: "LIVE1", weeks: "1-16周", weekday: wdNames[now.getDay()], startTime: fmtT(sMin), endTime: fmtT(eMin), location: "信息楼" }];
const overviewHtml = k.renderOverview();
assert.ok(overviewHtml.includes("overview-live-progress") && overviewHtml.includes("--live-progress:"), "Overview renders live elapsed progress bar");
assert.ok(overviewHtml.includes("今日时间线"), "Active today schedule renders 今日时间线");
assert.equal(overviewHtml.includes(`结束 ${fmtT(eMin)}`), false, "Timeline card does not repeat end time when left time column shows it");
assert.ok(overviewHtml.includes("overview-date-tile") && overviewHtml.includes("overview-status-pill"), "Overview exam rows render calendar date tiles and status pills");

// Zero native window.confirm/alert/prompt in dashboard.js + KokonutUI confirm dialog & undo for deleting local schedule
assert.equal(/\bwindow\.(confirm|alert|prompt)\s*\(/.test(code), false, "No ugly native window.confirm/alert/prompt allowed in dashboard.js");
assert.ok(/\.notification-stack-section\s*\{[^}]*isolation:\s*isolate/.test(css), ".notification-stack-section creates isolated stacking context");
assert.ok(/\.notification-stack\s*\{[^}]*isolation:\s*isolate/.test(css), ".notification-stack creates isolated stacking context");

// ── 13. Settings HoldButton + SaveButton Morph ──────────────────────────────
let bypassPrev = context.__bypassHoldForTest;
assert.equal(k.shouldExecuteHoldActionImmediately(Object.assign(createNode("BUTTON"), { className: "hold-button" }), { isTrusted: true, detail: 1 }), false, "trusted quick click on hold-button is blocked");
assert.equal(k.shouldExecuteHoldActionImmediately(Object.assign(createNode("BUTTON"), { className: "hold-button" }), { isTrusted: false, detail: 1 }), true, "programmatic click bypasses hold");
assert.equal(k.shouldExecuteHoldActionImmediately(Object.assign(createNode("BUTTON"), { className: "hold-button" }), { isTrusted: true, detail: 0 }), true, "keyboard Enter/Space bypasses hold");
context.__bypassHoldForTest = bypassPrev;

k.state.view = "settings";
k.render();
assert.ok(contentEl.innerHTML.includes("settings-theme-card") && contentEl.innerHTML.includes("theme-mode-segmented"), "Settings renders always-visible theme card");
const campusSaveBtn = createNode("BUTTON");
campusSaveBtn.className = "button button-primary save-button";
campusSaveBtn.dataset.action = "save-campus-setting";
campusSaveBtn.textContent = "保存校区";
contentEl.appendChild(campusSaveBtn);
k.triggerSaveButtonMorph("save-campus-setting", "saving");
assert.ok(campusSaveBtn.classList.contains("is-saving"));
k.triggerSaveButtonMorph("save-campus-setting", "saved");
assert.ok(campusSaveBtn.classList.contains("is-saved"));
campusSaveBtn.remove();

// ── 14. StackedEmptyState ───────────────────────────────────────────────────
const emptyHtml = k.emptyCard("暂无记录", "测试空状态", "");
assert.ok(emptyHtml.includes("empty-card-stacked") && emptyHtml.includes("empty-card-back-left") && emptyHtml.includes("empty-card-back-right"));

// ── 15. Curriculum AppleActivityCard 3-Ring SVG ─────────────────────────────
k.state.curriculum.plans = [{ id: "p1", name: "测试方案", credit: "100" }];
k.state.curriculum.selectedPlanId = "p1";
k.state.curriculum.selectedPlan = k.state.curriculum.plans[0];
k.state.curriculum.courses = [
  { code: "C1", name: "高数", credit: "5", required: "必修", groupId: "g1" },
  { code: "C2", name: "选修", credit: "2", required: "选修", groupId: "g1" }
];
k.state.curriculum.groups = [{ id: "g1", parentId: "", name: "核心", targetCredits: "100", targetRequiredCredits: "80", targetElectiveCredits: "20", courses: k.state.curriculum.courses }];
k.state.data.scores = [{ code: "C1", name: "高数", score: "90", status: "已通过" }];
const curHtml = k.renderCurriculum();
assert.ok(curHtml.includes("curriculum-activity-card"));
assert.ok(curHtml.includes('data-ring="total"') && curHtml.includes('data-ring="required"') && curHtml.includes('data-ring="elective"'));

// ── 16. Search Clear Button + prefers-reduced-motion Safety ─────────────────
const searchMarkup = k.wrapSearchInputMarkup('<input data-filter="scores" value="abc" />', true);
assert.ok(searchMarkup.includes("search-input-wrap") && searchMarkup.includes('data-action="clear-search-input"'));
k.state.filters.scores = "abc";
const sWrap = createNode("SPAN");
sWrap.className = "search-input-wrap";
const sInp = createNode("INPUT");
sInp.dataset.filter = "scores";
sInp.value = "abc";
const sClear = createNode("BUTTON");
sClear.className = "search-clear-btn";
sWrap.appendChild(sInp);
sWrap.appendChild(sClear);
k.contentActionHandlers["clear-search-input"](sClear);
assert.equal(k.state.filters.scores, "");

// prefers-reduced-motion safety
reducedMotion = true;
viewTransitionCalls = 0;
k.setThemeMode("dark");
assert.equal(viewTransitionCalls, 0, "reduced motion skips startViewTransition");
const rmDetails = createNode("DETAILS");
assert.equal(k.animateSmoothDetailsToggle(rmDetails, {}), false, "reduced motion skips smooth <details> WAAPI");
reducedMotion = false;

// Local schedule deletion opens KokonutUI confirm sheet & supports Undo
(async () => {
  k.state.view = "personal";
  k.state.localSchedule.items = [{
    id: "loc-del-1",
    type: "event",
    termCode: "2026-2027-1",
    title: "测试删除日程",
    enabled: true,
    createdAt: 1,
    updatedAt: 1,
    event: { date: "2026-12-15", allDay: true, startSection: null, endSection: null, startTime: "", endTime: "" }
  }];
  const delBtn = createNode("BUTTON");
  delBtn.dataset.localScheduleId = "loc-del-1";
  k.contentActionHandlers["delete-local-schedule"](delBtn);
  assert.ok(k.state.confirmDialog && k.state.confirmDialog.title.includes("测试删除日程"), "delete opens custom confirm modal");
  assert.ok(contentEl.innerHTML.includes('class="detail-modal confirm-dialog-modal"'));
  await k.contentActionHandlers["accept-confirm-dialog"]();
  assert.equal(k.state.confirmDialog, null);
  assert.equal(k.state.localSchedule.items.some((x) => x.id === "loc-del-1"), false, "accepting confirm removes item");
  const delUndo = documentMock.querySelector(".kokonut-undo-pill");
  assert.ok(delUndo, "deleting custom schedule shows circular Undo pill");
  await delUndo.querySelector(".undo-pill-btn").dispatch("click");
  assert.equal(k.state.localSchedule.items.some((x) => x.id === "loc-del-1"), true, "Undo restores deleted custom schedule");

  // ── v0.3.145 / Android 0.1.126 UI Polish, Performance & Refresh Rate Checks ─
  const compactMoocHtml = k.renderMoocTaskCard({
    tid: 77701,
    kind: "homework",
    title: "第十一周 狭义相对论（II）作业",
    courseName: "大学物理（二）",
    chapterName: "第十一周",
    statusKey: "peer-review",
    statusLabel: "互评中（已提交）",
    manualPhase: "peer-review",
    countdownText: "互评剩 34 小时",
    urgent: true,
    activeDeadline: Date.now() + 34 * 3600 * 1000,
    listUrl: "https://www.icourse163.org/learn/NEU-1"
  });
  assert.equal(compactMoocHtml.includes("课程列表"), false, "MOOC task card must omit redundant 课程列表 button");
  assert.equal(compactMoocHtml.includes('data-action="open-mooc-url"'), false, "MOOC task card must not render open-mooc-url button");
  assert.ok(compactMoocHtml.includes("mooc-manual-btn") && compactMoocHtml.includes("标为已互评"));

  k.state.confirmDialog = { title: "删除“11”？", message: "确定删除", cancelLabel: "取消", confirmLabel: "确认删除" };
  const trashModalHtml = k.renderConfirmDialogModal();
  k.state.confirmDialog = null;
  assert.equal(trashModalHtml.includes("h10Z"), false, "Confirm modal trash SVG must not use malformed h10Z path");
  assert.ok(trashModalHtml.includes('<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>'), "Confirm modal uses symmetric Lucide Trash2 icon");

  k.state.mooc.tasks = [{
    tid: 77702,
    kind: "homework",
    title: "第十一周 狭义相对论（II）作业",
    courseName: "大学物理（二）",
    statusKey: "peer-review",
    statusLabel: "互评中（已提交）",
    countdownText: "互评剩 34 小时",
    urgent: true,
    activeDeadline: Date.now() + 34 * 3600 * 1000
  }];
  k.state.notificationModalOpen = true;
  const notifModalHtml = k.renderNotificationModal();
  k.state.notificationModalOpen = false;
  assert.ok(notifModalHtml.includes("notification-center-row") && notifModalHtml.includes("notif-time-pill") && notifModalHtml.includes("notif-source-tag"), "Notification center modal uses single-line notif-time-pill rows");
  assert.equal(notifModalHtml.includes("button-soft"), false, "Notification center modal avoids multi-line button-soft pills");

  assert.equal(/elements\.content\.innerHTML\s*\+=/.test(code), false, "dashboard.js must avoid elements.content.innerHTML += double-parse");
  assert.equal(/@keyframes\s+kokonut-pulse-(?:emerald|orange)/.test(css), false, "dashboard.css must avoid infinite box-shadow pulse keyframes");
  assert.ok(css.includes(".android-shell :is(.app-toolbar, .mobile-bottom-nav"), "dashboard.css disables expensive blur overdraw on Android chrome");
  assert.ok(mainActivity.includes("preferredDisplayModeId"), "MainActivity.java requests preferredDisplayModeId for OEM high refresh rate");
  assert.ok(mainActivity.includes("applyHighRefreshRateToWebView(moocWebView)"), "MainActivity.java applies high refresh rate to moocWebView");
  assert.ok(mainActivity.includes("DisplayManager.DisplayListener") && mainActivity.includes("unregisterAdaptiveRefreshListener"), "MainActivity.java tracks display refresh changes dynamically");

  // ── v0.3.146 / Android 0.1.127 4 Signature KokonutUI Components Checks ──────
  // 1. Slide-to-Confirm on ALL delete/destructive actions
  assert.ok(trashModalHtml.includes('data-slide-confirm="1"') && trashModalHtml.includes('role="slider"') && trashModalHtml.includes("slide-confirm-thumb") && trashModalHtml.includes("slide-confirm-fill"), "Confirm modal uses KokonutUI Slide-to-Confirm slider");
  assert.equal(trashModalHtml.includes("data-action=\"accept-confirm-dialog\""), false, "Confirm modal removes static red delete button");
  for (const destructiveAction of [
    "delete-day-move",
    "clear-local-schedule",
    "clear-personal-cache",
    "clear-mooc-cache",
    "clear-mooc-credentials",
    "clear-calendar-settings"
  ]) {
    k.state.confirmDialog = null;
    const triggerBtn = createNode("BUTTON");
    triggerBtn.dataset.action = destructiveAction;
    k.contentActionHandlers[destructiveAction](triggerBtn, { isTrusted: true, detail: 1 }, destructiveAction);
    assert.ok(k.state.confirmDialog, `${destructiveAction} opens Slide-to-Confirm dialog instead of instant wipe`);
    k.state.confirmDialog = null;
  }

  // 2. MOOC Tear-Button ticket cards (tear stub for pending, torn state + undo for done)
  assert.ok(compactMoocHtml.includes("mooc-ticket-card") && compactMoocHtml.includes("mooc-ticket-perf") && compactMoocHtml.includes("mooc-perf-hole") && compactMoocHtml.includes('data-tear-stub="1"'), "MOOC pending card renders perforated Tear-Button ticket");
  const tornMoocHtml = k.renderMoocTaskCard({
    tid: 77703,
    kind: "homework",
    title: "已撕票作业",
    courseName: "大学物理（二）",
    statusKey: "done",
    statusLabel: "已手动标为完成",
    manualDone: true,
    manualPhase: "submit"
  });
  assert.ok(tornMoocHtml.includes("mooc-ticket-card is-done is-torn") && tornMoocHtml.includes("已撕票") && tornMoocHtml.includes("撤销完成"), "MOOC done card renders torn ticket edge and undo control");
  assert.equal(tornMoocHtml.includes('data-tear-stub="1"'), false, "Done MOOC ticket omits detachable stub");

  // 3. Particle-Button across all save modals & settings
  k.state.localSchedule.dayMovesOpen = true;
  assert.ok(k.renderDayMovesModal().includes('data-action="save-day-move"') && k.renderDayMovesModal().includes("particle-save-btn"));
  k.state.localSchedule.dayMovesOpen = false;
  k.state.campus.code = "";
  k.state.campus.promptOpen = true;
  assert.ok(k.renderCampusPromptModal().includes('data-action="save-campus-prompt"') && k.renderCampusPromptModal().includes("particle-save-btn"));
  k.state.campus.promptOpen = false;
  k.state.moocAuth.modalOpen = true;
  const moocModalHtml = k.renderMoocAccountModal();
  assert.ok(moocModalHtml.includes("save-mooc-credentials") && moocModalHtml.includes("save-and-login-mooc") && (moocModalHtml.match(/particle-save-btn/g) || []).length >= 2);
  k.state.moocAuth.modalOpen = false;
  k.state.localSchedule.editorOpen = true;
  k.state.localSchedule.draft = { id: "d1", type: "event", title: "x", event: {} };
  assert.ok(k.localScheduleEditorMarkup().includes('data-action="save-local-schedule"') && k.localScheduleEditorMarkup().includes("particle-save-btn"));
  k.state.localSchedule.editorOpen = false;
  const settingsHtmlAll = k.renderSettings();
  assert.ok((settingsHtmlAll.match(/particle-save-btn/g) || []).length >= 3, "Settings save actions use Particle-Button");

  // 4. Currency-Transfer vertical stepper CSS & structure + Home-only session footer & tab data reuse
  assert.ok(css.includes(".android-session-stepper") && css.includes(".session-rail-fill") && css.includes("--session-rail-progress"));
  assert.ok(css.includes(".slide-to-confirm") && css.includes(".mooc-ticket-stub") && css.includes(".particle-save-btn"));
  k.state.connected = true;
  k.state.fatalError = "";
  k.state.errors = [];
  k.state.termCode = "2026-2027-1";
  k.setFreshSyncForTest(Date.now(), "2026-2027-1");
  assert.equal(k.hasFreshAcademicDataForCurrentTerm(), true, "Fresh live sync enables tab data reuse");
  k.state.termCode = "2026-2027-2";
  assert.equal(k.hasFreshAcademicDataForCurrentTerm(), false, "Changing term invalidates reuse so new term refreshes");
  k.state.termCode = "2026-2027-1";
  k.state.errors = [{ name: "成绩" }];
  assert.equal(k.hasFreshAcademicDataForCurrentTerm(), false, "Partial errors disable reuse so retry refreshes");
  k.state.errors = [];
  k.setFreshSyncForTest(0, "");

  // ── v0.3.148 / Android 0.1.129 Details Collapse, MOOC Search & Custom Select ──
  const collapseDetails = createNode("DETAILS");
  collapseDetails.className = "settings-group";
  collapseDetails.open = true;
  const collapseSummary = createNode("SUMMARY");
  const collapseBody = createNode("DIV");
  collapseBody.className = "settings-group-body";
  collapseDetails.appendChild(collapseSummary);
  collapseDetails.appendChild(collapseBody);
  contentEl.appendChild(collapseDetails);
  const prevGetComputed = context.getComputedStyle;
  context.getComputedStyle = () => ({ opacity: "1", paddingTop: "0px", paddingBottom: "18px", marginTop: "12px", marginBottom: "0px" });
  assert.equal(k.animateSmoothDetailsToggle(collapseDetails, { preventDefault() {} }), true);
  assert.equal(collapseDetails.classList.contains("is-closing"), true, "collapse immediately sets is-closing for smooth chevron rotation");
  assert.equal(collapseBody.animations.length, 1);
  const closeFrames = collapseBody.animations[0].frames;
  assert.equal(closeFrames[0].paddingBottom, "18px");
  assert.equal(closeFrames[0].marginTop, "12px");
  assert.equal(closeFrames[1].height, "0px");
  assert.equal(closeFrames[1].paddingBottom, "0px");
  assert.equal(closeFrames[1].marginTop, "0px");
  const origCancel = collapseBody.animations[0].cancel.bind(collapseBody.animations[0]);
  let openDuringCancel = null;
  collapseBody.animations[0].cancel = () => {
    openDuringCancel = collapseDetails.open;
    origCancel();
  };
  collapseBody.animations[0].finish();
  await collapseBody.animations[0].finished;
  context.getComputedStyle = prevGetComputed;
  assert.equal(collapseDetails.open, false, "collapse sets details.open=false when animation finishes");
  assert.equal(openDuringCancel, false, "details.open becomes false BEFORE anim.cancel() to prevent 1-frame snap");
  collapseDetails.remove();

  assert.ok(css.includes(".mooc-filter-inputs .search-input-wrap input") && /padding:\s*0 34px 0 36px/.test(css), "MOOC search input keeps left padding >= 36px so magnifying glass never overlaps text");
  assert.ok(css.includes("display: flow-root;") && css.includes(".kselect-overlay"), "Details body uses flow-root and KokonutUI Custom Select styles exist");

  const testSelect = createNode("SELECT", "moocCourseFilter");
  testSelect.value = "c1";
  const opt1 = createNode("OPTION");
  opt1.value = "c1";
  opt1.textContent = "大学物理（二）";
  opt1.selected = true;
  const opt2 = createNode("OPTION");
  opt2.value = "c2";
  opt2.textContent = "模拟电子技术基础";
  const optHidden = createNode("OPTION");
  optHidden.value = "c3";
  optHidden.hidden = true;
  optHidden.textContent = "隐藏课程";
  testSelect.appendChild(opt1);
  testSelect.appendChild(opt2);
  testSelect.appendChild(optHidden);
  contentEl.appendChild(testSelect);

  let selectChangeCount = 0;
  testSelect.addEventListener("change", () => { selectChangeCount += 1; });

  mobileViewport = true;
  const downEv = documentMock.dispatch("mousedown", { target: testSelect, button: 0 });
  assert.equal(downEv.defaultPrevented, true, "mousedown on <select> prevents native OS popup");
  assert.equal(k.isCustomSelectOpen(), true, "custom select picker opens");
  const overlay = documentMock.getElementById("kokonutSelectOverlay");
  assert.ok(overlay && overlay.classList.contains("is-sheet"), "mobile uses KokonutUI bottom sheet");
  const optionButtons = overlay.querySelectorAll(".kselect-option");
  assert.equal(optionButtons.length, 2, "hidden <option> is excluded");
  assert.equal(optionButtons[0].classList.contains("is-selected"), true);
  overlay.dispatch("click", { target: optionButtons[1] });
  assert.equal(testSelect.value, "c2", "selecting custom option updates <select>.value");
  assert.equal(selectChangeCount, 1, "selecting custom option dispatches change event");

  // Long option list (>10 items) enables inline search filter & Android back closes picker
  const longSelect = createNode("SELECT", "termSelect");
  for (let i = 0; i < 12; i += 1) {
    const o = createNode("OPTION");
    o.value = `202${i}-1`;
    o.textContent = `202${i}-202${i + 1}学年秋季学期`;
    longSelect.appendChild(o);
  }
  longSelect.value = "2020-1";
  contentEl.appendChild(longSelect);
  assert.equal(k.openCustomSelectPicker(longSelect), true);
  const longOverlay = documentMock.getElementById("kokonutSelectOverlay");
  assert.ok(longOverlay.querySelector("#kselectSearchInput"), "long lists render inline filter");
  assert.equal(context.__handleAndroidBack(), true, "Android back closes open custom select sheet");
  assert.equal(k.isCustomSelectOpen(), false);
  testSelect.remove();
  longSelect.remove();
  mobileViewport = false;

  // .sr-only / disabled selects are never hijacked
  const srSelect = createNode("SELECT", "allMode");
  srSelect.className = "sr-only";
  const srEv = documentMock.dispatch("mousedown", { target: srSelect, button: 0 });
  assert.notEqual(srEv.defaultPrevented, true);

  console.log("kokonut motion tests: PASS");
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
