<div align="center">

<img src="icons/icon128.png" width="88" height="88" alt="YouTube Material You Icon" />

# YouTube Material You

**把桌面端 YouTube 网页版重塑为 Android 14–16 原生 Material You 质感**

*Bring native Android 14–16 Material You (Monet dynamic color, tonal surfaces, pill navigation & M3 ripples) to YouTube Web.*

![Version](https://img.shields.io/badge/version-1.0.0--beta-4285F4?style=for-the-badge)
![Manifest](https://img.shields.io/badge/Chrome-Manifest%20V3-34A853?style=for-the-badge&logo=googlechrome&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-6750A4?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-B35C1E?style=for-the-badge)

**简体中文** | [English](README.en.md)

</div>

---

## ✨ 项目简介

**YouTube Material You** 是一款零外部依赖、免打包构建的轻量级 Chrome（及 Edge / Brave 等 Chromium 内核浏览器）扩展。它不粗暴破坏桌面端原本高效的信息布局，而是用纯原生 **OKLCH 莫奈取色算法** 与 **Material Design 3** 设计语言，让网页版 YouTube 拥有接近 Pixel 原生安卓的顺滑观感与手感。

> 当前为 **v1.0.0 公开测试版（Public Beta）**，核心功能与深浅色实时联动已可用，欢迎试用、提 Issue 或 PR 一起打磨！

---

## 🎨 核心特性

| 特性 | 说明 |
| --- | --- |
| **莫奈（Monet）智能混合取色** | 播放页自动从当前视频封面实时提取主色，基于 OKLCH 感知色彩空间生成完整 Material 3 深/浅色色阶（内置 WCAG ≥ 4.5:1 对比度兜底）；首页与搜索页使用选定的 Pixel 预设色或自定义种子色。 |
| **实时无刷新深浅色联动** | 默认实时监听系统/浏览器 `prefers-color-scheme`，切换 Windows/macOS 深浅色时，整页与扩展弹窗同步无刷新变色；弹窗内还提供 **跟随系统 / YouTube / 浅色 / 深色** 4 档自由切换。 |
| **AMOLED 纯黑模式** | 深色模式下可一键开启纯黑底层表面，同时保留清晰的 M3 卡片分层层次。 |
| **Android 14–16 视觉细节** | 轻量毛玻璃顶栏、胶囊搜索框、侧边 Navigation Rail / Drawer 胶囊高亮、大圆角视频卡片与评论区、标准（`16px`）与超圆润（`24px`）两档圆角风格。 |
| **播放器美化与环境光晕** | 常规/影院模式圆角播放器（全屏自动恢复直角）、低开销莫奈主题色环境光晕、进度条与滑块同步主题色。 |
| **非侵入式 M3 点击水波纹** | 单一事件委托 + 固定裁切层实现，绝不篡改 YouTube Polymer 组件树，按钮、导航项与卡片点击皆有柔和波纹反馈。 |
| **可选轻净化（默认关闭）** | 弹窗内可按需一键隐藏 Shorts 货架/入口与首页推广横幅，默认保持 YouTube 完整内容。 |
| **零构建 · 极速轻量** | 纯 Vanilla JS + 模块化 CSS，单帧原子样式注入、状态签名去重与 2KB 缩略图极速取色，零遥测、零数据上传。 |

---

## 🚀 安装方法（Chrome / Edge / Brave）

### 方式一：下载 Release 压缩包（推荐）
1. 前往本仓库右侧的 **[Releases](../../releases)** 页面，下载最新 `yt-material-you-v1.0.0-beta.zip` 并解压到本地任意固定文件夹。
2. 在浏览器地址栏输入 `chrome://extensions/`（Edge 为 `edge://extensions/`），开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择解压后的文件夹即可。
4. 打开 [YouTube](https://www.youtube.com/) 即可自动生效；点击浏览器右上角扩展图标可实时调色与切换所有选项（无需刷新页面）。

### 方式二：克隆仓库源码
```bash
git clone https://github.com/leemark-666/youtube-material-you.git
```
然后在 `chrome://extensions/` 中点击 **加载已解压的扩展程序** 并选择克隆下来的目录即可（零构建，改完代码点一下扩展「重新加载」立刻生效）。

---

## 🧩 架构与目录结构

```text
youtube-material-you/
├── manifest.json          # Chrome Manifest V3 最小权限清单
├── icons/                 # Material You 圆角渐变图标 (16/32/48/128px)
├── js/
│   ├── defaults.js        # 默认配置与 6 套 Pixel 莫奈预设色
│   ├── monet.js           # 纯 JS OKLCH 莫奈色板引擎 + WCAG 对比度保护
│   ├── background.js      # MV3 Service Worker：2KB 缩略图色相量化 + LRU 缓存
│   ├── ripple.js          # 非侵入式全局 M3 点击水波纹引擎
│   └── content.js         # 主控制器：实时深浅色同步、SPA 路由、单帧原子样式注入
├── styles/
│   ├── tokens.css         # --m3-* 到 YouTube --yt-spec-* 语义映射与滚动条
│   ├── layout.css         # 顶栏胶囊搜索、M3 Navigation Rail / Drawer 胶囊高亮
│   ├── components.css     # 视频卡片、分类 Chip、操作栏、评论区与菜单
│   ├── player.css         # 播放器圆角、莫奈环境光晕与进度条着色
│   ├── motion.css         # 轻量骨架过渡与水波纹动画（兼容减弱动态设置）
│   └── declutter.css      # 可选轻净化开关（默认关闭）
├── popup/                 # Android 15 设置风格弹窗（自身实时套用莫奈色板）
└── tests/verify.html      # 独立浏览器自测页（30 组 WCAG 对比度断言 + 水波纹沙盒）
```

---

## 🔒 隐私与权限说明

- **`storage`**：仅用于通过 `chrome.storage.sync` 保存你的个人偏好设置。
- **`https://www.youtube.com/*`**：用于向 YouTube 网页注入 Material You 样式与交互脚本。
- **`https://i.ytimg.com/*`**：仅用于在后台 Service Worker 中无跨域限制地读取当前播放视频的公开封面缩略图（约 2–3 KB）以提取莫奈主色。
- **零数据收集**：全部计算在本地浏览器完成，不包含任何统计分析、广告或第三方服务器请求。

---

## 🧪 公开测试版（v1.0.0-beta）已知不足与后续计划

作为首个公开测试版，目前仍有部分细节会持续完善：

- [ ] YouTube 前端 DOM 频繁灰度改版，极少数实验性新布局或冷门子页面（如 Studio / 音乐频道特化页）可能存在局部配色未完全覆盖的情况。
- [ ] 极少数动态插入的弹窗或第三方 YouTube 扩展叠加样式可能需要进一步兼容适配。
- [ ] 计划后续支持：频道页自动提取横幅主色、自定义卡片密度、更多 M3 Expressive 微动效及多语言界面。

如果你在使用中遇到任何样式错位或兼容问题，欢迎带上截图与页面链接提 **[Issue](../../issues)**！

---

## 🤖 开发说明

本项目由作者主导交互设计、实机测试与性能优化方向，并借助 AI 编程助手协作完成代码实现与迭代打磨。所有功能均已打包并在 Chrome 真实环境验证，欢迎代码审查、反馈 Bug 或直接提交 PR 一起改进。

---

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源，欢迎 Star、Fork 与贡献 PR。
