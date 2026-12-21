chrome.action.onClicked.addListener(() => {
  const dashboardUrl = new URL(chrome.runtime.getURL("dashboard.html"));
  dashboardUrl.searchParams.set("v", chrome.runtime.getManifest().version);
  chrome.tabs.create({
    url: dashboardUrl.toString()
  });
});

// 培养方案模块的部分接口会校验原系统页面注入的 WebVPN 会话标记，
// 直接从 extension:// 页面 fetch 会得到 403。这里仅在用户已经打开的
// 教务系统标签页中执行只读请求，复用该页面现有的 jQuery/WebVPN 会话，
// 不填写、不保存，也不提交任何教务信息。
//
// 注意：不要把任何学生的方案 ID、年级、专业或最低学分写在这里。
// 方案 ID 是教务系统按账号动态分配的，换账号后必须以原系统当前页面为准。
const PORTAL_URL = "https://webvpn.neu.edu.cn/http/62304135386136393339346365373340baf6bc2bc4cb43c8bc1d6f66c806db";
const CAMPUS_PORTAL_URL = "https://jwxt.neu.edu.cn/jwapp/sys/homeapp/*default/index.do";
const LOGIN_METHOD_WECHAT = "wechat";
const MOOC_ORIGIN = "https://www.icourse163.org";
const MOOC_HOME_URL = `${MOOC_ORIGIN}/home.htm`;
const MOOC_LOGIN_URL = `${MOOC_ORIGIN}/member/login.htm`;
const MOOC_CREDENTIALS_STORAGE_KEY = "zhizhang.moocCredentials.v1";
let moocAutoLoginInFlight = null;
const MOOC_READ_ONLY_PATHS = new Set([
  "/home.htm",
  "/web/j/memberBean.getUserInfoWithCreate.rpc",
  "/web/j/learnerCourseRpcBean.getMyLearnedCoursePanelList.rpc",
  "/web/j/courseBean.getLastLearnedMocTermDto.rpc",
  "/web/j/mocQuizRpcBean.getOpenQuizInfo.rpc",
  "/web/j/mocQuizRpcBean.getOpenHomeworkInfo.rpc"
]);

