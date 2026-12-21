# 执掌东大 · 东北大学教务焕新

> 为东北大学本科教务系统打造的现代独立查询台，提供 **Chrome / Edge 扩展** 与 **Android 客户端**，共用同一套前端界面、数据解析与离线缓存逻辑。

[![Chrome Extension](https://img.shields.io/badge/Extension-v0.3.153-18181b?style=flat-square)](https://github.com/HugehardJiang/zhizhang-dongda/releases/latest)
[![Android](https://img.shields.io/badge/Android-v0.1.134-18181b?style=flat-square)](https://github.com/HugehardJiang/zhizhang-dongda/releases/latest)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-52525b?style=flat-square)](manifest.json)
[![License](https://img.shields.io/badge/License-MIT-52525b?style=flat-square)](LICENSE)

---

## 快速下载与安装

前往 **[GitHub Releases](https://github.com/HugehardJiang/zhizhang-dongda/releases/latest)** 下载最新安装包：

- **Android 客户端**：下载 `zhizhang-dongda-android-0.1.134-release.apk` 直接安装（支持 Android 7.0+，安装包内置完整登录能力）。
- **Chrome / Edge 扩展**：下载 `zhizhang-dongda-plugin-0.3.153.zip` 并解压 → 打开 `chrome://extensions/`（或 `edge://extensions/`）→ 开启右上角「开发者模式」→ 点击「加载已解压的扩展程序」并选择解压目录。

登录学校教务系统后点击工具栏图标即可打开独立查询页；Android 端可直接打开应用使用。

---

## 核心功能

| 模块 | 主要能力 |
| --- | --- |
| **首页总览** | 当日课程时间线与实时进度条、当前/下节课翻牌倒计时、近期考试与最新成绩、待办提醒堆叠卡；Android 端支持顶部下拉展开 E 码通校园码 |
| **个人课表** | 日视图 / 周表视图、单周与全学期叠加、20 周课程负载波形条、自动识别并静默切换完整权限的「学生」角色；校内/校外自动切换 `jwxt.neu.edu.cn` 与 WebVPN |
| **本地日程 & 调休** | 自定义重复课程与一次性日程、冲突处理、标准 JSON / AI Prompt 批量导入、整天调休规则（按学号与学期本地隔离）；支持导出 **PNG 课表图** 与 **WakeUp CSV** |
| **成绩与绩点** | 累计加权平均绩点（自动适配 25 级及以后排除通识选修与二级分制规则）、单科分项明细、成绩段分布、新出分自动弹窗提醒 |
| **考试安排** | 整合已排考与未排考科目，自动解析日期、时间、地点与座位号，提供考前倒计时与新排考提醒 |
| **中国大学 MOOC** | 同步在修课程及 SPOC 测验/作业（已结课课程自动排除），支持**提交 / 互评双阶段独立追踪**、截止前 2 天 / 1 天提醒与撕票完成动效；仅调用只读接口，**绝不自动点开作答**；支持加密保存账密与后台静默重登（遇滑块/短信等验证自动弹回前台） |
| **桌面扩展专属** | **全校课表查询**（班级/教师/教室 + 分页与详情网格）、**培养方案进度**（与成绩联动 + 同心三环 + **A4 横向多页 PDF 导出**）、**课程大纲与教材查询** |
| **实用工具与体验** | 本地 **WebVPN 地址转换工具**、KokonutUI Zinc 浅/深/跟随系统主题（圆形扩散过渡）、定制下拉选择器、右滑确认防误触、自适应高刷新率与离线缓存 |

> **说明**：扩展与 Android 端共用 `dashboard.html` / `dashboard.css` / `dashboard.js`。查询界面共用顶部学期切换；历史学期查询不会覆盖全局「当前学期」设置。

---

## 本地开发与构建

### 1. 浏览器扩展
直接加载仓库根目录到 Chrome / Edge 扩展管理页即可调试。

### 2. Android 客户端
公开仓库开箱即可通过 Gradle 编译（需要 **JDK 17** 与 **Android SDK 35**）：

```powershell
cd android
.\gradlew.bat :app:assembleRelease
```

构建时会自动把根目录的 `dashboard.html`、`dashboard.css`、`dashboard.js` 与 `vendor/` 同步到 `app/build/generated/web-assets`。

> 开源仓库默认使用 `android/app/src/publicFallback` 提供标准学校官方 WebView 登录通道。Release 安装包在发布构建时可按需接入本地私有的可选认证扩展（路径 `android/app/src/privateLogin/`，已加入 `.gitignore`，不包含在本仓库源码中）。

### 3. 运行自动化测试

```powershell
node --check dashboard.js
node --check background.js
Get-ChildItem tests/*.js | Where-Object { $_.Name -notmatch 'bench' } | ForEach-Object { node $_.FullName }
```

---

## 仓库结构

| 路径 | 说明 |
| --- | --- |
| `manifest.json` / `background.js` | Chrome Manifest V3 清单与后台服务脚本 |
| `dashboard.html` / `dashboard.css` / `dashboard.js` | 桌面扩展与 Android WebView 共用的界面与业务逻辑 |
| `vendor/` | 离线 PDF / 截图依赖（`html2canvas`、`jsPDF`） |
| `android/` | Android 原生壳工程（WebView 桥接、加密凭据存储、离线缓存、校园码与 MOOC 静默重登） |
| `tests/` | 不依赖登录态的单元测试、冒烟测试与动效回归测试 |
| `CODEMAP.md` / `api.md` / `design.md` | 代码结构索引、接口边界与设计规范 |

---

## 隐私与免责声明

- 本项目**不上传**任何账号、密码、Cookie、票据、验证码或个人教务/慕课数据；所有敏感凭据与离线缓存仅保存在用户本机（Android 端使用 **Android Keystore AES-GCM** 加密保存）。
- 仓库与 GitHub Releases 源码中**不包含**任何学校私有密钥或非公开认证源码。
- 本项目为非官方学习工具，与东北大学及其教务系统、中国大学 MOOC 没有官方隶属关系。请在遵守学校与相关平台规则的前提下使用。
