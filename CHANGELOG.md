# 更新日志 / Changelog

本项目记录所有公开版本的架构升级、功能新增与缺陷修复。

---

## [v2.0.0] Material You Pro Max 界面重构版（Official Release）— 2026-12-10

### 🎨 弹窗与视觉体系全面重构（基于 ui-ux-pro-max 设计规范）
- **Android 16 快捷磁贴 + 实时迷你预览舞台**：弹窗界面完全重塑，顶部内置可实时反映当前主题色、深浅色、圆角档位、播放器光晕与表面质感的 **YouTube 迷你预览窗**，并支持点击底部激活色值胶囊一键复制 Hex。
- **2×2 Bento 快捷设置磁贴与轻量化过滤芯片**：将「封面动态取色」「AMOLED 纯黑」「播放器光晕」「点击水波纹」升级为直观的 2×2 Pixel Quick Settings 大磁贴；「隐藏 Shorts / 隐藏推广横幅」收拢为紧凑芯片开关，整页无需滚动即可一屏掌控全部配置。
- **纯矢量 SVG 图标系统与无障碍强化**：弹窗内全面剔除 Emoji 结构图标，统一采用 `1.75px` 线性矢量 SVG 图标；全部交互控件均支持 `aria-checked` 状态语义、清晰的 `:focus-visible` 主色焦环及系统减弱动态兼容。
- **新增「莫奈 / 液态玻璃（Liquid Glass）」双表面质感**：弹窗内可一键切换标准 M3 莫奈色调或通透毛玻璃质感（同步作用于网页顶栏、侧边栏、卡片、评论区与下拉弹窗）。
- **新增第 7 套 Pixel 预设色「琥珀金」**：与自定义彩虹取色轮共同组成对称的 8 列色板矩阵。

### ✨ YouTube 网页端视觉精雕
- **Expressive 表现力卡片与微交互**：悬停视频卡片时缩略图轻柔缩放（`1.03×`）、频道头像边框切换为主色高亮环、时长徽章升级为等宽数字毛玻璃胶囊；超圆润模式下分类 Chip 自动呈完整胶囊形态并附带主题投影。
- **三层电影级播放器环境光晕**：升级播放器外发光层次，并为缓冲加载条增加莫奈主题色淡染、为播放器设置菜单项添加 `10px` 圆角。
- **重绘 v2.0.0 渐变图标**：四档 PNG 扩展图标升级为三段式 Pixel 蓝→紫→洋红斜向渐变圆角方块，搭配细腻高光描边与圆角播放三角。

---

## [v1.1.1] 体验精修版（Official Release）— 2026-12-10

### 🔧 界面精修
- **彻底清理搜索框聚焦时多余的左侧放大镜图标**：移除 `.ytSearchboxComponentInnerSearchIcon`（与右侧搜索按钮功能重复且为 flex 子元素导致与光标紧贴），统一未聚焦与聚焦态为 `padding: 0 10px 0 20px`，点击搜索框时文字零跳动、左右视觉平衡更接近原生 Pixel 搜索胶囊。
- **柔化搜索输入框与搜索按钮之间的分隔线**：改为低对比半透明分割线 `rgba(var(--m3-on-surface-rgb), 0.12)`，提升一体感。

---

## [v1.1.0] 深度优化版（Official Release）— 2026-12-10

### 🔧 缺陷修复
- **修复搜索框聚焦时左侧放大镜图标重叠挡字问题**：拆分未聚焦（`18px`）与聚焦态（`46px`）左内边距，为 `.ytSearchboxComponentInnerSearchIcon` 留出完整间距并着色为莫奈主色，同时优化右侧清空按钮交互态。
- **修复搜索栏焦点外发光在输入框与搜索按钮之间断裂**：将焦点光环整合至外层 `.ytSearchboxComponentInputContainerIsFocused`，使整个搜索胶囊呈现完整一体的 Pixel 焦点光环，并美化下拉搜索联想词圆角行与高亮配色。
- **修复分类标签（Filter Chips）双层嵌套边框**：外层 `yt-chip-cloud-chip-renderer` 去重归零，仅在内层 `.ytChipShapeChip` 渲染单层锐利 M3 胶囊描边。
- **修复首页视频卡片频道名被误染为主题高亮色**：区分 `.ytAttributedStringLinkInheritColor` 频道链接与真正的话题标签/CTA 链接，使频道名保持克制的次级元数据色并在悬停时自然提亮。