// 仅允许请求中国大学 MOOC 的只读列表/首页/元数据接口，绝不请求任何答题或交卷接口。
function isAllowedMoocReadOnlyUrl(urlText = "") {
  try {
    const parsed = new URL(String(urlText || ""));
    if (parsed.origin !== MOOC_ORIGIN) return false;
    return MOOC_READ_ONLY_PATHS.has(parsed.pathname) || /^\/spoc\/learn\/[^/?#]+$/.test(parsed.pathname);
  } catch {
    return false;
  }
}

// 仅允许在新标签页中打开慕课首页或测验与作业列表页，绝不打开具体测验/作业作答入口。
function isAllowedMoocSafeOpenUrl(urlText = "") {
  try {
    const parsed = new URL(String(urlText || ""));
    if (parsed.origin !== MOOC_ORIGIN) return false;
    const hash = String(parsed.hash || "");
    if (/^#\/learn\/(?:quiz|quizscore|hw|oj|exam)/i.test(hash)) return false;
    if (/\/(?:quiz|homework|hw|exam)/i.test(parsed.pathname)) return false;
    if (parsed.pathname === "/" || parsed.pathname === "/home.htm" || parsed.pathname === "/member/login.htm") return true;
    if (/^\/mooc\/learn\/[^/?#]+\/assessments$/.test(parsed.pathname)) return true;
    return /^\/(?:spoc\/)?learn\/[^/?#]+$/.test(parsed.pathname) && (!hash || hash === "#/learn/testlist");
  } catch {
    return false;
  }
}

async function getMoocCsrfKey() {
  if (!chrome.cookies?.get) return "";
  const readCookie = async () => {
    const cookie = await chrome.cookies.get({ url: `${MOOC_ORIGIN}/`, name: "NTESSTUDYSI" });
    return String(cookie?.value || "").trim();
  };
  let key = await readCookie();
  if (!key) {
    try {
      await fetch(MOOC_HOME_URL, { method: "GET", credentials: "include", cache: "no-store" });
      key = await readCookie();
    } catch {
      // 网络失败时保持为空，交由上层展示离线缓存或登录提示。
    }
  }
  return key;
}

async function performMoocFetch({ url, method = "GET", body = "", headers = {} } = {}) {
  const target = String(url || "").trim();
  if (!isAllowedMoocReadOnlyUrl(target)) {
    return { ok: false, status: -1, text: "", error: "仅允许访问中国大学 MOOC 只读列表接口" };
  }
  const upperMethod = String(method || "GET").toUpperCase();
  if (upperMethod !== "GET" && upperMethod !== "POST") {
    return { ok: false, status: -1, text: "", error: "不支持的 MOOC 请求方法" };
  }
  const response = await fetch(target, {
    method: upperMethod,
    credentials: "include",
    cache: "no-store",
    headers: headers && typeof headers === "object" ? headers : {},
    body: upperMethod === "GET" ? undefined : String(body || "")
  });
  return {
    ok: response.ok,
    status: response.status,
    text: await response.text()
  };
}

function maskMoocAccount(account = "") {
  const raw = String(account || "").trim();
  if (!raw) return "";
  if (/^1\d{10}$/.test(raw)) return `${raw.slice(0, 3)}****${raw.slice(-4)}`;
  const at = raw.indexOf("@");
  if (at > 1) {
    const local = raw.slice(0, at);
    return `${local.slice(0, Math.min(2, local.length))}***${raw.slice(at)}`;
  }
  return raw.length <= 3 ? "***" : `${raw.slice(0, 2)}***${raw.slice(-2)}`;
}

async function readMoocStoredCredentialsRaw() {
  if (!chrome.storage?.local) return { account: "", password: "", autoLogin: true };
  const stored = await chrome.storage.local.get(MOOC_CREDENTIALS_STORAGE_KEY);
  const entry = stored?.[MOOC_CREDENTIALS_STORAGE_KEY];
  if (!entry || typeof entry !== "object") return { account: "", password: "", autoLogin: true };
  return {
    account: String(entry.account || "").trim(),
    password: String(entry.password || ""),
    autoLogin: entry.autoLogin !== false
  };
}

async function getMoocCredentialState() {
  const saved = await readMoocStoredCredentialsRaw();
  const hasSaved = Boolean(saved.account && saved.password);
  return {
    ok: true,
    hasSaved,
    maskedAccount: hasSaved ? maskMoocAccount(saved.account) : "",
    autoLogin: saved.autoLogin !== false
  };
}

async function saveMoocCredentials({ account = "", password = "", autoLogin = true } = {}) {
  const trimmedAccount = String(account || "").trim();
  const rawPassword = String(password || "");
  if (!trimmedAccount) {
    return { ok: false, error: "请输入中国大学 MOOC 账号（手机号或邮箱）" };
  }
  const existing = await readMoocStoredCredentialsRaw();
  const effectivePassword = rawPassword || (existing.account === trimmedAccount ? existing.password : "");
  if (!effectivePassword) {
    return { ok: false, error: "请输入中国大学 MOOC 密码" };
  }
  if (!chrome.storage?.local) {
    return { ok: false, error: "扩展本地存储不可用" };
  }
  await chrome.storage.local.set({
    [MOOC_CREDENTIALS_STORAGE_KEY]: {
      account: trimmedAccount,
      password: effectivePassword,
      autoLogin: Boolean(autoLogin)
    }
  });
  return getMoocCredentialState();
}

async function clearMoocCredentials() {
  if (chrome.storage?.local) {
    await chrome.storage.local.remove(MOOC_CREDENTIALS_STORAGE_KEY);
  }
  return getMoocCredentialState();
}

async function verifyMoocLoggedInSession() {
  const csrfKey = await getMoocCsrfKey();
  if (!csrfKey) return false;
  try {
    const res = await fetch(`${MOOC_ORIGIN}/web/j/memberBean.getUserInfoWithCreate.rpc?csrfKey=${encodeURIComponent(csrfKey)}`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "edu-script-token": csrfKey
      },
      body: ""
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Number(data?.code) === 0 && Boolean(data?.result?.id);
  } catch {
    return false;
  }
}

async function clearStaleMoocCookies() {
  if (!chrome.cookies?.getAll || !chrome.cookies?.remove) return;
  try {
    const domains = ["icourse163.org", "reg.163.com"];
    for (const domain of domains) {
      const cookies = await chrome.cookies.getAll({ domain }).catch(() => []);
      for (const cookie of cookies) {
        if (!cookie?.name || !cookie?.domain) continue;
        const cleanDomain = String(cookie.domain).replace(/^\./, "");
        const scheme = cookie.secure ? "https://" : "http://";
        const url = `${scheme}${cleanDomain}${cookie.path || "/"}`;
        await chrome.cookies.remove({ url, name: cookie.name }).catch(() => undefined);
      }
    }
  } catch {
    // best-effort stale session cleanup
  }
}

async function runMoocAutoLogin({ background = true } = {}) {
  if (moocAutoLoginInFlight) return moocAutoLoginInFlight;
  moocAutoLoginInFlight = (async () => {
    const saved = await readMoocStoredCredentialsRaw();
    if (!saved.account || !saved.password) {
      return { ok: false, error: "尚未保存慕课账号和密码" };
    }
    if (await verifyMoocLoggedInSession()) {
      return { ok: true, alreadyLoggedIn: true };
    }
    await clearStaleMoocCookies();
    const tab = await chrome.tabs.create({ url: MOOC_LOGIN_URL, active: !background });
    if (!tab?.id) return { ok: false, error: "无法打开中国大学 MOOC 电脑版登录页" };
    const tabId = tab.id;
    let submitted = false;
    const deadline = Date.now() + 18000;

    while (Date.now() < deadline) {
      try {
        const results = await executePortalScript(tabId, {
          target: { tabId, allFrames: true },
          world: "MAIN",
          args: [saved.account, saved.password, submitted],
          func: (account, password, alreadySubmitted) => {
            const href = String(location.href || "");
            const isTop = window === window.top;
            const visible = (el) => {
              if (!el) return false;
              const style = window.getComputedStyle(el);
              const rect = el.getBoundingClientRect();
              return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
            };
            const setReactValue = (input, val) => {
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
              if (setter) setter.call(input, val);
              else input.value = val;
              input.dispatchEvent(new Event("input", { bubbles: true }));
              input.dispatchEvent(new Event("change", { bubbles: true }));
              input.dispatchEvent(new Event("blur", { bubbles: true }));
            };

            if (isTop && /^https:\/\/www\.icourse163\.org\//i.test(href) && !/\/member\/login\.htm/i.test(href)) {
              return { topReady: true, href };
            }

            if (isTop && /\/member\/login\.htm/i.test(href)) {
              const isPhone = /^1\d{10}$/.test(account);
              const tabs = Array.from(document.querySelectorAll(".ux-tabs-underline_hd li, .ux-urs-login-urs-tabs li, [role='tab']"));
              const desired = tabs.find((item) => {
                const txt = String(item.innerText || item.textContent || "");
                return isPhone ? /手机/.test(txt) : /邮箱|网易/.test(txt);
              });
              if (desired && !/z-sel|active/i.test(String(desired.className || ""))) {
                desired.click();
                return { switchedTab: true };
              }
            }

            const bodyText = String(document.body?.innerText || "");
            const hasVisibleChallenge = Array.from(document.querySelectorAll('[class*="yidun"], [class*="captcha"], .j-captcha, .nc-container, input[name*="captcha" i]')).some(visible)
              || (/拖动滑块|点击完成验证|安全验证|请输入短信验证码|人机验证/.test(bodyText) && /reg\.icourse163\.org|reg\.163\.com|icourse163\.org/i.test(href));
            if (hasVisibleChallenge) {
              return { challenge: true };
            }

            const errEl = Array.from(document.querySelectorAll('.ferrorhead, .u-error, .m-error, .j-error')).find(visible);
            if (errEl) {
              const errMsg = String(errEl.innerText || errEl.textContent || "").trim();
              if (/错误|不存在|频繁|失败|冻结|未注册/.test(errMsg)) {
                return { loginError: errMsg };
              }
            }

            const isPhoneAccount = /^1\d{10}$/.test(account);
            if (!isTop && /reg\.icourse163\.org|reg\.163\.com/i.test(href)) {
              const hasPhoneUi = Boolean(document.querySelector('#phoneipt, a.tab0'));
              const hasEmailUi = Boolean(document.querySelector('input.dlemail, input[data-type="email"]'));
              if (isPhoneAccount && !hasPhoneUi) return { waiting: true };
              if (!isPhoneAccount && !hasEmailUi) return { waiting: true };
            }

            const pwdInput = Array.from(document.querySelectorAll('input[type="password"], input[name="password"], input[name="passwd"]')).find(visible);
            if (!pwdInput) {
              const pwdSwitch = document.querySelector('a.tab0')
                || Array.from(document.querySelectorAll('a, span, button')).find((el) => visible(el) && /使用密码|密码登录|密码验证/.test(String(el.innerText || el.textContent || "")));
              if (pwdSwitch && visible(pwdSwitch)) {
                pwdSwitch.click();
                return { switchedPwdMode: true };
              }
              return { waiting: true };
            }

            const formScope = pwdInput.closest("form") || document;
            const userInput = isPhoneAccount
              ? (visible(formScope.querySelector('#phoneipt')) ? formScope.querySelector('#phoneipt') : Array.from(formScope.querySelectorAll('input[type="tel"], input[type="text"], input[name="phone"], input[name="email"]')).find((el) => visible(el) && el !== pwdInput))
              : Array.from(formScope.querySelectorAll('input.dlemail, input[data-type="email"], input[name="email"], input[type="email"], input[type="text"], input[name="username"]')).find((el) => visible(el) && el !== pwdInput);
            if (!userInput) return { waiting: true };

            if (!alreadySubmitted) {
              setReactValue(userInput, account);
              setReactValue(pwdInput, password);
              const unloginInput = formScope.querySelector('input#un-login, input[type="checkbox"]');
              if (unloginInput && !unloginInput.checked) unloginInput.click();
              const checkboxLabel = formScope.querySelector('.u-checkbox');
              if (checkboxLabel && !/u-checkbox-select/i.test(String(checkboxLabel.className || ""))) checkboxLabel.click();
              const submitBtn = isPhoneAccount
                ? (formScope.querySelector('a#submitBtn') || Array.from(formScope.querySelectorAll('a.u-loginbtn, button[type="submit"], button')).find((el) => visible(el) && /登\s*录|submit/i.test(String(el.innerText || el.textContent || el.value || ""))))
                : (formScope.querySelector('a#dologin') || Array.from(formScope.querySelectorAll('a.u-loginbtn, button[type="submit"], button')).find((el) => visible(el) && /登\s*录|submit/i.test(String(el.innerText || el.textContent || el.value || ""))));
              if (submitBtn && visible(submitBtn)) {
                submitBtn.click();
                return { submitted: true };
              }
            }
            return { waiting: true };
          }
        });

        const frames = results.map((r) => r?.result).filter(Boolean);
        if (frames.some((f) => f.challenge)) {
          await chrome.tabs.update(tabId, { active: true }).catch(() => undefined);
          return {
            ok: false,
            challengeRequired: true,
            message: "网易登录需要人工完成安全验证，已为你打开电脑版登录页"
          };
        }
        const errFrame = frames.find((f) => f.loginError);
        if (errFrame) {
          await chrome.tabs.update(tabId, { active: true }).catch(() => undefined);
          return { ok: false, error: errFrame.loginError };
        }
        if (frames.some((f) => f.submitted)) submitted = true;
        if (frames.some((f) => f.topReady) && await verifyMoocLoggedInSession()) {
          if (background) await chrome.tabs.remove(tabId).catch(() => undefined);
          return { ok: true, loggedIn: true };
        }
      } catch {
        // 标签页正在跳转或加载中，短暂等待后继续轮询。
      }
      await delay(450);
    }

    if (await verifyMoocLoggedInSession()) {
      if (background) await chrome.tabs.remove(tabId).catch(() => undefined);
      return { ok: true, loggedIn: true };
    }
    await chrome.tabs.update(tabId, { active: true }).catch(() => undefined);
    return {
      ok: false,
      challengeRequired: true,
      message: "自动登录需要你确认或完成验证，已为你打开电脑版登录页"
    };
  })().finally(() => {
    moocAutoLoginInFlight = null;
  });
  return moocAutoLoginInFlight;
}
const CURRICULUM_PENDING_KEY = "zhizhang.curriculumBootstrap";
const CURRICULUM_PENDING_MAX_AGE_MS = 10 * 60 * 1000;
const CURRICULUM_NAVIGATION_TIMEOUT_MS = 18000;
const COURSE_OUTLINE_NAVIGATION_TIMEOUT_MS = 18000;
let curriculumPendingFallback = null;
let curriculumBootstrapInFlight = null;
const curriculumResumeLocks = new Map();
let courseOutlineBootstrapInFlight = null;

function isWebVpnPortalUrl(url = "") {
  return /^https:\/\/webvpn\.neu\.edu\.cn\//i.test(String(url || ""));
}

function isSchoolPortalUrl(url = "") {
  return isWebVpnPortalUrl(url)
    || /^https?:\/\/jwxt\.neu\.edu\.cn\//i.test(String(url || ""))
    || /^https:\/\/pass\.neu\.edu\.cn\//i.test(String(url || ""));
}

function isCurriculumPageIdentity(url = "", title = "") {
  const identity = `${String(url || "")} ${String(title || "")}`;
  const moduleUrl = /(?:pyfagl|pyfaglepg|pyfacx|pyfakz|pyfadm|pyfa)/i.test(String(url || ""));
  const moduleTitle = /培养方案查询|培养方案管理|培养计划/.test(String(title || ""))
    && !/首页|home|portal/i.test(String(title || ""));
  return moduleUrl || moduleTitle || /pyfagl|pyfaglepg|pyfacx|pyfakz|pyfa/i.test(identity);
}

function isCourseOutlinePageIdentity(url = "", title = "") {
  const identity = `${String(url || "")} ${String(title || "")}`;
  return /(?:kcdgwhgl|dgcx|课程大纲查询|课程大纲)/i.test(identity);
}

async function findLatestPortalTab(preferredTabId = null, preferredModule = "curriculum") {
  const tabs = await chrome.tabs.query({
    url: [
      "https://webvpn.neu.edu.cn/*",
      "https://jwxt.neu.edu.cn/*",
      "http://jwxt.neu.edu.cn/*",
      "https://pass.neu.edu.cn/*"
    ]
  });
  const portalTabs = tabs
    .filter((item) => item.id && isSchoolPortalUrl(item.url))
    .sort((left, right) => {
      const preferredDelta = Number(right.id === Number(preferredTabId)) - Number(left.id === Number(preferredTabId));
      if (preferredDelta) return preferredDelta;
      // 当前活动的 WebVPN 标签页优先；否则优先最近访问且已经进入原系统模块的页面。
      const activeDelta = Number(Boolean(right.active)) - Number(Boolean(left.active));
      if (activeDelta) return activeDelta;
      const outlineDelta = Number(isCourseOutlinePageIdentity(right.url, right.title))
        - Number(isCourseOutlinePageIdentity(left.url, left.title));
      const curriculumDelta = Number(isCurriculumPageIdentity(right.url, right.title))
        - Number(isCurriculumPageIdentity(left.url, left.title));
      // Keep the two portal workflows from stealing each other's tab when
      // both the curriculum and course-outline pages are open.  The default
      // remains the legacy curriculum preference for all existing callers.
      const moduleDelta = preferredModule === "outline" ? outlineDelta : curriculumDelta;
      if (moduleDelta) return moduleDelta;
      const secondaryDelta = preferredModule === "outline" ? curriculumDelta : outlineDelta;
      if (secondaryDelta) return secondaryDelta;
      return Number(right.lastAccessed || 0) - Number(left.lastAccessed || 0);
    });
  return portalTabs[0] || null;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function executePortalScript(tabId, details, timeoutMs = 4000) {
  const invoke = (limit) => {
    let timer = null;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("原系统页面响应超时");
        error.code = "PORTAL_SCRIPT_TIMEOUT";
        reject(error);
      }, limit);
    });
    return Promise.race([
      chrome.scripting.executeScript({
        ...details,
        target: { ...(details.target || {}), tabId }
      }),
      timeout
    ]).finally(() => clearTimeout(timer));
  };
  try {
    return await invoke(timeoutMs);
  } catch (error) {
    if (error?.code !== "PORTAL_SCRIPT_TIMEOUT") throw error;
    // Edge 会让长时间未激活的 WebVPN 标签页进入睡眠状态；先唤醒一次，
    // 再重试注入，避免整个自动流程无限等待。
    try {
      await chrome.tabs.update(tabId, { active: true });
      await delay(180);
    } catch {
      // 继续让第二次注入给出实际错误。
    }
    return invoke(Math.max(timeoutMs, 8000));
  }
}

async function selectPortalQrLogin(tabId) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 15000) {
    try {
      const result = await executePortalScript(tabId, {
        target: { tabId, allFrames: true },
        world: "MAIN",
        func: () => {
          const href = String(location.href || "");
          if (!/\/tpass\/login/i.test(href)) return { loginPage: false, selected: false };
          const tab = document.getElementById("qrcode_login");
          if (tab && typeof tab.click === "function") {
            tab.click();
            return { loginPage: true, selected: true };
          }
          return { loginPage: true, selected: false };
        }
      });
      if (result.some((item) => item?.result?.selected)) return true;
    } catch {
      // 原系统页面可能仍在跳转或脚本尚未加载，继续短暂等待。
    }
    await delay(250);
  }
  return false;
}

