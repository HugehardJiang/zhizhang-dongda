# 执掌东大 · KokonutUI 设计与交互规范

这是一款学生每天使用的教务工具，不是宣传页或 SaaS Dashboard。界面采用 **KokonutUI**（`github.com/kokonut-labs/kokonutui`）的 Zinc 中性画布、反色单色主按钮（Inverted Monochrome CTA）、发丝线描边环形边框、双层外框托盘（Double-Bezel Tray）与仅走 GPU 合成层的克制微动效，优先展示今天、下一节课、下一场考试与真实数据。

## 信息架构

### 桌面端

```text
固定左侧栏（Zinc 磨砂侧栏 + 橙色微指示条）
├── 总览
├── 课表
├── 考试
├── 慕课作业
├── 成绩
├── 全校课表
├── 培养计划
├── 课程大纲
└── 设置

固定顶部工具栏（Frosted Zinc + Status Island 连接状态胶囊）
├── 当前页面
├── 当前学期
├── 连接状态胶囊（Status Island）
├── 更新时间 / 刷新
└── 原教务系统
```

### Android / 窄屏

```text
顶部工具栏
├── 页面标题 + 校园码按钮
├── 当前学期
└── 刷新

主内容
└── 卡片、时间线、分段胶囊、抽屉 / Bottom Sheet（带 .sheet-handle 拖拽条）

底部浮动胶囊导航（rounded-[26px] Morphic Capsule Dock）
├── 首页
├── 课表
├── 成绩
├── 考试
└── 更多
```

Android 的 `更多` 负责低频入口；全校课表、设置和登录入口不会和首页重复铺开。培养计划与课程大纲依赖桌面原系统后台会话，在 Android 端自动隐藏。

## Design Tokens（KokonutUI Zinc Light & Dark）

### Light Mode

```css
--bg-app: #FAFAFA;            /* zinc-50 纯净中性画布，移除蓝灰径向环境光 */
--tray-bg: rgba(9, 9, 11, 0.035);
--tray-ring: 0 0 0 1px rgba(0, 0, 0, 0.04);
--surface: #FFFFFF;           /* 卡片 1px 发丝环 + 分层阴影 */
--surface-subtle: #F4F4F5;    /* zinc-100 */
--surface-hover: #E4E4E7;     /* zinc-200 */
--border: rgba(0, 0, 0, 0.08);
--border-strong: rgba(0, 0, 0, 0.14);
--divider-gradient: linear-gradient(90deg, transparent, rgba(0, 0, 0, 0.08), transparent);

--text-primary: #18181B;      /* zinc-900 */
--text-secondary: #71717A;    /* zinc-500 */
--text-tertiary: #A1A1AA;     /* zinc-400 */

--brand: #18181B;             /* 反色单色主操作 */
--brand-hover: #27272A;
--on-brand: #FAFAFA;
--brand-soft: #F4F4F5;

--accent: #F97316;            /* orange-500 活跃微指示条与实时状态点 */
--accent-indigo: #6366F1;     /* indigo-500 互评 / 重点高亮 */
--success: #059669;           /* emerald */
--warning: #B45309;           /* amber */
--danger: #BE123C;            /* rose */
--info: #0369A1;              /* sky */

--radius-sm: 12px;
--radius-md: 16px;
--radius-lg: 20px;
--radius-xl: 28px;
--dock-radius: 26px;
--dock-inset: 5px;
--motion-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
```

### Dark Mode

```css
--bg-app: #09090B;            /* zinc-950 */
--tray-bg: rgba(255, 255, 255, 0.035);
--tray-ring: 0 0 0 1px rgba(255, 255, 255, 0.05);
--surface: #18181B;           /* zinc-900 + 顶部内高光 sheen + 1px 外环 */
--surface-elevated: #111113;  /* 抽屉 / Bottom Sheet / Popover + 1px #27272A */
--surface-subtle: #27272A;    /* zinc-800 */
--surface-hover: #3F3F46;     /* zinc-700 */
--border: rgba(255, 255, 255, 0.09);
--border-strong: rgba(255, 255, 255, 0.16);

--text-primary: #FAFAFA;
--text-secondary: #A1A1AA;
--text-tertiary: #71717A;

--brand: #FAFAFA;             /* 暗色反色主 CTA，配合 --on-brand: #09090B */
--brand-hover: #E4E4E7;
--on-brand: #09090B;
--brand-soft: rgba(255, 255, 255, 0.08);

--accent: #FB923C;
--accent-indigo: #818CF8;
--success: #34D399;
--warning: #FBBF24;
--danger: #FB7185;
--info: #38BDF8;
```

