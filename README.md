<p align="center">
  <img src="docs/screenshots/mood-positive.png" alt="Lumina-Space 主界面（简易模式）" width="900">
</p>

<h1 align="center">Lumina-Space</h1>

<p align="center">
  <strong>把情绪和待办放在同一张书桌上的沉浸式学习工作台。</strong><br>
  选一个情绪，界面和场景跟着变；先感受，再开始。
</p>

<p align="center">
  <a href="https://lumina-space.cc.cd"><strong>在线使用 → lumina-space.cc.cd</strong></a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2ea44f"></a>
  <img alt="Version" src="https://img.shields.io/badge/version-v2.2.0-5b7c99">
  <img alt="Mode" src="https://img.shields.io/badge/mode-%E5%8F%8C%E6%A8%A1%E5%BC%8F-8c5a5f">
  <img alt="Status" src="https://img.shields.io/badge/status-alpha-d97706">
  <img alt="React" src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white">
</p>

<p align="center">
  <a href="#为什么是-lumina-space">为什么</a> ·
  <a href="#现在能做什么">功能</a> ·
  <a href="#截图">截图</a> ·
  <a href="#下载">下载</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#版本记录">版本</a> ·
  <a href="CHANGELOG.md">更新日志</a>
</p>

---

## 为什么是 Lumina-Space

大多数待办工具只问「做完了吗」。但人们一天里真正难的那部分，往往发生在打开待办之前：不想开始、不知道自己怎么了、坐下来又静不下来。

Lumina-Space 想把「情绪」放回工作台的第一屏。不是加一个心情打卡，而是让整个界面先接住你：暖一点、冷一点、亮一点、安静一点。然后再问，今天想做什么。

> 这是一张干净的书桌，不是一张 KPI 看板。

## 现在能做什么

下面只说做什么；完整名单、数量与边界见 [docs/FEATURES.md](docs/FEATURES.md)。