async function openPortalLogin(method, url) {
  const target = String(url || "").trim() || PORTAL_URL;
  const tab = await chrome.tabs.create({ url: target, active: true });
  if (!tab?.id) return { ok: false, error: "无法打开教务系统登录页" };
  if (method === LOGIN_METHOD_WECHAT) {
    const selected = await selectPortalQrLogin(tab.id);
    return {
      ok: true,
      tabId: tab.id,
      selected,
      message: selected ? "已打开原系统二维码登录页" : "已打开原系统，二维码标签仍可在页面中手动切换"
    };
  }
  return { ok: true, tabId: tab.id, message: "已打开原系统账号登录页" };
}

async function navigatePortalTabToCurriculum(tabId) {
  const clickedLabels = [];
  let clicked = false;
  let lastClickedLabel = "";
  let lastError = "";
  const startedAt = Date.now();
  while (Date.now() - startedAt < CURRICULUM_NAVIGATION_TIMEOUT_MS) {
    let attemptedLabel = "";
    try {
      // 先只读检查所有 frame，再从所有候选中选出一个 frame 和一个入口。
      // 旧实现会让每个 frame 各自 click 一次，首页/嵌套菜单因此可能被重复触发。
      const result = await executePortalScript(tabId, {
        target: { tabId, allFrames: true },
        world: "MAIN",
        args: [clickedLabels],
        func: (ignoredLabels) => {
          const href = String(location.href || "");
          const title = String(document.title || "");
          const bodyText = String(document.body?.innerText || "").slice(0, 2600);
          const moduleUrl = /(?:pyfagl|pyfaglepg|pyfacx|pyfakz|pyfadm|pyfa)/i.test(href);
          const moduleTitle = /培养方案查询|培养方案管理|培养计划/.test(title)
            && !/首页|home|portal/i.test(title);
          const already = moduleUrl || moduleTitle;
          const loginByUrl = /(?:\/tpass\/login|\/login(?:[/?#]|$))/i.test(href);
          const loginText = /统一身份认证|用户登录|账号登录|用户名|密码/.test(`${title} ${bodyText}`);
          const hasPassword = Boolean(document.querySelector("input[type='password'],input[name*='pass' i],#password"));
          if (loginByUrl || (hasPassword && loginText)) {
            return { loginRequired: true, pageUrl: href, title };
          }
          if (already) return { already: true, label: "培养方案页面", pageUrl: href, title };

          const visible = (element) => {
            const style = window.getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            return style.display !== "none"
              && style.visibility !== "hidden"
              && rect.width > 0
              && rect.height > 0;
          };
          const labels = ["培养方案查询", "培养方案管理", "培养方案", "培养计划", "培养"];
          const selector = "a,button,[role='button'],[onclick],li,div,span,[class*='application'],[class*='Application'],[class*='item'],[class*='Item'],[class*='card'],[class*='Card'],[class*='menu'],[class*='Menu'],[class*='nav'],[class*='Nav']";
          const targetSelector = "a,button,[role='button'],[onclick],li,[class*='application'],[class*='Application'],[class*='item'],[class*='Item'],[class*='card'],[class*='Card'],[class*='menu'],[class*='Menu'],[class*='nav'],[class*='Nav']";
          const normalize = (value) => String(value || "").replace(/\s+/g, " ").trim();
          const candidates = [];
          const seen = new Set();
          Array.from(document.querySelectorAll(selector)).forEach((element) => {
            // 教务系统首页的菜单由 React 事件委托驱动，真正带文字的 div/span
            // 本身没有 onclick 属性；直接 click 文本节点会向上冒泡到应用卡片。
            // 仍保留 targetSelector 作为候选优先级信息，但不强制把文本节点
            // 替换成可能包含整块页面文本的祖先节点。
            const target = element;
            if (!target || !visible(target)) return;
            const text = normalize(target.innerText || target.textContent || "");
            if (!text || text.length > 96) return;
            const label = labels.find((item) => text === item || text.includes(item));
            if (!label || ignoredLabels.includes(label)) return;
            const key = `${label}|${text}`;
            if (seen.has(key)) return;
            seen.add(key);
            const rank = labels.indexOf(label);
            const exact = text === label;
            const targetClass = typeof target.className === "string" ? target.className : "";
            const interactive = /^(A|BUTTON|LI)$/i.test(target.tagName || "")
              || target.hasAttribute?.("role")
              || target.hasAttribute?.("onclick")
              || target.closest?.(targetSelector)
              || /application|item|card|menu|nav|click/i.test(targetClass);
            candidates.push({
              label,
              text,
              score: (labels.length - rank) * 1000
                + (exact ? 300 : 0)
                + (interactive ? 120 : 0)
                - Math.min(text.length, 96) / 10
            });
          });
          candidates.sort((left, right) => right.score - left.score);
          return { candidates: candidates.slice(0, 8), pageUrl: href, title };
        }
      });
      const frameResults = result
        .map((item) => item?.result ? { ...item.result, frameId: item.frameId } : null)
        .filter(Boolean);
      const readyFrame = frameResults.find((item) => item.already);
      if (readyFrame) {
        return { ready: true, already: true, label: readyFrame.label, pageUrl: readyFrame.pageUrl };
      }
      if (frameResults.some((item) => item.loginRequired)) {
        const loginFrame = frameResults.find((item) => item.loginRequired);
        return { ready: false, loginRequired: true, pageUrl: loginFrame?.pageUrl || "" };
      }
      const chosen = frameResults
        .flatMap((item) => (item.candidates || []).map((candidate) => ({ ...candidate, frameId: item.frameId, pageUrl: item.pageUrl })))
        .sort((left, right) => right.score - left.score)[0];
      if (chosen) {
        attemptedLabel = chosen.label || "";
        const clickResult = await executePortalScript(tabId, {
          target: { tabId, frameIds: [chosen.frameId] },
          world: "MAIN",
          args: [chosen.label, chosen.text],
          func: (requestedLabel, requestedText) => {
            const labels = ["培养方案查询", "培养方案管理", "培养方案", "培养计划", "培养"];
            const selector = "a,button,[role='button'],[onclick],li,div,span,[class*='application'],[class*='Application'],[class*='item'],[class*='Item'],[class*='card'],[class*='Card'],[class*='menu'],[class*='Menu'],[class*='nav'],[class*='Nav']";
            const targetSelector = "a,button,[role='button'],[onclick],li,[class*='application'],[class*='Application'],[class*='item'],[class*='Item'],[class*='card'],[class*='Card'],[class*='menu'],[class*='Menu'],[class*='nav'],[class*='Nav']";
            const normalize = (value) => String(value || "").replace(/\s+/g, " ").trim();
            const visible = (element) => {
              const style = window.getComputedStyle(element);
              const rect = element.getBoundingClientRect();
              return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
            };
            const candidates = [];
            const seen = new Set();
            Array.from(document.querySelectorAll(selector)).forEach((element) => {
              const target = element;
              if (!target || !visible(target)) return;
              const text = normalize(target.innerText || target.textContent || "");
              const label = labels.find((item) => text === item || text.includes(item));
              if (!label || label !== requestedLabel || text !== requestedText) return;
              const key = `${label}|${text}`;
              if (seen.has(key)) return;
              seen.add(key);
              const rank = labels.indexOf(label);
              const exact = text === label;
              const targetClass = typeof target.className === "string" ? target.className : "";
              const interactive = /^(A|BUTTON|LI)$/i.test(target.tagName || "")
                || target.hasAttribute?.("role")
                || target.hasAttribute?.("onclick")
                || /application|item|card|menu|nav|click/i.test(targetClass);
              candidates.push({ target, score: (labels.length - rank) * 1000 + (exact ? 300 : 0) + (interactive ? 120 : 0) - Math.min(text.length, 96) / 10 });
            });
            const chosen = candidates.sort((left, right) => right.score - left.score)[0];
            if (!chosen?.target || typeof chosen.target.click !== "function") return { clicked: false };
            chosen.target.click();
            return { clicked: true, label: requestedLabel, text: requestedText, pageUrl: location.href };
          }
        });
        const click = clickResult.find((item) => item?.result?.clicked)?.result;
        if (click?.clicked) {
          clicked = true;
          lastClickedLabel = click.label || lastClickedLabel;
          if (click.label && !clickedLabels.includes(click.label)) clickedLabels.push(click.label);
        }
      }
    } catch (error) {
      lastError = error?.message || "页面尚未完成加载";
      // React/Vue 菜单点击可能恰好替换整个 frame，Chrome 会把一次已经
      // 发出的 click 报成“Frame ... was removed”。把这次 click 记入阶段
      // 状态，下一轮重新扫描新 frame，而不是重复点击或直接失败。
      if (attemptedLabel && /frame with id .*removed/i.test(lastError)) {
        clicked = true;
        lastClickedLabel = attemptedLabel;
        if (!clickedLabels.includes(attemptedLabel)) clickedLabels.push(attemptedLabel);
      }
    }
    await delay(450);
  }
  // 菜单点击可能在返回结果前替换主 frame；最后再做一次只读确认，
  // 避免把已经进入培养方案的标签页误报成失败。
  try {
    const finalState = await inspectPortalTabState(tabId);
    if (finalState.ready) return { ready: true, already: true, pageUrl: finalState.pageUrl };
    if (finalState.loginRequired) return { ready: false, loginRequired: true, pageUrl: finalState.pageUrl };
  } catch {
    // 由上层展示友好的重试和手动路径。
  }
  return {
    ready: false,
    clicked,
    label: lastClickedLabel,
    error: lastError
  };
}

async function inspectPortalTabState(tabId) {
  try {
    const result = await executePortalScript(tabId, {
      target: { tabId, allFrames: true },
      world: "MAIN",
      func: () => {
        const href = String(location.href || "");
        const title = String(document.title || "");
        const bodyText = String(document.body?.innerText || "").slice(0, 1800);
          const curriculum = /(?:pyfagl|pyfaglepg|pyfacx|pyfakz|pyfadm|pyfa)/i.test(`${href} ${title}`)
            || (/培养方案查询|培养方案管理|培养计划/.test(title) && !/首页|home|portal/i.test(title));
          const courseOutline = /(?:kcdgwhgl|dgcx|课程大纲查询|课程大纲)/i.test(`${href} ${title}`);
        const loginByUrl = /(?:\/tpass\/login|\/login(?:[/?#]|$))/i.test(href);
        const loginText = /统一身份认证|用户登录|账号登录|用户名|密码/.test(`${title} ${bodyText}`);
        const hasPassword = Boolean(document.querySelector("input[type='password'],input[name*='pass' i],#password"));
          return {
            curriculum,
            courseOutline,
            loginRequired: loginByUrl || (hasPassword && loginText),
          pageUrl: href,
          title
        };
      }
    });
    const values = result.map((item) => item?.result).filter(Boolean);
    const ready = values.find((item) => item.curriculum);
    const outline = values.find((item) => item.courseOutline);
    const login = values.find((item) => item.loginRequired);
    return {
      ready: Boolean(ready),
      courseOutlineReady: Boolean(outline),
      loginRequired: !ready && Boolean(login),
      courseOutlinePage: outline?.pageUrl || "",
      pageUrl: ready?.pageUrl || login?.pageUrl || values[0]?.pageUrl || "",
      title: ready?.title || login?.title || values[0]?.title || ""
    };
  } catch (error) {
    return { ready: false, loginRequired: false, error: error?.message || "原系统页面尚未完成加载" };
  }
}


async function navigatePortalTabToCourseOutline(tabId) {
  const labels = ["课程大纲查询", "课程大纲", "课程查询", "培养"];
  const clickedLabels = [];
  let lastError = "";
  const startedAt = Date.now();
  while (Date.now() - startedAt < COURSE_OUTLINE_NAVIGATION_TIMEOUT_MS) {
    try {
      const result = await executePortalScript(tabId, {
        target: { tabId, allFrames: true },
        world: "MAIN",
        args: [clickedLabels],
        func: (ignoredLabels) => {
          const href = String(location.href || "");
          const title = String(document.title || "");
          const bodyText = String(document.body?.innerText || "").slice(0, 1800);
          const headingText = Array.from(document.querySelectorAll("h1,h2,h3,[role='heading']"))
            .map((element) => String(element.innerText || element.textContent || "").replace(/\s+/g, " ").trim())
            .filter(Boolean);
          if (/(?:kcdgwhgl|dgcx)/i.test(`${href} ${title}`)
            || headingText.some((text) => text === "课程大纲查询" || text === "课程大纲")) {
            return { ready: true };
          }
          const loginByUrl = /(?:\/tpass\/login|\/login(?:[/?#]|$))/i.test(href);
          const loginText = /统一身份认证|用户登录|账号登录|用户名|密码/.test(`${title} ${bodyText}`);
          if (loginByUrl || (document.querySelector("input[type='password'],input[name*='pass' i],#password") && loginText)) {
            return { loginRequired: true };
          }
          const labels = ["课程大纲查询", "课程大纲", "课程查询", "培养"];
          const normalize = (value) => String(value || "").replace(/\s+/g, " ").trim();
          const candidates = [];
          const selector = "a,button,[role='button'],[onclick],li,div,span,[class*='item'],[class*='menu'],[class*='nav'],[class*='card']";
          Array.from(document.querySelectorAll(selector)).forEach((element) => {
            const text = normalize(element.innerText || element.textContent || "");
            const label = labels.find((item) => text === item || text.includes(item));
            if (!label || ignoredLabels.includes(label) || text.length > 90) return;
            const style = window.getComputedStyle?.(element);
            const rect = element.getBoundingClientRect?.();
            if (style && (style.display === "none" || style.visibility === "hidden")) return;
            if (rect && (!rect.width || !rect.height)) return;
            const interactive = /^(A|BUTTON|LI)$/i.test(element.tagName || "")
              || element.hasAttribute?.("role")
              || /item|menu|nav|card|click/i.test(String(element.className || ""));
            candidates.push({ label, text, score: (labels.length - labels.indexOf(label)) * 1000 + (text === label ? 250 : 0) + (interactive ? 100 : 0) - text.length / 10 });
          });
          candidates.sort((left, right) => right.score - left.score);
          return { candidates: candidates.slice(0, 6) };
        }
      });
      const frameResults = result.map((item) => item?.result ? { ...item.result, frameId: item.frameId } : null).filter(Boolean);
      if (frameResults.some((item) => item.ready)) return { ready: true };
      if (frameResults.some((item) => item.loginRequired)) return { loginRequired: true };
      const chosen = frameResults
        .flatMap((item) => (item.candidates || []).map((candidate) => ({ ...candidate, frameId: item.frameId })))
        .sort((left, right) => right.score - left.score)[0];
      if (chosen) {
        const clickResult = await executePortalScript(tabId, {
          target: { tabId, frameIds: [chosen.frameId] },
          world: "MAIN",
          args: [chosen.label, chosen.text],
          func: (requestedLabel, requestedText) => {
            const normalize = (value) => String(value || "").replace(/\s+/g, " ").trim();
            const selector = "a,button,[role='button'],[onclick],li,div,span,[class*='item'],[class*='menu'],[class*='nav'],[class*='card']";
            const target = Array.from(document.querySelectorAll(selector)).find((element) => {
              const text = normalize(element.innerText || element.textContent || "");
              return text === requestedText && text.includes(requestedLabel);
            });
            if (!target || typeof target.click !== "function") return false;
            target.click();
            return true;
          }
        });
        if (clickResult.some((item) => item?.result === true) && !clickedLabels.includes(chosen.label)) clickedLabels.push(chosen.label);
      }
    } catch (error) {
      lastError = error?.message || "原系统页面尚未完成加载";
    }
    await delay(450);
  }
  try {
    const finalState = await inspectPortalTabState(tabId);
    if (finalState.courseOutlineReady) return { ready: true };
    if (finalState.loginRequired) return { loginRequired: true };
  } catch {
    // 上层返回可操作的重试提示。
  }
  return { ready: false, error: lastError || "没有识别到课程大纲入口，请在原系统进入“培养 → 课程查询 → 课程大纲查询”后重试" };
}

async function startCourseOutlineBootstrap(preferredTabId = null) {
  if (courseOutlineBootstrapInFlight) return courseOutlineBootstrapInFlight;
  courseOutlineBootstrapInFlight = (async () => {
    let tab = await findLatestPortalTab(preferredTabId, "outline");
    if (!tab?.id) tab = await chrome.tabs.create({ url: PORTAL_URL, active: false });
    if (!tab?.id) return { ok: false, status: "failed", error: "无法打开教务系统页面" };
    const current = await inspectPortalTabState(tab.id);
    if (current.loginRequired) return { ok: false, status: "login-required", tabId: tab.id, error: "请先在原系统完成登录" };
    if (current.courseOutlineReady) return { ok: true, status: "ready", tabId: tab.id };
    const navigation = await navigatePortalTabToCourseOutline(tab.id);
    if (navigation.loginRequired) return { ok: false, status: "login-required", tabId: tab.id, error: "请先在原系统完成登录" };
    if (!navigation.ready) return { ok: false, status: "failed", tabId: tab.id, error: navigation.error || "无法进入课程大纲查询" };
    return { ok: true, status: "ready", tabId: tab.id };
  })();
  try {
    return await courseOutlineBootstrapInFlight;
  } finally {
    courseOutlineBootstrapInFlight = null;
  }
}

async function openCourseOutlinePortalPage(preferredTabId = null) {
  const result = await startCourseOutlineBootstrap(preferredTabId);
  if (result?.tabId) await activatePortalTab(result.tabId);
  return result;
}


async function getCurriculumPending() {
  let pending = null;
  try {
    const stored = await chrome.storage.session.get(CURRICULUM_PENDING_KEY);
    pending = stored?.[CURRICULUM_PENDING_KEY] || null;
  } catch {
    pending = curriculumPendingFallback;
  }
  if (!pending && curriculumPendingFallback) pending = curriculumPendingFallback;
  if (pending?.createdAt && Date.now() - Number(pending.createdAt) > CURRICULUM_PENDING_MAX_AGE_MS) {
    await clearCurriculumPending();
    return null;
  }
  return pending;
}

async function setCurriculumPending(pending) {
  curriculumPendingFallback = pending || null;
  try {
    await chrome.storage.session.set({ [CURRICULUM_PENDING_KEY]: pending });
  } catch {
    // 旧版浏览器没有 storage.session 时，保留本 service worker 生命周期内的兜底状态。
  }
}

async function clearCurriculumPending() {
  curriculumPendingFallback = null;
  try {
    await chrome.storage.session.remove(CURRICULUM_PENDING_KEY);
  } catch {
    // 兼容没有 storage.session 的环境。
  }
}

function broadcastCurriculumStatus(status, message = "", error = "", tabId = null, dashboardTabId = null) {
  const payload = {
    type: "curriculum-bootstrap-status",
    status,
    message,
    error,
    tabId: Number.isFinite(Number(tabId)) ? Number(tabId) : null
  };
  try {
    chrome.runtime.sendMessage(payload, () => void chrome.runtime.lastError);
  } catch {
    // dashboard 可能已经关闭，状态仍会保存在下一次点击时重新计算。
  }
  if (Number.isFinite(Number(dashboardTabId))) {
    try {
      chrome.tabs.sendMessage(Number(dashboardTabId), payload, () => void chrome.runtime.lastError);
    } catch {
      // extension 页面不一定允许 tabs.sendMessage，runtime 广播已经足够。
    }
  }
}

async function activatePortalTab(tabId) {
  try {
    await chrome.tabs.update(tabId, { active: true });
  } catch {
    // 标签页可能在登录过程中被用户关闭；后续状态会通过失败消息反馈。
  }
}

async function startCurriculumBootstrap(dashboardTabId = null) {
  if (curriculumBootstrapInFlight) return curriculumBootstrapInFlight;
  curriculumBootstrapInFlight = (async () => {
    const pending = await getCurriculumPending();
    if (pending?.tabId && pending.phase === "login-required") {
      await activatePortalTab(pending.tabId);
      broadcastCurriculumStatus("login-required", "请在刚刚打开的学校页面完成登录，登录成功后会自动继续读取。", "", pending.tabId, pending.dashboardTabId || dashboardTabId);
      return { ok: true, status: "login-required", tabId: pending.tabId, message: "请完成教务系统登录，登录成功后会自动继续读取培养计划" };
    }

    broadcastCurriculumStatus("checking", "正在检查教务系统登录状态…", "", pending?.tabId || null, dashboardTabId);
    let tab = await findLatestPortalTab(pending?.tabId || null);
    if (!tab?.id) {
      tab = await chrome.tabs.create({ url: PORTAL_URL, active: false });
    }
    if (!tab?.id) return { ok: false, status: "failed", error: "无法打开教务系统页面" };

    const current = await inspectPortalTabState(tab.id);
    if (current.loginRequired) {
      const nextPending = { tabId: tab.id, dashboardTabId, phase: "login-required", createdAt: Date.now() };
      await setCurriculumPending(nextPending);
      await activatePortalTab(tab.id);
      const message = "请在刚刚打开的学校页面完成登录，登录成功后会自动继续读取培养计划。";
      broadcastCurriculumStatus("login-required", message, "", tab.id, dashboardTabId);
      return { ok: true, status: "login-required", tabId: tab.id, message };
    }

    const openingMessage = current.ready ? "正在确认培养方案页面…" : "正在进入培养方案…";
    broadcastCurriculumStatus("opening", openingMessage, "", tab.id, dashboardTabId);
    const navigation = await navigatePortalTabToCurriculum(tab.id);
    if (navigation.loginRequired) {
      const nextPending = { tabId: tab.id, dashboardTabId, phase: "login-required", createdAt: Date.now() };
      await setCurriculumPending(nextPending);
      await activatePortalTab(tab.id);
      const message = "请在刚刚打开的学校页面完成登录，登录成功后会自动继续读取培养计划。";
      broadcastCurriculumStatus("login-required", message, "", tab.id, dashboardTabId);
      return { ok: true, status: "login-required", tabId: tab.id, message };
    }
    if (!navigation.ready) {
      const error = navigation.error || "没有识别到培养方案入口，请在原系统进入“培养 → 培养方案”后重试";
      await clearCurriculumPending();
      broadcastCurriculumStatus("failed", "自动进入培养方案失败", error, tab.id, dashboardTabId);
      return { ok: false, status: "failed", tabId: tab.id, error };
    }
    await clearCurriculumPending();
    const message = "已进入培养方案页面，正在读取培养计划…";
    broadcastCurriculumStatus("ready", message, "", tab.id, dashboardTabId);
    return { ok: true, status: "ready", tabId: tab.id, message };
  })();
  try {
    return await curriculumBootstrapInFlight;
  } finally {
    curriculumBootstrapInFlight = null;
  }
}

async function resumePendingCurriculumBootstrap(tabId) {
  if (curriculumResumeLocks.has(tabId)) return;
  const pending = await getCurriculumPending();
  if (!pending || Number(pending.tabId) !== Number(tabId)) return;
  const lock = (async () => {
    try {
      const current = await inspectPortalTabState(tabId);
      if (current.loginRequired) return;
      broadcastCurriculumStatus("opening", "正在进入培养方案…", "", tabId, pending.dashboardTabId);
      const navigation = await navigatePortalTabToCurriculum(tabId);
      if (navigation.loginRequired) {
        await setCurriculumPending({ ...pending, phase: "login-required", createdAt: Date.now() });
        await activatePortalTab(tabId);
        broadcastCurriculumStatus("login-required", "请完成教务系统登录，登录成功后会自动继续读取培养计划。", "", tabId, pending.dashboardTabId);
        return;
      }
      if (!navigation.ready) {
        const error = navigation.error || "没有识别到培养方案入口，请在原系统进入“培养 → 培养方案”后重试";
        await clearCurriculumPending();
        broadcastCurriculumStatus("failed", "自动进入培养方案失败", error, tabId, pending.dashboardTabId);
        return;
      }
      await clearCurriculumPending();
      broadcastCurriculumStatus("ready", "已进入培养方案页面，正在读取培养计划…", "", tabId, pending.dashboardTabId);
    } catch (error) {
      await clearCurriculumPending();
      broadcastCurriculumStatus("failed", "自动进入培养方案失败", error?.message || "原系统页面暂时不可用", tabId, pending.dashboardTabId);
    }
  })();
  curriculumResumeLocks.set(tabId, lock);
  try {
    await lock;
  } finally {
    curriculumResumeLocks.delete(tabId);
  }
}

// 保留旧消息名，避免旧版 dashboard 或已打开的页面失去入口；新流程会继续自动读取。
async function openCurriculumPortalPage(dashboardTabId = null) {
  return startCurriculumBootstrap(dashboardTabId);
}

async function readCurriculumPlansFromPortalTab(preferredTabId = null) {
  let lastError = null;
  // 培养方案页面的表格是 iframe 进入后再异步填充的；导航已完成不代表
  // 首次注入时已经有 tr。多等几轮，避免把“正在加载”误判为当前账号没有方案。
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const tab = await findLatestPortalTab(preferredTabId);
      if (!tab?.id) throw new Error("没有找到已打开的教务系统页面，请先登录原系统");
      const result = await executePortalScript(tab.id, {
        target: { tabId: tab.id, allFrames: true },
        world: "MAIN",
        func: () => {
          const currentPlanId = String(
            window.CURRENT_PYFAGL_FAXZXG_PYFADM
              || window.CURRENT_PYFAGL_PYFADM
              || window.CURRENT_PYFA_PYFADM
              || ""
          );
          const textOf = (node) => String(node?.innerText || node?.textContent || "").replace(/\s+/g, " ").trim();
          const pageText = textOf(document.body);
          const standardRowNodes = Array.from(document.querySelectorAll("tr,[role='row']"));
          const rowNodes = [...new Set(standardRowNodes.length
            ? standardRowNodes
            : Array.from(document.querySelectorAll("[class~='row'],[class*='Row'],[class*='row']")))];
          const rowTextOf = (row) => {
            const direct = textOf(row);
            if (direct) return direct;
            return Array.from(row?.querySelectorAll?.("td,[role='cell'],th") || [])
              .map(textOf)
              .filter(Boolean)
              .join(" ");
          };
          const visibleRows = rowNodes
            .map(rowTextOf)
            .filter((text) => text && /20\d{2}\s+[^\n]+/.test(text));
          const visiblePlans = rowNodes.map((row) => {
            const rowText = rowTextOf(row);
            const tokens = rowText.split(/\s+/).filter(Boolean);
            const gradeIndex = tokens.findIndex((token) => /^20\d{2}级$/.test(token));
            if (gradeIndex < 1) return null;
            const nameTokens = tokens.slice(0, gradeIndex);
            while (nameTokens.length && /^(查看详情|查看|详情|0)$/.test(nameTokens[0])) nameTokens.shift();
            const name = nameTokens.join(" ");
            if (!name || /^(方案名称|培养方案)$/.test(name)) return null;
            const fields = tokens.slice(gradeIndex + 1);
            const attrs = ["data-key", "data-id", "data-code", "data-pyfaid", "data-pyfadm", "data-value"];
            const explicitId = attrs
              .map((attr) => row?.getAttribute(attr))
              .map((value) => String(value || "").trim())
              .find((value) => value && !/^(0|null|undefined|true|false)$/i.test(value));
            const id = explicitId || `portal-name:${encodeURIComponent(`${tokens[gradeIndex]}|${name}|${fields[1] || ""}`)}`;
            return {
              id,
              name,
              grade: tokens[gradeIndex],
              college: fields[0] || "",
              major: fields[1] || "",
              type: fields[2] || "",
              studyType: fields[3] || "",
              credit: fields[4] || "",
              level: fields[5] || "",
              status: fields.slice(6).join(" "),
              raw: { rowText, source: "当前账号原系统方案列表", explicitId: explicitId || "" }
            };
          }).filter(Boolean);
          const titleMatch = pageText.match(/(20\d{2})\s+([^\n]+?)\s+至少达到学分\s*[：:]\s*([0-9]+(?:\.[0-9]+)?)/);
          const currentPlan = titleMatch
            ? { id: currentPlanId, name: `${titleMatch[1]} ${titleMatch[2].trim()}`, grade: `${titleMatch[1]}级`, credit: titleMatch[3] }
            : { id: currentPlanId, name: "", grade: "", credit: "" };
          if (!window.BH_UTILS?.doSyncAjax || !window.WIS_EMAP_SERV?.getAbsPath) {
            return { currentPlan, visiblePlans, payload: null, visibleRows, pageUrl: location.href, error: "当前框架尚未加载培养方案接口" };
          }
          const read = (path, params) => window.BH_UTILS.doSyncAjax(
            window.WIS_EMAP_SERV.getAbsPath(path),
            params
          );
          const candidates = [
            ["/modules/pyfaglepg/pyfacx.do", { pageSize: 100, pageNumber: 1, needCount: true }],
            ["/pyfaglepg/pyfacx.do", { pageSize: 100, pageNumber: 1, needCount: true }],
            ["/modules/pyfaglepg.do", { pageSize: 100, pageNumber: 1, needCount: true }]
          ];
          const looksLikePlan = (value) => Boolean(value && typeof value === "object" && (
            value.PYFADM || value.PYFAID || value.PYFACDM || value.PYFAMC || value.PYFAM
              || value.FAMC || value.PYFANAME || value.方案名称 || value.培养方案
          ));
          const hasPlanRows = (value, depth = 0) => {
            if (depth > 7 || value === null || value === undefined) return false;
            if (Array.isArray(value)) return value.some((item) => looksLikePlan(item) || hasPlanRows(item, depth + 1));
            if (typeof value !== "object") return false;
            if (looksLikePlan(value)) return true;
            return Object.values(value).some((child) => hasPlanRows(child, depth + 1));
          };
          let lastResponse = null;
          for (const [path, params] of candidates) {
            try {
              const response = read(path, params);
              lastResponse = response;
              if (response && typeof response === "object" && hasPlanRows(response)) {
                return { currentPlan, visiblePlans, payload: response, visibleRows, path, pageUrl: location.href };
              }
            } catch {
              // 尝试同一模块的下一个版本路径。
            }
          }
          return { currentPlan, visiblePlans, payload: lastResponse, visibleRows, pageUrl: location.href };
        }
      });
      const values = result.map((item) => item?.result).filter(Boolean);
      const hasRows = (value, depth = 0) => {
        if (depth > 6 || value === null || value === undefined) return false;
        if (Array.isArray(value)) return value.length > 0;
        if (typeof value !== "object") return false;
        if (Array.isArray(value.rows) && value.rows.length) return true;
        return Object.values(value).some((child) => hasRows(child, depth + 1));
      };
      const value = values.find((item) => item?.visiblePlans?.length)
        || values.find((item) => item?.visibleRows?.some((row) => /20\d{2}\s+\S+.*20\d{2}级/.test(row)) && hasRows(item?.payload))
        || values.find((item) => hasRows(item?.payload))
        || values.find((item) => item?.currentPlan?.id || item?.currentPlan?.name)
        || values[0];
      if (!value) throw new Error("原系统页面没有返回培养方案列表");
      // 导航完成时，培养方案 iframe 可能已经存在，但列表 DOM 和同步接口
      // 仍在异步填充。空结果不能作为成功响应，否则会要求用户手动再刷新一次。
      const hasPlanData = Boolean(value?.visiblePlans?.length) || hasRows(value?.payload);
      if (!hasPlanData) {
        throw new Error(value?.error || "原系统培养方案列表正在加载");
      }
      return value;
    } catch (error) {
      lastError = error;
      if (attempt < 7) await new Promise((resolve) => setTimeout(resolve, 1100 + attempt * 550));
    }
  }
  throw lastError || new Error("原系统页面读取培养方案列表失败");
}

async function openCurriculumPlanDetailInPortalTab(planId, planName = "", preferredTabId = null) {
  const tab = await findLatestPortalTab(preferredTabId);
  if (!tab?.id) return false;
  const result = await executePortalScript(tab.id, {
    target: { tabId: tab.id, allFrames: true },
    args: [String(planId || ""), String(planName || "")],
    world: "MAIN",
    func: (requestedPlanId, requestedPlanName) => {
      const rows = [...new Set(Array.from(document.querySelectorAll("tr,[role='row'],[class~='row'],[class*='Row']")))];
      const rowFor = (element) => element?.closest("tr,[role='row'],[class~='row'],[class*='Row']") || element;
      const keyFor = (element) => {
        const row = rowFor(element);
        const attrs = ["data-key", "data-id", "data-code", "data-pyfadm", "data-pyfaid", "data-value"];
        return attrs.map((attr) => row?.getAttribute(attr)).map((value) => String(value || "").trim()).find((value) => value && !/^(0|null|undefined|true|false)$/i.test(value)) || "";
      };
      const rowText = (row) => String(row?.innerText || "").replace(/\s+/g, " ").trim();
      const actionFor = (row) => Array.from(row?.querySelectorAll("a,button,[role='button'],[class*='button'],[class*='Button']") || [])
        .find((element) => /查看详情|详情|查看|培养方案/.test(String(element.innerText || element.textContent || "")))
        || row?.querySelector("a,button,[role='button']")
        || row;
      const targetRow = rows.find((row) => requestedPlanId && keyFor(row) === requestedPlanId)
        || rows.find((row) => requestedPlanName && rowText(row).includes(requestedPlanName));
      if (!targetRow) return false;
      const target = actionFor(targetRow);
      if (!target || typeof target.click !== "function") return false;
      target.click();
      return true;
    }
  });
  return result.some((item) => item?.result === true);
}

async function readCurriculumFromPortalTab(planId, planName = "", preferredTabId = null) {
  let lastError = null;
  let detailOpened = false;
  // 原系统切换培养方案后，两个接口可能先返回一次空 rows，再返回完整数据。
  // 连续短暂重试，避免把这次空响应误判成“没有课程”。
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const tab = await findLatestPortalTab(preferredTabId);
      if (!tab?.id) throw new Error("没有找到已打开的教务系统页面，请先登录原系统");
      const result = await executePortalScript(tab.id, {
        target: { tabId: tab.id, allFrames: true },
        args: [String(planId || ""), String(planName || "")],
        // 这些对象由原系统脚本注入到页面主世界；隔离世界看不到它们。
        // 只读调用原系统已经使用的同步请求函数，避免重新拼 WebVPN URL。
        world: "MAIN",
        func: (requestedPlanId, requestedPlanName) => {
          const currentPlanId = String(
            window.CURRENT_PYFAGL_FAXZXG_PYFADM
              || window.CURRENT_PYFAGL_PYFADM
              || window.CURRENT_PYFA_PYFADM
              || ""
          );
          const textOf = (node) => String(node?.innerText || node?.textContent || "").replace(/\s+/g, " ").trim();
          const pageText = textOf(document.body);
          const visibleRows = Array.from(document.querySelectorAll("tr,[role='row'],[class~='row'],[class*='Row'],[class*='row']"))
            .map(textOf)
            .filter((text) => text && /20\d{2}\s+[^\n]+/.test(text));
          const titleMatch = pageText.match(/(20\d{2})\s+([^\n]+?)\s+至少达到学分\s*[：:]\s*([0-9]+(?:\.[0-9]+)?)/);
          const currentPlan = titleMatch
            ? { id: currentPlanId, name: `${titleMatch[1]} ${titleMatch[2].trim()}`, grade: `${titleMatch[1]}级`, credit: titleMatch[3] }
            : { id: currentPlanId, name: "", grade: "", credit: "" };
          const requested = String(requestedPlanId || "");
          const requestedName = String(requestedPlanName || "").trim();
          const currentMatchesRequested = !requestedName || !currentPlan.name || currentPlan.name.includes(requestedName) || requestedName.includes(currentPlan.name);
          // 不允许把当前标签页上另一个账号/另一个方案的 currentPlanId 套到当前选择项上。
          const planIds = [...new Set([requested, currentMatchesRequested ? currentPlanId : ""].filter(Boolean))];
          if (!planIds.length) throw new Error("原系统当前没有选中的培养方案");
          if (!window.BH_UTILS?.doSyncAjax || !window.WIS_EMAP_SERV?.getAbsPath) {
            return { planId: "", requestedPlanId: requested, currentPlan, visibleRows, pageUrl: location.href, error: "当前框架尚未加载培养方案接口" };
          }
          const read = (path, params) => window.BH_UTILS.doSyncAjax(
            window.WIS_EMAP_SERV.getAbsPath(path),
            params
          );
          let lastResponseError = null;
          for (const effectivePlanId of planIds) {
            try {
              const groupsResponse = read("/modules/pyfaglepg/pyfakzcx.do", { PYFADM: effectivePlanId });
              const coursesResponse = read("/modules/pyfaglepg/pyfakzkccx.do", {
                PYFADM: effectivePlanId,
                "*order": "+KCH",
                querySetting: "[[]]"
              });
              const groups = groupsResponse?.datas?.pyfakzcx || {};
              const courses = coursesResponse?.datas?.pyfakzkccx || {};
              if (groups.rows?.length || courses.rows?.length) {
                return {
                  planId: effectivePlanId,
                  requestedPlanId: requested,
                  currentPlan,
                  visibleRows,
                  pageUrl: location.href,
                  payloads: [
                    {
                      kind: "tree",
                      url: "/modules/pyfaglepg/pyfakzcx.do",
                      payload: { datas: { pyfakzcx: { rows: groups.rows || [], totalSize: groups.totalSize || groups.rows?.length || 0 } } }
                    },
                    {
                      kind: "courses",
                      url: "/modules/pyfaglepg/pyfakzkccx.do",
                      payload: { datas: { pyfakzkccx: { rows: courses.rows || [], totalSize: courses.totalSize || courses.rows?.length || 0 } } }
                    }
                  ]
                };
              }
              lastResponseError = `方案 ${effectivePlanId} 暂未返回课程`;
            } catch (error) {
              lastResponseError = error?.message || String(error);
            }
          }
          return { planId: "", requestedPlanId: requested, currentPlan, visibleRows, pageUrl: location.href, error: lastResponseError || "原系统培养方案接口暂未返回课程，正在等待页面完成加载" };
        }
      });
      const values = result.map((item) => item?.result).filter(Boolean);
      const hasCourseRows = (value) => (value?.payloads || []).some((item) => {
        const rows = item?.payload?.datas?.pyfakzcx?.rows || item?.payload?.datas?.pyfakzkccx?.rows || [];
        return Array.isArray(rows) && rows.length > 0;
      });
      const value = values.find(hasCourseRows) || values.find((item) => item?.planId && item?.payloads) || values[0];
      if (!value || !hasCourseRows(value)) {
        const message = values.map((item) => item?.error).find(Boolean) || "原系统页面没有返回培养方案数据";
        throw new Error(message);
      }
      return value;
    } catch (error) {
      lastError = error;
      if (attempt < 2) {
        if (!detailOpened) {
          try {
            detailOpened = await openCurriculumPlanDetailInPortalTab(planId, planName, preferredTabId);
          } catch {
            detailOpened = false;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, detailOpened ? 1800 : 900 * (attempt + 1)));
      }
    }
  }
  throw lastError || new Error("原系统页面读取培养方案失败");
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "mooc-get-csrf") {
    getMoocCsrfKey()
      .then((csrfKey) => sendResponse({ ok: true, csrfKey }))
      .catch((error) => sendResponse({ ok: false, csrfKey: "", error: error?.message || "无法读取 MOOC 登录凭据" }));
    return true;
  }
  if (message?.type === "mooc-fetch") {
    performMoocFetch(message)
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, status: 0, text: "", error: error?.message || "MOOC 请求失败" }));
    return true;
  }
  if (message?.type === "open-mooc-url") {
    const target = isAllowedMoocSafeOpenUrl(message.url) ? String(message.url) : MOOC_HOME_URL;
    chrome.tabs.create({ url: target, active: true })
      .then((tab) => sendResponse({ ok: true, tabId: tab?.id || null }))
      .catch((error) => sendResponse({ ok: false, error: error?.message || "无法打开慕课页面" }));
    return true;
  }
  if (message?.type === "mooc-get-credential-state") {
    getMoocCredentialState()
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, hasSaved: false, error: error?.message || "无法读取慕课账号配置" }));
    return true;
  }
  if (message?.type === "mooc-save-credentials") {
    saveMoocCredentials(message)
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, error: error?.message || "无法保存慕课账号配置" }));
    return true;
  }
  if (message?.type === "mooc-clear-credentials") {
    clearMoocCredentials()
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, error: error?.message || "无法清除慕课账号配置" }));
    return true;
  }
  if (message?.type === "mooc-auto-login") {
    runMoocAutoLogin({ background: message.background !== false })
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, error: error?.message || "慕课自动登录失败" }));
    return true;
  }
  if (message?.type === "open-portal-login") {
    openPortalLogin(message.method === LOGIN_METHOD_WECHAT ? LOGIN_METHOD_WECHAT : "password", message.url)
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, error: error.message || "无法打开教务系统登录页" }));
    return true;
  }
  if (message?.type === "open-curriculum-portal") {
    openCurriculumPortalPage(message.dashboardTabId || sender?.tab?.id || null)
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, error: error.message || "无法打开培养方案原查询" }));
    return true;
  }
  if (message?.type === "open-course-outline-portal") {
    openCourseOutlinePortalPage(message.tabId || sender?.tab?.id || null)
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, status: "failed", error: error.message || "无法打开课程大纲原查询" }));
    return true;
  }
  if (message?.type === "curriculum-bootstrap") {
    startCurriculumBootstrap(message.dashboardTabId || sender?.tab?.id || null)
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ ok: false, status: "failed", error: error.message || "无法自动读取培养计划" }));
    return true;
  }
  if (message?.type === "curriculum-plans-portal-read") {
    readCurriculumPlansFromPortalTab(message.tabId)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => sendResponse({ ok: false, error: error.message || "原系统页面读取培养方案列表失败" }));
    return true;
  }
  if (message?.type !== "curriculum-portal-read") return undefined;
  readCurriculumFromPortalTab(message.planId, message.planName, message.tabId)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) => sendResponse({ ok: false, error: error.message || "原系统页面读取失败" }));
  return true;
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== "complete") return;
  resumePendingCurriculumBootstrap(tabId).catch(() => undefined);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  getCurriculumPending().then(async (pending) => {
    if (!pending || Number(pending.tabId) !== Number(tabId)) return;
    await clearCurriculumPending();
    broadcastCurriculumStatus("failed", "自动读取已停止", "教务系统标签页已关闭，请重新点击自动打开并读取培养计划。", tabId, pending.dashboardTabId);
  }).catch(() => undefined);
});
