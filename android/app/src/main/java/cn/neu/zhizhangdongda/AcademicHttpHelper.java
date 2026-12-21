package cn.neu.zhizhangdongda;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.URL;
import java.net.URLEncoder;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * 通用 HTTP 会话引导、逐跳重定向、角色检测与可选快速认证 SPI。
 *
 * <p>本类为完全公开的通用网络工具，不包含任何私有加密密钥或非公开协议实现；
 * 若本地配置了可选认证提供方，会通过 {@link FastAuthProviderFactory} 自动注入。</p>
 */
public final class AcademicHttpHelper {

    public static final String DEFAULT_USER_AGENT =
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
    public static final String ACCEPT_LANGUAGE = "zh-Hans-CN;q=1, en-CN;q=0.9";

    public interface KeyValueStore {
        String getString(String key, String defaultValue);

        void putString(String key, String value);

        boolean getBoolean(String key, boolean defaultValue);

        void putBoolean(String key, boolean value);

        void remove(String key);
    }

    public interface CookieSink {
        String getCookie(String url);

        void setCookie(String url, String cookieValue);

        void flush();
    }

    public interface HostGuard {
        boolean isAllowed(String url);
    }

    public interface HttpTransport {
        HttpResponse execute(String method, String url, Map<String, String> headers, String body, int timeoutMs) throws Exception;
    }

    public static final class HttpResponse {
        public final int statusCode;
        public final String finalUrl;
        public final Map<String, List<String>> headers;
        public final String body;

        public HttpResponse(int statusCode, String finalUrl, Map<String, List<String>> headers, String body) {
            this.statusCode = statusCode;
            this.finalUrl = finalUrl == null ? "" : finalUrl;
            this.headers = headers == null ? Collections.<String, List<String>>emptyMap() : headers;
            this.body = body == null ? "" : body;
        }
    }

    public static final class FastAuthResult {
        public final int httpStatus;
        public final String code;
        public final String errorFlag;
        public final String message;
        public final boolean ticketPresent;
        public final String tempToken;
        public final boolean transportError;
        public final boolean parseError;
        private final boolean success;
        private final boolean smsRequired;
        private final boolean sessionExpired;
        private final boolean credentialError;

        public FastAuthResult(int httpStatus,
                              String code,
                              String errorFlag,
                              String message,
                              boolean ticketPresent,
                              String tempToken,
                              boolean transportError,
                              boolean parseError,
                              boolean success,
                              boolean smsRequired,
                              boolean sessionExpired,
                              boolean credentialError) {
            this.httpStatus = httpStatus;
            this.code = code == null ? "" : code;
            this.errorFlag = errorFlag == null ? "" : errorFlag;
            this.message = message == null ? "" : message;
            this.ticketPresent = ticketPresent;
            this.tempToken = tempToken == null ? "" : tempToken;
            this.transportError = transportError;
            this.parseError = parseError;
            this.success = success;
            this.smsRequired = smsRequired;
            this.sessionExpired = sessionExpired;
            this.credentialError = credentialError;
        }

        public boolean isSuccess() {
            return success;
        }

        public boolean isSmsRequired() {
            return smsRequired;
        }

        public boolean isSessionExpired() {
            return sessionExpired;
        }

        public boolean isCredentialError() {
            return credentialError;
        }
    }

    public interface FastAuthClient {
        boolean isLoggedIn();

        String getSavedTicket();

        String getTempToken();

        void setTempToken(String token);

        FastAuthResult loginWithPassword(String username, String password);

        FastAuthResult renewSession(String ticket);

        FastAuthResult sendSmsCode(String tempToken);

        FastAuthResult verifySmsCode(String tempToken, String smsCode, boolean trustDevice);

        void applySessionCookies(CookieSink cookies, boolean fullSet);

        void clearSession();

        String preferredUserAgent();
    }

    private AcademicHttpHelper() {
    }