网页 `theme-color` 元标签与浅/深色画布保持一致（`#fafafa` / `#09090b`）。通过 `@media screen and (prefers-color-scheme: dark)`（`:root:not([data-theme="light"])`）与显式 `html[data-theme="dark"]` / `html[data-theme="light"]` 实现系统与手动主题切换的 100% 色彩同步，并支持 View Transitions 圆形扩散动画（`html[data-theme-reveal]::view-transition-new(root)`）。数字、成绩、GPA、节次时间、倒计时与计数角标统一开启 `font-variant-numeric: tabular-nums`；标题使用紧凑字距（`-0.025em`）。

## 组件与动效原语

- **桌面侧栏与顶栏（Morphic Navbar + Status Island + SwitchButton + BellButton）**：`.sidebar-nav` 内部挂载滑动 `.sidebar-active-pill`（含左侧 3px 橙色指示条）与磁吸 `.sidebar-hover-plate`；桌面端顶栏包含 `#commandSearchButton`（`Ctrl+K` / `⌘K` 命令面板入口）、`#bellButton`（`.bell-badge-dot` 未读脉冲）、`#themeSwitchButton`（日/月变形切换）与 `#connectionStatus` 状态胶囊（加载态显示同心双环 `.kokonut-loader-rings`、就绪态显示呼吸绿点），`#refreshButton.is-refresh-success` 支持对勾描边变形。移动端（`<900px`）自动隐藏 `#commandSearchButton`、`#themeSwitchButton` 与无未读的 `#bellButton:not(.has-unread)`，保障标题与 `#campusCodeButton` / `#refreshButton` 舒展无截断；三段式外观主题切换在「更多 / 设置」顶部卡片（`.settings-theme-card`）常驻可触达。
- **命令面板（ActionSearchBar）**：`#cmdkOverlay.cmdk-backdrop` 与 `.cmdk-dialog` 提供全局课程/页面/工具检索，`.cmdk-active-plate` 实现滑动选中底板，配 `<kbd>` 快捷键徽标。
- **移动端浮动胶囊底栏（`.mobile-bottom-nav`）**：`rounded-[26px]` 磨砂 Zinc 胶囊（`--dock-radius: 26px`、`--dock-inset: 5px`、`height: 68px`），选中胶囊背景搭配底部居中的 16px 橙色微指示条。支持 `--mobile-nav-index` 触摸跟手拖动、弹性吸附与取消回位，非活跃项保持 Zinc-500/400 高可读对比度。
- **平滑分段切换器（Smooth-Tab `.kokonut-segmented`）**：用于课表“今天 / 明天 / 周表”、周表显示密度、慕课四栏筛选、本地课表“课程 / 日程”切换、主题模式切换及全校课表查询模式。容器通过 `--seg-offset`、`--seg-width` 与 `data-seg-ready="1"` 驱动 `::before` 滑块在 GPU 上以 `translate3d` 与 `width` 平滑过渡，无布局测量时自动回退至静态选中样式。
- **数据指标卡与动态数字（MetricCard / RollingNumber / SplitFlapText / ActivityCard）**：GPA 与学分数字支持 `.rolling-number` 垂直数字滚筒与 `.gpa-dist-bar`（8px 扁平无边框五段分布条，2 门及以上成绩时显示）交互条；考试与日程倒计时支持 `.split-flap-chip` 翻牌数字；培养计划采用 `.curriculum-activity-card` 同心三环 SVG（`stroke-dashoffset` 动画 + 图例联动高亮）。
- **课表周次步进器、负载波形条与 MorphPopover**：`#personalWeekSelect` 外层包裹 `.personal-week-stepper`（上一周 / 下一周），下方配置 20 周 `.schedule-uptime-wave`（`44px` 紧凑条形，`6px` 细柱 `.uptime-bar` + 当前周橙色标记 + 悬浮提示）；`.schedule-tools` 展开时始终锁定第一行位置，`.schedule-tools-body` 通过 `--schedule-tools-width` / `--schedule-tools-offset` 在下方展开满宽弹簧浮层（`.schedule-tools-panel`）。
- **双层托盘与卡片材质（`.kokonut-tray` & Tinted Pastel Harmony）**：分组托盘使用 `--tray-bg` + `--tray-ring`；今日时间线进行中课程展示 `.overview-live-progress` 实时进度条与呼吸标记点，悬浮时右箭头轻移；折叠空状态采用 `.empty-card-stacked` 双背板 `±6°`/`±9°` 立体卡片。
- **开关、搜索框、Hold/Save 与折叠面板**：`.settings-switch` 采用单色 Zinc 弹簧滑块；`.search-input-wrap` 提供聚焦动效与 `.search-clear-btn` 清除按钮；设置危险/保存操作使用 `.hold-button`（长按左向右充能）与 `.save-button`（状态变形）；`<details>` 内容区使用 `.kokonut-details-body` / `.details-body` 平滑展开。
- **抽屉（SmoothDrawer）、NotificationStack 与 Promise Toast / UndoPill**：移动端 Bottom Sheet 支持 `.sheet-handle` 下拉拖动手势（`--drawer-drag-y` / `.is-drawer-dragging`）；总览支持 `.notification-stack` 叠层通知卡（来源标签 `.notif-source-tag` + 右侧语义倒计时胶囊 `.notif-time-pill` + 箭头，单项直接跳转、多项支持 `--stack-index` 堆叠与 `.is-expanded` 展开）；`.toast` 集成语义图标、滑动清除（`--toast-drag-x`）与倒计时进度条，慕课完成支持 `.mooc-task-card.is-completing` 划线动效与 `.kokonut-undo-pill` 环形倒计时撤销胶囊。
- **GPU 编排与可访问性**：页面内容错落入场 `.kokonut-stagger`（`translate3d(0, 8px, 0)` + `opacity`，`28ms` 递增，最多前 7 项）**仅在显式导航切换或筛选切换时触发**，静默后台刷新或缓存水合绝不重放；`.route-arrival` 保持 `overflow-x: visible; overflow-y: clip` 以保护周表 `-6px` 横向出血。所有动效与模糊材质严格遵守 `prefers-reduced-motion: reduce` 与 `prefers-reduced-transparency: reduce`。