- **情绪圆盘**：选积极 / 中性 / 消极，整站主题与场景一起变，刷新后保持。
- **双模式**：简易模式与同源 `/room/` 的窗畔 3D 共用任务、情绪与专注数据；切换会刷新页面，正在跑的计时不会带过去。
- **窗畔 3D**：可走入的窗边房间、房间工作台与三界之门；唱片柜带内置曲库，可逐首播放或下载。
- **五类学习框架**：408 考研、学语言 / 技能、阅读、考试冲刺、课程。新建时类型标签在前，示例作为「猜你想选」参考；没选示例，就得到该类型的空白框架。详见 [学习框架](docs/FEATURES.md#学习框架)。
- **学习目标**：目标 → 阶段 → 小任务三层；可新建、重命名、删除、勾选完成、设目标日期；408 的科目卡可增删（至少保留 2 个）。
- **专属学习视图**：408 是多科目总览 + 科目下钻 + 待复习；技能是一屏阶梯；阅读有页数进度与随感；冲刺有倒计时；课程有大纲。
- **学习可视化**：8 周完成热力图与连续天数；408 科目分布带、技能等级条、课程模块轨道、阅读每日页数、冲刺模考趋势与目标线。
- **全局 AI 助手**（可选）：侧边栏独立模块，接入自己的 OpenAI-compatible API；完整 Markdown 渲染、图片提问、多会话与撤回；自动读取任务、进度与专注记录，并可从任一任务生成框架，预览后合并或替换。会话与 Key 只存本机，不导出。
- **规划师**：可选起始日，从那天起连续排 365 天，跨月标题跟随滚动；任务按优先级与截止日排序。
- **待办任务**：大编辑器、筛选 / 搜索、优先级排序、完成与删除二次确认；今日面板只列未完成，可展开已完成统计。
- **情绪记录**：内置常用情绪词，也可以自己写；配合事件描述与好感值，支持编辑 / 删除、日期置顶与关键词搜索。
- **专注**：番茄钟、完成提示音、今日与总计统计；可单独清除专注数据，不影响其他记录。
- **自定义与声音**：三种情绪可分别换背景；hover / 点击 / 面板音效可静音，背景声景可全局开关并随情绪切换。
- **本地优先**：无账号、无后端，数据只存浏览器 `localStorage`；可导出 JSON，AI Key 单独存放、不随导出。
- **质量**：键盘可达、焦点可见、减少动效；完整单元测试覆盖纯逻辑与存储。

## 截图

**两套模式**

| 简易模式：学习视图 | 窗畔 3D：可走入的房间 |
|---|---|
| ![学习视图](docs/screenshots/learning.png) | ![窗畔 3D 房间](docs/screenshots/room.png) |

**更多界面**

| AI 助手 | 新建学习任务 |
|---|---|
| ![AI 助手](docs/screenshots/ai.png)<br>Markdown、图片、多会话与任务上下文 | ![新建学习任务](docs/screenshots/framework.png)<br>先选类型，示例只是参考 |

| 规划师 | 情绪记录 |
|---|---|
| ![规划师](docs/screenshots/planner-1280.png)<br>可选起始日，连续 365 天 | ![情绪记录](docs/screenshots/journal.png)<br>编辑 / 删除 / 日期置顶 / 搜索 |
| ![今日光球](docs/screenshots/orb-panel.png)<br>今日任务玻璃面板 | ![设置](docs/screenshots/settings-noise.png)<br>主题 / 自定义背景 / 声音 |

## 下载

不想装 Node、不想跑命令，可以直接下载 Windows 版本。安装包与便携版都自带完整曲库，装好就能离线听。

| 版本 | 文件 | 说明 |
|---|---|---|
| **Windows 安装包** | `Lumina-Space-v2.1.1-Windows-Setup.exe` | 双击安装，生成开始菜单与桌面快捷方式，可在「应用和功能」里卸载 |
| **Windows 便携版** | `Lumina-Space-v2.1.1-Windows-Portable.zip` | 解压到任意文件夹，双击 `窗畔.exe` 即用，不写注册表 |

系统要求：Windows 10 / 11 64 位。两个包都通过本地 `127.0.0.1` 启动，浏览器打开后即可使用；数据仍只存在你自己的浏览器里。

曲库也可单独下载：打开 `/room/` 的唱片柜，每张唱片右侧的「下载」会保存这首曲子的单曲 zip，解压后在「导入音乐」里选中即可。线上播放按需读取单曲包，不一次性加载整库；细节见 [曲库](docs/FEATURES.md#曲库)。

以上仍是 v2.1.1 对应的文件名；v2.2.0 先以源码形式审验，安装包待审验通过后再补。安装包以 [GitHub Releases](https://github.com/Kensh-ux/Lumina-Space/releases/latest) 的最新上传为准。

## 快速开始

```bash
git clone https://github.com/Kensh-ux/Lumina-Space.git
cd Lumina-Space
npm install
npm run dev
```

打开终端提示的地址（默认 `http://localhost:5173`）。

- 简易模式：`/`
- 窗畔 3D 模式：`/room/`（由 `public/room/` 提供；`npm run build` 会一起复制到 `dist/room/`）
- 两种模式必须同一 origin；Vite 开发服务器与 `vite preview` 都满足。

## 版本记录

当前 v2.2.0。下面两段只讲两条主线，逐版本明细见 [CHANGELOG.md](CHANGELOG.md)。

**简易模式（v1.0 – v2.2.0）** — 情绪先行、Canvas 2D 场景、任务 / 规划师 / 情绪记录 / 专注 / 学习目标与全局 AI 助手。细节见 [CHANGELOG.md](CHANGELOG.md)。

**窗畔 3D（v2.0.0 – v2.0.1）** — 同源 `/room/` 的独立静态房间与工作台，内置曲库按单曲 zip 分发。细节见 [CHANGELOG.md](CHANGELOG.md)。

音乐版权与三语免责声明见 [docs/MUSIC-DISCLAIMER.md](docs/MUSIC-DISCLAIMER.md)。

## License

MIT © 四弦六狸。见 [`LICENSE`](LICENSE)。