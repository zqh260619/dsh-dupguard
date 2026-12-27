# dupguard · DSH 大模型重复输出守卫

[English](README.en.md)

[![npm version](https://img.shields.io/npm/v/dsh-dupguard)](https://www.npmjs.com/package/dsh-dupguard)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/zqh260619/dsh-dupguard/actions/workflows/ci.yml/badge.svg)](https://github.com/zqh260619/dsh-dupguard/actions/workflows/ci.yml)
[![dsh-plugin](https://img.shields.io/badge/topic-dsh--plugin-0969da)](https://github.com/topics/dsh-plugin)
[![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/zqh260619/dsh-dupguard)
[![dsh.so risk](https://www.dsh.so/badge/dsh-dupguard.svg)](https://www.dsh.so/artifact/dsh-dupguard/)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

> **dupguard** 是 [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) 的实时重复输出守卫插件：最新输出中同一字符串连续重复 **10 次及以上**（可配置）时弹出**决策卡片**（输出继续，可立即截停/允许继续；不操作且达到倍数并过最短反应时间才自动停；无通知通道时直接停止），已生成内容正常提交为助手消息。

<sub>徽章由 npm / GitHub / dsh-plugin.org / dsh.so / awesome-dsh-plugin 各自生成；本插件的版本-兼容矩阵以 README 与 CHANGELOG 为准。问题与建议请提到 [GitHub Issues](https://github.com/zqh260619/dsh-dupguard/issues)。</sub>

如果觉得插件不错的话麻烦点个[star](https://github.com/zqh260619/dsh-dupguard)谢谢喵~Ciallo～(∠・ω< )⌒☆

## 截图

| 会话顶部：本会话守卫 / 会话状态 | 会话状态：填充词分项 |
| --- | --- |
| ![会话顶部的本会话守卫与会话状态](screenshots/10-session-guard-controls.png) | ![会话状态中的填充词分项](screenshots/11-session-status-density.png) |

| 截停通知（可选择是否继续） | 被截停的那一轮：输出停在阈值处 |
| --- | --- |
| ![截停通知卡](screenshots/01-stop-notice.png) | ![被截停的那一轮](screenshots/02-subagent-stopped.png) |

| 设置页：重复检测（分段表模式） | 设置页：截停与决策 |
| --- | --- |
| ![设置页：重复检测](screenshots/03-settings-repeat-counts.png) | ![设置页：截停与决策](screenshots/04-settings-length-table.png) |

| 设置页：通知与日志 | 高级模式（实验性）风险确认 |
| --- | --- |
| ![设置页：通知与日志](screenshots/05-settings-ignore-list-and-notices.png) | ![高级模式风险确认](screenshots/06-advanced-mode-confirm.png) |

| 系统通知（可选，Windows 右下角） | |
| --- | --- |
| ![系统通知](screenshots/07-system-notification.png) | |

| 设置页：思维链填充词提醒 | 设置页：最近记录（默认收起） |
| --- | --- |
| ![设置页：思维链填充词提醒](screenshots/08-settings-filler-alert.png) | ![设置页：最近记录](screenshots/09-settings-recent-logs.png) |

> 11 张图的展示顺序同时声明在 [screenshots.json](screenshots.json)（供插件市场 / 商店读取）；顶部功能截图使用极简模式的测试会话 `test5`，已裁剪到会话头部，未包含个人信息。
> 系统通知截图（第 9 张）取自桌面版（Electron），通知署名是应用本身；网页版的通知由浏览器转发，署名是浏览器。

## 快速开始

**前置要求**：DSH **≥ 0.1.2-rc.1**（一条命令安装；宿主 API 下限为 ≥ 0.1.1-rc.1）、以及你要装到的
profile 名（下面示例用 `web`）。

Node 版本跟随 DSH：

- **DSH 0.2.2-rc.1 起要求 Node ≥ 24.9**（上游强制；旧 Node 需先升级运行时）；
- **DSH 0.2.3-alpha.2 起要求 Node `^24.22.3 || >=26.13.1`**（上游安全修复要求；本机实测使用 Node 26.13.1）；
- DSH 0.2.1 及更早：Node ≥ 20（不支持 Node 18）。

```bash
dsh plugin --profile web add dsh-dupguard      # 把 web 换成你的 profile 名
```

**重启 DSH 即生效**（宿主代码只在进程启动时加载）。看到这两处就说明装好了：

1. 设置页多出「重复守卫」分节，底部显示 `设置通道：ready｜构建 1.16.8｜自动派生：检测窗口 …`；
2. 宿主日志出现 `[dupguard] 生效参数：…`（**判断设置是否真的生效，只认这一行**）。

默认值开箱可用：连续重复 **≥ 10 次**即弹出**决策卡片**（输出继续；无通知通道/关闭决策时直接截停；已生成内容照常提交为助手消息），思考文本一并检测，**代码区域**
（围栏代码块、行内代码、缩进代码块三类统一）内按 **4 倍**放宽。想调整就在设置页改——**改完无需重启**
（写回 `cordis.patch.yml`，宿主自行热读取）。

> 桌面版（Electron）：**请在应用内「插件」页面安装**（rc.1 起插件管理已独立于设置窗口；`desktop` profile 由应用独占管理，CLI 会被拒绝）。
> 卸载 / 升级：`dsh plugin --profile web remove|update dsh-dupguard`；其它安装方式（本地仓库 `--patch` 挂载 /
> 动态插件 / 手工补丁层 / 临时禁用）见 [备选安装方式](#备选安装方式)。

## 兼容性

| 项目 | 支持范围 |
| --- | --- |
| 宿主 API | ≥ `0.1.1-rc.1`（`package.json` 的 `dsh.compatibility` 声明值）；一条命令 bundle 安装需 ≥ `0.1.2-rc.1` |
  | 已实测通过（本机记录） | **DSH 0.4.0-rc.1（CLI / web profile，2026-12-27 复核；真实契约通过（dsh-llm 0.4.0-rc.1），`remote:settings` 新键接入、插件加载、设置页、会话标题栏/状态与同源路由实测）**、**DSH 0.3.0-rc.2（CLI / web profile，2026-12-14 复核；真实契约通过（dsh-llm 0.3.0-rc.2），插件加载、设置页、会话标题栏/状态、同源路由与日志集成实测）**、**DSH 0.2.3-alpha.4（CLI / web profile，2026-12-06；真实契约通过）**、**DSH 0.2.3-alpha.3（CLI / web profile，2026-12-06；会话标题栏/状态弹窗实测）**、**DSH 0.2.2-rc.5（CLI / web profile，2026-11-19 复核；rc.3 / rc.4 / rc.5 的真实契约与完整校验均通过）**、**DSH 0.2.2-rc.1（CLI / web profile，2026-11-05 复核；1.13.3 起已修复 Config 回填）**、**DSH 0.2.1-rc.2（CLI / web profile 与桌面版，2026-10-20 复核）**、**DSH 0.2.1-rc.1（CLI / web profile，2026-10-17 复核）**、**DSH 0.2.0-rc.2（CLI / web profile 与桌面版）**；`0.1.7-rc.2`、`0.1.7-rc.1`、`0.1.2-rc.1`、`0.1.1-rc.1`（见 CHANGELOG 对应条目） |
| 早期版本（未在本仓库留档） | `0.1.5-rc.2`、`0.1.6-alpha.2` 曾在使用中验证过，但仓库内没有当时的记录，故不计入上方清单 |
  | Node | **DSH 0.2.3-alpha.2+ / 0.3.0-rc.2 / 0.4.0-rc.1：`^24.22.3 \|\| >=26.13.1`（上游强制）**；**DSH 0.2.2：≥ 24.9**；DSH ≤ 0.2.1：≥ 20（不支持 Node 18）。`.mjs` 高级模块依赖运行时的 `require(ESM)` 支持（Node ≥ 20.19 / ≥ 22.12 已内置；Node 24/26 自然满足）；插件自身代码仍保持 Node ≥ 20 的兼容性 |
| 设置命名空间 | 0.1.7 起 = loader entry id（本 bundle 为 `include:dupguard`）；≤ 0.1.6 为 `dsh-dupguard`。1.6.0 起运行时自动选路，**无需按 DSH 版本换插件版本** |
| 升级提示 | **0.1.7 起设置键从 `dsh-dupguard:` 变为 `dupguard:`**，升级后请在设置页重新保存一次（或把旧键内容手工挪到新键下）；**0.2.2-rc.1 起升级 DSH 前先把 Node 升到 ≥ 24.9** |

  - 结论：**检测/截停 API 在 0.2.x 稳定，0.3.0-rc.2 与 0.4.0-rc.1 的真实契约、加载、设置页、会话标题栏/状态与同源路由均已实测通过**；0.4 起 Cordis 关联服务键名改为 `remote:settings`，插件已优先使用新键并保留旧点号键回退，仍兼容旧版 DSH；**DSH 0.2.2-rc.1 起要求 Node ≥ 24.9**，且其 loader 在创建 runtime 时只读一次 `Config`
  （启动期 schemastery 竞态会让设置命名空间缺失，该修复已随 **1.13.3** 发布；1.13.2 及更早只能重启尝试避开竞态，**刷新页面无效**）。
  桌面版与 CLI 同版本，上述 API 结论适用。
- **旧版本配置直接沿用**：配置键自 1.0.0 起**只增不减、从未改名**（1.0.0 七项 → 1.0.2 `ignoredChars` → 1.4.0
  `skipCodeBlocks`/`codeBlockMultiplier` → 1.7.0 `ignoredSubstrings` → 1.8.0 `thresholdMode`/`thresholdByLength`/
  `advancedThresholdFile`），取值范围**只放宽过**（`codeBlockMultiplier` 由 1–100 放宽到 0–100，其余自 1.3.0 起未变），
  缺失的键一律取默认值；配置里出现当前 schema 未声明的键（如 `fixStandingMountConflict`、拼写错误）会被**忽略**
  而不是让整节设置失效 ⇒ **当年通过设置页保存的配置，升级后行为不变**（回归用例 S23 覆盖：键只增不减 +
  取值范围只放宽）。
- 客户端设置分节的静态依赖只有 `slots` / `locale`，设置服务用 `ctx.inject()` **动态接入** ⇒ **在已适配的三种设置
  模型下**（`settings.register`、`settingsScope`、typert `remote.settings`）不会让入口卡在 `pending`；DSH 若引入
  第四种模型仍需适配。
- 兼容性核对的详细证据清单属于本机维护的记录，不随仓库发布。

## 特性

- **逐增量检测**：每个 `text-delta` 到达即判定（增量可能含多个 token），命中阈值即进入**决策卡片**（默认；无通知通道或关闭决策时直接停止）。
- **停止方式**：提前结束流 → 上游 `iterator.return()` → 适配器 `finally` 中 `consumer.abort()` **中止底层 HTTP 请求**
  （远端何时停止由服务端行为决定）；**不 `abort()` agent 步骤信号**，并补发协议合规的 `block-end` +
  `finish(stop)`，已生成内容正常提交为助手消息，不污染会话日志。
- **多种复读形态**：单字符、词语、带空格 / 换行分隔、逐行、前缀后循环（默认去空白后检测）。
- **思考守卫**：默认同时检测 reasoning（思考）文本，思考中的复读同样截停（`monitorReasoning: false` 可关）。
  - **思维链填充词提醒（默认开启，只提醒不截停）**：仅检测设置列表中的字符串（默认 `hmm / wait / hold on / actually / alternatively / let me`），设置页以 chip 列表增删；复用当前检测窗口、按**次/千字符**计算；达到阈值时提示「建议压缩上下文或新开会话」，不会截停输出。可在设置中关闭。截停/决策卡优先级更高；开启系统通知时 Web 与桌面客户端都会收到。
  - **图形化设置页**（npm 常驻版）：与「通用设置 / 模型 / Agent 预设」并列的「重复守卫」分节，可视化编辑
  白名单与全部检测参数，改完即时生效并持久化。**顶部按使用场景分为 3 个分页**（布局类似 dsh-cost-meter 的设置页）：

  | 分页 | 内容 |
  | --- | --- |
  | **重复检测** | 模式（简单 / 分段表 / 高级）＋ 该模式的次数来源（阈值 / 三列表格 / 模块路径）＋ 代码区域内阈值倍数；最小 / 最大重复单元长度；忽略空白 / 检测思考 / 检测工具参数；思维链填充词提醒；忽略白名单 |
  | **截停与决策** | 阈值决策卡片开关 ＋ 暂停显示开关 ＋ 最短反应时间 ＋ 自动截停倍数 ＋ 本地模型不强制截停开关 ＋ 本地 provider 列表 |
  | **通知与日志** | 截停通知开关 ＋ 系统通知开关（可选，含测试按钮；同时用于截停与填充词提醒）＋ 继续指令内容 ＋ 「记录截停/允许继续/填充词日志」开关 ＋ 完整内容确认开关 ＋ 最近截停/允许继续/填充词提醒记录（只读，含健康提示与清空按钮） |
- **截停通知 + 一键继续**（npm 常驻版）：每次截停都会弹出**全局通知**——与用户当前打开哪个会话无关，
  通知上显示**所属工作区、会话名称、重复的字符串**、重复次数与命中通道；由用户选择是否「发送继续指令」
  （注入到被截停的会话）或「不发送」。详见[截停通知与继续指令](#截停通知与继续指令)。
- **可选系统通知**（npm 常驻版，默认关闭）：打开后，**页面不在前台时**（标签页在后台、窗口最小化，或窗口失焦）被截停或思维链填充词达到提醒阈值会额外发一条**浏览器系统通知**
  （Windows 右下角 / macOS 通知中心），标题与正文都是固定文案、不含工作区与会话名；首次开启时由浏览器请求授权。
- **会话级状态与临时关闭**（npm 常驻版）：在会话标题栏提供「本会话守卫」开关和「会话状态」按钮；状态弹窗显示当前运行/关闭状态、生效的阈值/窗口/最大单元、每个填充词的分项密度（`rate / 阈值`，达到阈值时标记），并**分别**显示最近填充词提醒和最近截停（含日期）。弹窗打开时每 2 秒自动刷新，也可点「刷新」立即读取。插件热更新后，历史事件会从本地 JSONL 日志回填；开启完整日志时也可回填分项密度，脱敏日志仍提示无法还原单项值。开关只作用于本会话，不修改全局设置，DSH 重启后自动恢复。**更新后首次打开**时，如果检测到当前 DSH 低于「会话状态」弹窗的最低建议版本 `0.2.3-alpha.3`（推荐 `0.3.0-rc.4` 或更新），会在屏幕中央显示一次提示；已满足建议版本或读不到版本时不显示，关闭后同一插件版本不再提示。这里只提示、**不通过 `engines.dsh` 或兼容元数据强制限制版本**，旧版 DSH 的检测、截停、规则设置等其它功能仍可使用。
- **双入口交付**：动态插件 [plugin/host.js](plugin/host.js) + npm 常驻版 [lib/index.js](lib/index.js) /
  [lib/client.js](lib/client.js)；检测算法单源维护在 [lib/engine.js](lib/engine.js)，动态入口由 `npm run build:host`
  生成，同一套用例驱动两个入口（CI 同时防「生成过期」与「行为漂移」）。
- **截停 / 允许继续 / 填充词提醒记录（持久化日志，仅常驻版）**：实际截停追加到 `~/.dsh/dupgard/stops.jsonl`，
  用户选择「允许继续」追加到同目录的 `allows.jsonl`；填充词提醒达到阈值追加到同目录的 `fillers.jsonl`。
  stops/allows 字段/格式相同，fillers 使用独立字段；三者共用同一个开关与脱敏设置。
  设置页可直接查看三个文件最近记录；默认脱敏，开启「记录完整内容（隐私风险）」后才显示完整文本/pattern。
- **允许继续后的白名单追问**：点击「允许继续」成功后，第二张小卡片询问是否把本次重复文本加入
  `ignoredChars` / `ignoredSubstrings`，以后不再检测；重复、超长或设置通道不可用时只提示、不写入。
- **决策卡片进度**：卡片显示当前重复次数/自动截停目标、次数进度条与最短反应时间倒计时，仍按原来的
  「阈值 × 倍数且已过最短反应时间」自动截停。
- **简单模式预设**：严格 10 次 / 平衡 15 次 / 宽松 30 次，一键设置 `threshold`，不改变其它参数。
- **反馈入口**：设置页顶部醒目横幅提供「反馈与建议」，直接打开本仓库 GitHub Issues；仓库内提供 Bug / 功能建议 / 兼容性反馈三种 Issue 模板。
- **阈值决策卡片**：命中阈值**默认不暂停输出**，只弹出卡片，可「立即截停」或「允许继续」；不操作时，
  实际重复达到「阈值 × 倍数」且已过最短反应时间才自动截停（见「截停前的决策卡片」；无通知通道/动态版回退为阈值即停）。
- **内置 DSH 兼容补丁**（`fixStandingMountConflict`，默认开启；见「已知限制」）。

**会拦住什么 / 不会拦什么**

| 会拦住 | 不会拦住 |
| --- | --- |
| 单字符 / 词语 / 逐行复读达到阈值 | 正常文本里的高频词（只认**连续**重复） |
| 带空格或换行分隔的复读 | 重复次数不足（默认 9 次及以下） |
| 前缀之后的循环 | 工具调用参数（`monitorToolArguments` 默认关） |
| 思考中的复读（默认开启） | Markdown 表格分隔行与长分隔线（`-`、`\|` 默认在白名单里） |
| 代码区域（围栏 / 行内 / 缩进）内的失控复读（在「阈值 × 倍数」处兜底） | 区域内的正常代码 / 测试夹具 / ASCII 图（默认倍数 4 放宽） |

## 配置

默认值定义在两个入口顶部的 `CONFIG`（CI 校验行为一致）。**npm 常驻版**：以下配置项除 `fixStandingMountConflict`
（代码常量）外，均可通过设置页或 `<profile>/cordis.patch.yml` 调整；其中 `detectionWindow`、表格模式下的
`minUnitLength` / `maxUnitLength` 是派生值，`skipCodeBlocks` 已隐藏，`threshold` 只在简单模式显示；动态版固定取常量。

| 配置项 / Option | 默认 / Default | 说明 / Description |
| --- | --- | --- |
| `threshold` | `10` | 触发阈值，`>=` 语义（第 10 次重复出现即触发决策卡片；无通知通道/关闭决策时直接停）。范围 2–1000。**仅简单模式在设置页显示**；`table`/`module` 下只作兜底与回退值 |
| `thresholdMode` | `'simple'` | `simple` 固定阈值 / `table` 分段表 / `module` **高级模式（实验性，选中时弹出安全确认）**（设置页下拉）。`simple` 不建表、走原有快路径 |
| `thresholdByLength` | `''` | `table` 模式的分段表：设置页为**三列表格**（起始只读 / 终止 / 次数，1–16 行；起始首行 1、其后 = 上一行终止 + 1），存储仍为 `"<终止>:<次数>[, …]"`，例 `1:40, 2:30, 8:12`。**末行终止 = 最大检测长度**；旧写法 `*:<次数>` 仍兼容（迁移为末行） |
| `advancedThresholdFile` | `''` | **实验性**：`module` 模式的 JavaScript 文件路径，导出 `repeatCount(length) -> count`（同步）。该文件在宿主进程内执行，选中高级模式时会弹出安全确认；设置页可通过「选择文件…」选择，详见「高级用法」 |
| `minUnitLength` | `1` | 最小重复单元长度，范围 1–4096。**表格模式下为派生值**：等于表格起始（固定 1），由插件写回文档、不可手填 |
| `maxUnitLength` | `80` | 最大重复单元长度，范围 1–8192。**表格模式下为派生值**：等于末行「终止」，由插件写回文档、不可手填 |
| `detectionWindow` | 自动 | **派生值（只读）**：由插件计算并写回文档，手填值被忽略；公式见「检测窗口（自动推导）」 |
| `skipCodeBlocks` | `true` | 代码区域分档总开关。**⚠ 设置页已隐藏：`false` ≡ `codeBlockMultiplier: 1`**，请改用倍数表达；老配置里的该键仍按原语义生效，**改动倍数时会自动清除它** |
| `codeBlockMultiplier` | `4` | **代码区域（围栏 / 行内 / 缩进）内统一**的阈值倍数，设置页标签为「代码内阈值倍数」。三档：**≥2** 按「阈值 × 倍数」判定（越大越不易误杀，也越晚兜住失控）；**1** 与区域外同样严格；**0** 完全不检测区域内（且区域两侧不拼接）。范围 0–100 |
| `stripWhitespace` | `true` | 检测前移除空白 / 换行，识别 `x x x`、`x\nx\nx` 这类带分隔符的复读 |
| `ignoredChars` | `['-', '\|']` | 逐字符白名单（Markdown 表格分隔行不计入）。条目必须**是单个字符**（按 Unicode 码点）；多字符 / 空条目运行时丢弃并告警。**设置页与下一个字段共用一个输入框** |
| `ignoredSubstrings` | `[]` | **片段白名单（多字符）**：整段字面量匹配（区分大小写、不支持正则），命中时**先整段剔除**，再走去空白与逐字符规则，长片段优先。每项 ≤ 64 码点、最多 64 项。**代价**：跨增量匹配需每块保留（最长片段 − 1）个字符不参与检测。**设置页与上一个字段共用一个输入框**：填 1 个码点且非空白 ⇒ 自动进 `ignoredChars`，其余（多字符片段、单字符空白）⇒ 自动进 `ignoredSubstrings`；多个条目用空格 / 逗号分隔（`- \|` 加两条，`-\|` 是一个片段） |
| `monitorReasoning` | `true` | 同时检测思考（reasoning）文本；只检测可见输出时置 `false` |
| `monitorReasoningFillers` | `true` | 思维链填充词提醒总开关；默认开启，只提醒、不截停，可关闭 |
| `reasoningFillerPatterns` | `hmm, wait, hold on, actually, alternatively, let me` | 仅检测此列表中的字面量；逗号/换行/分号分隔，最多 16 项、每项 64 码点，大小写不敏感；英文按词边界（`wait` 不会命中 `await`）；留空表示不检测 |
| `reasoningFillerThresholdPerK` | `15` | 频率阈值（次/千字符）；复用当前 `detectionWindow`，至少观察 1000 字符后判断；同一会话两次提醒至少间隔 60 秒；达到阈值只弹提醒并建议压缩上下文/新开会话 |
| `monitorToolArguments` | `false` | 同时检测工具调用参数（JSON / base64 里重复字符常见，默认关） |
| `fixStandingMountConflict` | `true` | standing-mount 冲突补丁（默认开启；**在 `0.1.1-rc.1` / `0.1.2-rc.1` 上实测该缺陷存在**，更高版本未逐版本实测；仅代码常量，见「已知限制」） |
| `notifyOnStop` | `true` | 截停时是否弹出全局通知（见下一节）。关掉只是不再弹通知，截停行为不变 |
| `systemNotify` | `false` | 截停或思维链填充词提醒时是否**同时发一条系统通知**（浏览器 Notification → Windows 右下角 / macOS 通知中心）。只在 DSH 页面**不在前台**时弹（标签页在后台、窗口最小化，或窗口失焦）；标题和正文都是固定文案（不含工作区路径、会话名、pattern 与重复内容）；首次打开开关时请求浏览器授权。需要 DSH 网页处于打开状态（后台标签页即可） |
| `persistStopLog` | `true` | 是否把**实际截停**写入 `~/.dsh/dupgard/stops.jsonl`、把**允许继续**写入同目录 `allows.jsonl`、把**填充词提醒**写入同目录 `fillers.jsonl`、把**最新会话密度**写入同目录 `session-density.json`（日志超过 2MB 自动轮转；**仅 npm/常驻版可用**，四个文件共用一个开关）。日志**默认脱敏**（不写重复内容/会话标题/工作区路径/填充词 pattern）；`DSH_DUPGUARD_STOP_LOG_REDACT=0` 才记录完整内容；密度缓存只保存密度与配置的填充词，不受字段脱敏影响。环境变量 `DSH_DUPGUARD_STOP_LOG=off` 是更高优先级的总开关。详见「截停与允许继续记录」 |
| `stopLogFullContent` | `false` | 是否在持久化日志中记录完整重复文本、会话标题、工作区路径、白名单与填充词 pattern；仅排查时开启。环境变量 `DSH_DUPGUARD_STOP_LOG_REDACT` 优先级更高（显式 `1` 强制脱敏，显式 `0` 强制完整）。设置页只读「最近记录」也按当前模式清洗旧完整记录 |
| `stopDecision` | `true` | 阈值决策卡片总开关。开启且通知通道可用时，命中阈值只发通知、**不暂停输出**；由用户选择立即截停/允许继续。关闭 → 沿用「阈值即停」 |
| `pauseDecisionOutput` | `false` | **暂停显示**（可选，仅常驻版 + 通知通道）：命中所在数据块先不显示，等用户决定；模型端计算不会真正暂停。适合本地大块/突发模型 |
| `localNoForcedStop` | `true` | **本地模型默认不强制截停**：provider 命中下一行的本地列表时只弹决策卡片提醒，**不自动截停**；仍可手动「立即截停」。关闭后本地模型也按「阈值 × 倍数」自动停；无通知通道时命中也不截停 |
| `localProviderIds` | `'ollama,llama.cpp,llamacpp,llama-cpp,lmstudio,lm-studio,localai,vllm,sglang,mlx,tabby,koboldcpp,text-generation-webui'` | 逗号/空格分隔的本地 provider id 列表（默认覆盖常见本地推理服务）；用于判断哪些调用算本地、免 API 费用。自定义 provider 需自行加入其 id |
| `decisionTimeoutMs` | `4000` | 最短反应时间（毫秒，1000–15000，步长 500）：自动截停不得早于此时间；默认输出不暂停（开启暂停显示时命中块会等待决定） |
| `stopAtMultiplier` | `2` | 自动截停倍数（2–10）：实际重复达到「阈值 × 倍数」**且**已过最短反应时间才自动截停；重复中途中断则取消本次决策 |
| `continuePrompt` | `'请从中断处继续，不要重复之前的内容。'` | 用户在通知里点「发送继续指令」时注入到该会话的用户消息文本（≤500 码点；留空回落默认） |

## 高级用法

**按长度定次数的语义**：检测对**每个候选周期 p** 分别取 `need(p)` 判定，而一段周期性文本在**其周期的整数倍**上
同样是合法重复。因此**只抬高长度 1 的次数通常无效**（同一段 `aaaa…` 会以 p=2、3… 命中），想真正放宽短串必须把
所有可能命中的小周期一起抬高，例如 `1:40, 2:40, 3:40, *:10`（39 个同字符不触发、40 个触发）；反过来，长单元只需
更少次数即可单独生效（模块返回「长度 ≥ 20 → 3 次」时，20 字符单元重复 3 次即触发决策卡片；无通道时截停）。

**优先级与回退链**：`module` 加载成功 ⇒ 用模块；`module` 失败 ⇒ **基础 `threshold`**（告警一次，不静默回落到分段表）；
`table` 逐项查表 ⇒ 未覆盖用 `*` ⇒ 否则 `threshold`。

**分段表模式**：候选区间完全由表格决定——**最小单元长度固定为 1、最大单元长度 = 末行终止**，两者都是派生值
（写回文档、只在设置页底部诊断行显示）；该分页里唯一可编辑的数值是「代码块内阈值倍数」。需要更多台阶（> 16 行）、
非单调规则或按公式计算（如 `max(3, ceil(200/p))`）时才必须改用模块。

**模块模式（实验性）**：入参是**清洗后**的单元长度（Unicode 码点），返回所需连续重复次数
（整数 2–1000；< 2 或非整数 ⇒ 该长度不判定）；必须同步返回。宿主启动与设置变更时会打印「次数策略」摘要
（模式、覆盖长度数、次数区间、最长跨度），据此确认是否真的生效。
设置页的「模块文件路径」右侧提供「选择文件…」：Web 端会复制到 `~/.dsh/dupgard/modules/` 并填入缓存路径，Desktop 优先使用原路径。

> **设置为实验性功能**：下拉里显示为「高级模式（实验性）」。**从其它模式切到高级模式时会弹出风险确认**
> （与 DSH 的「完全权限」弹窗同一模式）：必须勾选「我已了解风险，并愿意继续」才能点「启用高级模式」；
> 取消则保持原模式、不写入任何设置。已处于高级模式时重复选择不再弹窗，离开后再次进入会重新弹窗。

> ⚠ **安全提示**：模块文件在 **DSH 宿主进程内执行**，拥有与 DSH 相同的权限——可读写文件、发起网络请求或执行
> 任意代码；插件**无法校验文件内容**，请只指向自己完全信任的来源。扩展名不限：`.js` / `.cjs` 最稳妥；
> `.mjs` 依赖运行时的 `require(ESM)` 支持（**Node ≥ 20.19 / ≥ 22.12 已内置**，更早版本回退并告警）；
> **其它扩展名（如 `.txt`）Node 也按 CommonJS 加载**；`.json` 仅作数据、按 JSON 解析因而无法导出函数。
> 保持同步、廉价、无副作用：插件只夹取返回值，加载或调用失败时整体回退基础阈值。

**功能等价关系**（知道后就不必纠结用哪一个）：

| 等价关系 | 说明 |
| --- | --- |
| `skipCodeBlocks: false` ≡ `codeBlockMultiplier: 1` | 两者都表示「块内与块外同样严格」。开关已隐藏，统一用倍数表达（**0** = 不检测块内 / **1** = 关闭分档 / **≥2** = 放宽到「阈值 × 倍数」），且改倍数会自动清除旧键 |
| 单行表格 `N:C` ≡ 简单模式 `threshold: C` + `maxUnitLength: N` | 单行表格的候选区间就是 1..N、次数恒为 C，窗口派生值也相同 |
| 常量模块 `() => C` ≡ 简单模式（阈值 C） | 模块只是把次数表达成函数 |
| 阶梯模块 ≡ 分段表 | 表格最多 16 行且必须连续覆盖；需要更多台阶、非单调规则或按公式计算时才必须用模块 |
| 单字符 `ignoredSubstrings` 条目 ≡ `ignoredChars` 条目 | 对单个非空白字符两者**检出结果相同**（剔除以字符为单位，先剔片段还是先去空白不影响结果），因此**设置页只给一个输入框**：1 码点且非空白自动进字符表，其余自动进片段表；字符表是默认开启的便捷项，片段表额外支持多字符片段 |
| `thresholdByLength` 里的 `*:<次数>` | 仅兼容手改配置：设置页只产生连续覆盖的表格（不会写 `*`） |
| `detectionWindow` 手填值 | 会被派生值覆盖（宿主不读它），设置页已不再提供输入 |

**该用哪个**：一个阈值就够 → **简单模式**；几条阶梯又不想写代码 → **分段表**；按公式 / 非单调 / 长平台期 →
**高级模式（实验性，需通过安全确认）**。

**先用隔离环境验一遍（强烈建议）**：高级模式的模块是在**宿主进程内、以宿主权限**执行的，所以在填进真实 profile 之前
先用仓库自带的沙箱试运行——它在受限子进程里加载模块、复用插件的真实判次代码，并打印每个长度对应的生效次数：

```powershell
npm run sandbox:module -- <你的模块文件>        # 写文件/子进程被拒、死循环被超时掐断、网络不受限（见下）
npm run sandbox:selftest                        # 六个内置样例的预期结论核对（CI 也跑）
```

完整的「三层隔离」做法（沙箱试运行 → 独立 profile + 一次性工作区 → 独立 `DSH_HOME` / WSL）属于本机维护的高级模式说明，不随仓库发布；其中**独立 profile（`advtest`）与一次性工作区已预置好**，用 `powershell -File tools\run-advtest.ps1` 启动
（脚本会清掉从当前 DSH 会话继承的 `DSH_PROFILE_DIR` 等变量——否则插件会读到**别的 profile** 的设置，实测会把模式覆写成 `table`）。
实测生效参数：`模式=module｜覆盖长度 1000 种｜次数区间 3–20｜最长跨度 3000 字符`（正是样例模块的返回值 ⇒ 模块已被真实宿主加载并驱动策略）。

**代码区域判定（围栏 / 行内 / 缩进，三类统一）**：三类区域都用同一个
阈值 `threshold × codeBlockMultiplier`，优先级为 **围栏 > 缩进 > 行内**：

> **代码块里出现"非故障的长重复"（框线、分隔线、ASCII 图）怎么办？** 用 `codeBlockMultiplier`，**不要**往白名单里塞字符——
> 白名单是**全局**的（会让"模型刷符号空转"这类真实故障也漏检），而倍数只作用于代码区域。实测（`npm run audit:false-positives`
> 把真实仓库的源码包进围栏重放检测器）：默认配置在 260 个文件里误杀 2 个（`─` 框线、一段 `a`）；把**任意**符号字符
> （`= * / . # _ ~ + 0 1`）加进白名单**一处都没减少**；而把代码内倍数从 3 提到 **4**（即现在的默认值；代码区内阈值 30→40）就降到了 **0**。

| 区域 | 进入 | 退出 / 边界 |
|---|---|---|
| **围栏代码块** | 行首 ≤3 空格 + 连续 ≥3 个反引号或 `~`（其后为 info string） | 同字符、不短于起始长度的 run 行（其后仅空白）；**未闭合则延续到块结束** |
| **缩进代码块** | 行首缩进 ≥4（制表符按 4 计，`\r` 不计入）**且上一行为空行**，且上一个非空行不是列表项 / 引用起始 | 遇到首个「非空且缩进 <4」的行；块内空行不终止。**列表项之后的缩进与段落续行不算代码**（保守规则，避免误判） |
| **行内代码** | 1–64 个反引号开启（1 个、2 个……最多 64 个都可以） | 必须在**同一行**内由**等长**反引号 run 闭合；换行 / 保留超过 256 字符 / 块结束仍未闭合 ⇒ **开启符按普通文本**，内容照常参与检测 |

- 倍数为 `0` 时三类区域内部都不再判定，且**区域边界会清空检测缓冲**（区域两侧的文本不会被拼成人为重复）——
  这是「代码再长也不误杀」的代价，默认 `4` 会在「阈值 × 4」处兜底；
- 围栏内的反引号/缩进不会另开区域；4 空格缩进的 ```` ``` ```` 也不算围栏（仍留在缩进代码块内）；
- **行尾兼容 CRLF**：`\r` 视为空白（不计入缩进），因此 `\r\n` 文档里的围栏结束行、空行与缩进代码块都按行正确判定；
- 行内区需要**有界保留**（开启符之后最多 256 字符不发射），因此超过 256 字符的单行行内代码会被按普通文本判定
  （已知限制，见下文）；未闭合反引号会在宿主日志告警一次；
- 老配置若显式设过 `skipCodeBlocks: false`，设置页会在倍数行下方提示一次（等价于倍数 1）。

## 检测窗口（自动推导）

`detectionWindow` 由插件按当前参数自动计算，正好等于「最严格的重复跨度」（**公式只在本节出现**）：

```text
required   = max(plainSpan, policySpan)
plainSpan  = max(threshold, threshold × codeBlockMultiplier) × maxUnitLength
policySpan = max over p of ( p × need(p) × 代码块侧倍数 )
value      = clamp(required, 64, 1048576)
```

- 简单模式用 `plainSpan`；策略模式（`table` / `module`）用 `policySpan`——**不叠加基础阈值**（基础阈值只在表未覆盖
  且无 `*` 时才生效，其贡献已计入策略表）；
- 倍数为 `0`（块内完全不检测）时按 1 计；
- 策略模式示例：`1:20,2:15,10:10,20:5,*:3` + 最大单元 1000 + 倍数 0 → **3000**（`*:3 × 1000`），
  而不是 `10 × 1000 = 10000`；
- 结果夹到 **64–1048576**；被夹住时设置页单独显示「⚠ 自动窗口需要 N 字符，已达上限 …」，此时请降低阈值 / 代码块倍数 /
  最大单元长度（或策略跨度）——窗口本身不是可调项；
- 三个派生值是 `detectionWindow`、表格模式下的 `minUnitLength`（= 1）与 `maxUnitLength`（= 末行终止），每次生效都会
  **写回设置文档**，因此配置文件与界面显示的是一致的真实生效值；
- 设置页不提供输入框、也不单独占行（不可编辑的值占位只会让界面变吵），数值并入底部诊断行：`table` 模式显示
  「自动派生：检测窗口 9000 · 最大重复单元长度 1000（末行决定）」，`module` 模式显示宿主写回文档的窗口值。

## 工作原理

1. **拦截**：监听 `llm/stream` 瀑布事件（包裹每次流式模型调用），返回包装后的 `AsyncIterable`；按 `chunk.index`
   分块累积，多块交替输出互不干扰。
2. **清洗 / 白名单**：先按片段白名单整段剔除（长片段优先，跨增量尾巴由块结束时的补投兜住）→ 再去空白（可关）→
   最后逐字符剔除。启用片段表时每块最多保留（最长片段 − 1）个字符不参与检测。
3. **尾串检测**：对清洗后的缓冲做**尾部连续重复检测**——文本以长度 `minUnitLength`..`maxUnitLength` 的单元连续重复
   ≥ `need(p)` 次结尾即触发。复读循环在流式输出中表现为**尾部连续重复**，因此尾部检测即可在复读发生时捕获，
   同时避免全窗口词频统计带来的误报（如正常中文里高频的「的」）。
4. **决策与收尾**：命中后默认弹出决策卡片（输出继续，可立即截停/允许继续；无操作时达到「阈值 × 倍数」且过最短反应时间才自动停）；
   无通知通道或关闭决策时直接进入截停。**最终截停时**提前结束流 → 上游 `iterator.return()` → 适配器 `finally` 中
   `consumer.abort()` 中止底层 HTTP 请求；同时补发所有打开块的 `block-end`（携带完整已生成文本）与 `finish{kind:'stop'}`，
   满足 DSH 的流协议校验（真实 `llm/stream` 瀑布 + `BlockAssembler`；旧版 DSH 的 `llm-invariant` 套件同样通过），agent-loop 把已生成内容正常提交为助手消息。**不直接 `abort()` `options.signal`**
   （对 loop 请求它就是 agent 步骤信号）。截停不等待网络取消：用真实适配器实测截停约 1 ms 完成（见 `tests/experiment-cancel.mjs`）。

## 触发示例

| 形态 | 示例 |
| --- | --- |
| 单字符循环 | `aaaaaaaaaa` |
| 词语 / 带空格复读 | `哈哈` ×10、`hello hello hello …` ×10 |
| 逐行复读（含前缀后循环） | `好的，下面开始回答：` + `循环` ×10；`抱歉，我无法完成。` ×10 行 |

「思考中的复读」同样默认进入决策卡片（无通知通道/关闭决策时直接停止）；「不会拦什么」的完整清单见上文「特性 / Features」的小表
（只认连续重复、9 次及以下不触发、工具参数默认关闭、表格分隔行默认白名单）。

## 截停通知与继续指令

每次截停（`notifyOnStop` 默认开启）都会在浏览器里弹出一张通知卡片，宿主同时打印一行
`[dupguard] 截停通知 dupguard-stop-N：工作区=… 会话=… 重复="…" ×N`。

**为什么它一定会显示**：通知注册在 DSH 的**框架级浮层 `shell.overlay`（root 作用域）内**，而不是会话视图里——
因此**无论你当前打开的是哪个会话**（甚至是空白页或设置页），被截停会话的通知都会出现。被截停的会话可能根本
不在前台，这正是要显示"它是谁"的原因。

**可选：同时发系统通知**（`systemNotify`，默认关闭）。应用内浮层只在 DSH 页面上可见；如果你切到别的应用，
就看不到它了——打开这个开关后，截停会额外发一条浏览器系统通知（Windows 右下角 / macOS 通知中心），
思维链填充词提醒达到阈值时也会发一条独立固定文案的通知。
点通知会聚焦窗口并跳到被截停的会话。设计上的四条约束：

1. **只在页面不在前台时弹**（`document.visibilityState === 'hidden'`，或窗口失焦 `document.hasFocus() === false`）——你正看着页面时不再重复打扰；
2. **标题/正文只有固定文案**——截停标题「DSH：模型输出已截停」，正文「检测到重复输出并已停止生成，点击查看。」；填充词提醒标题「DSH：思维链填充词偏多」，正文「建议尝试压缩上下文或新开一个会话。」——系统通知会出现在锁屏/通知中心，隐私面比应用内浮层大，所以不写工作区路径、会话名、pattern 与重复内容；
3. 同一会话连续截停按 `tag` **替换**上一条，不堆一屏；
4. 首次打开开关时在**用户手势里**请求浏览器授权；被拒或浏览器不支持时只是不弹，浮层照常工作。

**桌面版（Electron）能弹吗？能。** 桌面版的界面是以 `dsh-app://app` 注册的特权 scheme（`standard + secure`），
因此同样是安全上下文；而桌面端的权限处理**对非 media 权限一律批准**（`setPermissionCheckHandler` 返回 `true`、
`setPermissionRequestHandler` 直接 `callback(true)`）⇒ 系统通知权限会自动是「已授权」✓，不用弹授权框。
桌面端自己也是用 Electron `Notification` 做强制更新提醒的，走的是同一条 Windows toast 通道（署名会是应用而不是浏览器）✓。
实践注意两点：

- **窗口不在前台才触发**：最小化、切到其他标签页、或切到其他窗口（浏览器窗口仍露着但已失焦）都会弹；
  页面可见且聚焦时不弹，避免你正看着浮层时重复打扰。浏览器完全关闭时没有页面可发通知，这是浏览器页面通知的固有约束；
- 桌面版的插件由应用独占管理（CLI 会被拒绝），所以要**在应用内「插件」页更新**到带该功能的版本。

**通知上至少显示**：

| 字段 | 来源 | 缺失时 |
| --- | --- | --- |
| **工作区**（名称 + 路径） | 会话 `header.cwd` + 工作区注册表按路径匹配的名称 | 只显示路径；路径也没有则显示「（未知工作区）」 |
| **会话名称** | `sessionTitle` 服务的标题投影 | 「（未命名会话）」+ 会话 id 短号 |
| **重复的字符串** | 命中单元原文（等宽字体 + 引号；>160 码点截断并保留真实长度） | 空串/纯空白显示「（空字符串/纯空白）」 |
| 重复次数 / 跨度 / 命中通道 | 命中时的 `count` / `span` / 文字或思考或工具参数 | — |
| 是否代码区域内 | 三类代码区域（围栏 / 行内 / 缩进）内命中会标注「已按倍数放宽」 | — |

**三个操作**：

1. **发送继续指令** —— 宿主向**被截停的那个会话**注入一条用户消息（内容 = `continuePrompt`），
   该会话必须仍在运行；成功即从界面移除，失败（如会话已关闭）会在卡片上显示原因并**保留卡片**供你手动处理；
2. **不发送** —— 只记录你的选择，不注入任何内容；
3. **打开该会话** —— 跳到被截停的会话（客户端 `uiWorkspace.openSession`，不可用时该按钮不显示）。

**边界与代价**（都经过测试）：

- 每次截停各产生一条通知，队列最多保留最近 **20** 条；已处理（发送过 / 已忽略）的**不再显示**，刷新页面也一样；
- 通知通道是宿主内置的同源 HTTP 路由（`/dsh-dupguard/…`）：**跨站请求被拒**、请求体有上限、响应不缓存；
  同一会话重复点「发送继续指令」是**幂等**的（只注入一次）；
- 宿主没有 `webServer` 服务（DSH 版本过旧）时通知不可用，只在宿主日志告警一次——**截停本身不受影响**；
- 宿主代码在进程启动时加载：**改完这个功能需要重启 `dsh web`**；只改设置（含开关与文案）不需要重启。
  **没重启时不会静默**：页面右下角会出现一张提示卡（写明"宿主半体尚未加载"），可点「知道了」关掉，宿主重启后自动消失；
- 注入的消息是普通用户消息，会正常进入会话历史（可被后续压缩/回滚机制处理），插件不做任何隐藏改写。

## 截停前的决策卡片（输出继续）

当 `stopDecision` 开启（默认）、`notifyOnStop` 开启且通知通道（webServer）可用时，命中阈值后**默认不暂停输出**，
只弹出决策卡片：

1. 卡片出现时输出仍在继续（客户端空闲轮询 500ms，通常 1 秒内出现）；
2. 卡片上的三个选择：
   - **立即截停**：下一个数据块立即收尾，按正常截停收尾并生成普通截停通知（可继续发继续指令）；
   - **允许继续**：本次生成余下部分不再检测；
   - **关闭卡片**：不表态，自动截停条件继续有效；
3. **自动截停条件 = 实际重复达到「阈值 × `stopAtMultiplier`」且距命中已过 `decisionTimeoutMs`（最短反应时间）**；
   两个条件都满足才停（等价于选择“两个时刻中较晚的那个”）：
   - 倍数先到 → 继续输出，等反应时间结束且仍在重复才停；
   - 反应时间先到 → 继续观察，直到倍数达到且仍重复才停；
   - 中途重复中断 → 取消本次决策，不截停；
   - 流自然结束 → 不截停。
4. 用户动作在下一个流式块生效。

**一次重复事件一张卡片**：决策阶段按「最近窗口内该单元的出现次数」判断是否仍在重复，而不是只看尾部严格连续；
因此周期/旋转文本（例如无限字母表）不会因尾部相位变化被误判中断，也不会连续刷出多张 `recovered` 卡片；
自动截停同样用窗口出现次数计数，真正中断（足够长的非重复内容）后才会取消卡片。

**可选：命中时暂停显示（`pauseDecisionOutput`，默认关）**：只暂停**显示**，不暂停模型计算。开启后，含命中的数据块先扣住不发给客户端；
「立即截停」只保留命中前已显示的内容并丢弃扣住块（块结束按截断文本闭合），「允许继续」放行扣住块；不操作时，若已达到「阈值 × 倍数」
则在最短反应时间后自动截停，否则恢复显示并转入上面的「输出继续」观察。它用于本地大块/突发模型（Ollama / llama.cpp / vLLM / 自定义 provider 等，
凡经 DSH `llm/stream` 的模型都适用）；模型服务本身没有 pause/resume 协议，所以暂停期间模型端仍可能继续生成。

**本地模型默认不强制截停**（`localNoForcedStop` 默认开）：本地模型只消耗电、不产生 API 费用，因此 provider 命中
`localProviderIds`（默认覆盖 `ollama` 等常见本地推理服务，可编辑）时，插件只弹决策卡片提醒并允许手动操作，**不会自动截停**；
用户仍可点「立即截停」立即收尾。没有通知通道（动态版/关闭通知）时命中也不截停，只打印一次说明。
如果希望本地模型也按「阈值 × 倍数」自动停，在设置页关闭这个开关即可。
注意：识别依据是 DSH provider id；绕过 DSH、由工具/脚本直接调用的本地模型不会被覆盖。

**回退行为**（以下情况保持原来的「阈值即停」）：

- 宿主没有 `webServer`（通知通道不可用）、`notifyOnStop` 关闭、`stopDecision=false`；
- 动态插件版 `plugin/host.js`（没有通知通道，也不读取设置）；
- 临时排障可设 `DSH_DUPGUARD_DECISION=off` 强制回退。

**延迟与代价**：客户端空闲轮询 500ms、存在决策卡片时 300ms；默认不暂停，反应窗口内内容会继续输出
（最多多出“反应时间对应的生成量”），但不再有暂停与内容闪现。卡片同时显示当前重复次数/自动截停目标、
次数进度条和最短反应时间倒计时；本地不强制截停时不显示自动截停目标。

**隐私**：决策卡片与思维链填充词提醒只存在于宿主进程内存，不写会话内容；填充词提醒可写入 `fillers.jsonl`（与截停/允许继续共用开关与脱敏设置），结果日志会记录关闭/取代状态；最新分项密度另存 `session-density.json`（只保存密度与配置的填充词，跟随总开关，不保存回答文本）。实际截停写 `stops.jsonl` / 发系统通知，允许继续只写 `allows.jsonl`（不发通知）。

## 截停、允许继续与填充词提醒记录（持久化日志，仅常驻版）

npm/常驻版会写三个 JSONL 文件（截停与允许继续字段/格式相同；填充词提醒使用独立字段）：

- `stops.jsonl`：每一次**实际截停**；
- `allows.jsonl`：用户在决策卡片上点「**允许继续**」的记录（`decision` 为 `allowed`）；
- `fillers.jsonl`：思维链填充词提醒达到阈值的事件（`kind` 为 `filler`）。

默认位置：

| 文件 | Windows | macOS / Linux |
| --- | --- | --- |
| 截停 | `%USERPROFILE%\.dsh\dupgard\stops.jsonl` | `~/.dsh/dupgard/stops.jsonl` |
| 允许继续 | `%USERPROFILE%\.dsh\dupgard\allows.jsonl` | `~/.dsh/dupgard/allows.jsonl` |
| 填充词提醒 | `%USERPROFILE%\.dsh\dupgard\fillers.jsonl` | `~/.dsh/dupgard/fillers.jsonl` |

- 设置了 `DSH_HOME` 时都写到 `$DSH_HOME/dupgard/`；web 与 desktop profile 共用同一份日志。
- `DSH_DUPGUARD_STOP_LOG=<路径>` 可改截停日志位置；允许继续/填充词日志和密度缓存固定写到该文件同目录的 `allows.jsonl` / `fillers.jsonl` / `session-density.json`。`DSH_DUPGUARD_STOP_LOG=off` 同时关闭四个文件（`0` / `false` / `no` 同义）。
- 设置页「通知与日志」分页末尾有「**记录截停/允许继续/填充词日志**」开关（`persistStopLog`，默认开启），**同时控制三个日志文件与密度缓存**；环境变量 `DSH_DUPGUARD_STOP_LOG` 是**更高优先级的总开关**。下方「**记录完整内容（隐私风险）**」（`stopLogFullContent`）控制日志是否写完整文本/pattern；开启前会弹出与高级模式一致的风险确认框（警示、勾选、取消/确认），未开启时最近记录只显示摘要。
- 设置页同一分页内可直接查看 `stops.jsonl`、`allows.jsonl` 与 `fillers.jsonl` 的最近记录（各最多 10 条）；三组默认**收起**，点击标题展开，避免记录过多撑长页面；记录时间显示为「日期 + 时分秒」。日志关闭时显示「当前未开启日志记录」，脱敏模式下即使旧记录曾写入完整内容也会隐藏敏感字段。日志行无法解析或文件读取失败时，会显示健康提示；「清空日志」可删除活动日志、`.1` 轮转和同名 `.bak-*` 备份。
- **隐私（默认脱敏）**：日志只写本机（POSIX 上目录/文件按 `0700`/`0600` 创建）；默认不写重复内容、会话标题、工作区路径、白名单内容或填充词 pattern，只保留长度/次数/参数数值。需要排查内容时可在设置页确认开启「记录完整内容（隐私风险）」，或设 `DSH_DUPGUARD_STOP_LOG_REDACT=0`（分享或截图前先清空日志）。`session-density.json` 另行保存配置的填充词与最新密度，不保存回答文本。详见「[隐私、安全与适用范围](#隐私安全与适用范围)」。
- 每个文件超过 **2MB** 自动轮转为 `.1`（各自只保留一份历史，避免无界增长）。
- 每次检测/提醒写入 `schemaVersion: 2` 与 `eventId`；同一次决策的 stop 与 allow 使用同一个 ID，填充词提醒与它的结果记录也使用同一个 ID。用户关闭提醒或提醒被截停/决策取代时，会追加 `filler-outcome` 记录，不原地修改检测记录。
- 与通知开关无关：`notifyOnStop` 关闭时通知不弹，但实际截停仍会记录；「允许继续」记录只在出现决策卡片并成功选择允许时产生；填充词提醒只要开关开启且达到阈值就会写 `fillers.jsonl`，即使通知关闭。写盘失败只静默降级，**绝不影响截停、决策或提醒本身**。
- **动态插件版 `plugin/host.js` 不写日志**：动态 Cordis 代码体不能 `require('fs')`；需要持久化请用 npm/常驻安装。

每行记录的字段（默认脱敏模式下 `unit` / `sessionTitle` / `workspacePath` / `workspaceTitle` / 填充词 `hits` 为 `null`，`params` 不含白名单与高级模块路径）：

| 字段 | 说明 |
| --- | --- |
| `time` | ISO 时间 |
| `version` | 写入该记录的插件版本 |
| `schemaVersion` | 日志结构版本，当前为 `2` |
| `eventId` | 事件关联 ID：同一次决策的 stop/allow 相同；填充词提醒与其结果记录相同；旧记录为 `null` |
| `sessionId` / `sessionTitle` | 会话 id 与标题（标题解析不到时为 `null`） |
| `workspacePath` / `workspaceTitle` | 工作区路径与名称（同上） |
| `provider` / `model` | 本次模型调用 |
| `unit` / `unitLength` / `truncated` | 截停/允许继续的命中单元（>200 字符截断，`truncated` 标记） |
| `count` / `span` / `source` / `code` | 重复次数、跨度、命中通道（text / reasoning / tool-arguments）、是否代码区域 |
| `decision` | 截停来源：`user` / `auto` / `threshold`；`allows.jsonl` 固定为 `allowed` |
| `heldMs` | 从决策卡片出现到用户操作/自动截停的等待毫秒数 |
| `kind` / `hits` / `hitsCount` | `fillers.jsonl` 专用：`kind=filler`，命中 pattern/次数数组（脱敏时为 `null`）与命中数量 |
| `status` / `outcome` | `fillers.jsonl` 专用：检测后状态；用户关闭为 `dismissed`，被截停/决策取代为 `replaced`，结果追加为 `kind=filler-outcome` |
| `windowChars` / `observedChars` | `fillers.jsonl` 专用：检测窗口大小与实际观察长度 |
| `params` | 命中时的检测参数快照（阈值 / 窗口 / 代码倍数 / 白名单 / 填充词阈值等） |

示例（截停 + 允许继续 + 填充词提醒）：

```json
{"time":"2026-10-22T10:20:07.123Z","version":"1.16.8","schemaVersion":2,"eventId":"dupguard-decision-xxx","redacted":true,"sessionId":"session-xxx","provider":"deepseek-official","model":"deepseek-flash","unit":null,"unitLength":2,"count":10,"span":20,"decision":"auto","heldMs":4000,"source":"text","params":{"threshold":10,"minUnitLength":1,"maxUnitLength":80}}
{"time":"2026-10-22T10:20:08.123Z","version":"1.16.8","schemaVersion":2,"eventId":"dupguard-decision-xxx","redacted":true,"sessionId":"session-xxx","provider":"ollama","model":"gemma4:12b","unit":null,"unitLength":14,"count":10,"span":140,"decision":"allowed","heldMs":820,"source":"text","params":{"threshold":10,"minUnitLength":1,"maxUnitLength":80}}
{"time":"2026-10-22T10:20:09.123Z","version":"1.16.8","schemaVersion":2,"eventId":"dupguard-filler-xxx","redacted":true,"kind":"filler","status":"pending","sessionId":"session-xxx","provider":"deepseek-official","model":"deepseek-flash","hits":null,"hitsCount":2,"windowChars":3200,"observedChars":2800,"source":"reasoning","params":{"reasoningFillerThresholdPerK":40}}
{"time":"2026-10-22T10:20:10.123Z","version":"1.16.8","schemaVersion":2,"kind":"filler-outcome","eventId":"dupguard-filler-xxx","sessionId":"session-xxx","action":"dismissed","source":"user","elapsedMs":1200}
```

PowerShell 快速查看最近几条（JSONL 每行一条）：

```powershell
Get-Content "$env:USERPROFILE\.dsh\dupgard\stops.jsonl" -Encoding UTF8 -Tail 5
Get-Content "$env:USERPROFILE\.dsh\dupgard\allows.jsonl" -Encoding UTF8 -Tail 5
Get-Content "$env:USERPROFILE\.dsh\dupgard\fillers.jsonl" -Encoding UTF8 -Tail 5
```

## 设置不生效时的排查

### 截停时没有弹通知？

按顺序看三处（宿主半体只在进程启动时加载，所以**改完插件必须重启 `dsh web`**，刷新页面不够）：

1. 页面右下角是否有诊断卡「截停通知未生效」——有就说明**通知通道**没起来；没有则说明通道是通的；
2. 宿主控制台是否有这两行（启动约 2 秒后打印）：
   ```text
   [dupguard] 截停通知通道已注册：/dsh-dupguard（列表 /dsh-dupguard/notifications）
   [dupguard] 截停通知自检：webServer=就绪｜sessions=就绪｜sessionTitle=就绪｜workspaceRegistry=就绪｜agents=就绪
   ```
   —— 任一项显示「缺失」即为该服务未注入（旧 DSH 可能没有 `sessionTitle` / `workspaceRegistry`，
   此时通知仍会弹，只是工作区或会话名显示为占位文案）；
  3. 在 DSH 页面打开开发者工具 Console，执行同源探测（返回 JSON 即正常）：
     ```js
     fetch('/dsh-dupguard/notifications').then(r => r.json()).then(console.log)
     ```
     DSH 0.3 起 Web 请求经过鉴权，**未认证的终端 `curl` / Node `fetch` 返回 401 是正常现象**。返回空 404 ⇒ 宿主仍是旧代码（重启 `dsh web`）或插件未加载。

### 命中阈值没有弹决策卡片？

按顺序检查：① 设置页「阈值决策卡片」开关是否开启（默认开）且「截停通知」开关也开启——决策卡片依赖通知通道；
② 宿主是否有 `webServer`（旧 DSH / 动态插件版没有通道，会直接走「阈值即停」）；
③ 若复读所在流很快结束（模型在卡片出现后立刻写完或中断），卡片可能只短暂出现、随后变为 `recovered`（不截停），属正常行为；
④ 客户端空闲轮询 500ms：极快的命中可能来不及看到卡片，但不会因此截停（自动截停条件未满足）。

### 设置页不生效 / 通道没接上

先看三处：① 设置页底部 `设置通道：…｜构建 1.16.8｜自动派生：…`（`unavailable` / `loading` 一直不变 ⇒ 通道没接上；
构建标记与刚安装的版本不一致 ⇒ 浏览器加载的是旧 bundle，刷新页面）；② 宿主日志 `[dupguard] 生效参数：…`
（**判断设置是否真的生效，以这一行为准**，此时设置页显示的值不算）；③ 浏览器控制台
`[dupguard] remote.settings.describe 返回命名空间：…`（列表里没有本插件 ⇒ 命名空间未注册 / 未投影）。

> 若设置页提示「未读取到设置数据」但截停仍生效、且命名空间列表里没有本插件：这是 DSH 启动早期
> schemastery 的 `require(esm)` 竞态。1.12.2 的异步重试只能恢复 Config 访问器；DSH 0.2.2 的 loader
> 在创建 runtime 时只读一次 Config，1.13.2 及更早刷新页面无效，只能重启时避开竞态。1.13.3 会把
> schema 回填到运行中的 `runtime.Config`，升级后重启一次宿主即可；若设置页仍显示不可用，再刷新页面。

八类根因（多数已在对应版本修复，列出便于对照症状，详见 [CHANGELOG.md](CHANGELOG.md)）：

1. **宿主进程未重启**：`lib/index.js` 只在进程启动时载入 ⇒ 刷新页面能看到新 UI 并保存，但宿主仍跑旧逻辑；
   重启 `dsh web` 后以启动日志的「生效参数」行为准。
2. **entry id 拼错 / 重复**：命名空间取自 loader entry id（拼错时设置页拿不到本插件的 entry）；与手工 `insert`
   并存会抛 `duplicate loader entry id: dupguard`。
3. **命名空间 / 键名不符**：升级到 0.1.7 后旧键不再被读取（见上文「兼容性」的升级提示，重新保存一次即可）；
   字段未标 `volatile` 会让 `describe()` 整个跳过该 entry（表现为「设置服务不可用」）。
4. **改的是派生值**：`detectionWindow`、表格模式下的 `minUnitLength` / `maxUnitLength` 手填后会被覆盖 ⇒
   要改的是阈值 / 倍数 / 表格末行。
5. **被上限夹住**：`required > 1048576` 时夹到上限，超过该长度的重复单元无法识别（设置页有 ⚠ 告警）。
6. **`skipCodeBlocks` 与倍数互相覆盖**：老配置里显式 `skipCodeBlocks: false` 等价于倍数 1，未编辑前旧键照常生效；
   提交倍数会先清除该旧键（best-effort），避免「隐藏却仍覆盖倍数」。
7. **层间传播（旧版 DSH）**：DSH ≤0.2.1 的设置页写入 `<profile>/cordis.patch.yml` 后，该层变更不会自动重新解析进运行中的
   entry fiber；插件现自行读取该文件并叠加到 Config 之上（每次流式调用即时生效），文件变化时把结果推回自身 fiber。
   DSH 0.2.2 起上游 `configEditor` 会在写入后 reconcile 到 loader；插件仍保留文件读取作为兼容兜底，失败仅告警、检测照常。
8. **手改配置里的类型 / 范围错误**：数值写成字符串（YAML 里加了引号，如 `threshold: "12"`）、超出范围
   （如 `maxUnitLength: 100000`）、枚举值拼错（如 `thresholdMode: legacy`）都会在 DSH 注册时**整节被拒** ⇒
   设置页回落到默认值、宿主日志有 schema 报错。设置页自己写出的值不会有这种问题（键只增不减、范围只放宽），
   手改时请照抄 README 示例（数值不加引号）。

## 测试与开发

```bash
npm test        # 先校验动态入口生成物，再跑全部测试套件（detector / decision / client / filler / notify / stop-log）
npm run build:host  # 改完 lib/engine.js 后重新生成 plugin/host.js（npm test 会检查是否过期）
npm run stress  # 四套压力测试（含真实 dsh-llm 端到端），见下
npm run stress:ci  # 其中确定性的三套（不含真实 dsh-llm），CI 的 stress job 跑这个
npm run verify  # 一条命令跑完：npm test + stress + sandbox:selftest + audit:markdown + audit:docs（重构/发布前的统一门禁）
```

**双入口是同一份检测引擎**：检测算法只在 [lib/engine.js](lib/engine.js) 维护；`lib/index.js` 直接 `require` 它，
`plugin/host.js` 由 `tools/build-host.mjs` 把引擎内联进 `tools/host-entry.template.js` 生成（动态 Cordis 代码体不能
`require` 依赖）。`npm test` 的第一步会检查生成物是否过期；CI 的 `test` job 因此同时守住「生成一致」与「双入口行为一致」。

同一套用例分别驱动两个入口（`plugin/host.js` 经 `new Function` 求值、`lib/index.js` 经 `require` 加载），覆盖透传
完整性、各类复读形态、阈值边界、协议闭合、上游 `return()` 调用、reasoning 开关（默认开启）/ 工具参数（默认关闭）、未闭合工具调用块
的闭合、多次调用状态隔离、设置 schema 与热更新等。`client.test.js` 用最小 React 与 DSH 客户端桩驱动设置页组件，
并用 120 组配置对比客户端与宿主的「分段表解析 / 最大单元长度 / 检测窗口」派生结果（跨实现防漂移）。

**CI 覆盖范围**（`.github/workflows/`）：

| 工作流 | 触发 | 跑什么 | 为什么这样分 |
| --- | --- | --- | --- |
| `ci.yml` → `test` | push / PR | `npm test`，**Node 20 / 22 / 24**；Node 22 上追加 `npm run sandbox:selftest`（高级模式沙箱自检） | 插件自身行为与版本兼容性（插件代码支持 Node ≥ 20，不支持 Node 18）；**实际运行 DSH 0.2.2+ 时须 Node ≥ 24.9**；沙箱只在单版本上核对结论即可 |
| `ci.yml` → `stress` | push / PR | `npm run stress:ci`（Node 22） | 并发 / 最坏情况扫描 / 内存 / 分块不变性 / 协议交错 / 设置 churn / 设置页高频交互——考的是**不变量**，单版本足够；本机约 48s |
| `ci.yml` → `docs` | push / PR | `npm run audit:markdown` + `npm run audit:docs`（Node 22，无依赖；fetch-depth 0 读取 tag） | Markdown **渲染**体检 + CHANGELOG 版本/日期/tag/重复段落、README 构建标记、package/最新版本与配置文件名一致性 |
| `publish.yml` | `v*` 标签 / 手动 | `npm test` → **真实 DSH 契约校验** → `npm publish` | 真实契约与**上游 DSH 版本耦合**，不适合日常 CI，故作为**发布前门禁**：固定 DSH 版本（`DSH_GATE_VERSION`，当前 `0.2.2-rc.5`；该版本要求 **Node ≥ 24.9**，工作流使用 Node 24）、安装为 best-effort（registry 抖动不阻塞发布）；装到了就必须过，否则 SKIP 且日志明示 |

> 真实契约套件按上游版本自动选择实现层：`dsh-llm` 提供 `invariant` 时用它，否则用真实 cordis Context 的
> `llm/stream` 瀑布，输出统一交给真实 BlockAssembler；两者都不可用时打印 `SKIP` 并以 0 退出。
> 它按 `$DSH_LLM_DIR` → `$DSH_INSTALL` → `$DSH_HOME/profiles` → 全局 npm → **仓库内 `node_modules`** 的顺序探测，
> 因此 `npm install --no-save @deepseek-ai/dsh@<固定版本>` 之后即可在任意平台（含 CI）真跑。
> 发布流水线在安装成功时设置 `DSH_GATE_REQUIRE_REAL=1`：此时**没有任何真实实现层可用会直接判失败**，
> 避免门禁静默失效。升级固定版本前，先在本地执行一次 `node tests/stress-real-invariant.mjs` 确认上游契约未变。

压力四套（`npm run stress`）：

| 套件 | 覆盖 |
| --- | --- |
| `tests/stress-host-adversarial.js` | 边界 / 周期重叠 / 分块不变性 / 协议交错 / 代码区域（围栏 / 行内 / 缩进）与片段白名单 / 设置 churn / 畸形输入 |
| `tests/stress-host-throughput.js` | 吞吐、最坏情况扫描、命中延迟、内存、200 路并发、参数极值 |
| `tests/stress-client-ui.js` | 设置页 500 条白名单、1000 次混合操作、写应答乱序、churn、挂载泄漏 |
| `tests/stress-real-invariant.mjs` | 真实 DSH 契约校验（invariant 或真实 cordis 瀑布 + 真实 BlockAssembler），8 用例 |

其中 `tests/filler.test.js` 覆盖思维链填充词列表解析、词边界/大小写、频率阈值、窗口复用、只检测 reasoning、默认开启，以及普通截停优先时不产生填充词提醒。`tests/notify.test.js` 覆盖截停通知的完整链路：队列上限与状态流转、工作区/会话标题解析（含 Windows
路径归一与缺服务降级）、继续指令消息构造（优先复用 DSH 的 `createUserMessage`，缺失时按同形构造）、
HTTP 路由的列表/动作/幂等/跨站拒绝/非法请求，以及「一次真实截停 → 通知入队 → 用户点发送 → 宿主注入」的端到端。

最后一套使用本机安装的 `@deepseek-ai/dsh-llm`（依次探测 `$DSH_LLM_DIR`、`$DSH_INSTALL`、`$DSH_HOME`、全局 npm
安装、**仓库内 `node_modules`**），找不到时打印 SKIP 并跳过，因此可安全地在任意环境运行。

## 项目结构

```text
.
├── plugin/
│   └── host.js                 # 动态插件形式（cordis_define 的 code.host；由 tools/build-host.mjs 生成，勿手改）
├── locale/
│   ├── en.json                 # 插件页显示文案（英文；DSH 要求 en.json 存在才启用本地化）
│   └── zh.json                 # 插件页显示文案（中文，按界面语言自动选择）
├── lib/
│   ├── engine.js               # 检测引擎（单源实现：检测算法只在这里改）
│   ├── index.js                # 入口编排（package.json main：apply / Config / 测试钩子）
│   ├── settings.js             # 设置集成（schema / 读写 / 派生回写 / 旧版设置通道）
│   ├── notify.js               # 截停通知通道（队列 / 元数据 / HTTP 路由 / 继续指令）
│   ├── session-state.js        # 会话级临时状态与最近截停/填充词摘要（内存）
│   ├── session-density.js      # 会话最新填充词密度缓存（磁盘回填 / 防抖原子写）
│   ├── log-reader.js           # 最近日志只读读取（设置页记录查看器；按当前脱敏模式清洗）
│   ├── stop-log.js             # 截停/允许继续持久化日志（JSONL 追加 / 轮转 / 同一个开关）
│   └── client.js               # 浏览器端设置页（ModuleLoader 格式，dsh.client 入口）
├── tools/
│   ├── build-host.mjs          # 从 lib/engine.js + 模板生成 plugin/host.js（--check 供 npm test 防漂移）
│   ├── audit-docs.mjs          # 文档一致性体检（CHANGELOG 版本/日期/tag/重复段落、README 构建标记）
│   └── host-entry.template.js  # 动态入口模板（生成输入，不进 npm 包）
├── tests/
│   ├── helpers/report.cjs      # 压力套件共用的 ok / bad / metric / summary 报告辅助
│   ├── helpers/host-harness.cjs # 通知 / 日志测试共用的宿主桩（ctx + 上游流 + 文本 chunk）
│   ├── detector.test.js        # 端到端测试：双入口防漂移 + reasoning 开关 + settings/Config 集成
│   ├── decision.test.js        # 阈值决策卡片：引擎状态机 + 宿主集成（输出继续/立即停/允许继续/双条件自动停）
│   ├── client.test.js          # 设置页组件测试：最小 React/DSH 桩 + 派生公式跨实现等价矩阵
│   ├── filler.test.js          # 思维链填充词提醒：列表/词边界/频率/窗口/只提醒不截停
│   ├── notify.test.js          # 截停通知测试：队列/元数据解析/消息构造/HTTP 路由/端到端注入
│   ├── stop-log.test.js        # 截停/允许继续/填充词日志测试：路径/字段/截断/轮转/开关/apply 接线
│   ├── session-density.test.js # 会话密度缓存测试：路径/读写/重启回填/关闭写盘/坏文件降级
│   ├── stress-host-adversarial.js  # 压力：边界/协议交错/代码区域（围栏/行内/缩进）与片段白名单/热更新 churn/畸形输入
│   ├── stress-host-throughput.js   # 压力：吞吐/内存/200 路并发/参数极值（METRIC 指标）
│   ├── stress-client-ui.js         # 压力：设置页高频交互、乱序应答、挂载泄漏
│   ├── stress-real-invariant.mjs   # 压力：真实 DSH 契约校验（invariant 或真实 cordis 瀑布 + 真实 BlockAssembler）
│   ├── experiment-cancel.mjs       # 诊断实验（不进 CI）：验证截停不阻塞于底层流取消
│   └── experiment-inspect-patch.mjs # 诊断实验：standing-mount 补丁的多代并存行为
├── screenshots/                # README 截图（11 张）
├── screenshots.json            # 截图展示顺序（插件市场 / 商店读取）
├── .github/workflows/          # ci.yml（Node 20/22/24 跑 npm test）+ publish.yml（v* 标签发布 npm）
├── cordis.patch.yml            # bundle 补丁层（dsh.bundle.patch：插入宿主行）
├── package.json
├── CHANGELOG.md
├── LICENSE                     # MIT
├── README.en.md                # 英文版 README（与本文件顶部语言切换互链）
└── README.md
```

## 备选安装方式

除「快速开始」里的一条命令安装外，还有三种备选方式；**同一行只保留一种安装方式**——重复 entry id 会让 loader 抛
`duplicate loader entry id: dupguard`。

```bash
dsh plugin --profile web update dsh-dupguard   # 升级
dsh plugin --profile web remove dsh-dupguard   # 卸载（依赖与 bundles 条目一并移除）
```

一条命令安装为何不需要手改 YAML：本包自带 bundle 补丁层（`dsh.bundle.patch` → [cordis.patch.yml](cordis.patch.yml)），
`dsh plugin` 把参数转发给 profile 目录下的 pnpm，安装后自动把声明了 `dsh.bundle` 的依赖加入 `dsh.profile.bundles`，
并插入宿主行 `{ id: dupguard, name: dsh-dupguard }`（需 DSH ≥ 0.1.2-rc.1）。

**① `--patch` 挂载本地 / 仓库路径**（不改 profile，适合开发调试）：

```yaml
# dupguard.patch.yml —— 与 profile 的 cordis.patch.yml 同格式（补丁列表）
- insert:
    - id: dupguard
      name: file:///path/to/dupguard/lib/index.js   # Windows 形如 file:///D:/path/to/dupguard/lib/index.js
```

```bash
dsh --profile web --patch ./dupguard.patch.yml
```

`--patch` 是 `dsh` 自身的可重复参数，该覆盖层在 profile 用户层之后应用，因此不必写进任何 profile 文件；
`name` 用 `file:` URL 指向仓库内 [lib/index.js](lib/index.js)（CJS `module.exports = { name, apply }`，零构建，
loader 的 `unwrapExports` 兼容；相对路径以 profile 目录为基准）。

**② 动态插件**（无需安装，进程内生效，功能子集）：把 [plugin/host.js](plugin/host.js) 的全部内容作为 `code.host`
提交给 `cordis_define`，再用 `cordis_run` 激活返回的 `packageId` 即可；随 DSH 进程存在，重启后需重新 define + run。
**功能子集**：无设置页（参数固定取文件顶部 `CONFIG`）；不支持 `module` 模式（`table` 可用，`module` 回退固定阈值并告警）。

**③ 手工补丁层**：在 `<profile>/cordis.patch.yml` 里 `insert` 方式① 的那一行（用户层在 bundle 层之后应用，保存即
热重载）；临时停用则在该文件写 `- id: dupguard` + `disabled: true`（保存即卸载，无需重启）。

## 已知限制

- **思维链填充词提醒只监控当前流的 reasoning，不回扫历史会话**；它只提醒、不截停，默认开启，不是质量评分。默认频率阈值 15/千字符，至少观察 1000 字符后才判断，同一会话两次提醒至少间隔 60 秒；检测窗口是自动派生的（通常数千字符），如果想抓局部密集爆发，可把阈值调低（例如 10/千字符）。
- 阈值语义为 `>= threshold`：第 10 次重复出现时即进入**决策卡片**（无通知通道/关闭决策时直接停止）；重复 9 次及以下不触发。
- 停止时若恰有未闭合的工具调用块（顺序输出块的适配器几乎不可能），该块会按已累积参数闭合并可能被执行；
  协议新增 `ContentBlock` 类型时，截停收尾对未知块类型只能按 tool-call 兜底并打印一次性告警
  （DSH 0.2.0 新增的 `tool-addition` / `tool-removal` 不携带增量，检测无法在其打开期间触发，因此不会走到该兜底路径）。
- 停止依赖适配器在流关闭时中止底层请求的语义：**本地取消链路**已用真实适配器验证（`tests/experiment-cancel.mjs`：
  cancel 挂起 3 s 时截停仍约 1 ms 完成）；**远端是否立即停止由服务端行为决定**，自定义适配器请自行确认。
- **代码区域（围栏 / 行内 / 缩进）统一按倍数放宽**：倍数为 `0` 时三类区域内的失控复读都不会被截停，且模型只要用
  反引号或 4 空格缩进「包住」复读即可绕过检测——这是该模式的显式代价；默认 `4` 会在「阈值 × 4」处兜底（详见「高级用法」）。
- **缩进代码块用保守启发式**：需「行首 ≥4 空格 + 前有空行 + 上个非空行不是列表项/引用」，不做完整 CommonMark
  块级解析（引用、嵌套列表、表格列宽等不参与判定）；因此列表项之后的缩进代码样例会被当作普通文本。
- **单行行内代码超过 256 字符**（保留上限）会回退为普通文本判定 ⇒ 这类超长行内代码内的复读将按普通阈值截停；
  换取的是「一个游离反引号不会让后面整段检测失效」。
- **片段白名单的代价**：为跨增量匹配，启用后每块最多保留（最长片段 − 1）个字符不参与检测，即检测最多延迟这么多
  字符；上限 64 项 × 64 字符，逐条字面量替换、不支持正则；片段表为空时不做任何片段扫描（无额外开销）。
- 检测窗口上限 1,048,576 字符：每个增量都要追加并裁剪一次缓冲，成本随窗口线性增长。下面两个数字来自
  `npm run stress`（`tests/stress-host-throughput.js` 的 `perchunk_*` 指标）在本机的一次测量，
  **随机器与 Node 版本变化，只看量级即可**：默认 8192 窗口约 **µs 量级/增量**；窗口填满到上限 1 MiB 时
  约 **0.1 ms 量级/增量**（模型 token 间隔通常是毫秒级，因此默认配置下这部分开销可忽略）。
- 手工写入非法值（如 `minUnitLength > maxUnitLength`）时 DSH 会在注册时拒绝该命名空间，插件捕获后仅打印错误日志
  并整体回落到代码默认值（检测功能不受影响，设置页显示默认值）。

**standing-mount 冲突（DSH 早期版本的缺陷，本插件已内置幂等补丁）**：运行期间编辑已挂载 preset 的 composition
文件后，下一次 resume 会新建一代 standing mount 而旧代永不销毁，`tool-cordis` 重复向进程全局 `cordisInspect`
注册 provider，报 `Host Cordis inspect provider "Service" is already registered`，且必须重启 DSH 才能恢复。插件默认把
`cordisInspect.register` **幂等化**（同 id 共享既有注册），消除该报错；补丁进程内常驻、HMR 重载不叠加。
**该缺陷在 `0.1.1-rc.1` / `0.1.2-rc.1` 上实测存在**（见 CHANGELOG 的对应条目），更高版本是否仍需补丁未逐版本实测；
需要关闭时把 `lib/engine.js` 的 `DEFAULT_CONFIG.fixStandingMountConflict` 改为 `false`（**代码常量，不是设置项**），
再运行 `npm run build:host` 重新生成 `plugin/host.js`。`lib/index.js` 里的 `CONFIG` 只是该默认值的展开副本，单独改它不会生效。
完整机制、实测版本与「运行期间编辑 preset 后重启」的操作纪律见 [CHANGELOG.md](CHANGELOG.md)。

## 隐私、安全与适用范围

**隐私**

- **不联网、不采集遥测**：宿主（`lib/index.js`）、动态入口（`plugin/host.js`）与客户端（`lib/client.js`）三个文件都
  没有任何网络调用；客户端与宿主之间走 DSH 自身的设置通道，不经过第三方服务。
- 只**读取**本机文件：`<profile>/cordis.patch.yml`（用于改设置免重启）与高级模式里你指定的模块文件。
  插件只写四个可选文件：**截停日志** `~/.dsh/dupgard/stops.jsonl`、**允许继续日志** `~/.dsh/dupgard/allows.jsonl`、**填充词提醒日志** `~/.dsh/dupgard/fillers.jsonl` 与**最新会话密度缓存** `~/.dsh/dupgard/session-density.json`（默认开启；见下）；高级模式通过「选择文件…」在 Web 端选择文件时，还会把文件复制到 `~/.dsh/dupgard/modules/`。设置本身的持久化由 DSH 的设置服务完成。
- 检测只在内存中处理**本次生成**的流式文本（可见输出；`monitorReasoning` 打开时也含 reasoning）；
  若开启日志，才会把**命中片段（≤200 字符）、会话标题、工作区路径/名称**、填充词提醒摘要与命中参数写到本机，**不上传、不与任何外部服务共享**。

**截停/允许继续/填充词提醒日志的隐私边界**

- 内容与 DSH 自身的会话日志同级敏感（会话日志里本来就有完整对话）；区别是本日志是**明文 JSONL**、更容易被直接打开或误发。
- 默认只写本机；Windows 上位于用户 profile 内（继承用户 ACL），POSIX 上目录/文件按 `0700` / `0600` 创建。
- 不需要可在设置页关「记录截停/允许继续/填充词日志」，或设 `DSH_DUPGUARD_STOP_LOG=off`；已产生的日志可在设置页清空（活动文件、轮转与同名备份），也可手动删除 `~/.dsh/dupgard/stops.jsonl` / `allows.jsonl` / `fillers.jsonl` / `session-density.json` 及 `modules/` 中的模块缓存。
- 默认**脱敏**：日志不写重复内容、会话标题、工作区路径、白名单内容与填充词 pattern，只保留长度/次数/参数数值；需要完整内容排查时可在设置页通过风险确认框开启「记录完整内容（隐私风险）」，或设 `DSH_DUPGUARD_STOP_LOG_REDACT=0`（分享前先清空）。
- `session-density.json` 是独立的重启回填缓存：每个会话只保留最新一份分项密度与配置的填充词，不保存回答文本、会话标题或工作区；它跟随日志总开关，但不受日志字段脱敏选项影响。
- 截停/允许继续日志还会记录 `schemaVersion`、`eventId`、`decision` 与 `heldMs`；填充词日志会记录 `schemaVersion`、`eventId`、`hits` / `hitsCount` / `windowChars` / `observedChars`，关闭或取代时追加 `filler-outcome`；不写 reasoning 原文。日志查看器会显示无法解析的行数。
- 插件没有遥测、没有网络调用；日志不会被插件读取上传（只有 `tail`/编辑器读它）。

**安全**

- 高级模式（实验性）会在 **DSH 宿主进程内执行**你指定的 JavaScript 文件：该文件拥有与 DSH 相同的权限，
  可读写文件、发起网络请求或执行任意代码；插件**无法校验文件内容**。切入该模式会弹出风险确认弹窗，
  请只指向自己完全信任的来源。

**适用范围与成熟度**

- 适用于 DSH 的 **CLI** 与 **桌面版**；不适用于其它宿主或独立的 Node 程序。
- 单人维护的个人项目：所有能力结论以**仓库内的测试用例与本机实测**为准（见
  [测试与开发](#测试与开发)），未做广泛的环境矩阵；未验证或实验性的部分会在文中明确标注。
- 问题、建议与兼容性报告：[GitHub Issues](https://github.com/zqh260619/dsh-dupguard/issues)。

## 许可证

[MIT](LICENSE)