## 业务与原生壳层不变量

- **总览与日程**：按日期 / 学周、当前与下一节课、今日时间线、近期考试、慕课截止与最新成绩排序；首页时间范围不拆行，课程名与地点合理换行。
- **课表与本地覆盖层**：日视图默认今天与明天，周表支持整周概览（36px 节次列 + 7 列均分）与清晰大字模式；自定义课程（sky 徽标）与一次性日程（orange 徽标）保持在本地合并层，不修改 `state.data.courses`，停用项可在管理页恢复。
- **考试与成绩**：考试日期块固定 `58 × 80px` 顶部对齐，已结束考试默认折叠并保留完整对比度；成绩顶部突出累计 GPA，点击课程进入详情抽屉。
- **慕课作业**：严格只读接口，互评与待办排序置顶，2d/1d 分阶段提醒，支持手动标记完成/撤销并持久化。
- **Android 126px 持续连接状态卡**：`.android-session-slot .android-login-entry` 固定 `height: 126px` 与三行栅格，状态更新只原位刷新文案与圆点，不改变页面滚动高度。
- **Android E 码通与原生主题**：E 码通维持 `112px` 抽屉背板与 `clip-path: inset(0 -48px -48px)` 展开裁切动画；原生 `colors.xml` / `values-night/colors.xml` 与 `MainActivity.java` 同步采用 Zinc `#FAFAFA` / `#09090B` 色板与反色单色按钮高对比度规范，Android 12+ 启动页维持 288dp 画布与 192dp 安全圆。