### ⚡ 性能与交互深度优化
- **视频卡片 120ms 悬停意图预取**：鼠标在视频卡片上停留满 `120ms` 即静默预取 2 KB 封面主色，点击进入播放页时莫奈色板已在内存中就绪，切页 0 等待。
- **`chrome.storage.session` 跨休眠持久取色缓存**：将后台 Service Worker 的 LRU 取色缓存同步至浏览器会话级内存，即使 MV3 后台空闲休眠重启也不丢失已提取的视频主色。
- **水波纹滚动自动消隐与精准裁剪**：监听 `wheel` / `scroll` 在页面滚动瞬间自动淡出固定层水波纹，杜绝波纹悬空错位；同时收紧分类 Chip 与新版 `yt-lockup-view-model` 缩略图的水波纹命中边界。
- **全站细节收口**：补齐 2026 新版驼峰缩略图（`.ytThumbnailViewModelHost`）、时长徽章（`.ytBadgeShapeThumbnailDefault`）、卡片内层悬停遮罩圆角裁切，以及底部 Toast / Tooltip 的 M3 反色胶囊样式。

---

## [v1.0.0] 正式版（Official Release）— 2026-12-09

### ✨ 新增与架构升级
- **0ms 双色板纯 CSS 系统深浅色同步**：`monet.js` / `content.js` / `popup.js` 升级为双色板架构，一次性向页面与弹窗同时注入浅色与 `@media (prefers-color-scheme: dark)` 深色两套色板，切换 Windows / macOS 深浅色时无需等待 JS 或刷新页面，与 Chrome 框架同帧触发。
- **全页统一 320ms 渐进变色过渡**：在顶栏、侧边栏、视频卡片、按钮、评论区、核心标题与播放器环境光晕上启用一致的 `320ms cubic-bezier(0.2, 0, 0, 1)` M3 强调缓动渐变（严格排除全页 `*` 通配与视频播放器内部节点，做到丝滑变色且零卡顿）。
- **播放页封面提前预取**：监听 `yt-navigate-start` 事件，在点击视频后、播放页尚未渲染完前即提前拉取 2 KB 封面并计算莫奈主色。

### 🔧 缺陷修复
- **彻底修复深色模式切到浅色时局部文字变白看不清的问题**：
  - 完整适配 YouTube 2026 新版驼峰式类名（`.ytSpecButtonShapeNextTonal` / `.ytSpecButtonShapeNextFilled` / `.ytSpecButtonShapeNextMono` / `.ytLockupMetadataViewModelTitle` / `.ytAttributedStringHost` 等），同时保留旧版短横线类名兼容；
  - 新增 `--yt-sys-color-baseline--*` 系统色变量映射，并同步切换 `ytd-masthead` 的 `.dark` 类名与 `[dark]` 属性；
  - 显式修复评论用户名与正文（`ytd-comment-view-model`）、右侧推荐视频标题、频道名（`ytd-channel-name`）、视频观看次数与日期（`ytd-watch-info-text`）、顶栏「+ 创建」与铃铛按钮、订阅与点赞/分享/加入按钮在暗切浅后的文字/图标颜色。
- **修复浅色模式下播放器齿轮设置菜单发白问题**：引入高对比度莫奈暗色遮罩 `--m3-player-scrim-rgb`，确保白色播放器菜单文字在浅/深色下均保持 > 18:1 对比度。
- **修复分类条左右渐变遮罩色差**：覆盖 `#left-arrow::after` 与 `#right-arrow::before`，消除深/浅色切换时的生硬黑/白方块。
- **修复水波纹事件监听清理与重载报错**：完善 `ripple.js` 定时释放与禁用按钮过滤；`content.js` 增加扩展重载上下文检测，避免控制台出现 `Extension context invalidated` 报错。

### ⚡ 性能优化
- **精准收缩主题变量作用域**：移除 `tokens.css` 中匹配全页数千节点的宽泛 `[dark]` 后代选择器，改为精准命中 YouTube 主题边界容器。
- **背景标签页零轮询开销**：仅在标签页可见时运行轻量路由兜底检查，后台零 CPU 占用。

---

## [v1.0.0-beta] 公开测试版（Public Beta）— 2026-12-08

### ✨ 首次公开测试发布
- **莫奈（Monet）OKLCH 动态取色引擎**：播放页自动提取当前视频封面主色生成完整 Material 3 深/浅色色阶（内置 WCAG ≥ 4.5:1 对比度兜底），首页支持 6 套 Pixel 预设与自定义取色器。
- **Android 14–16 原生视觉重塑**：毛玻璃顶栏、胶囊搜索框、M3 Navigation Rail / Drawer 胶囊高亮、大圆角视频卡片、圆角播放器 + 莫奈环境光晕、评论区与菜单分层容器。
- **深浅色联动与 AMOLED 纯黑**：支持「跟随系统 / YouTube / 浅色 / 深色」4 档切换与 AMOLED 纯黑背景。
- **原生交互与可选轻净化**：非侵入式全局 Material 3 点击水波纹（Ripple）、标准 / 超圆润两档圆角、可选隐藏 Shorts 与首页推广横幅（默认关闭）。
- **零构建 Manifest V3**：纯原生 JS + 模块化 CSS，零第三方依赖、零遥测与数据上传，配套独立自测页 `tests/verify.html`。
