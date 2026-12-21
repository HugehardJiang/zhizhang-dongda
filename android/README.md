# 执掌东大 Android 客户端

包名：`cn.neu.zhizhangdongda` · 当前版本：`0.1.134`（`versionCode = 134`）· 最低系统：Android 7.0（API 24）

Android 端与浏览器扩展共用根目录下的 `dashboard.html`、`dashboard.css`、`dashboard.js` 与 `vendor/`，由 Gradle 任务 `syncWebAssets` 在构建时自动同步。

## 主要特性

- **原生壳层与高刷适配**：全面屏沉浸式状态栏、KokonutUI Zinc 浅/深色主题同步、动态高刷新率匹配（60Hz–240Hz）。
- **登录与会话恢复**：支持学校统一身份认证、微信二维码登录与会话自动恢复；可选快速认证扩展通过 `FastAuthProviderFactory` SPI 解耦，开源仓库默认提供标准学校官方 WebView 登录通道。
- **中国大学 MOOC 静默重登**：`moocWebView` 支持 `ERR_TOO_MANY_REDIRECTS` 死循环自动清理重试（仅清理 MOOC/网易域 Cookie，绝不影响学校 Cookie），并在后台静默填入 Keystore 加密保存的账密；遇滑块/短信验证时立即切回前台交由用户完成。
- **校园码与离线缓存**：首页支持下拉展开 E 码通；教务数据与自定义日程/调休按学号隔离存储在应用私有目录。
- **脱敏诊断**：登录失败时支持一键复制脱敏诊断报告（不包含密码、验证码、Cookie 或令牌）。

## 构建说明

需要 **JDK 17** 和 **Android SDK 35**：

```powershell
cd android
.\gradlew.bat :app:assembleRelease
```

若本地存在可选扩展目录 `app/src/privateLogin/java/`（已写入 `.gitignore`），Gradle 会自动编入；若希望强制按纯公开源码验证编译，可传入 `-PpublicOnly=true`：

```powershell
.\gradlew.bat :app:compileReleaseJavaWithJavac -PpublicOnly=true
```