    /**
     * 仅清理过期的 WebVPN 与教务业务域会话 Cookie，不触碰统一认证票据与 MOOC 等无关域会话，
     * 避免下次换票时旧会话拦截重定向。
     */
    public static void clearStaleAcademicSessionCookies(CookieSink sink) {
        if (sink == null) return;
        String[] webVpnCookies = {
                "wengine_vpn_ticketwebvpn_neu_edu_cn",
                "refresh",
                "show_vpn",
                "show_faq"
        };
        for (String name : webVpnCookies) {
            sink.setCookie("https://webvpn.neu.edu.cn/", name + "=; Max-Age=0; Path=/");
        }
        String[] jwxtCookies = {
                "JSESSIONID",
                "_WEU",
                "MOD_AUTH_CAS",
                "route"
        };
        for (String name : jwxtCookies) {
            sink.setCookie("https://jwxt.neu.edu.cn/", name + "=; Max-Age=0; Path=/");
            sink.setCookie("https://jwxt.neu.edu.cn/jwapp/", name + "=; Max-Age=0; Path=/jwapp/");
            sink.setCookie("https://webvpn.neu.edu.cn/", name + "=; Max-Age=0; Path=/");
        }
        sink.flush();
    }

    /**
     * 手动逐跳跟踪重定向：每一跳均校验 {@link HostGuard}、附加当前域名 Cookie 并持久化响应 {@code Set-Cookie}，
     * 解决 {@code HttpURLConnection} 默认跨域重定向丢弃会话 Cookie 的问题。
     */
    public static HttpResponse followRedirects(HttpTransport transport,
                                               CookieSink cookies,
                                               HostGuard guard,
                                               String startUrl,
                                               String method,
                                               String body,
                                               Map<String, String> baseHeaders,
                                               int timeoutMs,
                                               int maxHops) throws Exception {
        String currentUrl = startUrl;
        String currentMethod = (method == null || method.trim().isEmpty()) ? "GET" : method.trim().toUpperCase(Locale.ROOT);
        String currentBody = body == null ? "" : body;
        int limit = Math.max(1, maxHops);

        for (int hop = 0; hop <= limit; hop += 1) {
            if (guard != null && !guard.isAllowed(currentUrl)) {
                return new HttpResponse(-1, currentUrl, Collections.<String, List<String>>emptyMap(), "REDIRECT_BLOCKED");
            }
            Map<String, String> hopHeaders = new LinkedHashMap<>();
            if (baseHeaders != null) {
                for (Map.Entry<String, String> entry : baseHeaders.entrySet()) {
                    String k = entry.getKey();
                    if (k != null && !"cookie".equalsIgnoreCase(k)) {
                        hopHeaders.put(k, entry.getValue());
                    }
                }
            }
            if (cookies != null) {
                String cookie = cookies.getCookie(currentUrl);
                if (cookie != null && !cookie.trim().isEmpty()) {
                    hopHeaders.put("Cookie", cookie);
                }
            }

            HttpResponse response = transport.execute(currentMethod, currentUrl, hopHeaders, currentBody, timeoutMs);
            if (cookies != null && response.headers != null) {
                boolean stored = false;
                for (Map.Entry<String, List<String>> entry : response.headers.entrySet()) {
                    if (entry.getKey() == null || !"set-cookie".equalsIgnoreCase(entry.getKey())) continue;
                    List<String> values = entry.getValue();
                    if (values == null) continue;
                    for (String val : values) {
                        if (val != null && !val.trim().isEmpty()) {
                            cookies.setCookie(currentUrl, val);
                            stored = true;
                        }
                    }
                }
                if (stored) cookies.flush();
            }

            int code = response.statusCode;
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String location = findHeaderIgnoreCase(response.headers, "location");
                if (location == null || location.trim().isEmpty() || hop == limit) {
                    return response;
                }
                String resolved = new URL(new URL(currentUrl), location.trim()).toString();
                if (guard != null && !guard.isAllowed(resolved)) {
                    return new HttpResponse(-1, resolved, response.headers, "REDIRECT_BLOCKED");
                }
                currentUrl = resolved;
                if (code == 301 || code == 302 || code == 303) {
                    currentMethod = "GET";
                    currentBody = "";
                }
                continue;
            }
            return response;
        }
        return new HttpResponse(-1, currentUrl, Collections.<String, List<String>>emptyMap(), "TOO_MANY_REDIRECTS");
    }

    public static boolean bootstrapAcademicSession(HttpTransport transport,
                                                   CookieSink cookies,
                                                   HostGuard guard,
                                                   boolean campusMode,
                                                   String academicRootUrl,
                                                   int timeoutMs) {
        return bootstrapAcademicSession(transport, cookies, guard, campusMode, academicRootUrl, timeoutMs, DEFAULT_USER_AGENT);
    }

    /**
     * 利用已有统一认证票据在后台完成 WebVPN 或校园网教务换票握手。
     */
    public static boolean bootstrapAcademicSession(HttpTransport transport,
                                                   CookieSink cookies,
                                                   HostGuard guard,
                                                   boolean campusMode,
                                                   String academicRootUrl,
                                                   int timeoutMs,
                                                   String userAgent) {
        if (transport == null || cookies == null || guard == null || academicRootUrl == null || academicRootUrl.isEmpty()) {
            return false;
        }
        String effectiveUa = (userAgent == null || userAgent.trim().isEmpty()) ? DEFAULT_USER_AGENT : userAgent.trim();
        Map<String, String> headers = new LinkedHashMap<>();
        headers.put("User-Agent", effectiveUa);
        headers.put("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
        headers.put("Accept-Language", ACCEPT_LANGUAGE);
        headers.put("Accept-Encoding", "gzip, deflate");

        try {
            if (!campusMode) {
                followRedirects(
                        transport,
                        cookies,
                        guard,
                        "https://webvpn.neu.edu.cn/login?cas_login=true",
                        "GET",
                        "",
                        headers,
                        timeoutMs,
                        10
                );
            } else {
                String service = URLEncoder.encode(academicRootUrl + "/jwapp/", "UTF-8");
                followRedirects(
                        transport,
                        cookies,
                        guard,
                        "https://pass.neu.edu.cn/tpass/login?service=" + service,
                        "GET",
                        "",
                        headers,
                        timeoutMs,
                        10
                );
            }

            HttpResponse homeResp = followRedirects(
                    transport,
                    cookies,
                    guard,
                    academicRootUrl + "/jwapp/sys/homeapp/*default/index.do",
                    "GET",
                    "",
                    headers,
                    timeoutMs,
                    10
            );
            if (looksLikeAuthOrMissingHome(homeResp)) {
                followRedirects(
                        transport,
                        cookies,
                        guard,
                        academicRootUrl + "/jwapp/",
                        "GET",
                        "",
                        headers,
                        timeoutMs,
                        10
                );
                followRedirects(
                        transport,
                        cookies,
                        guard,
                        academicRootUrl + "/jwapp/sys/homeapp/*default/index.do",
                        "GET",
                        "",
                        headers,
                        timeoutMs,
                        10
                );
            }
            cookies.flush();
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    /**
     * 解析 {@code currentUser.do} 返回的角色组列表：当会话默认落在无应用权限的其它角色
     * （例如「本科生」且 {@code appLists} 为空）且存在完整权限的「学生」角色时，返回「学生」{@code roleId}。
     */
    public static String findPreferredStudentRoleId(String currentUserJson) {
        if (currentUserJson == null || currentUserJson.trim().isEmpty()) {
            return "";
        }
        try {
            JSONObject root = new JSONObject(currentUserJson.trim());
            JSONArray groups = null;
            Object datasObj = root.opt("datas");
            if (datasObj instanceof JSONObject) {
                Object ug = ((JSONObject) datasObj).opt("userGroups");
                if (ug instanceof JSONArray) groups = (JSONArray) ug;
            }
            if (groups == null) {
                Object dataObj = root.opt("data");
                if (dataObj instanceof JSONObject) {
                    Object ug = ((JSONObject) dataObj).opt("userGroups");
                    if (ug instanceof JSONArray) groups = (JSONArray) ug;
                }
            }
            if (groups == null) {
                Object ug = root.opt("userGroups");
                if (ug instanceof JSONArray) groups = (JSONArray) ug;
            }
            if (groups == null || groups.length() < 2) {
                return "";
            }
            JSONObject active = null;
            for (int i = 0; i < groups.length(); i++) {
                Object item = groups.get(i);
                if (!(item instanceof JSONObject)) continue;
                JSONObject group = (JSONObject) item;
                Object cur = group.opt("currentRole");
                if (Boolean.TRUE.equals(cur) || "true".equalsIgnoreCase(group.optString("currentRole", ""))) {
                    active = group;
                    break;
                }
            }
            if (active == null) {
                return "";
            }
            String activeName = active.optString("roleName", "").trim();
            if ("学生".equals(activeName)) {
                return "";
            }
            Object activeApps = active.opt("appLists");
            if (activeApps instanceof JSONArray && ((JSONArray) activeApps).length() > 0) {
                return "";
            }
            String activeRoleId = active.optString("roleId", "").trim();
            for (int i = 0; i < groups.length(); i++) {
                Object item = groups.get(i);
                if (!(item instanceof JSONObject)) continue;
                JSONObject group = (JSONObject) item;
                String name = group.optString("roleName", "").trim();
                String roleId = group.optString("roleId", "").trim();
                String redirectUrl = group.optString("redirectUrl", "").trim();
                if ("学生".equals(name)
                        && !roleId.isEmpty()
                        && !roleId.equals(activeRoleId)
                        && redirectUrl.isEmpty()) {
                    return roleId;
                }
            }
        } catch (Exception ignored) {
            return "";
        }
        return "";
    }

    public static boolean ensureStudentRoleFromCurrentUserJson(HttpTransport transport,
                                                               CookieSink cookies,
                                                               HostGuard guard,
                                                               String academicRootUrl,
                                                               String currentUserJson,
                                                               int timeoutMs) {
        return ensureStudentRoleFromCurrentUserJson(
                transport, cookies, guard, academicRootUrl, currentUserJson, timeoutMs, DEFAULT_USER_AGENT
        );
    }

    /**
     * 若 {@code currentUserJson} 表明当前激活角色缺少子应用权限且可安全切换至「学生」角色，
     * 通过 {@code homeapp/api/home/changeAppRole.do} 静默完成切换；始终尽力执行，不抛异常。
     */
    public static boolean ensureStudentRoleFromCurrentUserJson(HttpTransport transport,
                                                               CookieSink cookies,
                                                               HostGuard guard,
                                                               String academicRootUrl,
                                                               String currentUserJson,
                                                               int timeoutMs,
                                                               String userAgent) {
        if (transport == null || cookies == null || guard == null
                || academicRootUrl == null || academicRootUrl.isEmpty()) {
            return false;
        }
        String roleId = findPreferredStudentRoleId(currentUserJson);
        if (roleId.isEmpty()) {
            return false;
        }
        try {
            String effectiveUa = (userAgent == null || userAgent.trim().isEmpty()) ? DEFAULT_USER_AGENT : userAgent.trim();
            Map<String, String> headers = new LinkedHashMap<>();
            headers.put("User-Agent", effectiveUa);
            headers.put("Accept", "application/json, text/plain, */*");
            headers.put("Accept-Language", ACCEPT_LANGUAGE);
            headers.put("Accept-Encoding", "gzip, deflate");
            headers.put("Fetch-Api", "true");
            headers.put("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");

            String normalizedRoot = academicRootUrl.endsWith("/")
                    ? academicRootUrl.substring(0, academicRootUrl.length() - 1)
                    : academicRootUrl;
            String switchUrl = normalizedRoot + "/jwapp/sys/homeapp/api/home/changeAppRole.do";
            String formBody = "appRole=" + URLEncoder.encode(roleId, "UTF-8");
            HttpResponse resp = followRedirects(
                    transport,
                    cookies,
                    guard,
                    switchUrl,
                    "POST",
                    formBody,
                    headers,
                    timeoutMs > 0 ? timeoutMs : 3500,
                    5
            );
            cookies.flush();
            return resp != null && resp.statusCode >= 200 && resp.statusCode < 400;
        } catch (Exception ignored) {
            return false;
        }
    }

    private static boolean looksLikeAuthOrMissingHome(HttpResponse response) {
        if (response == null) return true;
        if (response.statusCode == 404 || response.statusCode == 401 || response.statusCode == 403) {
            return true;
        }
        String finalUrl = response.finalUrl == null ? "" : response.finalUrl.toLowerCase(Locale.ROOT);
        if (finalUrl.contains("/tpass/login") || finalUrl.contains("/login")) {
            return true;
        }
        String body = response.body == null ? "" : response.body;
        String lowerBody = body.toLowerCase(Locale.ROOT);
        return lowerBody.contains("/tpass/login")
                || lowerBody.contains("id=\"loginform\"")
                || lowerBody.contains("id='loginform'")
                || body.contains("统一身份认证");
    }

    private static String findHeaderIgnoreCase(Map<String, List<String>> headers, String target) {
        if (headers == null || target == null) return "";
        for (Map.Entry<String, List<String>> entry : headers.entrySet()) {
            if (entry.getKey() != null && target.equalsIgnoreCase(entry.getKey())) {
                List<String> values = entry.getValue();
                if (values != null && !values.isEmpty()) {
                    return values.get(0);
                }
            }
        }
        return "";
    }
}
