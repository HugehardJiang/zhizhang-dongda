const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync(
  require.resolve("../android/app/src/main/java/cn/neu/zhizhangdongda/MainActivity.java"),
  "utf8"
);

// The app must use the school's own mobile-template handlers so the captcha,
// SMS challenge, session cookies and redirects stay in one authenticated WebView.
assert.match(source, /LOGIN_METHOD_MOBILE = "mobile"/);
assert.match(source, /activatePortalMobileLogin/);
const methodBar = source.match(/private LinearLayout createLoginMethodBar\(\)[\s\S]*?private FrameLayout\.LayoutParams loginMethodBarParams/);
assert.ok(methodBar, "login method bar source should be present");
assert.doesNotMatch(methodBar[0], /LOGIN_METHOD_MOBILE/);
assert.match(source, /builtInMobileLoginButton\.setText\("使用手机验证码登录"\)/);
assert.match(source, /startBuiltInMobileLogin\(\)/);
assert.match(source, /builtInMobileLoginMode/);
assert.match(source, /builtInOpenAcademicButton\.setText\("打开教务系统原网页"\)/);
assert.match(source, /builtInCloseLoginButton\.setText\("关闭并返回主页"\)/);
assert.match(source, /openOfficialAcademicPortal\(\)/);
assert.match(source, /closePortalLoginToDashboard\(\)/);
assert.match(source, /manual-login-close/);
assert.match(source, /mobile_template/);
assert.match(source, /window\.initPassWordEvent\(\)/);
assert.match(source, /mobileTab\.click\(\)/);
assert.match(source, /loginByMobile\(\)/);
assert.match(source, /getMobileVerifyCode/);
assert.match(source, /codeImage/);

// Password login must recognize both the legacy device challenge and a newly
// inserted captcha/mobile challenge without logging or replaying its values.
assert.match(source, /interactiveChallenge/);
assert.match(source, /graphInput/);
assert.match(source, /graphImage/);
assert.match(source, /showBuiltInInteractiveChallenge/);
assert.match(source, /handOffBuiltInInteractiveChallenge/);
assert.match(source, /completeBuiltInInteractiveChallenge/);
assert.match(source, /后台自动登录需要人工完成图形验证码和短信验证/);
assert.match(source, /portalWebView\.postDelayed\(\(\) -> inspectBuiltInLoginPage/);
assert.match(source, /credentialInputs/);
assert.match(source, /当前页面已进入人工图形\/手机验证流程/);
assert.match(source, /waitForPage/);
assert.match(source, /verifyAcademicSessionAfterInteractiveChallenge/);
assert.match(source, /verifyBuiltInLoginSession/);
assert.match(source, /background-confirm/);
assert.match(source, /background-error-confirm/);
assert.match(source, /SCHOOL_LOGIN_PAGE_HELPERS/);
assert.match(source, /function laidOut\(n\)/);
assert.match(source, /function present\(n\)/);
assert.match(source, /function isSecondAuthPage\(\)/);
assert.match(source, /second_auth_form/);
assert.match(source, /imgCode/);
assert.match(source, /scendAuthCode/);
assert.match(source, /getScendAuthCode/);
assert.match(source, /index_scendAuth_btn/);
assert.match(source, /secondAuthByMobile/);
assert.match(source, /当前设备需进行身份验证/);
assert.match(source, /if\(isSecondAuthPage\(\)\)return JSON\.stringify\(\{ok:true,interactive:true,secondAuth:true\}\)/);
assert.match(source, /interactiveChallenge=secondAuth\|\|challenge\|\|graphInput\|\|graphImage\|\|\(mobileFlow&&!credentialInputs\)/);
assert.match(source, /!loginForm && !secondAuth && builtInLoginInspectionAttempts >= 3/);
assert.match(source, /if \(status == 401\) return true;/);
assert.match(source, /loginrequired/);
assert.match(source, /authenticated.*false/);
assert.match(source, /请先登录/);
assert.match(source, /authCodeFields/);
assert.match(source, /forbiddenWithAuthContext/);
assert.match(source, /visible\(save\)&&!credentialInputs/);
assert.match(source, /首次安装时 Dashboard 尚未加载/);

// Trust-device remains enabled by default and is synchronized into the
// official challenge checkbox before the user submits the SMS challenge.
assert.match(source, /builtInTrustDeviceCheck\.setChecked\(true\)/);
assert.match(source, /interactiveTrustDeviceCheck\.setChecked\(true\)/);
assert.match(source, /interactiveTrustDevicePanel\.setVisibility\(View\.VISIBLE\)/);
assert.match(source, /LOGIN_METHOD_MOBILE\.equals\(loginMethodForCurrentPortal\)/);
assert.match(source, /信任此设备（默认已勾选）/);
assert.match(source, /save\.checked=/);
assert.match(source, /信任此设备/);
assert.match(source, /syncPortalTrustDeviceSelection/);

// Background login temporarily brings the WebView to the front. Returning to
// the human challenge must restore the native overlays above it, otherwise
// the trust-device checkbox and confirmation button are visually unreachable.
assert.match(source, /private void restorePortalOverlayOrder\(\)/);
assert.match(source, /interactiveTrustDevicePanel\.bringToFront\(\)/);
assert.match(source, /showPortal\(\)[\s\S]*restorePortalOverlayOrder\(\)/);
assert.match(source, /showBuiltInInteractiveChallenge\([\s\S]*restorePortalOverlayOrder\(\)/);

// Opening the original academic system must land on homeapp, not the EMAP
// shell at /jwapp/ and not the WebVPN root (which can CAS into E-code).
assert.match(source, /CAMPUS_ACADEMIC_HTTPS = "https:\/\/jwxt\.neu\.edu\.cn"/);
assert.match(source, /CAMPUS_ECODE_URL = "https:\/\/ecode\.neu\.edu\.cn\/ecode\/"/);
assert.match(source, /applyEcodePanelChrome/);
assert.match(source, /roundBackground\(getColor\(R\.color\.native_surface\), 0, 0, 12, 12\)/);
assert.doesNotMatch(source, /panel\.setBackground\(roundBackground\(Color\.WHITE, 20\)\)/);
assert.match(source, /ECODE_COLLAPSED_HEIGHT_DP = 112/);
assert.match(source, /private String academicHomeUrl\(\)/);
assert.match(source, /isAllowedNativeRequestUrl/);
assert.match(source, /academicPortalViewerActive = true/);
assert.match(source, /shouldShowAcademicPortalViewer/);
assert.match(source, /applyAcademicPortalViewerUi/);
assert.match(source, /redirectAcademicPortalAwayFromEcode/);
assert.match(source, /redirectAcademicPortalAwayFromBareShell/);
assert.match(source, /Welcome come to EMAP/);
assert.match(source, /openPortalForReauthentication\(\)[\s\S]*loadUrl\(academicViewerEntryUrl\(\)\)/);
assert.match(source, /isCampusAccess\(\) \? academicCasCallbackUrl\(\) : academicHomeUrl\(\)/);
assert.match(source, /recoverCampusAcademicNotFound/);
assert.match(source, /academic-404-fallback/);
assert.match(source, /\/jwapp\/sys\/homeapp\/\*default\/index\.do/);
assert.match(source, /isAcademicMissingHomeAppPath/);
assert.match(source, /backgroundLoginAttemptedForCurrentFailure && "failed"\.equals\(loginDiagnosticStatus\)/);
assert.match(source, /isAcademicCasTicketUrl\(url\)/);
assert.match(source, /installPortalQrCapture\(\)[\s\S]*!isPortalLoginPage\(portalWebView\.getUrl\(\)\)/);
assert.match(source, /loadBuiltInAcademicPortalProbe[\s\S]*academicHomeUrl\(\)[\s\S]*academicHomeFallbackUrl\(\)/);
assert.match(source, /https:\/\/pass\.neu\.edu\.cn\//);
assert.match(source, /academicLoginEntryUrl/);
assert.match(source, /academicCasCallbackUrl\(\)/);
assert.match(source, /campusAuthLoginUrl\(academicCasCallbackUrl\(\)\)/);
assert.match(source, /rewriteCampusAuthServiceUrl/);
assert.match(source, /handleCampusCasTicketLanding/);
assert.match(source, /cas-ticket-wrong-path/);
assert.match(source, /cas-service-rewrite/);
assert.match(source, /shouldOverrideUrlLoading/);
assert.match(source, /academicCasTicketValue\(url\)\.isEmpty\(\)/);
assert.doesNotMatch(
  source,
  /campusAuthLoginUrl\(academicHomeUrl\(\)\)/
);
assert.match(source, /hidePortalOverlays/);
assert.match(source, /url-jwapp-confirm/);
assert.match(source, /inspect-jwapp-confirm/);
assert.doesNotMatch(source, /openPortalForReauthentication\(\)[\s\S]*loadUrl\(PORTAL_URL\)/);

// When the school keeps the user on an already-authenticated login page, the
// visible action must offer an explicit way back to the app instead of
// requiring an automatic redirect.
assert.match(source, /isPortalLoginPage\(portalWebView == null \? "" : portalWebView\.getUrl\(\)\)\) \{\s*closePortalLoginToDashboard\(\);/);
assert.match(source, /isPortalLoginPage\(url\)\s*\? "关闭认证页，返回主页"/);
assert.match(source, /builtInLoginSubmissionPending && !backgroundLoginInProgress/);
assert.match(source, /saveBuiltInCredentials\(pendingBuiltInUsername, pendingBuiltInPassword\)/);

// Credentials and challenge values must not be added to diagnostic output.
assert.match(source, /不保存密码、验证码、Cookie/);
assert.match(source, /sanitizeDiagnosticText/);
assert.doesNotMatch(source, /recordLoginDiagnostic\([^;]*(pendingBuiltInPassword|builtInCodeInput|pendingBuiltInUsername|smsCode|ckLc|ckVl|CASTGC)/s);

// Background auto-login reliability improvements: full-9 check renewal, stale session cleanup,
// transient commit retry, default QR tab password switching, already-verified fast completion,
// cooldown self-healing, and manual refresh probe reset.
assert.match(source, /clearStaleAcademicSessionCookies\(nativeCookieSink\(\)\)/);
assert.match(source, /OFFICIAL_COMMIT_RETRY_DELAY_MS/);
assert.match(source, /BACKGROUND_LOGIN_RETRY_COOLDOWN_MS/);
assert.match(source, /awaitingPasswordTab/);
assert.match(source, /finishBuiltInLoginSuccess\(operationId, !isForEcode\)/);
assert.match(source, /"manual-refresh"\.equals\(normalized\)/);
const tier1CheckSection = source.match(/AcademicHttpHelper\.FastAuthResult checkRes = fastAuthClient\.renewSession\(savedTicket\);[\s\S]*?verifyOfficialSessionBootstrap/);
assert.ok(tier1CheckSection && /true\s*\);/.test(tier1CheckSection[0]), "Tier-1 background check renewal should write full 9 cookies");

console.log("android login smoke tests: PASS");
