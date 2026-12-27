/**
 * dupguard 浏览器端 bundle（单文件，经 window.__ModuleLoader__ 加载）。
 *
 * 在 DSH 设置面板注册一个与「通用设置 / 模型 / 插件 / Agent 预设」并列的
 * 分节「重复守卫」：白名单（检测时忽略的字符）与全部检测参数的可视化编辑界面。
 *
 * 设置通道随 DSH 版本演进，本文件两条都支持（运行时自动选路）：
 *   - DSH ≥ 0.1.7：typert remote 机制，ctx.remote.settings.describe()/mutate(ns, ops, rev)，
 *     命名空间由 loader entry id 决定（本项目为 dupguard）；
 *   - DSH ≤ 0.1.6：ctx.settingsScope.bind({ namespace, decode }) 控制器。
 * 关键点：静态 inject 在 cordis 里没有「可选依赖」（Inject.resolve 把数组/映射全部
 * 视为必需），声明了某个版本不存在的服务会让整个客户端入口永久 pending
 * （表现为 "web boot: 1 entry did not activate / waiting for service"）。
 * 因此静态只依赖各版本都有的 slots/locale，设置服务用 ctx.inject(...) 动态接入；
 * 两者都缺席时插件照常激活，设置页显示「设置服务不可用」。
 *
 * 样式全部使用 --dsw-* 主题变量，跟随全局亮/暗主题，与原有设置页风格一致。
 */
window.__ModuleLoader__.load({
  id: 'dsh-dupguard',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    const React = require('react')

    const NS = 'dsh-dupguard'
    /** 构建标记：显示在设置页底部，用于判断浏览器实际加载的是哪一版（排查缓存/旧包问题）。 */
const BUILD_MARK = '1.16.8'
    /** 设置页底部的反馈入口（本仓库 Issues）。 */
    const ISSUES_URL = 'https://github.com/zqh260619/dsh-dupguard/issues'
      /** 页面实例（bundle 加载）时间：系统通知只考虑此刻之后产生的截停，避免刷新页面重放历史通知。 */
      const CLIENT_LOADED_AT = Date.now()
      /** 「会话状态」弹窗依赖 DSH DocumentPortal；旧桌面没有该能力，只提示、不强制限制版本。 */
      const STATUS_MODAL_MIN_DSH = '0.2.3-alpha.3'
      const STATUS_MODAL_RECOMMENDED_DSH = '0.3.0-rc.4'
      const UPDATE_NOTICE_STORAGE_KEY = 'dsh-dupguard:update-notice:last-build'
      let updateNoticeMemorySeen = ''
      /** 旧版（≤ 0.1.6）register 出来的命名空间名。 */
      const SETTINGS_NS = 'dsh-dupguard'
    /** 新版（≥ 0.1.7）命名空间取自 loader entry id：本 bundle 插入的行 id 为 dupguard。 */
    const SETTINGS_NS_CANDIDATES = ['dsh-dupguard', 'dupguard']
    /** 命名空间兜底识别：值对象同时含这些字段即认为是本插件的命名空间。 */
    const SETTINGS_NS_SIGNATURE = ['threshold', 'codeBlockMultiplier', 'stripWhitespace', 'monitorReasoning']

    const zh = {
      nav: '重复守卫',
      title: '重复输出守卫',
      intro: '实时检测流式输出中的复读：命中阈值后可立即截停或允许继续；未操作时按「阈值 × 倍数」和最短反应时间自动截停。',
      settingsTabs: '设置分页',
      tabDetect: '重复检测',
      tabStop: '截停与决策',
      tabNotify: '通知与日志',
      stopGroup: '截停与决策',
      stopTabHint: '设置命中后的截停方式与本地模型策略；通知开关在「通知与日志」页。',
      notifyTabHint: '设置截停与填充词提醒的通知方式，以及本地日志。',
      list: '忽略白名单',
      empty: '白名单为空：所有字符都参与重复统计。',
      addPlaceholder: '输入字符或片段（多个用空格 / 逗号分隔）',
      add: '添加',
      whitelistHint: '填单个字符或整段片段，按条目自动分类：1 个非空白码点进字符表，其余进片段表；多个条目用空格或逗号分隔。片段按整段字面量匹配（区分大小写、不支持正则），每项 ≤ {maxLen} 码点、最多 {maxCount} 项。空白字符请直接改配置文件。',
      errSubstringEmpty: '请输入非空的字符或片段。',
      errSubstringTooLong: '片段过长：每项最多 {maxLen} 个码点。',
      errSubstringDuplicate: '该条目已在白名单中。',
      errSubstringLimit: '片段条目数量已达上限（{maxCount} 项）。',
      advanced: '重复次数（何时截停）',
      thresholdMode: '模式',
      modeSimple: '简单模式（固定阈值）',
      modeTable: '分段表模式',
      modeModule: '高级模式（实验性）',
      thresholdModeHint: '简单模式用下方「触发阈值」；分段表按长度区间给不同次数；高级模式（实验性）执行你指定的 JS 文件，选中时会弹安全确认。',
      riskTitle: '确认启用高级模式（实验性）？',
      riskDescription: '高级模式会在 DSH 宿主进程内执行你指定的 JavaScript 文件：该文件与 DSH 同权限，可读写文件、发起网络请求或执行任意代码。请只使用你完全信任的来源——插件无法校验文件内容。此功能仍属实验性，接口与行为可能变化。',
      riskAcknowledge: '我已了解风险，并愿意继续',
      riskCancel: '取消',
      riskConfirm: '启用高级模式',
      experimentalBadge: '实验性',
      thresholdByLength: '分段表',
      thresholdByLengthHint: '每行「终止:次数」，逗号分隔，可用「*:次数」兜底。例：1:40, 2:30, 8:12, *:10 —— 长度 ≤1 的单元需重复 40 次、≤2 需 30 次、其余 10 次。',
    advancedThresholdFile: '模块文件路径',
    advancedThresholdFileHint: '导出 repeatCount(length) -> count 的 JS 文件（.js / .cjs 最稳妥）。该文件在 DSH 宿主进程内执行，请只指向自己信任的文件；加载结果见宿主启动日志的「生效参数」行。',
    advancedThresholdFilePick: '选择文件…',
    advancedThresholdFileBusy: '读取中…',
    advancedThresholdFilePickerHint: 'Web 端会把选中的文件复制到 ~/.dsh/dupgard/modules/ 并填入缓存路径；Desktop 可直接使用原文件路径。模块若依赖同目录文件，请直接填写原路径。',
    errModuleFileTooLarge: '文件超过 512 KiB 上限。',
    errModuleFileRead: '无法读取所选文件。',
    errModuleFileUpload: '保存模块文件失败：',
      colStart: '起始',
      colEnd: '终止',
      colCount: '次数',
      colActions: '操作',
      addRow: '添加一行',
      tableHint: '起始值自动推导（首行 1，其后 = 上一行终止 + 1）；末行「终止」= 最大检测长度。最多 {max} 行。',
      errRowEndOrder: '终止值必须 ≥ 本行起始值（上一行终止 + 1）。',
      errRowOrder: '终止值必须小于下一行的终止值（分段需递增且不重叠）。',
      errRowEndRange: '终止值不能超过 {max}。',
      errRowCount: '次数需为 2–1000 的整数。',
      thresholdFallbackHint: '「触发阈值」仅在简单模式可编辑；当前模式下它只作兜底（分段表未覆盖且无 *、或模块不可用时），当前值 {threshold}。',
      derivedDiag: '自动派生：检测窗口 {window}',
      derivedDiagTable: '自动派生：检测窗口 {window} · 最大重复单元长度 {maxUnit}（末行决定）',
      errThresholdFile: '请填写模块文件路径（留空表示不启用模块）。',
      params: '检测范围与开关',
      threshold: '触发阈值（连续重复次数）',
      thresholdHint: '同一字符串连续重复达到该次数即截停（≥ 语义）。范围 {min}–{max}。',
      minUnitLength: '最小重复单元长度',
      minUnitLengthHint: '参与检测的重复单元最小字符数。范围 {min}–{max}；设为 1 可捕获单字符循环。',
      maxUnitLength: '最大重复单元长度',
      maxUnitLengthHint: '可识别的最长重复单元（清洗后字符数，空白与白名单字符不计）。范围 {min}–{max}。',
      codeBlockMultiplier: '代码内阈值倍数（围栏 / 行内 / 缩进）',
      codeBlockMultiplierHint: '围栏、行内、缩进三类代码区域统一按「阈值 × 本倍数」判定。三档：2 及以上 = 放宽（默认 4，避免误杀正常代码与图表）；1 = 与区域外同样严格；0 = 完全不检测区域内。范围 {min}–{max}，判定细节见 README。',
      legacySkipCodeBlocksHint: '当前配置里关闭了代码分档（skipCodeBlocks=false，等价于倍数 1）；修改上面的倍数即自动接管并清除该旧键。',
      stripWhitespace: '忽略空白字符',
      stripWhitespaceHint: '检测前移除所有空白（含换行），使「重复 重复」「重复\\n重复」这类带分隔的复读也能识别。',
      monitorReasoning: '检测思考内容（reasoning）',
      monitorReasoningHint: '思考中的复读同样消耗 token，默认一并检测。',
      monitorToolArguments: '检测工具调用参数',
      monitorToolArgumentsHint: '默认关闭：JSON / base64 参数中重复字符很常见。',
      fillerGroup: '思维链填充词提醒',
      monitorReasoningFillers: '监控思维链填充词',
        monitorReasoningFillersHint: '默认开启。只检测下面列表中的字符串；达到密度阈值时只提醒，不截停。不是质量评分。',
      reasoningFillerPatterns: '填充词列表',
      reasoningFillerPatternsHint: '逗号/换行/分号分隔；默认 hmm / wait / hold on / actually / alternatively / let me；英文按词边界匹配。',
      fillerAddPlaceholder: '输入一个填充词或短语（支持空格，如 hold on）',
      fillerEmpty: '列表为空：不检测思维链填充词。',
      errFillerEmpty: '请输入非空的填充词。',
      errFillerTooLong: '填充词过长：每项最多 {length} 个码点。',
      errFillerDuplicate: '该填充词已在列表中。',
      errFillerLimit: '填充词数量已达上限（{count} 项）。',
      reasoningFillerThresholdPerK: '频率阈值（次/千字符）',
    reasoningFillerThresholdPerKHint: '默认 15；范围 {min}–{max}。',
    fillerWindowHint: '复用当前检测窗口（自动派生，约 {window} 字符）；至少观察 1000 字符后判断；同一会话两次提醒至少间隔 60 秒。',
      noticeFillerTitle: '思维链填充词偏多',
      noticeFillerDetail: '最近 {observed} 字符内命中：{hits}',
      noticeFillerHint: '建议尝试压缩上下文，或新开一个会话后继续。此提醒不会截停输出。',
      noticeFillerDismiss: '知道了',
      systemNotifyFillerTitle: 'DSH：思维链填充词偏多',
      systemNotifyFillerBody: '建议尝试压缩上下文或新开一个会话。',
      notifyGroup: '截停通知',
      notifyOnStop: '截停时弹出通知',
      notifyOnStopHint: '截停时弹出通知，显示被截停会话的工作区、会话名称与重复的字符串；与当前打开的会话无关，可选择是否发送继续指令。',
      systemNotify: '同时发送系统通知',
      systemNotifyHint: '截停或思维链填充词提醒时额外发一条系统通知（浏览器通知 → Windows 右下角 / macOS 通知中心）。只在 DSH 页面不在前台时弹（标签页在后台、窗口最小化，或窗口已失焦）；正文不含工作区、会话名与 pattern；首次开启需在浏览器授权。',
      persistStopLog: '记录截停/允许继续/填充词日志',
      persistStopLogHint: '每次截停、允许继续或填充词提醒各追加一行 JSON 到 ~/.dsh/dupgard/ 下的 stops / allows / fillers.jsonl（超过 2MB 自动轮转；仅 npm/常驻版）。三者共用本开关和脱敏设置；默认不写重复内容、会话标题、工作区路径或填充词 pattern。',
      stopLogFullContent: '记录完整内容（隐私风险）',
      stopLogFullContentHint: '会以明文写入重复文本、填充词 pattern、会话与工作区信息，仅排查问题时开启。环境中已有旧完整记录时，可用下方「清空日志」删除。',
      fullContentRiskTitle: '确认开启完整内容记录？',
      fullContentRisk: '完整内容会写入本机明文 JSONL，可能包含重复文本、填充词 pattern、会话与工作区信息；分享或截图前请先清空。请仅在确需本机排查时开启。',
      fullContentConfirm: '确认开启',
      fullContentCancel: '取消',
      recentLogs: '最近记录',
      recentLogsRefresh: '刷新',
      recentLogsClear: '清空日志',
      recentLogsClearConfirm: '将删除本机全部 dupguard 活动日志、轮转文件与备份，是否继续？',
      recentLogsClearDone: '日志已清空。',
      recentLogsClearFailed: '清空日志失败：',
      recentLogsHealth: '日志健康：截停 {stops} 行、允许继续 {allows} 行、填充词 {fillers} 行无法解析。',
      recentLogsReadError: '部分日志文件读取失败，请检查文件权限。',
      recentLogsFillerDismissed: '已关闭',
      recentLogsFillerReplaced: '已被截停提示取代',
      recentLogsExpand: '展开',
      recentLogsCollapse: '收起',
      recentLogsStops: '最近截停',
      recentLogsAllows: '最近允许继续',
      recentLogsFillers: '最近填充词提醒',
      recentLogsFillerCount: '命中 {count} 项填充词',
      recentLogsFillerWindow: '窗口 {window} 字符（已观察 {observed}）',
      recentLogsDisabled: '当前未开启日志记录。',
      recentLogsEmpty: '暂无记录。',
      recentLogsRedacted: '当前为脱敏模式；开启「记录完整内容（隐私风险）」后可查看重复文本、填充词 pattern、会话与工作区。',
      recentLogsLoadFailed: '读取最近记录失败：',
      presetLabel: '重复次数预设',
      presetStrict: '严格 10 次',
      presetBalanced: '平衡 15 次',
      presetLoose: '宽松 30 次',
      presetHint: '仅简单模式生效，只修改触发阈值。',
      whitelistFollowTitle: '把重复文本加入白名单？',
      whitelistFollowBody: '本次已允许继续。以后是否不再检测「{unit}」？',
      whitelistFollowAdd: '加入白名单',
      whitelistFollowSkip: '暂不添加',
      whitelistFollowDone: '已加入白名单',
      whitelistFollowAlready: '该文本已在白名单中。',
      whitelistFollowTooLong: '重复文本过长，无法自动加入白名单。',
      whitelistFollowTooMany: '白名单已满，无法继续添加。',
      whitelistFollowUnavailable: '设置通道不可用，无法写入白名单。',
      whitelistFollowFailed: '加入白名单失败：',
      systemNotifyPermissionGranted: '浏览器通知权限：已授权',
      systemNotifyPermissionDenied: '浏览器通知权限：已被拒绝（需在浏览器站点设置里手动允许）',
      systemNotifyPermissionDefault: '浏览器通知权限：尚未授权（再次打开开关即可请求）',
      systemNotifyPermissionUnsupported: '当前环境不支持系统通知（浏览器 API 不可用）',
      systemNotifyTitle: 'DSH：模型输出已截停',
      systemNotifyBody: '检测到重复输出并已停止生成，点击查看。',
      systemNotifyTestTitle: 'DSH：测试通知',
      systemNotifyTestBody: '这是一条测试通知，没有发生重复输出或截停。',
      systemNotifyTest: '发送测试通知',
      systemNotifyTestOk: '测试通知已发送（若没看到，请检查 Windows 通知设置 / 专注助手）',
      systemNotifyTestFailed: '测试通知发送失败：浏览器未授予通知权限',
      continuePrompt: '继续指令内容',
      continuePromptHint: '在通知里点「发送继续指令」时，注入到该会话的用户消息（留空则用默认文案）',
      noticeTitle: '重复输出已截停',
      noticeWorkspace: '工作区',
      noticeSession: '会话',
      noticeUnit: '重复字符串',
      noticeDetail: '连续重复 {count} 次｜跨度 {span} 字符',
      noticeUnknownWorkspace: '（未知工作区）',
      noticeUnknownSession: '（未命名会话）',
      noticeSourceText: '可见输出',
      noticeSourceReasoning: '思考文本',
      noticeSourceTool: '工具调用参数',
      noticeCodeRegion: '代码区域内（已按倍数放宽）',
      noticeSend: '发送继续指令',
      noticeDismiss: '不发送',
      noticeOpen: '打开该会话',
      noticeSending: '正在发送…',
      noticeDismissing: '正在记录…',
      noticeOpenFailed: '打开会话失败：',
    sessionGuardShort: '本会话守卫',
      sessionGuardStatusButton: '会话状态',
      sessionGuardModalClose: '关闭',
    sessionGuardView: '查看本会话状态',
    sessionGuardRefresh: '刷新',
      sessionGuardTitle: '本会话重复守卫',
      sessionGuardActive: '运行中',
      sessionGuardDisabled: '已临时关闭',
      sessionGuardDisable: '临时关闭本会话守卫',
      sessionGuardEnable: '恢复本会话守卫',
      sessionGuardModeSimple: '简单',
      sessionGuardModeTable: '分段表',
      sessionGuardModeModule: '高级',
      sessionGuardRuntime: '阈值 {threshold}（{mode}）｜检测窗口 {window}｜最大单元 {maxUnit}',
      sessionGuardFillerDensity: '填充词密度：{rate} 次/千字符（阈值 {threshold}，观察 {observed} 字符）',
      sessionGuardFillerNoSample: '填充词密度：暂无采样',
      sessionGuardFillerDisabled: '填充词密度：填充词监控未开启',
      sessionGuardFillerHead: '填充词分项（按单项判断；最近采样 {time}｜阈值 {threshold} 次/千字符）',
      sessionGuardFillerWaiting: '填充词分项（按单项判断；等待推理样本｜阈值 {threshold} 次/千字符）',
      sessionGuardFillerReached: '已达到阈值',
      sessionGuardFillerNoPatterns: '未配置填充词',
      sessionGuardFillerHistory: '最近采样来自历史日志，未保留分项；新一轮推理后会显示每个填充词的密度。',
      sessionGuardLastStop: '最近截停：{time}',
      sessionGuardLastFiller: '最近填充词提醒：{time}',
      sessionGuardNoEvents: '本会话暂无截停或填充词提醒',
      sessionGuardNote: '仅本会话有效；DSH 重启后恢复默认。',
      sessionGuardLoading: '读取中…',
      sessionGuardBusy: '处理中…',
      sessionGuardUnavailable: '本会话状态通道不可用。',
      sessionGuardFailed: '操作失败：',
        sessionGuardClose: '关闭状态',
        updateNoticeTitle: '「会话状态」弹窗的 DSH 版本提示',
        updateNoticeBody: '「会话状态」弹窗的最低建议 DSH 版本为 {min}（推荐 {recommended} 或更新）。低于该版本时该弹窗可能显示异常；其它检测、截停与设置功能仍可正常使用，本插件不会强制限制 DSH 版本。',
        updateNoticeVersionLow: '当前 DSH 版本：{version}（低于最低建议版本）',
        updateNoticeDismiss: '知道了',
      noticeHostMissing: '截停通知未生效：宿主半体尚未加载',
      noticeHostMissingHint: '通知通道由宿主提供（/dsh-dupguard/notifications），当前请求失败。宿主代码只在进程启动时加载，重启 dsh web 后生效；检测与截停本身不受影响。',
      noticeHostMissingDismiss: '知道了',
      noticeEmptyUnit: '（空字符串/纯空白）',
      noticeDecisionTitle: '检测到疑似复读（输出继续）',
      noticeDecisionTitlePaused: '检测到疑似复读（输出已暂停）',
      noticeDecisionWatching: '输出仍在继续；{seconds} 秒内可操作，达到 {autoStopCount} 次且已过反应时间后自动截停。',
      noticeDecisionPaused: '输出已暂停；{seconds} 秒内可操作。不操作时，达到 {autoStopCount} 次且已过最短反应时间会自动截停，否则恢复输出。',
      noticeDecisionNoAuto: '本地模型：不会自动截停；可「立即截停」或「允许继续」。',
      noticeDecisionNoAutoPaused: '本地模型：输出已暂停，不会自动截停；可「立即截停」或「允许继续」。',
      noticeDecisionOverdue: '已过最短反应时间；达到 {autoStopCount} 次时自动截停（也可立即操作）。',
      noticeDecisionStopNow: '立即截停',
      noticeDecisionAllow: '允许继续',
      noticeDecisionDismiss: '关闭卡片',
      noticeDecisionCountProgress: '当前重复 {count}/{target} 次',
      noticeDecisionTimeProgress: '反应时间剩余 {seconds} 秒',
      noticeDecisionCountProgressLabel: '重复次数进度',
      noticeDecisionTimeProgressLabel: '最短反应时间进度',
      stopDecision: '阈值决策卡片',
      stopDecisionHint: '命中阈值时只发通知、默认不暂停输出；由你决定立即截停或允许继续。不操作时，达到「阈值 × 倍数」且已过反应时间才自动截停。可另开「暂停显示」用于本地大块模型。需要通知通道可用。',
      pauseDecisionOutput: '命中时暂停输出（本地大块模型）',
      pauseDecisionOutputHint: '只暂停显示：命中块先不显示，等你的决定；模型端可能仍在生成，无法真正暂停服务端计算。需要通知通道可用。',
      localNoForcedStop: '本地模型不强制截停',
      localNoForcedStopHint: 'provider 命中本地列表时只弹卡片提醒，不自动截停；仍可手动「立即截停」。关闭后本地模型也按「阈值 × 倍数」自动停。',
      localProviderIds: '本地 provider 列表',
      localProviderIdsHint: '逗号/空格分隔的 provider id（默认 ollama），如 ollama、llama.cpp、lmstudio、vllm；用于判断哪些调用算本地/免 API 费用。',
      decisionTimeoutMs: '最短反应时间（毫秒）',
      decisionTimeoutMsHint: '命中后至少经过这么久才可能自动截停（默认输出不暂停；暂停显示模式下命中块会等待决定），范围 {min}–{max} 毫秒。',
      stopAtMultiplier: '自动截停倍数',
      stopAtMultiplierHint: '实际重复达到「阈值 × 该倍数」且已过最短反应时间后自动截停，范围 {min}–{max}。',
      reset: '恢复默认',
      note: '「恢复默认」清空本页全部用户设置，回到代码默认值。',
      saving: '保存中…',
      saved: '已保存',
      saveFailed: '保存失败：宿主未接受该值，请检查取值或查看 DSH 宿主日志。',
      errInteger: '请输入整数。',
      errRange: '取值范围 {min}–{max}。',
      errCross: '不能小于最小重复单元长度（当前 {min}）。',
      errCrossMin: '不能大于最大重复单元长度（当前 {max}）。',
      errProviderIds: '至少填写一个 provider id（默认 ollama），逗号/空格分隔。',
      windowWarn: '⚠ 自动窗口需 {need} 字符，已达上限 {current}；超过 {effective} 字符的重复单元无法识别，请降低阈值 / 代码块倍数 / 最大单元长度。',
      loading: '加载中…',
      loadingDiag: '设置通道：{state}｜{diag}',
      feedback: '反馈与建议',
      feedbackHint: '遇到问题或有改进建议？到 GitHub Issues 反馈。',
      remoteHint: '设置修改仅支持本机连接：请通过本机地址（127.0.0.1）打开 DSH 页面后重试。远程访问、或当前 DSH 版本禁用了设置写入时，检测参数将按宿主当前配置运行。',
      unavailable: '设置服务不可用：未读取到「重复守卫」的设置数据。请确认插件已挂载（宿主日志应含「[dupguard] 常驻插件 apply 开始」）且该版本提供设置通道（DSH ≥ 0.1.7 需插件导出 Config），然后刷新页面重试。',
    }
    const en = {
      nav: 'Dupguard',
      title: 'Repetition Guard',
      intro: 'Real-time detection of repetition in streamed output: stop immediately or allow the call to continue; without action it auto-stops after the threshold x multiplier and the minimum reaction time.',
      settingsTabs: 'Settings pages',
      tabDetect: 'Detection',
      tabStop: 'Stop & decisions',
      tabNotify: 'Notices & log',
      stopGroup: 'Stop & decisions',
      stopTabHint: 'Set how a hit stops output and how local models are handled; notice toggles live on the Notices & log page.',
      notifyTabHint: 'Set how stop and filler-word alerts are delivered, plus local logs.',
      list: 'Ignore list',
      empty: 'The ignore-list is empty: every character counts.',
      addPlaceholder: 'Characters or substrings (separate with spaces / commas)',
      add: 'Add',
      whitelistHint: 'Enter single characters or whole substrings — each entry is classified automatically: one non-whitespace code point goes to the character list, everything else to the substring list. Separate entries with spaces or commas. Substrings are literal (case-sensitive, no regex); each entry ≤ {maxLen} code points, at most {maxCount} entries. For whitespace, edit the config file.',
      errSubstringEmpty: 'Enter a non-empty character or substring.',
      errSubstringTooLong: 'Entry too long: at most {maxLen} code points each.',
      errSubstringDuplicate: 'That entry is already in the ignore-list.',
      errSubstringLimit: 'Substring limit reached ({maxCount} entries).',
      advanced: 'Repeat counts (when to stop)',
      thresholdMode: 'Mode',
      modeSimple: 'Simple (fixed threshold)',
      modeTable: 'Piecewise table',
      modeModule: 'Advanced mode (experimental)',
      thresholdModeHint: 'Simple uses the threshold below; the table maps length ranges to counts; advanced mode (experimental) runs a JS file you point at and asks for a confirmation when selected.',
      riskTitle: 'Enable advanced mode (experimental)?',
      riskDescription: 'Advanced mode executes the JavaScript file you specify inside the DSH host process: that file has the same privileges as DSH and can read or write files, make network requests, or run arbitrary code. Only use a source you fully trust — the plugin cannot verify the file. This feature is still experimental and its interface or behaviour may change.',
      riskAcknowledge: 'I understand the risks and want to continue',
      riskCancel: 'Cancel',
      riskConfirm: 'Enable advanced mode',
      experimentalBadge: 'experimental',
      thresholdByLength: 'Piecewise table',
      thresholdByLengthHint: 'One entry per row: "<maxLength>:<count>", comma-separated, optional "*:<count>" fallback. Example: 1:40, 2:30, 8:12, *:10.',
    advancedThresholdFile: 'Module file path',
    advancedThresholdFileHint: 'A JS file exporting repeatCount(length) -> count (.js / .cjs are safest). It runs inside the DSH host process — point it only at a file you trust; the load result appears in the host startup log.',
    advancedThresholdFilePick: 'Choose file…',
    advancedThresholdFileBusy: 'Reading…',
    advancedThresholdFilePickerHint: 'On Web, the selected file is copied to ~/.dsh/dupgard/modules/ and the cache path is filled in; Desktop can use the original path. If the module imports sibling files, enter the original path directly.',
    errModuleFileTooLarge: 'The file exceeds the 512 KiB limit.',
    errModuleFileRead: 'Could not read the selected file.',
    errModuleFileUpload: 'Could not save the module file: ',
      colStart: 'From',
      colEnd: 'To',
      colCount: 'Repeats',
      colActions: '',
      addRow: 'Add row',
      tableHint: 'The "From" column is derived (first row 1, then previous "To" + 1); the last row\'s "To" is the maximum detected length. At most {max} rows.',
      errRowEndOrder: '"To" must be >= this row\'s start (previous "To" + 1).',
      errRowOrder: '"To" must be smaller than the next row\'s "To" (ranges must increase and not overlap).',
      errRowEndRange: '"To" must not exceed {max}.',
      errRowCount: 'Repeats must be an integer between 2 and 1000.',
      thresholdFallbackHint: 'The base threshold is editable in simple mode only; in this mode it is just the fallback (uncovered lengths without "*", or when the module is unavailable). Current value: {threshold}.',
      derivedDiag: 'derived: window {window}',
      derivedDiagTable: 'derived: window {window} · max unit length {maxUnit} (from last row)',
      errThresholdFile: 'Enter the module file path (empty means the module is disabled).',
      params: 'Detection scope and switches',
      threshold: 'Threshold (consecutive repeats)',
      thresholdHint: 'Stop once a string repeats this many times in a row (>= semantics). Range {min}–{max}.',
      minUnitLength: 'Minimum repeating-unit length',
      minUnitLengthHint: 'Shortest repeating unit considered, in characters. Range {min}–{max}; 1 catches single-character loops.',
      maxUnitLength: 'Maximum repeating-unit length',
      maxUnitLengthHint: 'Longest repeating unit recognized, in characters after cleaning (whitespace and whitelisted characters are removed). Range {min}–{max}.',
      codeBlockMultiplier: 'Code threshold multiplier (fenced / inline / indented)',
      codeBlockMultiplierHint: 'Fenced, inline and indented code regions are all judged by threshold x this multiplier. Tiers: 2 or more = relaxed (default 4); 1 = same strictness as outside; 0 = do not detect inside code regions at all. Range {min}-{max}; detection details are in the README.',
      legacySkipCodeBlocksHint: 'This config disables code tiering (skipCodeBlocks=false, equivalent to multiplier 1); editing the multiplier above takes over and clears that legacy key.',
      stripWhitespace: 'Ignore whitespace',
      stripWhitespaceHint: 'Remove all whitespace (newlines included) before detection, so separated repeats are still recognized.',
      monitorReasoning: 'Monitor reasoning text',
      monitorReasoningHint: 'Repeats inside reasoning burn tokens too, so they are monitored by default.',
      monitorToolArguments: 'Monitor tool-call arguments',
      monitorToolArgumentsHint: 'Off by default: repeated characters are common in JSON / base64 arguments.',
      fillerGroup: 'Reasoning filler-word alert',
      monitorReasoningFillers: 'Monitor reasoning filler words',
        monitorReasoningFillersHint: 'On by default. Only the strings listed below are checked. Reaching the density threshold shows a warning; it never stops output. Not a quality score.',
      reasoningFillerPatterns: 'Filler-word list',
      reasoningFillerPatternsHint: 'Comma/newline/semicolon separated; defaults are hmm / wait / hold on / actually / alternatively / let me; English patterns use word boundaries.',
      fillerAddPlaceholder: 'Enter a filler word or phrase (spaces allowed, e.g. hold on)',
      fillerEmpty: 'The list is empty: no reasoning filler-word detection.',
      errFillerEmpty: 'Enter a non-empty filler word.',
      errFillerTooLong: 'Filler word is too long: at most {length} code points each.',
      errFillerDuplicate: 'That filler word is already in the list.',
      errFillerLimit: 'Filler-word limit reached ({count} items).',
      reasoningFillerThresholdPerK: 'Frequency threshold (times per 1k chars)',
    reasoningFillerThresholdPerKHint: 'Default 15; range {min}-{max}.',
    fillerWindowHint: 'Reuses the current detection window (derived, about {window} chars); evaluation starts after 1000 chars, and alerts in one session are at most once every 60 seconds.',
      noticeFillerTitle: 'Too many reasoning filler words',
      noticeFillerDetail: 'Hits in the last {observed} chars: {hits}',
      noticeFillerHint: 'Try compressing the context or starting a new session. This warning never stops output.',
      noticeFillerDismiss: 'Got it',
      systemNotifyFillerTitle: 'DSH: too many reasoning filler words',
      systemNotifyFillerBody: 'Try compressing the context or starting a new session.',
      notifyGroup: 'Stop notices',
      notifyOnStop: 'Show a notice when generation is stopped',
      notifyOnStopHint: 'Shows a notice when generation is stopped, with the workspace, session name and repeated string of the stopped session — regardless of which session you are viewing — and lets you send a continue instruction.',
      systemNotify: 'Also send a system notification',
      systemNotifyHint: 'Sends an extra system notification (browser notification → Windows toast / macOS Notification Center) for stop notices or reasoning filler-word alerts. Only fires while the DSH page is not in the foreground (background tab, minimized window, or unfocused window); the text never includes the workspace, session name or patterns. The browser asks for permission the first time you enable it.',
      persistStopLog: 'Record stop / allow / filler logs',
      persistStopLogHint: 'Appends one JSON line per stop, allow-to-continue or filler-word alert to stops / allows / fillers.jsonl under ~/.dsh/dupgard/ (rotated after 2MB; npm resident build only). All three share this switch and redaction; by default no repeated content, session title, workspace path or filler patterns are written.',
      stopLogFullContent: 'Record full content (privacy risk)',
      stopLogFullContentHint: 'Writes repeated text, filler patterns, session and workspace details as plaintext JSONL. Use only while debugging; use "Clear logs" below to remove old full records.',
      fullContentRiskTitle: 'Enable full-content logging?',
      fullContentRisk: 'Full content is written to local plaintext JSONL and may include repeated text, filler patterns, session and workspace details. Clear logs before sharing or taking screenshots; enable only while debugging on this machine.',
      fullContentConfirm: 'Enable anyway',
      fullContentCancel: 'Cancel',
      recentLogs: 'Recent records',
      recentLogsRefresh: 'Refresh',
      recentLogsClear: 'Clear logs',
      recentLogsClearConfirm: 'This deletes all local dupguard logs, rotations and backups. Continue?',
      recentLogsClearDone: 'Logs cleared.',
      recentLogsClearFailed: 'Failed to clear logs: ',
      recentLogsHealth: 'Log health: {stops} unparsable stop line(s), {allows} allow line(s), {fillers} filler line(s).',
      recentLogsReadError: 'Some log files could not be read; check file permissions.',
      recentLogsFillerDismissed: 'dismissed',
      recentLogsFillerReplaced: 'replaced by a stop notice',
      recentLogsExpand: 'Expand',
      recentLogsCollapse: 'Collapse',
      recentLogsStops: 'Recent stops',
      recentLogsAllows: 'Recent allow-to-continue',
      recentLogsFillers: 'Recent filler-word alerts',
      recentLogsFillerCount: '{count} filler pattern hit(s)',
      recentLogsFillerWindow: 'window {window} chars (observed {observed})',
      recentLogsDisabled: 'Logging is currently off.',
      recentLogsEmpty: 'No records yet.',
      recentLogsRedacted: 'Currently redacted; enable "Record full content (privacy risk)" to see repeated text, filler patterns, session and workspace.',
      recentLogsLoadFailed: 'Failed to read recent records: ',
      presetLabel: 'Repeat-count presets',
      presetStrict: 'Strict — 10',
      presetBalanced: 'Balanced — 15',
      presetLoose: 'Loose — 30',
      presetHint: 'Simple mode only; changes the threshold.',
      whitelistFollowTitle: 'Add the repeated text to the whitelist?',
      whitelistFollowBody: 'You allowed this generation. Stop detecting "{unit}" from now on?',
      whitelistFollowAdd: 'Add to whitelist',
      whitelistFollowSkip: 'Not now',
      whitelistFollowDone: 'Added to the whitelist',
      whitelistFollowAlready: 'This text is already whitelisted.',
      whitelistFollowTooLong: 'The repeated text is too long to add automatically.',
      whitelistFollowTooMany: 'The whitelist is full.',
      whitelistFollowUnavailable: 'The settings channel is unavailable; cannot write the whitelist.',
      whitelistFollowFailed: 'Failed to add to whitelist: ',
      systemNotifyPermissionGranted: 'Browser notification permission: granted',
      systemNotifyPermissionDenied: 'Browser notification permission: denied (allow it in the browser site settings)',
      systemNotifyPermissionDefault: 'Browser notification permission: not granted yet (toggle it off and on to ask again)',
      systemNotifyPermissionUnsupported: 'System notifications are not available in this environment (browser API missing)',
      systemNotifyTitle: 'DSH: model output was stopped',
      systemNotifyBody: 'Repeated output detected and generation stopped. Click to open.',
      systemNotifyTestTitle: 'DSH: test notification',
      systemNotifyTestBody: 'This is a test notification; no repetition or stop occurred.',
      systemNotifyTest: 'Send test notification',
      systemNotifyTestOk: 'Test notification sent (if you do not see it, check Windows notification settings / Focus assist)',
      systemNotifyTestFailed: 'Test notification failed: the browser has not granted notification permission',
      continuePrompt: 'Continue instruction',
      continuePromptHint: 'User message injected into that session when you press "Send continue instruction" (empty = default wording)',
      noticeTitle: 'Repetition stopped',
      noticeWorkspace: 'Workspace',
      noticeSession: 'Session',
      noticeUnit: 'Repeated string',
      noticeDetail: 'repeated {count}× in a row｜span {span} chars',
      noticeUnknownWorkspace: '(unknown workspace)',
      noticeUnknownSession: '(untitled session)',
      noticeSourceText: 'visible output',
      noticeSourceReasoning: 'reasoning text',
      noticeSourceTool: 'tool-call arguments',
      noticeCodeRegion: 'inside a code region (relaxed by the multiplier)',
      noticeSend: 'Send continue instruction',
      noticeDismiss: 'Do not send',
      noticeOpen: 'Open that session',
      noticeSending: 'Sending…',
      noticeDismissing: 'Recording…',
      noticeOpenFailed: 'Failed to open the session: ',
    sessionGuardShort: 'This session guard',
      sessionGuardStatusButton: 'Session status',
      sessionGuardModalClose: 'Close',
    sessionGuardView: 'View this session\'s guard status',
    sessionGuardRefresh: 'Refresh',
      sessionGuardTitle: 'Session repetition guard',
      sessionGuardActive: 'Running',
      sessionGuardDisabled: 'Temporarily off',
      sessionGuardDisable: 'Temporarily turn off for this session',
      sessionGuardEnable: 'Restore this session',
      sessionGuardModeSimple: 'simple',
      sessionGuardModeTable: 'piecewise',
      sessionGuardModeModule: 'advanced',
      sessionGuardRuntime: 'Threshold {threshold} ({mode}) | Window {window} | Max unit {maxUnit}',
      sessionGuardFillerDensity: 'Filler density: {rate} per 1k chars (threshold {threshold}, observed {observed} chars)',
      sessionGuardFillerNoSample: 'Filler density: no sample yet',
      sessionGuardFillerDisabled: 'Filler density: filler monitoring is off',
      sessionGuardFillerHead: 'Filler breakdown (per pattern; latest sample {time}; threshold {threshold} per 1k chars)',
      sessionGuardFillerWaiting: 'Filler breakdown (per pattern; waiting for reasoning sample; threshold {threshold} per 1k chars)',
      sessionGuardFillerReached: 'Threshold reached',
      sessionGuardFillerNoPatterns: 'No filler words configured',
      sessionGuardFillerHistory: 'The latest sample came from the history log and has no per-pattern breakdown; the next reasoning pass will show each filler word.',
      sessionGuardLastStop: 'Last stop: {time}',
      sessionGuardLastFiller: 'Last filler alert: {time}',
      sessionGuardNoEvents: 'No stops or filler alerts in this session yet',
      sessionGuardNote: 'Applies to this session only; resets after DSH restarts.',
      sessionGuardLoading: 'Loading…',
      sessionGuardBusy: 'Working…',
      sessionGuardUnavailable: 'This session\'s guard channel is unavailable.',
      sessionGuardFailed: 'Action failed: ',
        sessionGuardClose: 'Close status',
        updateNoticeTitle: 'DSH version note for the Session status dialog',
        updateNoticeBody: 'The Session status dialog is recommended on DSH {min} or newer ({recommended} or later recommended). On older versions the dialog may display incorrectly; detection, stopping and settings continue to work, and this plugin does not enforce a DSH version limit.',
        updateNoticeVersionLow: 'Current DSH version: {version} (below the recommended minimum)',
        updateNoticeDismiss: 'Got it',
      noticeHostMissing: 'Stop notices are inactive: the host half is not loaded yet',
      noticeHostMissingHint: 'The notice channel is served by the host (/dsh-dupguard/notifications) and the request failed. Host code loads only at process start, so restart dsh web; detection and stopping are unaffected.',
      noticeHostMissingDismiss: 'Got it',
      noticeEmptyUnit: '(empty or whitespace only)',
      noticeDecisionTitle: 'Suspected repetition detected (output continues)',
      noticeDecisionTitlePaused: 'Suspected repetition detected (output paused)',
      noticeDecisionWatching: 'Output is still streaming; you can act within {seconds}s. It stops automatically after {autoStopCount} repeats once the reaction time has passed.',
      noticeDecisionPaused: 'Output is paused; you can act within {seconds}s. Without action it stops after {autoStopCount} repeats once the minimum reaction time has passed, otherwise output resumes.',
      noticeDecisionNoAuto: 'Local model: no automatic stop; use "Stop now" or "Allow to continue".',
      noticeDecisionNoAutoPaused: 'Local model: output is paused and will not stop automatically; use "Stop now" or "Allow to continue".',
      noticeDecisionOverdue: 'The minimum reaction time has passed; it stops automatically at {autoStopCount} repeats (you can still act now).',
      noticeDecisionStopNow: 'Stop now',
      noticeDecisionAllow: 'Allow to continue',
      noticeDecisionDismiss: 'Dismiss card',
      noticeDecisionCountProgress: 'Repeats {count}/{target}',
      noticeDecisionTimeProgress: 'Reaction time left: {seconds}s',
      noticeDecisionCountProgressLabel: 'Repeat count progress',
      noticeDecisionTimeProgressLabel: 'Minimum reaction time progress',
      stopDecision: 'Threshold decision card',
      stopDecisionHint: 'On hitting the threshold only a notice is raised; output keeps streaming by default. You can stop now or allow this generation. Without action it stops at threshold × multiplier after the reaction time. A separate pause-display option targets large-chunk local models. Requires the notice channel.',
      pauseDecisionOutput: 'Pause output on a hit (large-chunk local models)',
      pauseDecisionOutputHint: 'Display only: the hit chunk is held until you decide; the model may keep generating, and server-side compute cannot be paused. Requires the notice channel.',
      localNoForcedStop: 'Do not force-stop local models',
      localNoForcedStopHint: 'For providers in the local list, show the card but never auto-stop; you can still use "Stop now". Turn this off to auto-stop local models by threshold × multiplier.',
      localProviderIds: 'Local provider list',
      localProviderIdsHint: 'Comma/space separated provider ids (default ollama), e.g. ollama, llama.cpp, lmstudio, vllm; used to tell local / no-API-cost calls apart.',
      decisionTimeoutMs: 'Minimum reaction time (ms)',
      decisionTimeoutMsHint: 'The minimum wait after the threshold before an automatic stop can happen (output does not pause by default; in pause-display mode the hit chunk waits for your decision), range {min}–{max} ms.',
      stopAtMultiplier: 'Auto-stop multiplier',
      stopAtMultiplierHint: 'Stops automatically when the actual repeats reach threshold × this multiplier AND the minimum reaction time has passed, range {min}–{max}.',
      reset: 'Reset to defaults',
      note: '"Reset to defaults" clears every user setting on this page and restores the code defaults.',
      saving: 'Saving…',
      saved: 'Saved',
      saveFailed: 'Save failed: the host did not accept the value; check the input or the DSH host log.',
      errInteger: 'Enter an integer.',
      errRange: 'Allowed range {min}–{max}.',
      errCross: 'Must not be smaller than the minimum unit length (currently {min}).',
      errCrossMin: 'Must not be larger than the maximum unit length (currently {max}).',
      errProviderIds: 'Enter at least one provider id (default ollama), comma/space separated.',
      windowWarn: '⚠ The derived window needs {need} characters but is capped at {current}; units longer than {effective} characters cannot be detected — lower the threshold, code-block multiplier or max unit length.',
      loading: 'Loading…',
      loadingDiag: 'Settings channel: {state} | {diag}',
      feedback: 'Feedback & suggestions',
      feedbackHint: 'Found a bug or have an idea? Open a GitHub issue.',
      remoteHint: 'Settings editing requires a local connection: open the DSH page through the local address (127.0.0.1) and retry. On remote browsers, or when this DSH build disables settings writes, detection keeps the host configuration.',
      unavailable: 'Settings unavailable: no data for the Dupguard section was received. Verify the plugin is mounted (the host log should contain "[dupguard] 常驻插件 apply 开始") and that this DSH build exposes a settings channel (0.1.7+ needs a plugin Config export), then refresh the page.',
    }

    const css = [
      '.dg-section{display:flex;flex-direction:column;gap:14px;padding:4px 2px 24px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary)}',
      '.dg-title{font-size:18px;font-weight:600;line-height:26px;margin:0}',
      // 分组副标题（忽略白名单 / 高级重复设置 / 检测参数 / 截停通知）：
      // 必须**明显大于设置项名称**（.dg-field-label 13px，差 1px 视觉上等于没差别），
      // 同时明显小于主标题（18px）；语义上是 h3。
      '.dg-subtitle{margin:10px 0 0;font-size:15px;font-weight:600;line-height:22px;color:var(--dsw-alias-label-primary)}',
      '.dg-intro{color:var(--dsw-alias-label-secondary);margin:0}',
      '.dg-tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:2px}',
      '.dg-tab{height:32px;padding:0 12px;border:0;border-bottom:2px solid transparent;background:none;color:var(--dsw-alias-label-secondary);font-size:13px;font-family:inherit;cursor:pointer;border-radius:6px 6px 0 0}',
      '.dg-tab:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dg-tab.dg-tab-active{border-bottom-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:600}',
      '.dg-page{display:flex;flex-direction:column;gap:14px}',
      '.dg-page[hidden]{display:none}',
      '.dg-page-intro{color:var(--dsw-alias-label-tertiary);font-size:12px;margin:0}',
      '.dg-chips{display:flex;flex-wrap:wrap;gap:8px}',
      '.dg-chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 6px 0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:12px;color:var(--dsw-alias-label-primary)}',
      '.dg-chip-remove{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:none;border-radius:5px;background:none;color:var(--dsw-alias-label-tertiary);cursor:pointer;font-size:13px;line-height:1;padding:0}',
      '.dg-chip-remove:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dg-add{display:flex;gap:8px}',
      '.dg-input{flex:1;max-width:240px;height:32px;padding:0 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;outline:none;font-family:inherit}',
      '.dg-input:focus{border-color:var(--dsw-alias-brand-primary)}',
      '.dg-btn{height:32px;padding:0 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:13px;cursor:pointer;font-family:inherit;white-space:nowrap;flex:0 0 auto}',
      '.dg-btn:disabled{opacity:.5;cursor:not-allowed}',
      '.dg-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}',
      '.dg-table-actions{display:flex;align-items:flex-start;gap:10px}',
      '.dg-table-actions .dg-field-hint{flex:1 1 auto;padding-top:8px}',
      '.dg-note{color:var(--dsw-alias-label-tertiary);font-size:12px;margin:0}',
      '.dg-empty{color:var(--dsw-alias-label-tertiary);margin:0}',
      '.dg-fields{display:flex;flex-direction:column;gap:12px}',
      '.dg-field{display:flex;flex-direction:column;gap:4px}',
      // 单行文本框放在**列**容器里时，`.dg-input` 的 `flex:1` 会作用到**高度**上
      // （flex-basis:0 覆盖 height），高度塌成内容高度——比白名单输入框（在行容器里）明显更矮。
      // 这里显式固定：高度与白名单输入框一致（32px），宽度仍由容器拉伸到整行。
      '.dg-field>.dg-input{flex:0 0 auto;height:32px}',
      '.dg-file-row{display:flex;align-items:center;gap:8px;width:100%}',
      '.dg-file-row .dg-input{flex:1;max-width:none;min-width:0}',
      '.dg-file-row .dg-btn{flex:0 0 auto;white-space:nowrap}',
      '.dg-field-head{display:flex;align-items:center;justify-content:space-between;gap:12px}',
      '.dg-field-label{color:var(--dsw-alias-label-primary);font-size:13px}',
      '.dg-field-hint{color:var(--dsw-alias-label-tertiary);font-size:12px;margin:0}',
      '.dg-field-error{color:var(--dsw-alias-state-error-primary);font-size:12px;margin:0}',
      '.dg-num{box-sizing:border-box;width:110px;height:32px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;font-family:inherit;text-align:right;outline:none}',
      '.dg-select{box-sizing:border-box;width:100%;max-width:280px;height:32px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;font-family:inherit;outline:none}',
      // 风险确认弹窗（与 DSH 的 RiskConfirmation 对齐：警示行 + 勾选 + 取消/主按钮）
    '.dg-modal-mask{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.45)}',
    // 更新后首次打开的一次性 DSH 版本提示（shell.overlay 根浮层，不依赖 DocumentPortal）
    '.dg-update-mask{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.45);pointer-events:auto}',
    '.dg-update-card{box-sizing:border-box;width:min(500px,100%);max-height:calc(100dvh - 48px);overflow-y:auto;display:flex;flex-direction:column;gap:12px;padding:20px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 16px 48px rgba(0,0,0,.32);color:var(--dsw-alias-label-primary);pointer-events:auto}',
    '.dg-update-title{margin:0;font-size:15px;font-weight:600;line-height:22px;color:var(--dsw-alias-label-primary)}',
    '.dg-update-body{margin:0;font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary)}',
    '.dg-update-version{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
    '.dg-update-actions{display:flex;justify-content:flex-end;gap:8px}',
      '.dg-modal{box-sizing:border-box;width:min(440px,100%);max-height:calc(100dvh - 48px);overflow-y:auto;display:flex;flex-direction:column;gap:12px;padding:20px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 12px 40px rgba(0,0,0,.28)}',
      '.dg-modal-title{margin:0;font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dg-modal-warning{display:flex;align-items:flex-start;gap:10px;color:var(--dsw-alias-label-secondary);font-size:14px;line-height:22px}',
      '.dg-modal-warning p{margin:0}',
      '.dg-modal-icon{flex:none;margin-top:2px;color:var(--dsw-alias-state-error-primary)}',
      '.dg-modal-ack{display:flex;align-items:flex-start;gap:10px;margin-top:8px;color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px;cursor:pointer}',
      '.dg-modal-ack input{flex:none;width:16px;height:16px;margin:3px 0 0;accent-color:var(--dsw-alias-button-primary-fill);cursor:pointer}',
      '.dg-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}',
      '.dg-modal-actions .dg-btn{min-width:72px;justify-content:center}',
      '.dg-modal-actions #dg-risk-confirm{min-width:136px}',
      // 主按钮：颜色取 DSH 自己的按钮 token（brand-primary 是开关/复选框的强调色，不能当填充用）；
      // 选择器必须比基础 .dg-btn 更具体——基础样式定义在后，同优先级会把背景覆盖成浅色（白底白字）。
      '.dg-btn.dg-btn-primary{background:var(--dsw-alias-button-primary-fill);border-color:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground)}',
      '.dg-btn.dg-btn-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover);border-color:var(--dsw-alias-button-primary-hover)}',
      // 截停通知浮层（root 作用域的 shell.overlay）：右下角堆叠卡片，独立于任何会话视图
      '.dg-notices{position:fixed;right:16px;bottom:16px;z-index:70;display:flex;flex-direction:column;gap:10px;max-width:min(420px,calc(100vw - 32px));max-height:calc(100vh - 96px);overflow-y:auto;pointer-events:auto}',
      '.dg-notice{box-sizing:border-box;display:flex;flex-direction:column;gap:8px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 10px 32px rgba(0,0,0,.24)}',
      '.dg-notice-head{display:flex;align-items:center;gap:8px}',
      '.dg-notice-icon{color:var(--dsw-alias-state-error-primary)}',
      '.dg-notice-title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dg-notice-time{margin-left:auto;font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.dg-notice-rows{display:flex;flex-direction:column;gap:4px}',
      '.dg-notice-row{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:18px}',
      '.dg-notice-label{flex:0 0 68px;color:var(--dsw-alias-label-tertiary)}',
      '.dg-notice-value{flex:1 1 auto;min-width:0;color:var(--dsw-alias-label-primary);word-break:break-all}',
      '.dg-notice-unit{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:1px 5px}',
      '.dg-notice-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}',
      // 用户消息下的本会话状态/开关（会话级临时状态，不写全局设置）
      '.dg-user-actions{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:4px;font-size:12px;line-height:18px}',
      '.dg-user-action{height:26px;padding:0 8px;border:1px solid transparent;border-radius:6px;background:none;color:var(--dsw-alias-label-tertiary);font-size:12px;font-family:inherit;cursor:pointer}',
      '.dg-user-action:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dg-user-action:disabled{opacity:.45;cursor:not-allowed}',
      '.dg-user-action.dg-user-action-danger{color:var(--dsw-alias-state-error-primary)}',
      '.dg-user-action.dg-user-action-on{color:var(--dsw-alias-state-error-primary)}',
      '.dg-user-status{box-sizing:border-box;flex:1 1 100%;display:flex;flex-direction:column;gap:4px;margin-top:2px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.dg-user-status-head{display:flex;align-items:center;gap:8px;justify-content:space-between;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dg-user-status-badge{font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary)}',
      '.dg-user-status-badge.dg-user-status-off{color:var(--dsw-alias-state-error-primary)}',
      '.dg-user-status-row{font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.dg-user-status-error{font-size:12px;color:var(--dsw-alias-state-error-primary)}',
      '.dg-user-status-actions{display:flex;justify-content:flex-end;gap:6px}',
      // 会话标题栏里的紧凑入口 + 状态弹窗（与 dsh-cost-meter 的明细弹窗同层级）
      '.dg-session-top{display:inline-flex;align-items:center;gap:6px;padding:0 2px;font-size:12px;line-height:20px;color:var(--dsw-alias-label-tertiary)}',
      '.dg-session-top-label{white-space:nowrap}',
      '.dg-session-status-btn{height:24px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:11px;font-family:inherit;cursor:pointer}',
      '.dg-session-status-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dg-session-status-btn:disabled{opacity:.5;cursor:not-allowed}',
      '.dg-session-modal-mask{position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.45)}',
      '.dg-session-modal{box-sizing:border-box;width:min(560px,100%);max-height:calc(100dvh - 48px);overflow-y:auto;display:flex;flex-direction:column;gap:0;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 16px 48px rgba(0,0,0,.3)}',
      '.dg-session-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.dg-session-modal-title{margin:0;font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dg-session-modal-head-actions{display:flex;align-items:center;gap:8px}',
      '.dg-session-modal-refresh{border:0;border-radius:6px;background:none;color:var(--dsw-alias-label-tertiary);font-size:12px;padding:4px 7px;cursor:pointer;font-family:inherit}',
      '.dg-session-modal-refresh:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dg-session-modal-refresh:disabled{opacity:.5;cursor:not-allowed}',
      '.dg-session-modal-close{width:28px;height:28px;border:0;border-radius:6px;background:none;color:var(--dsw-alias-label-tertiary);font-size:18px;line-height:1;cursor:pointer;font-family:inherit}',
      '.dg-session-modal-close:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dg-session-modal-body{display:flex;flex-direction:column;gap:10px;padding:18px 20px 20px}',
      '.dg-session-modal-status{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--dsw-alias-label-primary)}',
      '.dg-session-modal-row{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}',
      '.dg-session-modal-fillers{display:flex;flex-direction:column;gap:5px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.dg-session-modal-filler-head{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dg-session-modal-filler-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dg-session-modal-filler-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dg-session-modal-filler-value{font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--dsw-alias-label-primary)}',
      '.dg-session-modal-filler-row.dg-session-modal-filler-reached .dg-session-modal-filler-name,.dg-session-modal-filler-row.dg-session-modal-filler-reached .dg-session-modal-filler-value{color:var(--dsw-alias-state-warning-primary);font-weight:600}',
      '.dg-session-modal-filler-note{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dg-session-modal-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.dg-session-modal-error{font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}',
  '.dg-progress{margin-top:8px;display:grid;gap:4px}',
  '.dg-progress-head{display:flex;justify-content:space-between;gap:12px;font-size:11px;opacity:.78}',
  '.dg-progress-track{height:5px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden}',
  '.dg-progress-fill{display:block;height:100%;border-radius:inherit;background:#e0a33a;transition:width .25s linear}',
  '.dg-progress-track-time{opacity:.75}',
  '.dg-progress-fill-time{background:#6aa7e8}',
  '.dg-presets{display:grid;gap:6px;margin-top:2px}',
  '.dg-preset-buttons{display:flex;flex-wrap:wrap;gap:6px}',
  '.dg-preset.dg-preset-active{border-color:#e0a33a;color:#e0a33a}',
  '.dg-recent-logs{margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.1)}',
  '.dg-recent-title{font-size:13px;font-weight:600;margin:0}',
  '.dg-recent-head{display:flex;align-items:center;justify-content:space-between;gap:12px}',
  '.dg-log-list{margin-top:10px;display:grid;gap:5px}',
  '.dg-log-toggle{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:6px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;font-family:inherit;text-align:left;cursor:pointer}',
  '.dg-log-toggle:hover{background:var(--dsw-alias-interactive-bg-hover)}',
  '.dg-log-toggle-action{color:var(--dsw-alias-brand-primary);font-weight:500;white-space:nowrap}',
  '.dg-log-list-title{font-size:12px;font-weight:600;opacity:.82}',
  '.dg-log-row{padding:7px 9px;border-radius:6px;background:rgba(255,255,255,.045);font-size:12px;line-height:17px}',
  '.dg-log-main{opacity:.9}',
  '.dg-log-detail{margin-top:2px;color:var(--dsw-alias-label-secondary);font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px;word-break:break-all}',
  '.dg-notice-whitelist{border-color:rgba(224,163,58,.55)}',
  '.dg-notice-filler{border-color:rgba(106,167,232,.55)}',
      '.dg-notice-hint{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dg-table{display:flex;flex-direction:column;gap:6px;margin:8px 0}',
      '.dg-tr{display:grid;grid-template-columns:64px 110px 110px 40px;align-items:center;gap:8px}',
      '.dg-th{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.dg-td{display:flex;align-items:center}',
      '.dg-ro{font-size:13px;color:var(--dsw-alias-label-secondary);padding-left:10px}',
      '.dg-cell{width:110px;text-align:left}',
      '.dg-num:focus{border-color:var(--dsw-alias-brand-primary)}',
      '.dg-switch{box-sizing:border-box;width:36px;height:20px;flex:none;padding:2px;border:0;border-radius:10px;background:var(--dsw-alias-border-l2);cursor:pointer}',
      '.dg-switch-on{background:var(--dsw-alias-brand-primary)}',
      '.dg-switch-thumb{display:block;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-primary-foreground);transition:transform .12s}',
      '.dg-switch-on .dg-switch-thumb{transform:translateX(16px)}',
      '.dg-warn{color:var(--dsw-alias-state-warn-primary);font-size:12px;margin:0}',
      '.dg-error{color:var(--dsw-alias-state-error-primary)}',
      '.dg-footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
  '.dg-feedback-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px;border:1px solid var(--dsw-alias-brand-primary);border-radius:8px;background:rgba(92,148,255,.10)}',
  '.dg-feedback-text{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
  '.dg-feedback-link{display:inline-flex;align-items:center;gap:4px;flex:none;padding:5px 10px;border-radius:6px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground);font-size:12px;font-weight:600;text-decoration:none}',
  '.dg-feedback-link:hover{filter:brightness(1.08);text-decoration:none}',
  '.dg-link{color:var(--dsw-alias-brand-primary);text-decoration:none}',
  '.dg-link:hover{text-decoration:underline}',
    ].join('\n')

    if (typeof document !== 'undefined') {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-dupguard'
      tag.dataset.pluginCss = 'dsh-dupguard/client.css'
      tag.textContent = css
      document.head.appendChild(tag)
    }

    // 静态依赖只放各版本都有的服务：settingsScope 在 0.1.7 已被移除，
    // remote.settings 在更早版本不存在，二者都不能写进静态 inject（会永久 pending）。
    const inject = ['slots', 'locale']

    // ---------------------------------------------------------------------
    // 字段元数据：与宿主 lib/index.js 的 LIMITS / CONFIG 必须保持一致。
    // ---------------------------------------------------------------------
    const NUMERIC_FIELDS = [
      { key: 'threshold', min: 2, max: 1000 },
      { key: 'codeBlockMultiplier', min: 0, max: 100 },
      { key: 'minUnitLength', min: 1, max: 4096 },
      { key: 'maxUnitLength', min: 1, max: 8192 },
      { key: 'decisionTimeoutMs', min: 1000, max: 15000 },
      { key: 'stopAtMultiplier', min: 2, max: 10 },
      { key: 'reasoningFillerThresholdPerK', min: 1, max: 1000 },
    ]
    const BOOL_FIELDS = ['stripWhitespace', 'skipCodeBlocks', 'monitorReasoning', 'monitorReasoningFillers', 'monitorToolArguments', 'notifyOnStop', 'systemNotify', 'persistStopLog', 'stopLogFullContent', 'stopDecision', 'pauseDecisionOutput', 'localNoForcedStop']
    /** 填充词列表字段（文本输入；默认值取社区常见重复填充词）。 */
    const DEFAULT_REASONING_FILLER_PATTERNS = 'hmm, wait, hold on, actually, alternatively, let me'
    const MAX_FILLER_PATTERNS = 16
    const MAX_FILLER_PATTERN_LENGTH = 64
    /**
     * 检测参数组里实际渲染的开关。
     * skipCodeBlocks 与「倍数 = 1」等价（见下），notifyOnStop 属于「截停通知」分组——
     * 两者都不在检测参数组里渲染，避免同一个开关在页面上出现两次（字段本身都保留）。
     */
    const PARAM_BOOL_FIELDS = ['stripWhitespace', 'monitorReasoning', 'monitorToolArguments']
    /**
     * 渲染分组（按用户任务划分，而不是按字段来源）：
     *   ① 重复次数：次数怎么算（模式 + 该模式的次数来源 + 代码区域放宽）
     *   ② 检测范围与开关：按多长的单元算、检测哪几类文本
     *   ③ 忽略白名单：出误杀时才需要动
     *   ④ 截停通知：截停之后做什么
     * 组内顺序与字段归属由这里派生，避免"同一份元数据写两遍"。
     */
    const THRESHOLD_FIELDS = NUMERIC_FIELDS.filter((field) => field.key === 'threshold')
    const SCOPE_FIELDS = NUMERIC_FIELDS.filter((field) => field.key === 'minUnitLength' || field.key === 'maxUnitLength')
    const CODE_MULTIPLIER_FIELD = NUMERIC_FIELDS.find((field) => field.key === 'codeBlockMultiplier')
    const FILLER_THRESHOLD_FIELD = NUMERIC_FIELDS.find((field) => field.key === 'reasoningFillerThresholdPerK')
    const DEFAULTS = {
      ignoredChars: ['-', '|'],
      ignoredSubstrings: [],
      thresholdMode: 'simple',
      thresholdByLength: '',
      advancedThresholdFile: '',
      threshold: 10,
      codeBlockMultiplier: 4,
      minUnitLength: 1,
      maxUnitLength: 80,
      detectionWindow: 8192,
      stripWhitespace: true,
      skipCodeBlocks: true,
      monitorReasoning: true,
        monitorReasoningFillers: true,
      reasoningFillerPatterns: DEFAULT_REASONING_FILLER_PATTERNS,
      reasoningFillerThresholdPerK: 15,
      monitorToolArguments: false,
      notifyOnStop: true,
      systemNotify: false,
      persistStopLog: true,
  stopLogFullContent: false,
      stopDecision: true,
      pauseDecisionOutput: false,
      localNoForcedStop: true,
      localProviderIds: 'ollama,llama.cpp,llamacpp,llama-cpp,lmstudio,lm-studio,localai,vllm,sglang,mlx,tabby,koboldcpp,text-generation-webui',
      decisionTimeoutMs: 4000,
      stopAtMultiplier: 2,
      continuePrompt: '请从中断处继续，不要重复之前的内容。',
    }
    const ALL_FIELDS = ['ignoredChars', 'ignoredSubstrings', 'thresholdMode', 'thresholdByLength', 'advancedThresholdFile', 'continuePrompt', 'localProviderIds', 'reasoningFillerPatterns']
      .concat(NUMERIC_FIELDS.map((field) => field.key), BOOL_FIELDS)

    /** 与宿主 THRESHOLD_MODES 一致；非法值回落 simple。 */
    const THRESHOLD_MODES = ['simple', 'table', 'module']

    /** 与宿主 lib/index.js 的常量保持一致：片段上限（每项码点数 / 条目数）。 */
    const MAX_SUBSTRING_LENGTH = 64
    const MAX_SUBSTRINGS = 64
    /** 与设置页白名单输入一致：单码点且非空白 → 字符表，其余 → 片段表。 */
    const isCharWhitelistEntry = (text) => [...text].length === 1 && !/\s/.test(text)
    /** 与宿主 CONTINUE_PROMPT_MAX 一致：继续指令文本上限（码点）。 */
    const CONTINUE_PROMPT_MAX = 500
    /** 截停通知通道：与宿主 NOTIFY_PREFIX 一致（同源 HTTP）。 */
    const NOTIFY_BASE = '/dsh-dupguard/'
    /** 轮询间隔（毫秒）：空闲时 500ms（决策卡片要在反应窗口内尽早出现），有决策卡片时用更快间隔。 */
    const NOTIFY_POLL_MS = 500
    /** 决策卡片存在时的快速轮询间隔（毫秒）。 */
    const NOTICE_DECISION_POLL_MS = 300

    /** 当前环境的浏览器通知权限：'granted' | 'denied' | 'default' | 'unsupported'。 */
    function systemNotifyPermission() {
      if (typeof Notification === 'undefined') return 'unsupported'
      return Notification.permission
    }

    /**
     * 系统通知闸门（纯逻辑，便于单测）：
     * - 只对**没见过**的通知弹（按 id 去重：宿主可能重复下发同一条 pending）；
     * - 只有「设置开关开 + 浏览器已授权 + 页面不在前台」同时满足才真的弹。
     *   「不在前台」= 标签页在后台 / 窗口最小化（`visibilityState === 'hidden'`），
     *   或窗口仍可见但已失焦（用户在别的窗口里操作，`document.hasFocus() === false`）。
     *   注意：只切到别的窗口、不最小化时 `visibilityState` 仍是 `visible`，单看它会把通知漏掉。
     * - 一次最多弹 2 条，避免历史积压一次性刷屏。
     * 注意：**无论是否真的弹都记为已见过**——否则切回页面再切走会把旧通知补弹一遍。
     */
    function createSystemNotifyGate() {
      const seen = new Set()
      return {
        take(items, env) {
          const fresh = []
          for (const item of Array.isArray(items) ? items : []) {
            if (item === null || typeof item !== 'object' || item.id === undefined || item.id === null) continue
            const id = String(item.id)
            if (seen.has(id)) continue
            seen.add(id)
            fresh.push(item)
          }
          const allowed = env !== null && env !== undefined &&
            env.enabled === true && env.permission === 'granted' && env.inactive === true
          return allowed ? fresh.slice(0, 2) : []
        },
        reset() {
          seen.clear()
        },
      }
    }

    /**
     * 系统通知候选：只保留**页面加载之后**产生的普通截停通知。
     *
     * 宿主 GET 会返回最近 20 条历史（含 dismissed）；页面刷新/重开时若首次轮询处于后台，
     * 旧截停曾被当成新通知重放。这里用页面加载时间做硬过滤，历史条目永远不参与系统通知。
     * @param items - 通知列表（可能包含 decision / stop / 非法条目）。
     * @param since - 页面加载时间（毫秒）；缺省用当前页面实例的 CLIENT_LOADED_AT。
     */
    function selectSystemNotifyStops(items, since) {
      const cutoff = Number.isFinite(since) ? since : CLIENT_LOADED_AT
      return (Array.isArray(items) ? items : []).filter((item) =>
        item !== null && typeof item === 'object' &&
        (item.kind === 'stop' || item.kind === undefined) &&
        Number.isFinite(item.time) &&
        item.time >= cutoff)
    }

    /** 系统通知：截停优先；没有截停时才把思维链填充词提醒作为低优先级事件。 */
    function selectSystemNotifyEvents(items, since) {
      const cutoff = Number.isFinite(since) ? since : CLIENT_LOADED_AT
      const list = Array.isArray(items) ? items : []
      const stops = selectSystemNotifyStops(list, cutoff)
      if (stops.length > 0) return stops
      return list.filter((item) =>
        item !== null && typeof item === 'object' &&
        item.kind === 'filler' &&
        Number.isFinite(item.time) &&
        item.time >= cutoff)
    }

    function systemNoticeContent(t, kind) {
      if (kind === 'filler') return { title: t('systemNotifyFillerTitle'), body: t('systemNotifyFillerBody') }
      return { title: t('systemNotifyTitle'), body: t('systemNotifyBody') }
    }

    /** 测试通知使用独立标题/正文，避免和真实截停混淆。 */
    function systemTestNoticeContent(t) {
      return { title: t('systemNotifyTestTitle'), body: t('systemNotifyTestBody') }
    }

    /**
     * 浏览器通知实现（Windows 上 Chrome 会转成右下角 toast，macOS 进通知中心）。
     * 单独抽出来是为了可测：组件只依赖这个接口，测试注入替身即可。
     */
    const systemNotifier = {
      permission: () => systemNotifyPermission(),
      /** 返回创建出的 Notification（不可用时返回 null，不抛异常）。 */
      show: (content, onActivate) => {
        if (systemNotifyPermission() !== 'granted') return null
        try {
          const notification = new Notification(content.title, {
            body: content.body,
            tag: content.tag,
            silent: false,
          })
          notification.onclick = () => {
            try {
              if (typeof window !== 'undefined' && window !== null && typeof window.focus === 'function') window.focus()
            } catch (_focusError) {}
            try {
              if (typeof onActivate === 'function') onActivate()
            } catch (_activateError) {}
            try {
              notification.close()
            } catch (_closeError) {}
          }
          return notification
        } catch (_showError) {
          return null
        }
      },
    }

    /** 模板占位符替换：{name} → vars.name。 */
    const fmt = (text, vars) =>
      String(text).replace(/\{(\w+)\}/g, (match, key) => (vars[key] === undefined ? match : String(vars[key])))

    /**
     * 把宿主设置值归一化为完整形态：缺失或越界的字段回落默认，
     * 保证任何异常形状到达视图时仍是 ready 且可渲染。
     */
    function normalizeValue(raw) {
      const out = {
        ignoredChars: [...DEFAULTS.ignoredChars],
        ignoredSubstrings: [...DEFAULTS.ignoredSubstrings],
        thresholdMode: DEFAULTS.thresholdMode,
        thresholdByLength: DEFAULTS.thresholdByLength,
        advancedThresholdFile: DEFAULTS.advancedThresholdFile,
        continuePrompt: DEFAULTS.continuePrompt,
        localProviderIds: DEFAULTS.localProviderIds,
        reasoningFillerPatterns: DEFAULTS.reasoningFillerPatterns,
      }
      for (const field of NUMERIC_FIELDS) out[field.key] = DEFAULTS[field.key]
      for (const key of BOOL_FIELDS) out[key] = DEFAULTS[key]
      try {
        if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
          if (Array.isArray(raw.ignoredChars)) {
            out.ignoredChars = raw.ignoredChars.filter((ch) => typeof ch === 'string')
          }
          if (Array.isArray(raw.ignoredSubstrings)) {
            out.ignoredSubstrings = raw.ignoredSubstrings
              .filter((item) => typeof item === 'string' && item.length > 0)
              .slice(0, MAX_SUBSTRINGS)
          }
          if (THRESHOLD_MODES.indexOf(raw.thresholdMode) !== -1) out.thresholdMode = raw.thresholdMode
          if (typeof raw.thresholdByLength === 'string') out.thresholdByLength = raw.thresholdByLength
          if (typeof raw.advancedThresholdFile === 'string') out.advancedThresholdFile = raw.advancedThresholdFile
          if (typeof raw.continuePrompt === 'string' && raw.continuePrompt.trim() !== '') {
            out.continuePrompt = [...raw.continuePrompt].slice(0, CONTINUE_PROMPT_MAX).join('')
          }
          if (typeof raw.localProviderIds === 'string') out.localProviderIds = raw.localProviderIds
          if (typeof raw.reasoningFillerPatterns === 'string') out.reasoningFillerPatterns = raw.reasoningFillerPatterns
          for (const field of NUMERIC_FIELDS) {
            const value = raw[field.key]
            if (Number.isSafeInteger(value) && value >= field.min && value <= field.max) out[field.key] = value
          }
          for (const key of BOOL_FIELDS) {
            if (typeof raw[key] === 'boolean') out[key] = raw[key]
          }
        }
      } catch (_normalizeError) {}
      return out
    }

    /** 归一化值为编辑表单：数值字段存字符串，便于输入中途的状态。 */
    function toForm(value) {
      const normalized = normalizeValue(value)
      const form = {
        ignoredChars: normalized.ignoredChars,
        ignoredSubstrings: normalized.ignoredSubstrings,
        thresholdMode: normalized.thresholdMode,
        thresholdByLength: normalized.thresholdByLength,
        advancedThresholdFile: normalized.advancedThresholdFile,
      }
      for (const field of NUMERIC_FIELDS) form[field.key] = String(normalized[field.key])
      for (const key of BOOL_FIELDS) form[key] = normalized[key]
      form.continuePrompt = typeof normalized.continuePrompt === 'string' ? normalized.continuePrompt : ''
      form.localProviderIds = typeof normalized.localProviderIds === 'string' ? normalized.localProviderIds : ''
      form.reasoningFillerPatterns = typeof normalized.reasoningFillerPatterns === 'string' ? normalized.reasoningFillerPatterns : ''
      return form
    }

    /** 从输入文本解析整数（仅接受纯整数，避免 1e3 / 3.5 这类写法）。 */
    function parseInt10(text) {
      const value = typeof text === 'string' ? text.trim() : String(text)
      return /^-?\d+$/.test(value) ? Number(value) : NaN
    }

    /** 解析分段表字符串 → 升序条目（与宿主同规则；非法项忽略，`*` 排最后）。 */
    function parseTableEntries(raw) {
      const entries = []
      for (const part of String(raw === undefined || raw === null ? '' : raw).split(',')) {
        const match = /^\s*(\*|\d+)\s*:\s*(\d+)\s*$/.exec(part)
        if (match === null) continue
        const count = Number(match[2])
        if (!Number.isSafeInteger(count) || count < 2 || count > 1000) continue
        if (match[1] === '*') {
          entries.push({ maxLength: null, count })
          continue
        }
        const maxLength = Number(match[1])
        if (maxLength < 1) continue
        const existing = entries.findIndex((entry) => entry.maxLength === maxLength)
        if (existing !== -1) entries[existing] = { maxLength, count }
        else entries.push({ maxLength, count })
      }
      const named = entries.filter((entry) => entry.maxLength !== null).sort((a, b) => a.maxLength - b.maxLength)
      return named.concat(entries.filter((entry) => entry.maxLength === null))
    }

    /**
     * 从分段表字符串派生最大重复单元长度（与宿主 deriveMaxUnitLength 同规则、同上下限）。
     * 无具名条目时返回 fallback；含 `*` 时上界按 fallback 延伸。
     */
    function deriveMaxUnitFromRaw(raw, fallback) {
      const entries = parseTableEntries(raw)
      const ends = entries.filter((entry) => entry.maxLength !== null).map((entry) => entry.maxLength)
      if (ends.length === 0) return fallback
      const lastEnd = ends[ends.length - 1]
      const hasStar = entries.some((entry) => entry.maxLength === null)
      const documentMax = Number.isSafeInteger(fallback) ? fallback : lastEnd
      const bound = hasStar ? Math.max(lastEnd, documentMax) : lastEnd
      return Math.min(Math.max(bound, 1), MAX_UNIT_LIMIT)
    }

    /**
     * 从设置表单派生检测窗口（与宿主 deriveWindow 同公式；浏览器侧纯函数，便于跨实现比对）。
     *
     * @param shown - 当前表单值（含 thresholdMode / thresholdByLength / skipCodeBlocks 等）。
     * @param parsed - 已解析的数值表单（threshold / minUnitLength / maxUnitLength / codeBlockMultiplier）。
     * @param flags - { numericValid, crossInvalid, tableMaxUnit, hostWindow }；
     *   hostWindow 为宿主写回的窗口快照（仅 module 模式展示用，浏览器无法求值用户模块）。
     * @returns null（输入无效）或派生结果（含共享给 shortfall 的 codeMode / strictThreshold / effectiveMaxUnit）。
     */
    function deriveWindowFromForm(shown, parsed, flags) {
      const options = flags !== undefined && flags !== null ? flags : {}
      if (options.numericValid === false || options.crossInvalid === true) return null
      const codeMode = shown.skipCodeBlocks === true ? parsed.codeBlockMultiplier : 1
      const strictThreshold = codeMode === 0 ? parsed.threshold : parsed.threshold * codeMode
      // 分段表模式下最大单元长度由末行终止值决定（不再是输入项）。
      const effectiveMaxUnit = shown.thresholdMode === 'table' && Number.isInteger(options.tableMaxUnit)
        ? options.tableMaxUnit
        : parsed.maxUnitLength
      const loopMin = shown.thresholdMode === 'table' ? 1 : parsed.minUnitLength
      const plainSpan = strictThreshold * effectiveMaxUnit
      let policySpan = 0
      let hasPolicy = false
      if (shown.thresholdMode === 'table') {
        const entries = parseTableEntries(shown.thresholdByLength)
        hasPolicy = entries.length > 0
        for (let p = loopMin; p <= effectiveMaxUnit; p++) {
          let need = parsed.threshold
          for (const entry of entries) {
            if (entry.maxLength === null || p <= entry.maxLength) {
              need = entry.count
              break
            }
          }
          // 块外一侧 = p × need(p)；块内一侧 = p × need(p) × 倍数（倍数 0 时块内不检测，不贡献）
          const outsideSpan = p * need
          const codeSpan = codeMode === 0 ? 0 : p * need * codeMode
          const span = Math.max(outsideSpan, codeSpan)
          if (span > policySpan) policySpan = span
        }
      }
      // 策略模式：次数完全由策略给出（含 `*` 兜底），不再叠加固定阈值，否则窗口会被算大。
      const required = hasPolicy && policySpan > 0 ? policySpan : plainSpan
      const value = Math.min(Math.max(required, 64), 1048576)
      return {
        required: required,
        value: value,
        isModule: shown.thresholdMode === 'module',
        hostValue: options.hostWindow,
        codeMode: codeMode,
        strictThreshold: strictThreshold,
        effectiveMaxUnit: effectiveMaxUnit,
        effective: Math.floor(value / strictThreshold),
      }
    }

    /** 表格行数上限/下限与最大单元长度上限（与宿主 LIMITS 一致）。 */
    const MAX_TABLE_ROWS = 16
    const MIN_TABLE_ROWS = 1
    const MAX_UNIT_LIMIT = 8192

    /**
     * 分段表字符串 → 表格行 `{ end, count }`（起始值由相邻行推导，不存储）。
     * 旧写法的 `*:<次数>` 映射为「终止 = 文档 maxUnitLength」的末行，便于平滑迁移。
     */
    function tableRowsOf(text, fallbackMax) {
      const rows = []
      for (const entry of parseTableEntries(text)) {
        if (entry.maxLength === null) {
          const previous = rows.length === 0 ? 0 : rows[rows.length - 1].end
          const end = Math.min(Math.max(fallbackMax, previous + 1), MAX_UNIT_LIMIT)
          if (rows.length === 0 || end > previous) rows.push({ end: end, count: entry.count })
          else rows[rows.length - 1] = { end: previous, count: entry.count }
          continue
        }
        rows.push({ end: entry.maxLength, count: entry.count })
      }
      return rows
    }

    function DupguardSection(props) {
      const controller = props.controller
      const t = props.t

      // 全部 hook 在早退之前调用，保证 loading → ready 的状态切换不改变 hook 数量。
      const snap = React.useSyncExternalStore(
        (cb) => controller.subscribe(cb),
        () => controller.getSnapshot(),
      )
      const mirrorSnap = React.useSyncExternalStore(
        (cb) => props.mirror.subscribe(cb),
        () => props.mirror.getSnapshot(),
      )
      const [draft, setDraft] = React.useState('')
      /** 思维链填充词列表的待添加输入（与白名单一致：chip 列表 + 输入 + 添加）。 */
      const [fillerDraft, setFillerDraft] = React.useState('')
      const [settingsPage, setSettingsPage] = React.useState('detect')
      const [form, setForm] = React.useState(null)
      const [writeState, setWriteState] = React.useState(null)
      const [errors, setErrors] = React.useState({})
      /** 待确认的风险动作（高级模式 / 完整内容日志）：非 null 时显示风险确认弹窗，确认后才写入。 */
      const [pendingMode, setPendingMode] = React.useState(null)
      /** 风险确认弹窗里的「我已了解风险」勾选（未勾选时确认按钮禁用，与 DSH 的完全权限弹窗一致）。 */
      const [riskAcknowledged, setRiskAcknowledged] = React.useState(false)
      /** 浏览器通知权限（'granted' / 'denied' / 'default' / 'unsupported'）：开关打开时在下方显示状态。 */
      const [notifyPermission, setNotifyPermission] = React.useState(() => systemNotifyPermission())
      /** 「发送测试通知」的结果：null（未点）/ 'ok' / 'failed'。 */
    const [notifyTestResult, setNotifyTestResult] = React.useState(null)
    /** 高级模式模块文件的读取/上传状态。 */
    const [moduleFileBusy, setModuleFileBusy] = React.useState(false)
    const [moduleFileError, setModuleFileError] = React.useState(null)
      // 分段表草稿：非 null 时表示用户正在编辑（保存原始输入文本，提交成功即清空回到派生行）。
      const [tableDraft, setTableDraft] = React.useState(null)
      /** 最近记录：idle / loading / ready / error；打开通知与日志分页时加载。 */
      const [recentLogs, setRecentLogs] = React.useState({ status: 'idle', data: null, error: null })
    /** 三组最近记录默认收起；展开状态只在本次页面生命周期内保留。 */
    const [recentLogOpen, setRecentLogOpen] = React.useState({ stops: false, allows: false, fillers: false })
    const [clearLogsConfirm, setClearLogsConfirm] = React.useState(false)
    const [clearLogsState, setClearLogsState] = React.useState(null)
      const dirty = React.useRef({})
      const lastRemote = React.useRef(null)

      const loadRecentLogs = () => {
        if (typeof fetch !== 'function') {
          setRecentLogs({ status: 'error', data: null, error: 'fetch-unavailable' })
          return
        }
        setRecentLogs({ status: 'loading', data: null, error: null })
        fetch(NOTIFY_BASE + 'logs', { headers: { accept: 'application/json' }, cache: 'no-store' })
          .then((response) => response.json().then((payload) => ({ ok: response.ok, payload })))
          .then((outcome) => {
            if (outcome.ok !== true || outcome.payload === null || outcome.payload.ok !== true) {
              throw new Error(outcome.payload && outcome.payload.error ? String(outcome.payload.error) : 'logs-request-failed')
            }
            setRecentLogs({ status: 'ready', data: outcome.payload, error: null })
          })
          .catch((error) => {
            setRecentLogs({ status: 'error', data: null, error: error && error.message ? error.message : String(error) })
          })
      }
      const clearRecentLogs = () => {
        if (clearLogsConfirm !== true) {
          setClearLogsConfirm(true)
          return
        }
        setClearLogsConfirm(false)
        setClearLogsState({ status: 'clearing', error: null })
        if (typeof fetch !== 'function') {
          setClearLogsState({ status: 'error', error: 'fetch-unavailable' })
          return
        }
        fetch(NOTIFY_BASE + 'logs/clear', {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'application/json' },
          body: '{}',
        })
          .then((response) => response.json().then((payload) => ({ ok: response.ok, payload })))
          .then((outcome) => {
            if (outcome.ok !== true || outcome.payload === null || outcome.payload.ok !== true) {
              throw new Error(outcome.payload && outcome.payload.error ? String(outcome.payload.error) : 'logs-clear-failed')
            }
            setClearLogsState({ status: 'done', error: null })
            loadRecentLogs()
          })
          .catch((error) => {
            setClearLogsState({ status: 'error', error: error && error.message ? error.message : String(error) })
          })
      }

      React.useEffect(() => {
        if (settingsPage === 'notify') loadRecentLogs()
      }, [settingsPage])

      // 每次打开本页都强制重拉镜像：保证显示的是宿主持久化的最新值。
      React.useEffect(() => {
        if (props.mirror && typeof props.mirror.load === 'function') {
          props.mirror.load()
        }
      }, [])

      // 同步模型：手动修改过的字段本地自治（免疫旧值回传），其余字段跟随镜像快照。
      const ready = snap.status === 'ready' && snap.value !== undefined
      const remoteForm = ready ? toForm(snap.value) : null
      if (ready) {
        const signature = JSON.stringify(remoteForm)
        if (form === null) {
          lastRemote.current = signature
          setForm(remoteForm)
        } else if (lastRemote.current !== signature) {
          lastRemote.current = signature
          const next = {}
          for (const key of ALL_FIELDS) {
            next[key] = dirty.current[key] === true ? form[key] : remoteForm[key]
          }
          setForm(next)
        }
      }
      const shown = form === null ? remoteForm : form

      // 本机/远程判断：注册时取一次会停留在旧状态（例如 describe 才发现只读），
      // 因此这里接受函数形态并按渲染实时取值，布尔形态继续兼容。
      const loopback = typeof props.isLoopback === 'function' ? props.isLoopback() : props.isLoopback
      if (loopback === false) {
        return React.createElement('div', { className: 'dg-section' },
          React.createElement('h2', { className: 'dg-title' }, t('title')),
          React.createElement('p', { className: 'dg-intro' }, t('remoteHint')))
      }
      if (snap.status === 'unavailable') {
        const unavailableDiag = mirrorSnap && mirrorSnap.diag ? String(mirrorSnap.diag) : ''
        const unavailableError = mirrorSnap && mirrorSnap.error ? String(mirrorSnap.error) : null
        return React.createElement('div', { className: 'dg-section' },
          React.createElement('h2', { className: 'dg-title' }, t('title')),
          React.createElement('p', { className: 'dg-intro' }, t('unavailable')),
          React.createElement('p', { className: 'dg-note' },
            fmt(t('loadingDiag'), { state: mirrorSnap ? String(mirrorSnap.status) : 'unknown', diag: unavailableDiag })),
          unavailableError === null ? null : React.createElement('p', { className: 'dg-note dg-error' }, unavailableError))
      }
      if (!ready || shown === null) {
        const mirrorError = mirrorSnap && mirrorSnap.error ? String(mirrorSnap.error) : null
        const mirrorStatus = mirrorSnap ? String(mirrorSnap.status) : 'unknown'
        const mirrorDiag = mirrorSnap && mirrorSnap.diag ? String(mirrorSnap.diag) : ''
        return React.createElement('div', { className: 'dg-section' },
          React.createElement('h2', { className: 'dg-title' }, t('title')),
          React.createElement('p', { className: 'dg-empty' }, t('loading')),
          React.createElement('p', { className: 'dg-note' },
            fmt(t('loadingDiag'), { state: mirrorStatus, diag: mirrorDiag })),
          mirrorError === null ? null : React.createElement('p', { className: 'dg-note dg-error' }, mirrorError))
      }

      // ---- 取值校验：逐字段范围 + 跨字段（最大单元 ≥ 最小单元） ----
      // 分段表模式下候选区间完全由表格给出（起始 1、终止 = 末行），
      // 阈值 / 最小 / 最大单元长度三项在界面上不显示，其文档值也不参与校验。
      const tableMode = shown.thresholdMode === 'table'
      const hiddenInTable = (key) => key === 'threshold' || key === 'minUnitLength' || key === 'maxUnitLength'
      const parsed = {}
      let numericValid = true
      for (const field of NUMERIC_FIELDS) {
        const value = parseInt10(shown[field.key])
        parsed[field.key] = value
        if (tableMode && hiddenInTable(field.key)) continue
        if (!Number.isInteger(value) || value < field.min || value > field.max) numericValid = false
      }
      const crossInvalid = !tableMode && Number.isInteger(parsed.minUnitLength) && Number.isInteger(parsed.maxUnitLength) &&
        parsed.maxUnitLength < parsed.minUnitLength

      // ---- 分段表：表格行（起始列由相邻行推导）+ 校验 + 序列化 ----
      // 草稿非 null 表示正在编辑：保留用户原始输入，提交成功后才回到「按设置值派生」。
      // 空表在界面上展示为 1 行（终止 = 当前最大单元长度、次数 = 基础阈值），仅供填写起点，
      // 未编辑前不写入——与宿主「空表回退基础阈值」的行为一致。
      const storedRows = tableDraft !== null
        ? tableDraft
        : tableRowsOf(shown.thresholdByLength, Number.isInteger(parsed.maxUnitLength) ? parsed.maxUnitLength : MAX_UNIT_LIMIT)
      const tableRows = storedRows.length > 0
        ? storedRows
        : [{
            end: String(Number.isInteger(parsed.maxUnitLength) ? parsed.maxUnitLength : MAX_UNIT_LIMIT),
            count: String(Number.isInteger(parsed.threshold) ? parsed.threshold : 10),
          }]
      const rowStart = (index) => (index === 0 ? 1 : parseInt10(tableRows[index - 1].end) + 1)
      const serializedRows = (rows) => rows
        .map((row) => String(parseInt10(row.end)) + ':' + String(parseInt10(row.count)))
        .join(', ')
      const validateRows = (rows) => {
        let previousEnd = 0
        for (let index = 0; index < rows.length; index++) {
          const end = parseInt10(rows[index].end)
          const count = parseInt10(rows[index].count)
          const start = index === 0 ? 1 : previousEnd + 1
          if (!Number.isInteger(end) || end < start) return t('errRowEndOrder')
          if (end > MAX_UNIT_LIMIT) return fmt(t('errRowEndRange'), { max: MAX_UNIT_LIMIT })
          if (!Number.isInteger(count)) return t('errRowCount')
          if (count < 2 || count > 1000) return fmt(t('errRowCount'), {})
          if (index < rows.length - 1) {
            const nextEnd = parseInt10(rows[index + 1].end)
            if (Number.isInteger(nextEnd) && end >= nextEnd) return t('errRowOrder')
          }
          previousEnd = end
        }
        return null
      }
      /** 分段表模式下生效的最大单元长度 = 末行终止值（与宿主 deriveMaxUnitLength 一致）。 */
      const tableMaxUnit = tableRows.length === 0
        ? undefined
        : parseInt10(tableRows[tableRows.length - 1].end)

      /**
       * 宿主写回文档的检测窗口（只用于 module 模式展示——该模式浏览器无法求值，
       * 只能显示宿主算出的值；窗口已不在表单字段里，因此直接读控制器快照）。
       * 函数声明会提升，供下方 derivedWindow 提前使用。
       */
      function hostWindowFromSnapshot() {
        try {
          const snapshot = controller.getSnapshot()
          const raw = snapshot !== undefined && snapshot.value !== undefined
            ? snapshot.value.detectionWindow
            : undefined
          return Number.isSafeInteger(raw) && raw >= 64 && raw <= 1048576 ? raw : undefined
        } catch (_snapshotError) {
          return undefined
        }
      }

      /**
       * 老配置里**显式设过** skipCodeBlocks 时的值（用户层存在该键才算；默认值不算）。
       * 它与「倍数 = 1」等价，设置页已隐藏该开关：提交倍数时会顺带 unset 它，
       * 当前值还会在倍数行下方提示一次，避免「隐藏却仍在生效」的困惑。
       */
      function legacySkipCodeBlocks() {
        try {
          const snapshot = controller.getSnapshot()
          const user = snapshot !== undefined ? snapshot.user : undefined
          return user !== undefined && user !== null ? user.skipCodeBlocks : undefined
        } catch (_snapshotError) {
          return undefined
        }
      }

      const fieldError = (field) => {
        const value = parsed[field.key]
        if (!Number.isInteger(value)) return t('errInteger')
        if (value < field.min || value > field.max) return fmt(t('errRange'), { min: field.min, max: field.max })
        // 跨字段约束在两侧都提示：否则从「最小单元」一侧提交违规值时，
        // 只能拿到宿主拒绝后的泛化「保存失败」。
        if (crossInvalid && field.key === 'maxUnitLength') return fmt(t('errCross'), { min: parsed.minUnitLength })
        if (crossInvalid && field.key === 'minUnitLength') return fmt(t('errCrossMin'), { max: parsed.maxUnitLength })
        return null
      }

      // 检测窗口是**派生值**（用户不填写）：由纯函数派生（与宿主 deriveWindow 同公式；
      // 两侧一致性由 tests/client.test.js 的等价矩阵用例保护）。
      // module 模式无法在浏览器求值用户函数，改为显示宿主写回的快照值。
      const derivedWindow = deriveWindowFromForm(shown, parsed, {
        numericValid: numericValid,
        crossInvalid: crossInvalid,
        tableMaxUnit: tableMaxUnit,
        hostWindow: hostWindowFromSnapshot(),
      })
      const windowClamped = derivedWindow !== null && !derivedWindow.isModule && derivedWindow.value < derivedWindow.required
      const shortfall = windowClamped
        ? {
            need: derivedWindow.required,
            current: derivedWindow.value,
            threshold: parsed.threshold,
            multiplier: derivedWindow.codeMode === 0 ? 1 : derivedWindow.codeMode,
            maxUnit: derivedWindow.effectiveMaxUnit,
            effective: derivedWindow.effective,
          }
        : null
      // 派生值不单独占行（不可编辑，占位只会让界面变吵）：并进底部已有的诊断行。
      const derivedDiagText = (() => {
        const windowValue = derivedWindow === null
          ? '—'
          : String(derivedWindow.isModule
            ? (derivedWindow.hostValue === undefined ? '—' : derivedWindow.hostValue)
            : derivedWindow.value)
        if (shown.thresholdMode === 'table' && Number.isInteger(tableMaxUnit)) {
          return fmt(t('derivedDiagTable'), { window: windowValue, maxUnit: tableMaxUnit })
        }
        return fmt(t('derivedDiag'), { window: windowValue })
      })()

      // ---- 写路径：设置控制器（新版 remote.settings，旧版 settingsScope）。 ----
      // 写成功与否**只以宿主应答为准**：宿主返回的视图是写入前的快照（配置由 loader
      // 异步重载），拿它跟本地期望值比对必然不一致——这正是此前「明明保存成功却报
      // 保存失败、重开后新值不见了」的原因。官方实现同样是信任 response.ok。
      const snapshotValue = () => {
        const current = controller.getSnapshot()
        return current !== undefined && current.value !== undefined ? current.value : {}
      }
      const currentForm = () => (form === null ? remoteForm : form)
      const runWrite = (operation) => {
        setWriteState('saving')
        // 失败时带上宿主返回的原始原因（writeReason）与构建标记：
        // 标记同时用于判断浏览器加载的是哪一版（排查旧包/缓存）。
        const failureText = () => {
          const reason = typeof props.writeReason === 'function' ? props.writeReason() : null
          const suffix = reason === null || reason === undefined ? '（宿主未给出原因）' : String(reason)
          return t('saveFailed') + ' [diag ' + BUILD_MARK + '] ' + suffix
        }
        Promise.resolve()
          .then(() => operation())
          .then((accepted) => setWriteState(accepted === false ? 'error:' + failureText() : 'saved'), (error) => {
            setWriteState('error:' + String((error && error.message) || error))
          })
      }
      /** 通用列表字段写入（字符白名单 / 片段白名单共用）。 */
      const commitFieldList = (field, next) => {
        dirty.current[field] = true
        setForm({ ...currentForm(), [field]: next })
        runWrite(() => controller.set(field, next))
      }

      /** 当前填充词列表（与宿主一致的拆分/去重规则；仅用于 chip 视图与添加）。 */
      const fillerPatterns = () => {
        const raw = shown.reasoningFillerPatterns
        if (typeof raw !== 'string') return []
        const out = []
        const seen = new Set()
        for (const part of raw.split(/[,\n;，；]+/)) {
          const pattern = part.trim()
          if (pattern === '' || [...pattern].length > MAX_FILLER_PATTERN_LENGTH) continue
          const key = pattern.toLowerCase()
          if (seen.has(key)) continue
          seen.add(key)
          out.push(pattern)
          if (out.length >= MAX_FILLER_PATTERNS) break
        }
        return out
      }
      const commitFillerPatterns = (next) => {
        dirty.current.reasoningFillerPatterns = true
        setForm({ ...currentForm(), reasoningFillerPatterns: next.join(', ') })
        setErrors((prev) => ({ ...prev, fillerPatterns: null }))
        runWrite(() => controller.set('reasoningFillerPatterns', next.join(', ')))
      }
      const addFillerPatterns = () => {
        const tokens = fillerDraft.split(/[,\n;，；]+/).map((token) => token.trim()).filter((token) => token !== '')
        if (tokens.length === 0) {
          setErrors((prev) => ({ ...prev, fillerPatterns: t('errFillerEmpty') }))
          return
        }
        const next = fillerPatterns()
        const known = new Set(next.map((pattern) => pattern.toLowerCase()))
        for (const token of tokens) {
          if ([...token].length > MAX_FILLER_PATTERN_LENGTH) {
            setErrors((prev) => ({ ...prev, fillerPatterns: fmt(t('errFillerTooLong'), { length: MAX_FILLER_PATTERN_LENGTH }) }))
            return
          }
          const key = token.toLowerCase()
          if (known.has(key)) {
            setErrors((prev) => ({ ...prev, fillerPatterns: t('errFillerDuplicate') }))
            return
          }
          if (next.length >= MAX_FILLER_PATTERNS) {
            setErrors((prev) => ({ ...prev, fillerPatterns: fmt(t('errFillerLimit'), { count: MAX_FILLER_PATTERNS }) }))
            return
          }
          known.add(key)
          next.push(token)
        }
        commitFillerPatterns(next)
        setFillerDraft('')
      }
      const removeFillerPattern = (entry) => {
        if (fillerPatterns().length === 0) return
        commitFillerPatterns(fillerPatterns().filter((pattern) => pattern !== entry))
      }

      /**
       * 白名单合并视图：字符表条目在前、片段表条目在后（同值去重）。
       * 设置页只显示这一个列表，写入时再按规则拆回两个字段。
       */
      const whitelistEntries = () => {
        const out = []
        for (const ch of shown.ignoredChars) if (out.indexOf(ch) === -1) out.push(ch)
        for (const item of shown.ignoredSubstrings) if (out.indexOf(item) === -1) out.push(item)
        return out
      }
      /**
       * 自动分类：恰好 1 个码点且非空白 ⇒ 字符白名单；其余（多字符片段、以及只在
       * 「忽略空白字符」关闭时才有意义的单字符空白）⇒ 片段白名单。
       * 对单个非空白字符两者**完全等价**（剔除以字符为单位，先后顺序不影响结果）。
       */
      const isCharEntry = (text) => [...text].length === 1 && !/\s/.test(text)
      /** 只写入真正变化的字段（两个都变时各写一次，界面状态只更新一次）。 */
      const commitWhitelists = (nextChars, nextSubs) => {
        const charsChanged = nextChars.length !== shown.ignoredChars.length ||
          nextChars.some((ch, index) => ch !== shown.ignoredChars[index])
        const subsChanged = nextSubs.length !== shown.ignoredSubstrings.length ||
          nextSubs.some((item, index) => item !== shown.ignoredSubstrings[index])
        if (!charsChanged && !subsChanged) return
        if (charsChanged) dirty.current.ignoredChars = true
        if (subsChanged) dirty.current.ignoredSubstrings = true
        setForm({ ...currentForm(), ignoredChars: nextChars, ignoredSubstrings: nextSubs })
        runWrite(async () => {
          if (charsChanged) await controller.set('ignoredChars', nextChars)
          if (subsChanged) await controller.set('ignoredSubstrings', nextSubs)
        })
      }
      const commitNumber = (field) => {
        const message = fieldError(field)
        if (message !== null) {
          setErrors((prev) => ({ ...prev, [field.key]: message }))
          return
        }
        const value = parsed[field.key]
        setErrors((prev) => ({ ...prev, [field.key]: null }))
        // 值未变化时不写入：避免仅仅聚焦/失焦就把默认值写进用户层，
        // 污染配置文件并让「恢复默认」失去意义。
        if (snapshotValue()[field.key] === value) {
          dirty.current[field.key] = false
          setForm({ ...currentForm(), [field.key]: String(value) })
          return
        }
        dirty.current[field.key] = true
        setForm({ ...currentForm(), [field.key]: String(value) })
        runWrite(() => {
          // 代码块分档的两个开关是等价的（skipCodeBlocks=false ≡ 倍数 1），设置页只保留倍数。
          // 老配置里显式设过 skipCodeBlocks 时顺带 unset，避免隐藏的开关继续覆盖倍数（best-effort）。
          const legacySkip = field.key === 'codeBlockMultiplier' && legacySkipCodeBlocks() !== undefined
          if (legacySkip) {
            try {
              const result = controller.unset('skipCodeBlocks')
              if (result !== null && typeof result === 'object' && typeof result.then === 'function') {
                result.then(undefined, () => {})
              }
            } catch (_unsetError) {}
          }
          return controller.set(field.key, value)
        })
      }
      const commitBool = (key) => {
        const value = shown[key] !== true
        // 完整内容有隐私风险：与高级模式相同，先弹风险确认框；关闭立即生效。
        if (key === 'stopLogFullContent' && value === true) {
          setRiskAcknowledged(false)
          setPendingMode('fullContent')
          return
        }
        writeBool(key, value)
      }
      const writeBool = (key, value) => {
        // 打开「同时发送系统通知」时，必须在用户手势里请求授权（浏览器要求）；结果只影响下方状态行。
        if (key === 'systemNotify' && value === true) requestSystemNotifyPermission()
        dirty.current[key] = true
        setForm({ ...currentForm(), [key]: value })
        runWrite(() => controller.set(key, value))
      }
      /** 简单模式预设：只写 threshold，不触碰其它字段；保存/错误仍走统一写通道。 */
      const applyThresholdPreset = (value) => {
        if (shown.thresholdMode !== 'simple') return
        dirty.current.threshold = true
        setErrors((prev) => ({ ...prev, threshold: null }))
        setForm({ ...currentForm(), threshold: String(value) })
        runWrite(() => controller.set('threshold', value))
      }
      /** 日志解析健康提示：坏行或读取失败时显示，不泄露文件内容。 */
      const renderRecentLogHealth = (data) => {
        if (data === null || data === undefined || data.health === null || data.health === undefined) return null
        const health = data.health
        const count = (key) => Number.isSafeInteger(health[key] && health[key].invalidLines) ? health[key].invalidLines : 0
        const invalid = { stops: count('stops'), allows: count('allows'), fillers: count('fillers') }
        const total = invalid.stops + invalid.allows + invalid.fillers
        const readError = ['stops', 'allows', 'fillers'].some((key) => health[key] && health[key].readError === true)
        if (total === 0 && readError !== true) return null
        return React.createElement('div', { className: 'dg-fields' },
          total > 0
            ? React.createElement('p', { className: 'dg-field-error' }, fmt(t('recentLogsHealth'), invalid))
            : null,
          readError === true
            ? React.createElement('p', { className: 'dg-field-error' }, t('recentLogsReadError'))
            : null)
      }

      /** 最近记录只读列表：默认收起，标题始终显示数量。 */
      const renderRecentLogList = (key, title, items) => {
        const list = Array.isArray(items) ? items : []
        const open = recentLogOpen[key] === true
        return React.createElement('div', { className: 'dg-log-list' },
          React.createElement('button', {
            className: 'dg-log-toggle',
            type: 'button',
            'aria-expanded': open,
            onClick: () => setRecentLogOpen((prev) => ({ ...prev, [key]: !prev[key] })),
          }, title + '（' + list.length + '）', React.createElement('span', { className: 'dg-log-toggle-action' }, t(open ? 'recentLogsCollapse' : 'recentLogsExpand'))),
          open
            ? (list.length === 0
                ? React.createElement('p', { className: 'dg-field-hint' }, t('recentLogsEmpty'))
                : list.map((item, index) => {
        const parts = [formatSessionTime(item.time)]
                  if (item.decision !== null && item.decision !== undefined) parts.push(String(item.decision))
                  if (item.provider !== null && item.provider !== undefined) parts.push(String(item.provider) + (item.model ? '/' + String(item.model) : ''))
                  if (Number.isSafeInteger(item.count)) parts.push('×' + String(item.count))
                  if (Number.isSafeInteger(item.span)) parts.push(String(item.span) + ' chars')
                  if (item.code === true) parts.push(t('noticeCodeRegion'))
                  const detail = []
                  if (item.unit !== null && item.unit !== undefined) detail.push('"' + String(item.unit) + '"')
                  else if (Number.isSafeInteger(item.unitLength)) detail.push('len ' + String(item.unitLength))
                  if (item.sessionTitle !== null && item.sessionTitle !== undefined) detail.push(t('noticeSession') + ' ' + String(item.sessionTitle))
                  if (item.workspacePath !== null && item.workspacePath !== undefined) detail.push(t('noticeWorkspace') + ' ' + String(item.workspacePath))
                  return React.createElement('div', { className: 'dg-log-row', key: String(item.time) + ':' + String(index) },
                    React.createElement('div', { className: 'dg-log-main' }, parts.join(' · ')),
                    detail.length === 0 ? null : React.createElement('div', { className: 'dg-log-detail' }, detail.join(' · ')))
                }))
            : null)
      }

      /** 填充词提醒日志列表：脱敏只显示命中数量与窗口，完整模式显示 pattern 与次数。 */
      const renderRecentFillerList = (key, title, items) => {
        const list = Array.isArray(items) ? items : []
        const open = recentLogOpen[key] === true
        return React.createElement('div', { className: 'dg-log-list' },
          React.createElement('button', {
            className: 'dg-log-toggle',
            type: 'button',
            'aria-expanded': open,
            onClick: () => setRecentLogOpen((prev) => ({ ...prev, [key]: !prev[key] })),
          }, title + '（' + list.length + '）', React.createElement('span', { className: 'dg-log-toggle-action' }, t(open ? 'recentLogsCollapse' : 'recentLogsExpand'))),
          open
            ? (list.length === 0
                ? React.createElement('p', { className: 'dg-field-hint' }, t('recentLogsEmpty'))
                : list.map((item, index) => {
        const parts = [formatSessionTime(item.time)]
                  if (Number.isSafeInteger(item.windowChars) && Number.isSafeInteger(item.observedChars)) {
                    parts.push(fmt(t('recentLogsFillerWindow'), { window: item.windowChars, observed: item.observedChars }))
                  }
                  const detail = []
                  if (Array.isArray(item.hits) && item.hits.length > 0) {
                    detail.push(item.hits.map((hit) => String(hit.pattern) + ' ×' + String(hit.count)).join('、'))
                  } else if (Number.isSafeInteger(item.hitsCount)) {
                    detail.push(fmt(t('recentLogsFillerCount'), { count: item.hitsCount }))
                  }
                  if (item.status === 'dismissed') detail.push(t('recentLogsFillerDismissed'))
                  else if (item.status === 'replaced') detail.push(t('recentLogsFillerReplaced'))
                  if (item.sessionTitle !== null && item.sessionTitle !== undefined) detail.push(t('noticeSession') + ' ' + String(item.sessionTitle))
                  if (item.workspacePath !== null && item.workspacePath !== undefined) detail.push(t('noticeWorkspace') + ' ' + String(item.workspacePath))
                  return React.createElement('div', { className: 'dg-log-row', key: String(item.time) + ':' + String(index) },
                    React.createElement('div', { className: 'dg-log-main' }, parts.join(' · ')),
                    detail.length === 0 ? null : React.createElement('div', { className: 'dg-log-detail' }, detail.join(' · ')))
                }))
            : null)
      }
      /**
       * 请求浏览器通知权限：只在 `default` 时真正弹权限框；
       * 已被拒绝时不再反复请求（浏览器也不会再弹），只更新状态提示。
       * 返回 Promise<'granted'|'denied'|'default'|'unsupported'>，便于「发送测试通知」链式等待。
       */
      const requestSystemNotifyPermission = () => {
        if (typeof Notification === 'undefined') {
          setNotifyPermission('unsupported')
          return Promise.resolve('unsupported')
        }
        if (Notification.permission !== 'default') {
          setNotifyPermission(Notification.permission)
          return Promise.resolve(Notification.permission)
        }
        try {
          const asked = Notification.requestPermission()
          if (asked !== null && asked !== undefined && typeof asked.then === 'function') {
            return Promise.resolve(asked)
              .then((result) => {
                const next = typeof result === 'string' ? result : systemNotifyPermission()
                setNotifyPermission(next)
                return next
              })
              .catch(() => {
                const next = systemNotifyPermission()
                setNotifyPermission(next)
                return next
              })
          }
          const immediate = systemNotifyPermission()
          setNotifyPermission(immediate)
          return Promise.resolve(immediate)
        } catch (_error) {
          const changed = systemNotifyPermission()
          setNotifyPermission(changed)
          return Promise.resolve(changed)
        }
      }
      /**
       * 设置页里的「发送测试通知」：不依赖真实截停，直接验证「浏览器 → 系统通知」这条链路。
       * 用户主动点击 ⇒ 页面可见也允许弹（这正是它作为自检按钮的意义）。
       */
      const sendTestNotice = () => {
        setNotifyTestResult(null)
        Promise.resolve(requestSystemNotifyPermission())
          .then(() => {
            const content = systemTestNoticeContent(t)
            const created = systemNotifier.show(
              { title: content.title, body: content.body, tag: 'dupguard-test' },
              null,
            )
            setNotifyTestResult(created === null ? 'failed' : 'ok')
          })
          .catch(() => setNotifyTestResult('failed'))
      }
      /** 开关下方那行权限状态提示。 */
      const notifyPermissionText = () => {
        if (notifyPermission === 'granted') return t('systemNotifyPermissionGranted')
        if (notifyPermission === 'denied') return t('systemNotifyPermissionDenied')
        if (notifyPermission === 'unsupported') return t('systemNotifyPermissionUnsupported')
        return t('systemNotifyPermissionDefault')
      }
      const resetAll = () => {
        dirty.current = {}
        setErrors({})
        setClearLogsConfirm(false)
        setClearLogsState(null)
        // 恢复默认 = 逐字段 unset；接受与否同样只看宿主应答。
        runWrite(() => Promise.all(ALL_FIELDS.map((key) => controller.unset(key)))
          .then((results) => results.every((item) => item !== false)))
      }

      /**
       * 白名单添加：输入里的每个**条目**（按空白 / 逗号切分）自动分类后落到对应字段——
       * 1 码点且非空白 ⇒ `ignoredChars`，其余（片段、单字符空白）⇒ `ignoredSubstrings`。
       * 校验空值/超长/重复/超量，错误就地显示且不写入。
       */
      const add = () => {
        const fail = (message) => setErrors((prev) => ({ ...prev, whitelist: message }))
        const tokens = draft.split(/[\s,，]+/).filter((token) => token.length > 0)
        if (tokens.length === 0) {
          fail(t('errSubstringEmpty'))
          return
        }
        const nextChars = [...shown.ignoredChars]
        const nextSubs = [...shown.ignoredSubstrings]
        const known = () => nextChars.concat(nextSubs)
        for (const token of tokens) {
          if (isCharEntry(token)) {
            if (known().indexOf(token) === -1) nextChars.push(token)
            continue
          }
          if ([...token].length > MAX_SUBSTRING_LENGTH) {
            fail(fmt(t('errSubstringTooLong'), { maxLen: MAX_SUBSTRING_LENGTH }))
            return
          }
          if (known().indexOf(token) !== -1) {
            fail(t('errSubstringDuplicate'))
            return
          }
          if (nextSubs.length >= MAX_SUBSTRINGS) {
            fail(fmt(t('errSubstringLimit'), { maxCount: MAX_SUBSTRINGS }))
            return
          }
          nextSubs.push(token)
        }
        setDraft('')
        setErrors((prev) => ({ ...prev, whitelist: null }))
        commitWhitelists(nextChars, nextSubs)
      }
      const remove = (entry) => commitWhitelists(
        shown.ignoredChars.filter((ch) => ch !== entry),
        shown.ignoredSubstrings.filter((item) => item !== entry),
      )

      /**
       * 高级重复设置：模式下拉 + 按模式条件显示的分段表 / 模块路径。
       * 切换模式与填写文本都走同一写通道；校验失败只就地提示、不写入。
       */
      /** 真正写入模式（不弹窗）；高级模式的入口一律经过 commitMode 的风险确认。 */
      const applyMode = (mode) => {
        dirty.current.thresholdMode = true
        setForm({ ...currentForm(), thresholdMode: mode })
        runWrite(() => controller.set('thresholdMode', mode))
      }
      /**
       * 模式下拉：切到**高级模式（实验性）**时先弹风险确认（与 DSH 的「完全权限」弹窗同一模式：
       * 勾选「我已了解风险」后才可确认；取消则保持原模式、不写入）。其余模式直接写入。
       */
      const commitMode = (mode) => {
        // 下拉只有三个合法值，非法值直接忽略（无需错误状态：模式行没有错误展示位）。
        if (THRESHOLD_MODES.indexOf(mode) === -1) return
        if (mode === 'module' && currentForm().thresholdMode !== 'module') {
          setRiskAcknowledged(false)
          setPendingMode('module')
          return
        }
        setPendingMode(null)
        applyMode(mode)
      }
      const cancelRisk = () => {
        setRiskAcknowledged(false)
        setPendingMode(null)
      }
      const confirmRisk = () => {
        const pending = pendingMode
        setRiskAcknowledged(false)
        setPendingMode(null)
        if (pending === 'fullContent') writeBool('stopLogFullContent', true)
        else if (pending !== null) applyMode(pending)
      }
      const commitText = (field, next, message) => {
        if (message !== null) {
          setErrors((prev) => ({ ...prev, [field]: message }))
          return
        }
        setErrors((prev) => ({ ...prev, [field]: null }))
        dirty.current[field] = true
        setForm({ ...currentForm(), [field]: next })
        runWrite(() => controller.set(field, next))
      }
      const handleModuleFile = async (file) => {
        if (file === null || file === undefined) return
        setModuleFileError(null)
        setModuleFileBusy(true)
        try {
          // Electron exposes the real path; the normal Web file input does not.
          if (typeof file.path === 'string' && (/^[A-Za-z]:[\\/]/.test(file.path) || file.path.startsWith('/'))) {
            commitText('advancedThresholdFile', file.path, null)
            return
          }
          if (Number.isFinite(file.size) && file.size > 512 * 1024) {
            setModuleFileError(t('errModuleFileTooLarge'))
            return
          }
          let content
          if (typeof file.text === 'function') {
            content = await file.text()
          } else {
            content = await new Promise((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => resolve(String(reader.result))
              reader.onerror = () => reject(reader.error || new Error('read-failed'))
              reader.readAsText(file)
            })
          }
          if (typeof content !== 'string' || content === '') {
            setModuleFileError(t('errModuleFileRead'))
            return
          }
          const response = await fetch(NOTIFY_BASE + 'module-file', {
            method: 'POST',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: JSON.stringify({ name: file.name || 'module.js', content }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || payload === null || typeof payload !== 'object' || payload.ok !== true ||
              typeof payload.path !== 'string' || payload.path === '') {
            const reason = payload !== null && typeof payload === 'object' && typeof payload.message === 'string'
              ? payload.message
              : 'HTTP ' + String(response.status)
            setModuleFileError(t('errModuleFileUpload') + reason)
            return
          }
          commitText('advancedThresholdFile', payload.path, null)
        } catch (error) {
          setModuleFileError(error !== null && error !== undefined && error.message
            ? t('errModuleFileRead') + ' ' + error.message
            : t('errModuleFileRead'))
        } finally {
          setModuleFileBusy(false)
        }
      }
      /** 分段表：提交整表（校验通过才写入；成功即清空草稿、回到按设置值派生）。 */
      const commitRows = (rows) => {
        const message = validateRows(rows)
        if (message !== null) {
          setErrors((prev) => ({ ...prev, thresholdByLength: message }))
          setTableDraft(rows) // 保留用户输入，便于就地修正
          return
        }
        setTableDraft(null)
        commitText('thresholdByLength', serializedRows(rows), null)
      }
      const changeCell = (index, column, value) => {
        const next = tableRows.map((row, position) => (position === index ? { ...row, [column]: value } : row))
        setTableDraft(next)
        setErrors((prev) => ({ ...prev, thresholdByLength: null }))
      }
      const addRow = () => {
        if (tableRows.length >= MAX_TABLE_ROWS) return
        const last = tableRows[tableRows.length - 1]
        const lastEnd = last === undefined ? 0 : parseInt10(last.end)
        const base = Number.isInteger(lastEnd) && lastEnd > 0 ? lastEnd : 1
        const end = Math.min(MAX_UNIT_LIMIT, Math.max(base + 1, base * 2))
        const count = last === undefined ? parsed.threshold : parseInt10(last.count)
        commitRows(tableRows.concat([{
          end: String(end),
          count: String(Number.isInteger(count) ? count : parsed.threshold),
        }]))
      }
      const removeRow = (index) => {
        if (tableRows.length <= MIN_TABLE_ROWS) return
        commitRows(tableRows.filter((_row, position) => position !== index))
      }
      /**
       * 模块路径不再限定扩展名：宿主用 require() 加载，Node 对**未注册扩展名**同样按 CommonJS JS 加载，
       * 因此 .txt 之类也能用；.json 会按 JSON 解析（无法导出函数）、.mjs 需 Node ≥22。
       * 浏览器读不到磁盘，这里只做非空校验，加载结果以宿主日志为准。
       */
      const validateFile = (text) => (text.trim().length === 0 ? t('errThresholdFile') : null)
      const validateProviderIds = (text) => (text.trim().length === 0 ? t('errProviderIds') : null)
        const textRow = (key, placeholderKey, validate) => React.createElement('div', { className: 'dg-field', key: key },
        React.createElement('div', { className: 'dg-field-head' },
          React.createElement('label', { className: 'dg-field-label', htmlFor: 'dg-' + key }, t(key))),
        React.createElement('input', {
          id: 'dg-' + key,
          className: 'dg-input',
          type: 'text',
          value: shown[key],
          placeholder: placeholderKey === undefined ? '' : t(placeholderKey),
          onChange: (event) => setForm({ ...currentForm(), [key]: event.target.value }),
          onBlur: () => commitText(key, shown[key], (validate === undefined ? validateFile : validate)(shown[key])),
          onKeyDown: (event) => {
            if (event.key !== 'Enter') return
            commitText(key, shown[key], (validate === undefined ? validateFile : validate)(shown[key]))
          },
        }),
        React.createElement('p', { className: 'dg-field-hint' }, t(key + 'Hint')),
          errors[key] === undefined || errors[key] === null
            ? null
            : React.createElement('p', { className: 'dg-field-error' }, errors[key]),
        )
        const moduleFileRow = () => React.createElement('div', { className: 'dg-field', key: 'advancedThresholdFile' },
          React.createElement('div', { className: 'dg-field-head' },
            React.createElement('label', { className: 'dg-field-label', htmlFor: 'dg-advancedThresholdFile' }, t('advancedThresholdFile'))),
          React.createElement('div', { className: 'dg-file-row' },
            React.createElement('input', {
              id: 'dg-advancedThresholdFile',
              className: 'dg-input',
              type: 'text',
              value: shown.advancedThresholdFile,
              placeholder: '',
              onChange: (event) => setForm({ ...currentForm(), advancedThresholdFile: event.target.value }),
              onBlur: () => commitText('advancedThresholdFile', shown.advancedThresholdFile, validateFile(shown.advancedThresholdFile)),
              onKeyDown: (event) => {
                if (event.key !== 'Enter') return
                commitText('advancedThresholdFile', shown.advancedThresholdFile, validateFile(shown.advancedThresholdFile))
              },
            }),
            React.createElement('button', {
              id: 'dg-advanced-file-picker-btn',
              className: 'dg-btn',
              type: 'button',
              disabled: moduleFileBusy,
              onClick: () => {
                if (typeof document === 'undefined') return
                const input = document.getElementById('dg-advanced-file-picker')
                if (input && typeof input.click === 'function') input.click()
              },
            }, moduleFileBusy ? t('advancedThresholdFileBusy') : t('advancedThresholdFilePick'))),
          React.createElement('input', {
            id: 'dg-advanced-file-picker',
            type: 'file',
            accept: '.js,.cjs,.mjs,.txt,.json',
            style: { display: 'none' },
            onChange: (event) => {
              const input = event.currentTarget
              const file = input.files && input.files[0] ? input.files[0] : null
              input.value = ''
              void handleModuleFile(file)
            },
          }),
          React.createElement('p', { className: 'dg-field-hint' }, t('advancedThresholdFileHint')),
          React.createElement('p', { className: 'dg-field-hint' }, t('advancedThresholdFilePickerHint')),
          moduleFileError === null
            ? null
            : React.createElement('p', { className: 'dg-field-error' }, moduleFileError),
          errors.advancedThresholdFile === undefined || errors.advancedThresholdFile === null
            ? null
            : React.createElement('p', { className: 'dg-field-error' }, errors.advancedThresholdFile),
        )
      /**
       * 分段表控件：三列（起始只读 / 终止 / 次数）+ 增删行。
       * 起始值由相邻行推导：首行 1，第 N 行 = 上一行终止 + 1；末行终止 = 最大检测长度。
       */
      const tableControl = () => {
        const rows = tableRows
        const cellInput = (index, column, value, extraProps) => React.createElement('input', {
          className: 'dg-num dg-cell',
          type: 'text',
          inputMode: 'numeric',
          value: String(value === undefined ? '' : value),
          onChange: (event) => changeCell(index, column, event.target.value),
          onBlur: () => commitRows(rows),
          onKeyDown: (event) => {
            if (event.key === 'Enter') commitRows(rows)
          },
          ...extraProps,
        })
        return React.createElement('div', { className: 'dg-field', key: 'thresholdByLength' },
          React.createElement('label', { className: 'dg-field-label' }, t('thresholdByLength')),
          React.createElement('div', { className: 'dg-table' },
            React.createElement('div', { className: 'dg-tr dg-th' },
              React.createElement('span', { className: 'dg-td' }, t('colStart')),
              React.createElement('span', { className: 'dg-td' }, t('colEnd')),
              React.createElement('span', { className: 'dg-td' }, t('colCount')),
              React.createElement('span', { className: 'dg-td' }, t('colActions'))),
            rows.map((row, index) => React.createElement('div', { className: 'dg-tr', key: index },
              React.createElement('span', { className: 'dg-td dg-ro' }, String(rowStart(index))),
              React.createElement('span', { className: 'dg-td' }, cellInput(index, 'end', row.end, { id: 'dg-row-end-' + index })),
              React.createElement('span', { className: 'dg-td' }, cellInput(index, 'count', row.count, { id: 'dg-row-count-' + index })),
              React.createElement('span', { className: 'dg-td' },
                React.createElement('button', {
                  className: 'dg-chip-remove',
                  type: 'button',
                  id: 'dg-row-remove-' + index,
                  disabled: rows.length <= MIN_TABLE_ROWS,
                  onClick: () => removeRow(index),
                  'aria-label': 'remove row',
                }, '\u00d7')))),
          ),
          React.createElement('div', { className: 'dg-table-actions' },
            React.createElement('button', {
              className: 'dg-btn',
              type: 'button',
              id: 'dg-row-add',
              disabled: rows.length >= MAX_TABLE_ROWS,
              onClick: addRow,
            }, t('addRow')),
            React.createElement('p', { className: 'dg-field-hint' },
              fmt(t('tableHint'), { max: MAX_TABLE_ROWS }))),
          errors.thresholdByLength === undefined || errors.thresholdByLength === null
            ? null
            : React.createElement('p', { className: 'dg-field-error' }, errors.thresholdByLength),
        )
      }
      /** 风险确认弹窗：高级模式与完整内容日志共用（警示行 + 勾选 + 取消/主按钮）。 */
      const riskDialog = () => pendingMode === null
        ? null
        : (() => {
          const fullContent = pendingMode === 'fullContent'
          const title = t(fullContent ? 'fullContentRiskTitle' : 'riskTitle')
          return React.createElement('div', { className: 'dg-modal-mask' },
            React.createElement('div', {
              className: 'dg-modal',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': title,
            },
              React.createElement('h3', { className: 'dg-modal-title' }, title),
              React.createElement('div', { className: 'dg-modal-warning' },
                React.createElement('span', { className: 'dg-modal-icon', 'aria-hidden': 'true' }, '\u26a0'),
                React.createElement('p', null, t(fullContent ? 'fullContentRisk' : 'riskDescription'))),
              React.createElement('label', { className: 'dg-modal-ack', htmlFor: 'dg-risk-ack' },
                React.createElement('input', {
                  id: 'dg-risk-ack',
                  type: 'checkbox',
                  checked: riskAcknowledged,
                  onChange: (event) => setRiskAcknowledged(event.target.checked === true),
                }),
                React.createElement('span', null, t('riskAcknowledge'))),
              React.createElement('div', { className: 'dg-modal-actions' },
                React.createElement('button', {
                  className: 'dg-btn', type: 'button', id: 'dg-risk-cancel', onClick: cancelRisk,
                }, t('riskCancel')),
                React.createElement('button', {
                  className: 'dg-btn dg-btn-primary',
                  type: 'button',
                  id: 'dg-risk-confirm',
                  disabled: !riskAcknowledged,
                  onClick: confirmRisk,
                }, t(fullContent ? 'fullContentConfirm' : 'riskConfirm')))))
        })()

      const modeRow = () => React.createElement('div', { className: 'dg-field', key: 'thresholdMode' },
        React.createElement('div', { className: 'dg-field-head' },
          React.createElement('label', { className: 'dg-field-label', htmlFor: 'dg-thresholdMode' }, t('thresholdMode')),
          React.createElement('select', {
            id: 'dg-thresholdMode',
            className: 'dg-input dg-select',
            // 待确认期间显示用户选中的「高级模式」；取消后自动回到原模式（不写入任何值）。
            value: pendingMode !== null ? pendingMode : shown.thresholdMode,
            onChange: (event) => commitMode(event.target.value),
          },
            THRESHOLD_MODES.map((mode) => React.createElement('option', { key: mode, value: mode },
              t(mode === 'simple' ? 'modeSimple' : (mode === 'table' ? 'modeTable' : 'modeModule')))))),
        React.createElement('p', { className: 'dg-field-hint' }, t('thresholdModeHint')),
      )

      const fieldRow = (field) => {
        const message = errors[field.key] !== undefined && errors[field.key] !== null
          ? errors[field.key]
          : fieldError(field)
        return React.createElement('div', { className: 'dg-field', key: field.key },
          React.createElement('div', { className: 'dg-field-head' },
            React.createElement('label', { className: 'dg-field-label', htmlFor: 'dg-' + field.key }, t(field.key)),
            React.createElement('input', {
              id: 'dg-' + field.key,
              className: 'dg-num',
              type: 'number',
              min: field.min,
              max: field.max,
              step: 1,
              value: shown[field.key],
              onChange: (event) => {
                const value = event.target.value
                setForm({ ...currentForm(), [field.key]: value })
                setErrors((prev) => ({ ...prev, [field.key]: null }))
              },
              onBlur: () => commitNumber(field),
              onKeyDown: (event) => {
                if (event.key === 'Enter') commitNumber(field)
              },
            })),
          React.createElement('p', { className: 'dg-field-hint' },
            fmt(t(field.key + 'Hint'), { min: field.min, max: field.max })),
          message === null ? null : React.createElement('p', { className: 'dg-field-error' }, message),
        )
      }
      const switchRow = (key) => React.createElement('div', { className: 'dg-field', key: key },
        React.createElement('div', { className: 'dg-field-head' },
          React.createElement('span', { className: 'dg-field-label' }, t(key)),
          React.createElement('button', {
            className: 'dg-switch' + (shown[key] === true ? ' dg-switch-on' : ''),
            type: 'button',
            role: 'switch',
            'aria-checked': shown[key] === true,
            onClick: () => commitBool(key),
          }, React.createElement('span', { className: 'dg-switch-thumb' }))),
        React.createElement('p', { className: 'dg-field-hint' }, t(key + 'Hint')),
      )

      return React.createElement('div', { className: 'dg-section' },
        React.createElement('h2', { className: 'dg-title' }, t('title')),
        React.createElement('p', { className: 'dg-intro' }, t('intro')),
        React.createElement('div', { className: 'dg-feedback-banner' },
          React.createElement('span', { className: 'dg-feedback-text' }, t('feedbackHint')),
          React.createElement('a', {
            className: 'dg-feedback-link',
            href: ISSUES_URL,
            target: '_blank',
            rel: 'noopener noreferrer',
          }, t('feedback'), ' \u2192')),
        // 顶部分页：检测 / 截停与决策 / 通知与日志（布局对齐 dsh-cost-meter 的设置页）。
        React.createElement('div', { className: 'dg-tabs', role: 'tablist', 'aria-label': t('settingsTabs') },
          [['detect', 'tabDetect'], ['stop', 'tabStop'], ['notify', 'tabNotify']].map(([key, labelKey]) =>
            React.createElement('button', {
              key,
              type: 'button',
              role: 'tab',
              id: 'dg-tab-' + key,
              className: 'dg-tab' + (settingsPage === key ? ' dg-tab-active' : ''),
              'aria-selected': settingsPage === key,
              'aria-controls': 'dg-page-' + key,
              tabIndex: settingsPage === key ? 0 : -1,
              onClick: () => setSettingsPage(key),
            }, t(labelKey)))),

        React.createElement('div', {
          className: 'dg-page',
          id: 'dg-page-detect',
          role: 'tabpanel',
          'aria-labelledby': 'dg-tab-detect',
          hidden: settingsPage !== 'detect',
        },

        // ① 重复次数：模式决定"次数怎么算"，三个模式分支与代码区域放宽都属于同一件事。
        React.createElement('h3', { className: 'dg-subtitle' }, t('advanced')),
        React.createElement('div', { className: 'dg-fields' }, modeRow()),
        shown.thresholdMode === 'simple'
          ? React.createElement('div', { className: 'dg-fields' },
            THRESHOLD_FIELDS.map((field) => fieldRow(field)),
            React.createElement('div', { className: 'dg-presets', role: 'group', 'aria-label': t('presetLabel') },
              React.createElement('span', { className: 'dg-field-label' }, t('presetLabel')),
              React.createElement('div', { className: 'dg-preset-buttons' },
                [['presetStrict', 10], ['presetBalanced', 15], ['presetLoose', 30]].map(([labelKey, value]) =>
                  React.createElement('button', {
                    key: value,
                    type: 'button',
                    className: 'dg-btn dg-preset' + (String(shown.threshold) === String(value) ? ' dg-preset-active' : ''),
                    'aria-pressed': String(shown.threshold) === String(value),
                    onClick: () => applyThresholdPreset(value),
                  }, t(labelKey))),
              React.createElement('p', { className: 'dg-field-hint' }, t('presetHint')))))
          : null,
        shown.thresholdMode === 'table' ? tableControl() : null,
          shown.thresholdMode === 'module'
            ? React.createElement('div', { className: 'dg-fields' }, moduleFileRow())
          : null,
        shown.thresholdMode === 'simple'
          ? null
          : React.createElement('p', { className: 'dg-field-hint' },
            fmt(t('thresholdFallbackHint'), { threshold: shown.threshold })),
        React.createElement('div', { className: 'dg-fields' }, fieldRow(CODE_MULTIPLIER_FIELD)),
        // 老配置显式关掉了分档（= 倍数 1）：提示一次，改倍数即自动接管。
        legacySkipCodeBlocks() === false
          ? React.createElement('p', { className: 'dg-field-hint' }, t('legacySkipCodeBlocksHint'))
          : null,

        // ② 检测范围与开关：单元长度决定"多长的重复才算"，开关决定"检测哪几类文本"。
        React.createElement('h3', { className: 'dg-subtitle' }, t('params')),
        React.createElement('div', { className: 'dg-fields' },
          SCOPE_FIELDS
            .filter((field) => !tableMode || !hiddenInTable(field.key))
            .map((field) => fieldRow(field)),
          PARAM_BOOL_FIELDS
            // skipCodeBlocks 与「倍数 = 1」完全等价，属冗余开关：设置页只保留倍数（字段本身保留，
            // 「恢复默认」照常 unset 它，老配置继续按原语义生效）；notifyOnStop 在下方的「截停通知」组里。
            .map((key) => switchRow(key)),
        ),
        shortfall === null ? null : React.createElement('p', { className: 'dg-warn' }, fmt(t('windowWarn'), shortfall)),

        // ③ 忽略白名单：默认值已覆盖 Markdown 表格这类常见误杀，出问题时才需要动，故排在检测参数之后。
        React.createElement('h3', { className: 'dg-subtitle' }, t('list')),
        whitelistEntries().length === 0
          ? React.createElement('p', { className: 'dg-empty' }, t('empty'))
            : React.createElement('div', { className: 'dg-chips', 'data-dupguard-whitelist-chips': '1' },
            whitelistEntries().map((entry) => React.createElement('span', { className: 'dg-chip', key: entry },
              entry,
              React.createElement('button', {
                className: 'dg-chip-remove',
                type: 'button',
                onClick: () => remove(entry),
                'aria-label': 'remove',
              }, '\u00d7')))),
        React.createElement('div', { className: 'dg-add' },
          React.createElement('input', {
            id: 'dg-whitelist-input',
            className: 'dg-input',
            placeholder: t('addPlaceholder'),
            value: draft,
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter') add()
            },
          }),
          React.createElement('button', { className: 'dg-btn', type: 'button', onClick: add }, t('add')),
        ),
        React.createElement('p', { className: 'dg-field-hint' },
          fmt(t('whitelistHint'), { maxLen: MAX_SUBSTRING_LENGTH, maxCount: MAX_SUBSTRINGS })),
        errors.whitelist === undefined || errors.whitelist === null
          ? null
          : React.createElement('p', { className: 'dg-field-error' }, errors.whitelist),

        // ④ 思维链填充词提醒：chip 列表与白名单一致；只提醒、不截停。
        React.createElement('h3', { className: 'dg-subtitle' }, t('fillerGroup')),
        React.createElement('div', { className: 'dg-fields' },
          switchRow('monitorReasoningFillers'),
          shown.monitorReasoningFillers === true
            ? React.createElement('div', { className: 'dg-fields' },
              fillerPatterns().length === 0
                ? React.createElement('p', { className: 'dg-empty' }, t('fillerEmpty'))
                  : React.createElement('div', { className: 'dg-chips', 'data-dupguard-filler-chips': '1' },
                  fillerPatterns().map((pattern) => React.createElement('span', { className: 'dg-chip', key: pattern },
                    pattern,
                    React.createElement('button', {
                      className: 'dg-chip-remove',
                      type: 'button',
                      onClick: () => removeFillerPattern(pattern),
                      'aria-label': 'remove',
                    }, '\u00d7')))),
              React.createElement('div', { className: 'dg-add' },
                React.createElement('input', {
                  id: 'dg-filler-input',
                  className: 'dg-input',
                  placeholder: t('fillerAddPlaceholder'),
                  value: fillerDraft,
                  onChange: (event) => setFillerDraft(event.target.value),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter') addFillerPatterns()
                  },
                }),
                React.createElement('button', { id: 'dg-filler-add', className: 'dg-btn', type: 'button', onClick: addFillerPatterns }, t('add')),
              ),
              React.createElement('p', { className: 'dg-field-hint' }, t('reasoningFillerPatternsHint')),
              fieldRow(FILLER_THRESHOLD_FIELD),
              React.createElement('p', { className: 'dg-field-hint' },
                fmt(t('fillerWindowHint'), {
                  window: derivedWindow === null ? '—' : String(derivedWindow.isModule ? (derivedWindow.hostValue === undefined ? '—' : derivedWindow.hostValue) : derivedWindow.value),
                })),
              errors.fillerPatterns === undefined || errors.fillerPatterns === null
                ? null
                : React.createElement('p', { className: 'dg-field-error' }, errors.fillerPatterns))
            : null),
        ), // dg-page-detect

        // ② 截停与决策：命中阈值后是否自动停、卡片行为、本地模型策略。
        React.createElement('div', {
          className: 'dg-page',
          id: 'dg-page-stop',
          role: 'tabpanel',
          'aria-labelledby': 'dg-tab-stop',
          hidden: settingsPage !== 'stop',
        },
          React.createElement('p', { className: 'dg-page-intro' }, t('stopTabHint')),
          React.createElement('h3', { className: 'dg-subtitle' }, t('stopGroup')),
          React.createElement('div', { className: 'dg-fields' },
            // 阈值决策卡片：命中只发通知、默认不暂停输出；用户可立即截停或允许继续，否则双条件自动截停。
            switchRow('stopDecision'),
            shown.stopDecision !== false
              ? React.createElement('div', { className: 'dg-fields' },
                switchRow('pauseDecisionOutput'),
                fieldRow(NUMERIC_FIELDS.find((field) => field.key === 'decisionTimeoutMs')),
                fieldRow(NUMERIC_FIELDS.find((field) => field.key === 'stopAtMultiplier')))
              : null,
            // 本地模型默认只提醒、不强制截停（只消耗电，不产生 API 费用）。
            switchRow('localNoForcedStop'),
            shown.localNoForcedStop !== false ? textRow('localProviderIds', undefined, validateProviderIds) : null,
          ),
        ), // dg-page-stop

        // ③ 通知与日志：截停之后弹什么、继续指令与持久化记录。
        React.createElement('div', {
          className: 'dg-page',
          id: 'dg-page-notify',
          role: 'tabpanel',
          'aria-labelledby': 'dg-tab-notify',
          hidden: settingsPage !== 'notify',
        },
          React.createElement('p', { className: 'dg-page-intro' }, t('notifyTabHint')),
          React.createElement('h3', { className: 'dg-subtitle' }, t('notifyGroup')),
          React.createElement('div', { className: 'dg-fields' },
            // notifyOnStop 必须排在 continuePrompt 之前：先总开关、再内容。
            switchRow('notifyOnStop'),
            // 系统通知是截停通知的子选项（关掉截停通知时没有意义），紧跟总开关。
            shown.notifyOnStop === true || shown.monitorReasoningFillers === true ? switchRow('systemNotify') : null,
            shown.notifyOnStop === true || shown.monitorReasoningFillers === true
              ? React.createElement('p', { className: 'dg-field-hint' }, notifyPermissionText())
              : null,
            // 打开系统通知后给一个「发送测试通知」自检按钮：不依赖真实截停，直接验证浏览器 → 系统通知链路。
            shown.notifyOnStop === true && shown.systemNotify === true
              ? React.createElement('div', { className: 'dg-fields' },
                React.createElement('button', { className: 'dg-btn', type: 'button', onClick: sendTestNotice }, t('systemNotifyTest')),
                notifyTestResult === null
                  ? null
                  : React.createElement('p', { className: notifyTestResult === 'ok' ? 'dg-note' : 'dg-field-error' },
                    t(notifyTestResult === 'ok' ? 'systemNotifyTestOk' : 'systemNotifyTestFailed')))
              : null,
            shown.notifyOnStop === true ? textRow('continuePrompt') : null,
            // 截停日志与通知开关相互独立：通知全关时也可以保留落盘记录。
            switchRow('persistStopLog'),
            shown.persistStopLog === true ? switchRow('stopLogFullContent') : null,
            React.createElement('div', { className: 'dg-recent-logs' },
              React.createElement('div', { className: 'dg-recent-head' },
                React.createElement('h3', { className: 'dg-recent-title' }, t('recentLogs')),
                React.createElement('div', { className: 'dg-notice-actions' },
                  React.createElement('button', {
                    className: 'dg-btn',
                    type: 'button',
                    onClick: loadRecentLogs,
                  }, t('recentLogsRefresh')),
                  React.createElement('button', {
                    className: 'dg-btn',
                    type: 'button',
                    onClick: clearRecentLogs,
                    disabled: clearLogsState !== null && clearLogsState.status === 'clearing',
                  }, t('recentLogsClear')))),
              clearLogsConfirm === true
                ? React.createElement('p', { className: 'dg-field-error' }, t('recentLogsClearConfirm'))
                : null,
              clearLogsState !== null && clearLogsState.status === 'done'
                ? React.createElement('p', { className: 'dg-note' }, t('recentLogsClearDone'))
                : null,
              clearLogsState !== null && clearLogsState.status === 'error'
                ? React.createElement('p', { className: 'dg-field-error' }, t('recentLogsClearFailed') + String(clearLogsState.error))
                : null,
              recentLogs.status === 'loading'
                ? React.createElement('p', { className: 'dg-field-hint' }, t('loading'))
                : recentLogs.status === 'error'
                  ? React.createElement('p', { className: 'dg-field-error' }, t('recentLogsLoadFailed') + recentLogs.error)
                  : recentLogs.status === 'ready' && recentLogs.data !== null
                    ? recentLogs.data.enabled !== true
                      ? React.createElement('p', { className: 'dg-field-hint' }, t('recentLogsDisabled'))
                      : [
                        renderRecentLogHealth(recentLogs.data),
                        recentLogs.data.detailed === true
                          ? null
                          : React.createElement('p', { className: 'dg-field-hint' }, t('recentLogsRedacted')),
                        renderRecentLogList('stops', t('recentLogsStops'), recentLogs.data.stops),
                        renderRecentLogList('allows', t('recentLogsAllows'), recentLogs.data.allows),
                        renderRecentFillerList('fillers', t('recentLogsFillers'), recentLogs.data.fillers),
                      ]
                    : React.createElement('p', { className: 'dg-field-hint' }, t('recentLogsEmpty')))
          ),
        ), // dg-page-notify

        React.createElement('div', { className: 'dg-footer' },
          React.createElement('button', { className: 'dg-btn', type: 'button', onClick: resetAll }, t('reset')),
          writeState === null
            ? React.createElement('p', { className: 'dg-note' }, t('note'))
            : writeState === 'saving'
              ? React.createElement('p', { className: 'dg-note' }, t('saving'))
              : writeState === 'saved'
                ? React.createElement('p', { className: 'dg-note' }, t('saved'))
                : React.createElement('p', { className: 'dg-note dg-error' }, writeState),
          React.createElement('p', { className: 'dg-note' },
            fmt(t('loadingDiag'), {
              state: mirrorSnap ? String(mirrorSnap.status) : 'unknown',
              diag: (mirrorSnap && mirrorSnap.diag ? String(mirrorSnap.diag) : '') + '｜构建 ' + BUILD_MARK,
            }) + '｜' + derivedDiagText),
        ),
        riskDialog(),
      )
    }

    /** 取错误消息文本（remote 应答错误对象 / 异常都归一化成字符串）。 */
    function errorText(error) {
      if (error === null || error === undefined) return 'unknown error'
      if (typeof error === 'string') return error
      if (typeof error.message === 'string') return error.message
      return String(error)
    }

    /** 从 remote 应答里取错误消息（{ ok:false, error:{ message } } 形状）。 */
    function responseError(response, fallback) {
      if (response !== null && typeof response === 'object' && response.error !== null &&
        typeof response.error === 'object' && typeof response.error.message === 'string') {
        return response.error.message
      }
      return fallback
    }

    /** 在 describe() 的命名空间列表里认出本插件的命名空间。 */
    function pickNamespace(view) {
      if (view === null || typeof view !== 'object' || !Array.isArray(view.namespaces)) return undefined
      for (const candidate of SETTINGS_NS_CANDIDATES) {
        const row = view.namespaces.find((item) => item !== null && typeof item === 'object' && item.ns === candidate)
        if (row !== undefined) return row
      }
      // 命名空间 = loader entry id：本 bundle 插入的行是 dupguard，但组合层会加前缀
      // （0.1.7 实测为 include:dupguard），故再按名称包含关系匹配一次。
      const byName = view.namespaces.find(
        (item) => item !== null && typeof item === 'object' &&
          typeof item.ns === 'string' && item.ns.indexOf('dupguard') !== -1,
      )
      if (byName !== undefined) return byName
      // 兜底：entry id 完全变样时按字段签名识别。
      return view.namespaces.find((row) => {
        if (row === null || typeof row !== 'object') return false
        const value = row.value
        if (value === null || typeof value !== 'object') return false
        return SETTINGS_NS_SIGNATURE.every((key) => Object.prototype.hasOwnProperty.call(value, key))
      })
    }

    /**
     * 从应答里取出本插件的命名空间行。
     * describe() 返回 { writable, namespaces:[行…] }，mutate() 直接返回该行本身
     * （官方 SettingsDescribeMirror.acceptView 亦按行处理），两种形状都要认。
     */
    function rowOfView(view) {
      if (view === null || typeof view !== 'object') return undefined
      if (typeof view.ns === 'string') return view
      return pickNamespace(view)
    }

    /**
     * 设置服务桥接：把「新版 remote.settings」与「旧版 settingsScope」统一成组件使用的
     * controller / mirror 两个面。任一服务可用时自动接入（新版优先），都不可用时
     * 保持 loading 状态，设置页显示「设置服务不可用」，插件本身照常激活。
     */
    function createSettingsBridge() {
      const listeners = new Set()
      let snapshot = { status: 'loading', value: undefined, user: undefined }
      let mirror = { status: 'idle', error: null, diag: '正在探测设置通道…' }
      let loopback = null // null = 未知：不据此拦截编辑
      let channel = null
      let channelKind = null
      let disposed = false
      /** describe 里解析出的命名空间名（新版用 entry id，旧版固定 dsh-dupguard）。 */
      let resolvedNamespace = SETTINGS_NS

      const notify = () => {
        for (const listener of [...listeners]) {
          try {
            listener()
          } catch (_error) {}
        }
      }
      const publish = (nextSnapshot, nextMirror) => {
        if (nextSnapshot !== undefined) snapshot = nextSnapshot
        if (nextMirror !== undefined) mirror = nextMirror
        notify()
      }
      const subscribe = (listener) => {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      }

      /** 新版（DSH ≥ 0.1.7）：typert remote 的 settings 命名空间。 */
      function remoteChannel(remote) {
        const settings = remote.settings
        let revision
        let tail = Promise.resolve()
        let generation = 0
        let closed = false
        let loaded = false

        const acceptView = (view, describeDiag) => {
          if (view !== null && typeof view === 'object' && view.writable === false) loopback = false
          const row = rowOfView(view)
          if (row === undefined) {
            publish(
              { status: 'unavailable', value: undefined, user: undefined },
              { status: 'ready', error: null, diag: String(describeDiag || '') + '；未匹配到本插件命名空间' },
            )
            return
          }
          if (typeof row.ns === 'string') resolvedNamespace = row.ns
          if (typeof row.revision === 'number') revision = row.revision
          publish(
            { status: 'ready', value: normalizeValue(row.value), user: row.user, revision: row.revision },
            { status: 'ready', error: null, diag: '命名空间 ' + resolvedNamespace },
          )
        }
        const load = async () => {
          const mine = ++generation
          try {
            const response = await settings.describe()
            if (closed || mine !== generation) return
            if (response === null || typeof response !== 'object' || response.ok !== true) {
              const message = responseError(response, 'settings.describe failed')
              publish(
                { status: 'unavailable', value: undefined, user: undefined },
                { status: 'error', error: message, diag: 'describe 未成功' },
              )
              return
            }
            const namespaces = response.value !== null && typeof response.value === 'object' && Array.isArray(response.value.namespaces)
              ? response.value.namespaces.map((row) => (row !== null && typeof row === 'object' && typeof row.ns === 'string' ? row.ns : '?'))
              : []
            console.info('[dupguard] remote.settings.describe 返回命名空间：' + (namespaces.join(', ') || '（空）'))
            acceptView(response.value, 'describe 返回 ' + String(namespaces.length) + ' 个命名空间 [' + namespaces.join(', ') + ']')
          } catch (error) {
            if (closed || mine !== generation) return
            publish(
              { status: 'unavailable', value: undefined, user: undefined },
              { status: 'error', error: errorText(error), diag: 'describe 抛异常' },
            )
          } finally {
            if (!closed && mine === generation) loaded = true
          }
        }
        /** 写入失败时面板上展示的宿主原始原因（诊断用）。 */
        let lastWriteError = null

        /** 只尝试属于本插件的命名空间名：describe 报出的 ns 与其去掉组合前缀的形式。 */
        const namespaceCandidates = () => {
          const list = [resolvedNamespace]
          const cut = resolvedNamespace.lastIndexOf(':')
          if (cut !== -1 && cut + 1 < resolvedNamespace.length) {
            const stripped = resolvedNamespace.slice(cut + 1)
            if (list.indexOf(stripped) === -1) list.push(stripped)
          }
          return list
        }

        const attempt = async (namespace, owned, expected) => {
          let response
          try {
            response = await settings.mutate(namespace, owned, expected)
          } catch (error) {
            return { ok: false, error: errorText(error) }
          }
          if (response === null || typeof response !== 'object') return { ok: false, error: '宿主应答无效' }
          if (response.ok === true) return { ok: true, value: response.value }
          return { ok: false, error: responseError(response, '宿主拒绝了该写入') }
        }

        const mutate = (ops) => {
          const owned = ops.map((op) => (op.op === 'set'
            ? { op: 'set', path: [...op.path], value: op.value }
            : { op: 'unset', path: [...op.path] }))
          const task = tail.then(async () => {
            if (closed || channel === null) return false
            // 首次写入前先完成一次 describe：否则命名空间与 revision 都还是初始值。
            if (!loaded) await load()
            const failures = []
            for (const namespace of namespaceCandidates()) {
              console.info('[dupguard] mutate → ' + namespace + ' revision=' + String(revision) +
                ' paths=' + JSON.stringify(owned.map((op) => op.path)))
              let result = await attempt(namespace, owned, revision)
              if (!result.ok) {
                // 常见于并发写入导致的 revision 过期：回读后按新 revision 重试一次。
                console.warn('[dupguard] mutate 被拒（' + namespace + '）：' + result.error + '，回读后重试')
                await load()
                result = await attempt(namespace, owned, revision)
              }
              if (result.ok) {
                lastWriteError = null
                if (!closed) acceptView(result.value)
                publish(undefined, { status: mirror.status, error: null, diag: '已写入命名空间 ' + namespace })
                return true
              }
              failures.push(namespace + '：' + result.error)
            }
            lastWriteError = failures.join('；')
            // 写失败：回读宿主真实状态，避免界面停留在错误的本地值；并把原因显示到面板。
            await load()
            publish(undefined, { status: mirror.status, error: '写入被拒绝 —— ' + lastWriteError, diag: 'mutate 失败' })
            return false
          })
          tail = task.then(() => {}, () => {})
          return task
        }
        /** 供组件展示的最近一次写入失败原因。 */
        const writeError = () => lastWriteError
        return {
          load,
          mutate,
          writeError,
          close: () => {
            closed = true
          },
        }
      }

      /** 旧版（DSH ≤ 0.1.6）：客户端 settingsScope 控制器。 */
      function legacyChannel(settingsScope) {
        const legacy = settingsScope.bind({
          namespace: SETTINGS_NS,
          // 自定义 decode：DSH 以 spec.decode(view.value) 调用，即直接传入本命名空间的
          // 设置值（{ ignoredChars, threshold, ... }），而非 wire 视图。
          decode: (value) => normalizeValue(value),
        })
        const legacyMirror = settingsScope.describe()
        const accept = () => {
          const current = legacy.getSnapshot()
          if (current === undefined) return
          publish({ status: current.status, value: current.value, user: current.user, revision: current.revision })
        }
        const stopScope = legacy.subscribe(accept)
        const stopMirror = legacyMirror.subscribe(() => {
          const current = legacyMirror.getSnapshot()
          if (current !== undefined) publish(undefined, { status: current.status, error: current.error })
        })
        // 旧版控制器可同步取快照：先发一帧，避免设置页出现无谓的「加载中」闪烁。
        accept()
        return {
          load: async () => {
            await legacyMirror.load()
            accept()
          },
          mutate: async (ops) => {
            let accepted = true
            for (const op of ops) {
              const pending = op.op === 'set' ? legacy.set(op.path[0], op.value) : legacy.unset(op.path[0])
              const ok = await pending
              if (ok === false) accepted = false
            }
            accept()
            return accepted
          },
          close: () => {
            stopScope()
            stopMirror()
            legacy.dispose()
          },
        }
      }

      /** 当前命名空间名（新版按 describe 结果解析；旧版固定 dsh-dupguard）。 */
      let currentNamespace = () => SETTINGS_NS

      function attach(kind, factory, service) {
        if (disposed) return () => {}
        if (channel !== null) {
          // 新版优先：两者并存（过渡版本）时切到 remote。
          if (kind !== 'remote' || channelKind === 'remote') return () => {}
          channel.close()
          channel = null
          channelKind = null
        }
        channel = factory(service)
        channelKind = kind
        publish(undefined, { status: 'loading', error: null, diag: '已接入 ' + kind + ' 通道，正在读取…' })
        Promise.resolve(channel.load()).catch(() => {})
        return () => {
          if (channel !== null && typeof channel.close === 'function') channel.close()
          channel = null
          channelKind = null
          publish({ status: 'loading', value: undefined, user: undefined }, { status: 'idle', error: null, diag: '通道已断开' })
        }
      }

      return {
        controller: {
          subscribe,
          getSnapshot: () => snapshot,
          set: (field, value) => {
            if (channel === null) {
              lastWriteError = '设置通道未就绪（channel=null）'
              return Promise.resolve(false)
            }
            return channel.mutate([{ op: 'set', path: [field], value }])
          },
          unset: (field) => {
            if (channel === null) {
              lastWriteError = '设置通道未就绪（channel=null）'
              return Promise.resolve(false)
            }
            return channel.mutate([{ op: 'unset', path: [field] }])
          },
        },
        mirror: {
          subscribe,
          getSnapshot: () => mirror,
          load: () => (channel === null ? Promise.resolve() : channel.load()),
        },
        isLoopback: () => loopback !== false,
        setLoopback: (value) => {
          loopback = value
        },
        /** 更新面板上的通道诊断文本（不改变数据状态）。 */
        note: (text) => publish(undefined, { status: mirror.status, error: mirror.error, diag: text }),
        /** 最近一次写入失败的宿主原因（旧版通道不提供时返回 null）。 */
        writeReason: () => (channel !== null && typeof channel.writeError === 'function' ? channel.writeError() : null),
        disposed: () => disposed,
        /** 是否已有可用通道（旧版接上后即可停止新版探测）。 */
        hasChannel: () => channel !== null,
        attachRemote: (remote) => attach('remote', remoteChannel, remote),
        attachLegacy: (settingsScope) => attach('legacy', legacyChannel, settingsScope),
        dispose: () => {
          disposed = true
          if (channel !== null && typeof channel.close === 'function') channel.close()
          channel = null
          channelKind = null
        },
      }
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dupguard: dictionaries')
      const t = ctx.locale.bind(NS)
      const bridge = createSettingsBridge()
      ctx.effect(() => () => bridge.dispose(), 'dupguard: settings bridge')
      console.info('[dupguard] client apply：开始探测设置通道（remote.settings / settingsScope）')

      // 旧版连接对象（仅用于本机/远程判断）；新版用 remote.$host.isLoopback 与
      // describe 的 writable 字段。都取不到时不拦截编辑（写失败会给出明确提示）。
      try {
        const connection = ctx.get('connection')
        if (connection !== undefined && typeof connection.isLoopback === 'boolean') bridge.setLoopback(connection.isLoopback)
      } catch (_error) {}

      /** 从注入作用域/服务对象里取出 remote.settings 面（不同版本暴露形态不同）。 */
      function remoteSettingsFace(scope) {
        const candidates = []
        try {
          if (scope !== undefined && scope !== null) {
            if (scope.remote !== undefined && scope.remote !== null) candidates.push(scope.remote.settings)
            candidates.push(scope['remote.settings'])
            candidates.push(scope['remote:settings'])
          }
        } catch (_error) {}
        return candidates.find((face) => face !== undefined && face !== null && typeof face.describe === 'function')
      }

      /** remote 服务本体（读 $host.isLoopback / $on 用）。 */
      function remoteService(scope) {
        try {
          if (scope !== undefined && scope !== null && scope.remote !== undefined && scope.remote !== null) return scope.remote
        } catch (_error) {}
        try {
          const viaGet = ctx.get('remote')
          if (viaGet !== undefined && viaGet !== null) return viaGet
        } catch (_error) {}
        return undefined
      }

      let remoteAttached = false
      let pollTimer = null
      let pollCount = 0

      const stopPolling = () => {
        if (pollTimer !== null) {
          clearInterval(pollTimer)
          pollTimer = null
        }
      }

      const attachRemote = (scope) => {
        if (remoteAttached || bridge.disposed()) return
        const settings = remoteSettingsFace(scope)
        if (settings === undefined) return
        const remote = remoteService(scope)
        const face = remote !== undefined && remote.settings !== undefined ? remote : { settings }
        if (remote !== undefined && remote.$host !== undefined && typeof remote.$host.isLoopback === 'boolean') {
          bridge.setLoopback(remote.$host.isLoopback)
        }
        remoteAttached = true
        stopPolling()
        bridge.attachRemote(face)
        console.info('[dupguard] client apply：已接入 remote.settings 通道')
      }

      // 新版：Cordis 关联服务键名改用 colon（DSH 0.4+：remote:settings）。
      // 同时保留旧点号键注入，兼容仍只识别 remote.settings 的 DSH 0.1.7–0.3。
      // 两种键在新运行时可能归一化到同一服务，用 remoteListenersAttached 避免重复挂监听。
      let remoteListenersAttached = false
      const setupRemoteInjection = (scope) => {
        attachRemote(scope)
        if (!remoteAttached) bridge.note('remote.settings 已注入但服务面不可用')
        if (remoteListenersAttached) return
        remoteListenersAttached = true
        const disposers = []
        const remote = remoteService(scope)
        if (remote !== undefined && typeof remote.$on === 'function') {
          disposers.push(remote.$on('settings/document-updated', () => bridge.mirror.load()))
        }
        if (typeof scope.on === 'function') {
          disposers.push(scope.on('connection/reset', () => bridge.mirror.load()))
        }
        return () => {
          if (!remoteListenersAttached) return
          remoteListenersAttached = false
          for (const dispose of disposers) {
            try {
              dispose()
            } catch (_error) {}
          }
        }
      }
      ctx.inject(['remote', 'remote:settings'], setupRemoteInjection)
      ctx.inject(['remote', 'remote.settings'], setupRemoteInjection)

      // 兜底：命名空间服务是逐个 mount 的，注入回调可能早于服务面成型；
      // 用 ctx.get(...) 有界轮询（新键 remote:settings 与旧点号键都探测）。
      bridge.note('等待 remote.settings 命名空间…')
      if (typeof setInterval !== 'function') {
        bridge.note('环境无定时器，跳过通道轮询')
      } else {
        pollTimer = setInterval(() => {
          pollCount += 1
          attachRemote(ctx)
          if (!remoteAttached) bridge.note('等待 remote.settings（第 ' + String(pollCount) + ' 次探测）')
          if (remoteAttached || bridge.hasChannel() || pollCount >= 40) {
            stopPolling()
            if (!remoteAttached && !bridge.hasChannel()) {
              console.warn('[dupguard] 未找到 remote.settings 命名空间，设置页将显示为不可用')
            }
          }
        }, 400)
      }
      ctx.effect(() => () => {
        if (pollTimer !== null) clearInterval(pollTimer)
        pollTimer = null
      }, 'dupguard: settings probe')

      // 旧版：settingsScope（DSH ≤ 0.1.6）。
      ctx.inject(['settingsScope'], (scope) => {
        const settingsScope = scope === undefined || scope === null ? undefined : scope.settingsScope
        if (settingsScope === undefined) return () => {}
        const detach = bridge.attachLegacy(settingsScope)
        stopPolling() // 旧版通道已可用，不必再探测新版服务
        return detach
      })

      const injected = () => ({
        controller: bridge.controller,
        mirror: bridge.mirror,
        t,
        // 传函数而非快照：远程/只读状态可能由 describe 的 writable 或
        // remote.$host.isLoopback 稍后确定，渲染时必须取最新值。
        isLoopback: () => bridge.isLoopback(),
        writeReason: () => bridge.writeReason(),
      })
      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: 'dupguard',
        order: 25,
        label: () => t('nav'),
        inject: injected,
      }, DupguardSection))

      // 会话标题栏入口：开关 + 状态按钮；弹窗通过 document portal 渲染，避免被页头裁剪。
      ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
        name: 'conversation.session.header.actions',
        id: 'dupguard-session-guard',
        order: 20,
        inject: () => ({
          t,
          transport: sessionStateTransport,
        }),
      }, DupguardSessionGuard))

      // 截停通知浮层：注册到 root 作用域的 shell.overlay —— 它是**框架级**浮层，
      // 与当前打开的会话无关，因此被截停的会话即使不在前台，通知照样显示。
      let openSession = null
      ctx.inject(['uiWorkspace'], (workspaceCtx) => {
        const service = workspaceCtx !== undefined && workspaceCtx !== null ? workspaceCtx.uiWorkspace : undefined
        if (service === undefined || service === null || typeof service.openSession !== 'function') return
        openSession = (sessionId) => service.openSession(sessionId)
        workspaceCtx.effect(() => () => { openSession = null }, 'dupguard: notice open-session')
      })
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'dupguard-stop-notice',
        order: 60,
        inject: () => ({
          t,
          transport: noticeTransport,
          settingsController: bridge.controller,
          openSession: (sessionId) => (openSession === null ? null : openSession(sessionId)),
          // 系统通知：开关值实时读取（设置页切换后立即生效，不必重新挂载浮层）。
          systemNotify: () => {
            const snapshot = bridge.controller.getSnapshot()
            const value = snapshot !== undefined && snapshot !== null && snapshot.value !== undefined ? snapshot.value : undefined
            return value !== undefined && value !== null && value.systemNotify === true
          },
          systemNotifier,
          pollMs: NOTIFY_POLL_MS,
          decisionPollMs: NOTICE_DECISION_POLL_MS,
        }),
      }, DupguardStopNotice))
      // 更新后首次打开提示：同样注册到 root shell.overlay；旧桌面没有 DocumentPortal 也能显示。
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'dupguard-update-notice',
        order: 61,
        inject: () => ({ t }),
      }, DupguardUpdateNotice))
    }

    /**
     * 与宿主通知通道通信（同源 HTTP；宿主侧见 lib/index.js 的 registerNotifyRoutes）。
     * 单独抽出来是为了可测：组件只依赖这个接口，测试注入替身即可。
     */
    const noticeTransport = {
      /**
       * 读取待处理的通知列表（宿主只回传最近 20 条）。
       * 返回结构化结果：`{ ok: true, items }` 或 `{ ok: false, error }`——
       * 404 视为「宿主半体未加载」（宿主代码只在进程启动时加载），浮层据此给出可见提示，
       * 而不是静默什么都不显示。
       */
      list: async () => {
        try {
          const response = await fetch(NOTIFY_BASE + 'notifications', {
            headers: { accept: 'application/json' },
            cache: 'no-store',
          })
          if (response.status === 404) return { ok: false, error: 'host-route-missing' }
          if (!response.ok) return { ok: false, error: 'HTTP ' + String(response.status) }
          const payload = await response.json().catch(() => null)
          if (payload === null || typeof payload !== 'object' || !Array.isArray(payload.items)) {
            return { ok: false, error: 'host-route-missing' }
          }
          return { ok: true, items: payload.items }
        } catch (error) {
          return { ok: false, error: error && error.message ? error.message : String(error) }
        }
      },
      /** 回传用户选择：continue（发送继续指令）/ dismiss（不发送）。 */
      act: async (id, action) => {
        const response = await fetch(NOTIFY_BASE + 'notifications/action', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id, action }),
        })
        const payload = await response.json().catch(() => null)
        if (payload === null || typeof payload !== 'object') throw new Error('HTTP ' + String(response.status))
        return payload
      },
    }

    /**
     * 会话级临时状态通道：查询/切换“本会话临时关闭重复守卫”。
     * 与全局设置分开；宿主只保存在内存里，DSH 重启即恢复。
     */
    const sessionStateTransport = {
      get: async (sessionId) => {
        try {
          const response = await fetch(NOTIFY_BASE + 'session-state?sessionId=' + encodeURIComponent(String(sessionId)), {
            headers: { accept: 'application/json' },
            cache: 'no-store',
          })
          if (response.status === 404 || response.status === 503) return { ok: false, error: 'host-route-missing' }
          const payload = await response.json().catch(() => null)
          if (!response.ok || payload === null || typeof payload !== 'object' || payload.ok !== true) {
            return { ok: false, error: payload !== null && typeof payload === 'object' && typeof payload.message === 'string' ? payload.message : 'HTTP ' + String(response.status) }
          }
          return { ok: true, data: payload }
        } catch (error) {
          return { ok: false, error: error && error.message ? error.message : String(error) }
        }
      },
      set: async (sessionId, disabled) => {
        try {
          const response = await fetch(NOTIFY_BASE + 'session-state', {
            method: 'POST',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId, disabled }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || payload === null || typeof payload !== 'object' || payload.ok !== true) {
            return { ok: false, error: payload !== null && typeof payload === 'object' && typeof payload.message === 'string' ? payload.message : 'HTTP ' + String(response.status) }
          }
          return { ok: true, data: payload }
        } catch (error) {
          return { ok: false, error: error && error.message ? error.message : String(error) }
        }
      },
    }

    // 同一会话的多个用户消息共用一份状态；避免每条消息各发一次请求。
    const sessionStatusViews = new Map()
    const getSessionStatusView = (sessionId) => {
      const key = String(sessionId)
      let view = sessionStatusViews.get(key)
      if (view === undefined) {
        view = { state: { status: 'idle', data: null, error: null }, listeners: new Set(), pending: null }
        sessionStatusViews.set(key, view)
      }
      return view
    }
    const setSessionStatusView = (sessionId, state) => {
      const view = getSessionStatusView(sessionId)
      view.state = state
      for (const listener of [...view.listeners]) {
        try {
          listener()
        } catch (_listenerError) {}
      }
    }
    const subscribeSessionStatus = (sessionId, listener) => {
      const view = getSessionStatusView(sessionId)
      view.listeners.add(listener)
      return () => {
        view.listeners.delete(listener)
      }
    }
    const ensureSessionStatus = (sessionId, force = false) => {
      if (sessionId === null || sessionId === undefined || String(sessionId) === '') return
      const view = getSessionStatusView(sessionId)
      if (force !== true && view.state.status === 'ready') return
      if (view.pending !== null) return
      setSessionStatusView(sessionId, { status: 'loading', data: view.state.data, error: null })
      view.pending = sessionStateTransport.get(sessionId).then((result) => {
        if (result.ok) setSessionStatusView(sessionId, { status: 'ready', data: result.data, error: null })
        else setSessionStatusView(sessionId, { status: 'error', data: null, error: result.error })
      }).finally(() => {
        view.pending = null
      })
    }
    /** 不触发 loading 的刷新：保留上次成功数据，失败时不清空弹窗。 */
    const refreshSessionStatus = (sessionId) => {
      if (sessionId === null || sessionId === undefined || String(sessionId) === '') return
      const view = getSessionStatusView(sessionId)
      if (view.pending !== null) return
      view.pending = sessionStateTransport.get(sessionId).then((result) => {
        if (result.ok) setSessionStatusView(sessionId, { status: 'ready', data: result.data, error: null })
        else if (view.state.data === null) setSessionStatusView(sessionId, { status: 'error', data: null, error: result.error })
      }).finally(() => {
        view.pending = null
      })
    }
    const useSessionStatus = (sessionId) => {
      const view = getSessionStatusView(sessionId)
      const state = React.useSyncExternalStore(
        (listener) => subscribeSessionStatus(sessionId, listener),
        () => view.state,
      )
      React.useEffect(() => {
        ensureSessionStatus(sessionId)
      }, [sessionId])
      return state
    }

    /** 会话标题栏的守卫开关 + 状态弹窗。 */
    function DupguardSessionGuard(props) {
      const t = props.t
      const sessionId = props.sessionId
      const view = useSessionStatus(sessionId)
      const [open, setOpen] = React.useState(false)
      const [busy, setBusy] = React.useState(false)
      const [actionError, setActionError] = React.useState(null)
      const pollIntervalMs = Number.isFinite(props.pollIntervalMs) && props.pollIntervalMs >= 0
        ? props.pollIntervalMs
        : 2000
      React.useEffect(() => {
        if (open !== true || pollIntervalMs === 0) return undefined
        const timer = setInterval(() => refreshSessionStatus(sessionId), pollIntervalMs)
        return () => clearInterval(timer)
      }, [open, sessionId, pollIntervalMs])
      const data = view.data
      const disabled = data !== null && typeof data === 'object' && data.disabled === true
      const ready = view.status === 'ready'
      const toggle = () => {
        if (!ready || busy) return
        setBusy(true)
        setActionError(null)
        sessionStateTransport.set(sessionId, !disabled).then((result) => {
          if (result.ok) setSessionStatusView(sessionId, { status: 'ready', data: result.data, error: null })
          else setActionError(result.error)
          setBusy(false)
        })
      }
      const openStatus = () => {
        const next = !open
        setOpen(next)
        if (next) ensureSessionStatus(sessionId, true)
      }
      const mode = data !== null && data.runtime !== null && typeof data.runtime === 'object'
        ? (data.runtime.thresholdMode === 'table' ? t('sessionGuardModeTable')
          : (data.runtime.thresholdMode === 'module' ? t('sessionGuardModeModule') : t('sessionGuardModeSimple')))
        : ''
      const runtimeText = data !== null && data.runtime !== null && typeof data.runtime === 'object'
        ? fmt(t('sessionGuardRuntime'), {
          threshold: data.runtime.threshold,
          mode,
          window: data.runtime.detectionWindow,
          maxUnit: data.runtime.maxUnitLength,
        })
        : ''
      const fillerSample = data !== null && data.fillerSample !== null && typeof data.fillerSample === 'object'
        ? data.fillerSample
        : null
      const fillerRuntime = data !== null && data.runtime !== null && typeof data.runtime === 'object'
        ? data.runtime
        : null
      const fillerThreshold = fillerSample !== null && Number.isFinite(fillerSample.thresholdPerK)
        ? fillerSample.thresholdPerK
        : (fillerRuntime !== null && Number.isFinite(fillerRuntime.reasoningFillerThresholdPerK)
          ? fillerRuntime.reasoningFillerThresholdPerK
          : null)
      const fillerThresholdText = fillerThreshold === null ? '?' : String(fillerThreshold)
      const samplePatterns = fillerSample !== null && Array.isArray(fillerSample.patterns)
        ? fillerSample.patterns
        : []
      const configuredPatterns = data !== null && Array.isArray(data.fillerPatterns)
        ? data.fillerPatterns.filter((pattern) => typeof pattern === 'string' && pattern !== '')
        : []
      const fillerRateByPattern = new Map()
      for (const hit of samplePatterns) {
        if (hit !== null && typeof hit === 'object' && typeof hit.pattern === 'string') {
          fillerRateByPattern.set(hit.pattern, hit)
        }
      }
      const orderedPatterns = []
      const seenPatterns = new Set()
      for (const pattern of configuredPatterns) {
        if (seenPatterns.has(pattern)) continue
        seenPatterns.add(pattern)
        orderedPatterns.push(pattern)
      }
      for (const hit of fillerRateByPattern.values()) {
        if (seenPatterns.has(hit.pattern)) continue
        seenPatterns.add(hit.pattern)
        orderedPatterns.push(hit.pattern)
      }
      const fillerSection = (() => {
        if (fillerRuntime !== null && fillerRuntime.monitorReasoningFillers !== true) {
          return React.createElement('div', { className: 'dg-session-modal-row' }, t('sessionGuardFillerDisabled'))
        }
        if (fillerSample !== null && samplePatterns.length === 0) {
          return React.createElement('div', { className: 'dg-session-modal-fillers' },
            React.createElement('div', { className: 'dg-session-modal-filler-note' },
              t('sessionGuardFillerHistory')))
        }
        if (orderedPatterns.length === 0) {
          return React.createElement('div', { className: 'dg-session-modal-row' }, t('sessionGuardFillerNoPatterns'))
        }
        const head = fillerSample !== null
          ? fmt(t('sessionGuardFillerHead'), {
            time: formatSessionTime(fillerSample.time),
            threshold: fillerThresholdText,
          })
          : fmt(t('sessionGuardFillerWaiting'), { threshold: fillerThresholdText })
        const rows = orderedPatterns.map((pattern) => {
          const hit = fillerRateByPattern.get(pattern)
          const rate = hit !== undefined && Number.isFinite(hit.rate) ? hit.rate : 0
          const reached = fillerThreshold !== null && fillerThreshold > 0 && rate >= fillerThreshold
          return React.createElement('div', {
            className: 'dg-session-modal-filler-row' + (reached ? ' dg-session-modal-filler-reached' : ''),
            key: pattern,
          },
            React.createElement('span', { className: 'dg-session-modal-filler-name', title: pattern }, pattern),
            React.createElement('span', { className: 'dg-session-modal-filler-value' },
              rate.toFixed(1) + ' / ' + fillerThresholdText + (reached ? '  ' + t('sessionGuardFillerReached') : '')))
        })
        return React.createElement('div', { className: 'dg-session-modal-fillers' },
          React.createElement('div', { className: 'dg-session-modal-filler-head' }, head),
          ...rows)
      })()
      const last = data !== null && data.lastEvent !== null && typeof data.lastEvent === 'object' ? data.lastEvent : null
      const lastStop = data !== null && data.lastStop !== null && typeof data.lastStop === 'object'
        ? data.lastStop
        : (last !== null && last.kind === 'stop' ? last : null)
      const lastFiller = data !== null && data.lastFiller !== null && typeof data.lastFiller === 'object'
        ? data.lastFiller
        : (last !== null && last.kind === 'filler' ? last : null)
      const lastStopText = lastStop === null
        ? null
        : fmt(t('sessionGuardLastStop'), { time: formatSessionTime(lastStop.time) })
      const lastFillerText = lastFiller === null
        ? null
        : fmt(t('sessionGuardLastFiller'), { time: formatSessionTime(lastFiller.time) })
      const badgeText = view.status === 'loading'
        ? t('sessionGuardLoading')
        : (view.status === 'error'
          ? t('sessionGuardUnavailable')
          : (disabled ? t('sessionGuardDisabled') : t('sessionGuardActive')))
      const modal = open
        ? React.createElement('div', {
          className: 'dg-session-modal-mask',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) setOpen(false)
          },
        },
          React.createElement('div', {
            className: 'dg-session-modal',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': t('sessionGuardTitle'),
          },
            React.createElement('div', { className: 'dg-session-modal-head' },
              React.createElement('h3', { className: 'dg-session-modal-title' }, t('sessionGuardTitle')),
              React.createElement('div', { className: 'dg-session-modal-head-actions' },
                React.createElement('button', {
                  type: 'button',
                  className: 'dg-session-modal-refresh',
                  id: 'dg-session-refresh',
                  disabled: view.status === 'loading',
                  onClick: () => refreshSessionStatus(sessionId),
                }, t('sessionGuardRefresh')),
                React.createElement('button', {
                  type: 'button',
                  className: 'dg-session-modal-close',
                  'aria-label': t('sessionGuardModalClose'),
                  onClick: () => setOpen(false),
                }, '\u00d7'))),
            React.createElement('div', { className: 'dg-session-modal-body' },
              React.createElement('div', { className: 'dg-session-modal-status' },
                React.createElement('span', null, badgeText)),
              ready && runtimeText !== '' ? React.createElement('div', { className: 'dg-session-modal-row' }, runtimeText) : null,
              ready ? fillerSection : null,
              ready && lastFillerText !== null
                ? React.createElement('div', { className: 'dg-session-modal-row' }, lastFillerText)
                : null,
              ready && lastStopText !== null
                ? React.createElement('div', { className: 'dg-session-modal-row' }, lastStopText)
                : null,
              ready && lastFillerText === null && lastStopText === null
                ? React.createElement('div', { className: 'dg-session-modal-row' }, t('sessionGuardNoEvents'))
                : null,
              view.error !== null || actionError !== null
                ? React.createElement('div', { className: 'dg-session-modal-error' },
                  t('sessionGuardFailed') + String(actionError !== null ? actionError : view.error))
                : null,
              React.createElement('div', { className: 'dg-session-modal-note' }, t('sessionGuardNote')))))
        : null
      const DocumentPortal = typeof props.useDocumentPortal === 'function' ? props.useDocumentPortal() : null
      const renderedModal = modal === null
        ? null
        : (DocumentPortal !== null
          ? React.createElement(DocumentPortal, {
            onKeyDown: (event) => {
              if (event.key === 'Escape') setOpen(false)
            },
          }, modal)
          : modal)
      return React.createElement('div', { className: 'dg-session-top', 'data-dupguard-session-guard': '1' },
        React.createElement('span', { className: 'dg-session-top-label' }, t('sessionGuardShort')),
        React.createElement('button', {
          type: 'button',
          className: 'dg-switch' + (ready && disabled === false ? ' dg-switch-on' : ''),
          role: 'switch',
          'aria-checked': ready && disabled === false,
          'aria-label': t('sessionGuardShort'),
          disabled: !ready || busy,
          onClick: toggle,
        }, React.createElement('span', { className: 'dg-switch-thumb' })),
        React.createElement('button', {
          type: 'button',
          className: 'dg-session-status-btn',
          'aria-expanded': open,
          onClick: openStatus,
        }, t('sessionGuardStatusButton')),
        renderedModal)
    }

    /** 命中通道的展示文案（可见输出 / 思考文本 / 工具调用参数）。 */
    function sourceLabel(t, source) {
      if (source === 'reasoning') return t('noticeSourceReasoning')
      if (source === 'tool-arguments') return t('noticeSourceTool')
      return t('noticeSourceText')
    }

    /** 时间戳 → 本地 HH:MM:SS。 */
    function formatNoticeTime(time) {
      try {
        const date = new Date(time)
        const pad = (value) => (value < 10 ? '0' + String(value) : String(value))
        return pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds())
      } catch (_timeError) {
        return ''
      }
    }

      /** 会话状态中的历史时间：需要日期，避免跨天记录只剩时分秒无法判断。 */
      function formatSessionTime(time) {
      try {
        const date = new Date(time)
        if (Number.isNaN(date.getTime())) return ''
        const pad = (value) => (value < 10 ? '0' + String(value) : String(value))
        return String(date.getFullYear()) + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
          ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds())
      } catch (_timeError) {
        return ''
        }
      }

      /** 读取当前 DSH 版本；旧版桌面/Web 也从启动清单暴露 release.version。 */
      function getRunningDshVersion() {
        try {
          const boot = typeof window !== 'undefined' && window !== null ? window.__DSH_BOOT__ : null
          const release = boot !== null && typeof boot === 'object' ? boot.release : null
          return release !== null && typeof release === 'object' && typeof release.version === 'string' && release.version !== ''
            ? release.version
            : null
        } catch (_versionError) {
          return null
        }
      }

      /** 解析 DSH 的 semver（含 alpha/rc 预发布段）；无法识别的版本返回 null。 */
      function parseDshVersion(value) {
        if (typeof value !== 'string') return null
        const matched = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value.trim())
        if (matched === null) return null
        return {
          core: [Number(matched[1]), Number(matched[2]), Number(matched[3])],
          pre: matched[4] === undefined ? [] : matched[4].split('.'),
        }
      }

      /** 返回 -1 / 0 / 1；任一方无法解析时返回 null。 */
      function compareDshVersions(left, right) {
        const a = typeof left === 'string' ? parseDshVersion(left) : left
        const b = typeof right === 'string' ? parseDshVersion(right) : right
        if (a === null || b === null) return null
        for (let i = 0; i < 3; i++) {
          if (a.core[i] !== b.core[i]) return a.core[i] < b.core[i] ? -1 : 1
        }
        if (a.pre.length === 0 && b.pre.length === 0) return 0
        if (a.pre.length === 0) return 1
        if (b.pre.length === 0) return -1
        const count = Math.max(a.pre.length, b.pre.length)
        for (let i = 0; i < count; i++) {
          const x = a.pre[i]
          const y = b.pre[i]
          if (x === undefined) return -1
          if (y === undefined) return 1
          const xNum = /^\d+$/.test(x)
          const yNum = /^\d+$/.test(y)
          if (xNum && yNum) {
            if (Number(x) !== Number(y)) return Number(x) < Number(y) ? -1 : 1
          } else if (xNum !== yNum) {
            return xNum ? -1 : 1
          } else if (x !== y) {
            return x < y ? -1 : 1
          }
        }
        return 0
      }

      function readUpdateNoticeSeenBuild() {
        try {
          if (typeof window !== 'undefined' && window !== null && window.localStorage &&
            typeof window.localStorage.getItem === 'function') {
            const stored = window.localStorage.getItem(UPDATE_NOTICE_STORAGE_KEY)
            if (typeof stored === 'string') return stored
          }
        } catch (_storageReadError) {}
        return updateNoticeMemorySeen
      }

      function writeUpdateNoticeSeenBuild() {
        updateNoticeMemorySeen = BUILD_MARK
        try {
          if (typeof window !== 'undefined' && window !== null && window.localStorage &&
            typeof window.localStorage.setItem === 'function') {
            window.localStorage.setItem(UPDATE_NOTICE_STORAGE_KEY, BUILD_MARK)
          }
        } catch (_storageWriteError) {}
      }

      /**
       * 只提示、不限制：每次插件版本变化后的首次打开，仅当能读取到当前 DSH 版本
       * 且它低于建议版本时显示一次更新提示。已更新到建议版本或无法识别版本时不打扰。
       */
      function shouldShowUpdateNotice() {
        if (readUpdateNoticeSeenBuild() === BUILD_MARK) return false
        const version = getRunningDshVersion()
        if (version === null) return false
        const compared = compareDshVersions(version, STATUS_MODAL_MIN_DSH)
        return compared !== null && compared < 0
      }

      /** 更新后的首次打开提示（shell.overlay 根浮层；旧桌面没有 DocumentPortal 也能显示）。 */
      function DupguardUpdateNotice(props) {
        const t = props.t
        const [visible, setVisible] = React.useState(() => shouldShowUpdateNotice())
        const [version] = React.useState(() => getRunningDshVersion())
        const dismiss = () => {
          writeUpdateNoticeSeenBuild()
          setVisible(false)
        }
        if (visible !== true) return null
        const body = fmt(t('updateNoticeBody'), {
          min: STATUS_MODAL_MIN_DSH,
          recommended: STATUS_MODAL_RECOMMENDED_DSH,
        })
        const current = fmt(t('updateNoticeVersionLow'), { version: version === null ? '' : version })
        return React.createElement('div', {
          className: 'dg-update-mask',
          'data-dupguard-update-notice': '1',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) dismiss()
          },
        },
        React.createElement('div', {
          className: 'dg-update-card',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'dg-update-title',
        },
        React.createElement('h3', { className: 'dg-update-title', id: 'dg-update-title' }, t('updateNoticeTitle')),
        React.createElement('p', { className: 'dg-update-body' }, body),
        React.createElement('p', { className: 'dg-update-version' }, current),
        React.createElement('div', { className: 'dg-update-actions' },
          React.createElement('button', {
            type: 'button',
            className: 'dg-btn dg-btn-primary',
            'data-dupguard-update-dismiss': '1',
            onClick: dismiss,
          }, t('updateNoticeDismiss')))))
      }

      /**
       * 截停通知浮层（shell.overlay，root 作用域）。
     *
     * 需求要点：
     * 1. **无论用户当前打开哪个会话都要显示** —— 浮层与会话无关（被截停的会话可能不在前台）；
     * 2. 至少显示：所属工作区、会话名称、重复的字符串（另外还有次数/跨度/通道/是否代码区域）；
     * 3. 由用户决定是否发送「继续指令」（点按钮回传宿主，宿主再注入该会话）。
     *
     * 只显示宿主标记为 pending 的通知；用户处理过（sent/dismissed）的不再出现。
     */
    function DupguardStopNotice(props) {
      const t = props.t
      const transport = props.transport
      const [items, setItems] = React.useState([])
      const [busy, setBusy] = React.useState(null)
      const [result, setResult] = React.useState({})
      /** 允许继续成功后的「加入白名单」追问卡片（仅本地状态，刷新后消失）。 */
      const [followUp, setFollowUp] = React.useState(null)
      const [followBusy, setFollowBusy] = React.useState(false)
      const [followResult, setFollowResult] = React.useState(null)
      const [hostMissing, setHostMissing] = React.useState(false)
      const [hostMissingDismissed, setHostMissingDismissed] = React.useState(false)
      /** 系统通知闸门（去重 + 判定），整个组件生命周期共用一份。 */
      const systemGate = React.useRef(null)
      if (systemGate.current === null) systemGate.current = createSystemNotifyGate()

      React.useEffect(() => {
        let alive = true
        // pollMs <= 0 表示禁用轮询（测试/裁剪环境），保持原语义。
        const basePollMs = typeof props.pollMs === 'number' && props.pollMs > 0 ? props.pollMs : 0
        // pollMs=0 表示禁用轮询（测试/裁剪环境）：决策卡片也不得启动定时器。
        const pollingEnabled = basePollMs > 0
        const fastPollMs = typeof props.decisionPollMs === 'number' && props.decisionPollMs > 0 ? props.decisionPollMs : 300
        let timer = null
        let loading = false
        /** 是否还有「输出继续中」的决策卡片：有则用更快的轮询，保证用户来得及操作。 */
        const hasActiveDecision = (list) => list.some((item) => item !== null && typeof item === 'object' &&
          item.kind === 'decision' && item.status === 'pending' && (item.phase === 'watching' || item.phase === 'paused'))
        const schedule = (delayMs) => {
          if (!pollingEnabled || !alive || typeof setTimeout !== 'function' || !(delayMs > 0)) return
          if (timer !== null) clearTimeout(timer)
          timer = setTimeout(() => {
            timer = null
            load()
          }, delayMs)
        }
        const load = () => {
          if (!alive || loading) return
          loading = true
          Promise.resolve()
            .then(() => transport.list())
            .then((outcome) => {
              if (!alive) return
              const ok = outcome !== null && typeof outcome === 'object' && outcome.ok === true
              setHostMissing(!ok)
              const list = ok && Array.isArray(outcome.items) ? outcome.items : []
              // 系统通知：只在「真正的截停通知」上弹，决策卡片不触发系统通知。
              // 只有「开关开 + 已授权 + 页面不在前台」时才真的弹（见 createSystemNotifyGate）。
              if (systemGate.current !== null && typeof props.systemNotify === 'function' && props.systemNotifier !== undefined) {
                const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
                const focused = typeof document === 'undefined' ||
                  typeof document.hasFocus !== 'function' ||
                  document.hasFocus() === true
                const pendingDecision = list.some((item) => item !== null && typeof item === 'object' &&
                  item.kind === 'decision' && item.status === 'pending')
                const fresh = pendingDecision ? [] : systemGate.current.take(
                  selectSystemNotifyEvents(list, CLIENT_LOADED_AT),
                  {
                    enabled: props.systemNotify() === true,
                    permission: props.systemNotifier.permission(),
                    // 最小化/切标签页 → hidden；只是切到别的窗口（窗口仍可见）→ hasFocus() 为 false。
                    inactive: hidden || !focused,
                  },
                )
                for (const item of fresh) {
                  const sessionKey = item.sessionId === null || item.sessionId === undefined ? '' : String(item.sessionId)
                  const content = systemNoticeContent(t, item.kind)
                  props.systemNotifier.show({
                    title: content.title,
                    body: content.body,
                    // 按会话去重：同一会话连续截停时替换掉上一条系统通知，而不是堆一屏。
                    tag: 'dupguard-' + (item.kind === 'filler' ? 'filler' : 'notice') + (sessionKey === '' ? '' : '-' + sessionKey),
                  }, () => {
                    if (typeof props.openSession === 'function') props.openSession(item.sessionId)
                  })
                }
              }
              setItems(list)
              schedule(hasActiveDecision(list) ? fastPollMs : basePollMs)
            })
            .catch(() => {
              if (!alive) return
              setHostMissing(true)
              setItems([])
              schedule(basePollMs)
            })
            .then(() => {
              loading = false
            })
        }
        load()
        // 从别的标签页/后台切回来时立刻刷新一次，避免"回来才看到旧状态"。
        const onVisible = () => {
          if (typeof document !== 'undefined' && document.visibilityState === 'visible') load()
        }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('visibilitychange', onVisible)
        }
        return () => {
          alive = false
          if (timer !== null) clearTimeout(timer)
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('visibilitychange', onVisible)
          }
        }
      }, [])

      const decisionItems = items.filter((item) => item !== null && typeof item === 'object' &&
        item.kind === 'decision' && item.status === 'pending' && (item.phase === 'watching' || item.phase === 'paused'))
      const fillerItems = items.filter((item) => item !== null && typeof item === 'object' &&
        item.kind === 'filler' && item.status === 'pending')
      const pending = items.filter((item) => item !== null && typeof item === 'object' && item.status === 'pending' &&
        (item.kind === 'stop' || item.kind === undefined))
      // 截停/决策优先：两者存在时，填充词提醒既不渲染，也不发系统通知。
      const priorityActive = decisionItems.length > 0 || pending.length > 0
      const visibleFillerItems = priorityActive ? [] : fillerItems

      // 宿主半体未加载（最常见的"为什么没有弹窗"）：给出可见提示，而不是静默什么都不显示。
      if (pending.length === 0 && decisionItems.length === 0 && fillerItems.length === 0 && followUp === null) {
        if (hostMissing !== true || hostMissingDismissed === true) return null
        return React.createElement('div', { className: 'dg-notices', 'data-dupguard-host-missing': '1' },
          React.createElement('div', { className: 'dg-notice' },
            React.createElement('div', { className: 'dg-notice-head' },
              React.createElement('span', { className: 'dg-notice-icon', 'aria-hidden': 'true' }, '\u26a0'),
              React.createElement('span', { className: 'dg-notice-title' }, t('noticeHostMissing'))),
            React.createElement('p', { className: 'dg-notice-hint' }, t('noticeHostMissingHint')),
            React.createElement('div', { className: 'dg-notice-actions' },
              React.createElement('button', {
                className: 'dg-btn',
                type: 'button',
                onClick: () => setHostMissingDismissed(true),
              }, t('noticeHostMissingDismiss')))))
      }

      const act = (item, action) => {
        setBusy(item.id)
        setResult((prev) => ({ ...prev, [item.id]: null }))
        Promise.resolve()
          .then(() => transport.act(item.id, action))
          .then((payload) => {
            setBusy(null)
            setResult((prev) => ({
              ...prev,
              [item.id]: {
                ok: payload !== null && payload.ok === true,
                text: payload !== null && typeof payload.message === 'string' ? payload.message : '',
              },
            }))
            // 成功后本地立即移除（宿主也已把状态改为 sent/dismissed）。
            if (payload !== null && payload.ok === true) {
              setItems((prev) => prev.filter((entry) => entry.id !== item.id))
              // 仅在「允许继续」成功后追问白名单；立即截停不增加这一步。
              if (action === 'allow-repeat') {
                setFollowUp(item)
                setFollowResult(null)
              }
            }
          })
          .catch((error) => {
            setBusy(null)
            setResult((prev) => ({
              ...prev,
              [item.id]: { ok: false, text: error && error.message ? error.message : String(error) },
            }))
          })
      }

      const openItem = (item) => {
        if (item.sessionId === null || typeof props.openSession !== 'function') return
        try {
          const outcome = props.openSession(item.sessionId)
          if (outcome === null) {
            setResult((prev) => ({ ...prev, [item.id]: { ok: false, text: t('noticeOpenFailed') + '客户端未提供打开会话的能力' } }))
          }
        } catch (error) {
          setResult((prev) => ({
            ...prev,
            [item.id]: { ok: false, text: t('noticeOpenFailed') + (error && error.message ? error.message : String(error)) },
          }))
        }
      }

      /** 一行「标签：值」。 */
      const row = (label, value, key) => React.createElement('div', { className: 'dg-notice-row', key: key },
        React.createElement('span', { className: 'dg-notice-label' }, label),
        React.createElement('span', { className: 'dg-notice-value' }, value))

      /** 普通截停通知卡片：处理「发送继续指令 / 不发送 / 打开会话」。 */
      const renderStopCard = (item) => {
        const busyHere = busy === item.id
        const outcome = result[item.id]
        const unitText = item.unit === '' ? t('noticeEmptyUnit') : '"' + item.unit + '"'
        const workspaceText = item.workspaceTitle !== null && item.workspaceTitle !== undefined
          ? item.workspaceTitle + '（' + String(item.workspacePath) + '）'
          : (item.workspacePath === null || item.workspacePath === undefined ? t('noticeUnknownWorkspace') : String(item.workspacePath))
        const sessionText = item.sessionTitle === null || item.sessionTitle === undefined
          ? t('noticeUnknownSession') + ' ' + String(item.sessionId === null ? '' : item.sessionId).slice(0, 8)
          : item.sessionTitle + '（' + String(item.sessionId === null ? '' : item.sessionId).slice(0, 8) + '）'
        const detailText = fmt(t('noticeDetail'), { count: item.count === null ? '?' : item.count, span: item.span === null ? '?' : item.span }) +
          '｜' + sourceLabel(t, item.source) +
          (item.code === true ? '｜' + t('noticeCodeRegion') : '')
        return React.createElement('div', { className: 'dg-notice', key: item.id, role: 'alertdialog', 'aria-label': t('noticeTitle') },
          React.createElement('div', { className: 'dg-notice-head' },
            React.createElement('span', { className: 'dg-notice-icon', 'aria-hidden': 'true' }, '\u26a0'),
            React.createElement('span', { className: 'dg-notice-title' }, t('noticeTitle')),
            React.createElement('span', { className: 'dg-notice-time' }, formatNoticeTime(item.time))),
          React.createElement('div', { className: 'dg-notice-rows' },
            row(t('noticeWorkspace'), workspaceText, 'workspace'),
            row(t('noticeSession'), sessionText, 'session'),
            row(t('noticeUnit'), React.createElement('code', { className: 'dg-notice-unit' }, unitText), 'unit'),
            row('\u00a0', detailText, 'detail')),
          outcome === null || outcome === undefined
            ? null
            : React.createElement('p', { className: outcome.ok ? 'dg-note' : 'dg-field-error' }, outcome.text),
          React.createElement('div', { className: 'dg-notice-actions' },
            React.createElement('button', {
              className: 'dg-btn dg-btn-primary',
              type: 'button',
              disabled: busyHere,
              onClick: () => act(item, 'continue'),
            }, busyHere ? t('noticeSending') : t('noticeSend')),
            React.createElement('button', {
              className: 'dg-btn',
              type: 'button',
              disabled: busyHere,
              onClick: () => act(item, 'dismiss'),
            }, t('noticeDismiss')),
            item.sessionId === null || typeof props.openSession !== 'function'
              ? null
              : React.createElement('button', {
                className: 'dg-btn',
                type: 'button',
                disabled: busyHere,
                onClick: () => openItem(item),
              }, t('noticeOpen'))))
      }

      /** 阈值决策卡片：输出继续中，可选择立即截停或允许继续。 */
      const renderDecisionCard = (item) => {
        const busyHere = busy === item.id
        const outcome = result[item.id]
        const unitText = item.unit === '' ? t('noticeEmptyUnit') : '"' + item.unit + '"'
        const workspaceText = item.workspaceTitle !== null && item.workspaceTitle !== undefined
          ? item.workspaceTitle + '（' + String(item.workspacePath) + '）'
          : (item.workspacePath === null || item.workspacePath === undefined ? t('noticeUnknownWorkspace') : String(item.workspacePath))
        const sessionText = item.sessionTitle === null || item.sessionTitle === undefined
          ? t('noticeUnknownSession') + ' ' + String(item.sessionId === null ? '' : item.sessionId).slice(0, 8)
          : item.sessionTitle + '（' + String(item.sessionId === null ? '' : item.sessionId).slice(0, 8) + '）'
        const autoStopCount = item.autoStopCount === null || item.autoStopCount === undefined ? '?' : item.autoStopCount
        const progressCount = Number.isSafeInteger(item.progressCount)
          ? item.progressCount
          : (Number.isSafeInteger(item.count) ? item.count : 0)
        const targetCount = Number.isSafeInteger(item.autoStopCount) && item.autoStopCount > 0 ? item.autoStopCount : null
        const countPercent = targetCount === null ? 0 : Math.min(100, Math.max(0, Math.round((progressCount / targetCount) * 100)))
        const totalWindowMs = Number.isSafeInteger(item.deadline) && Number.isSafeInteger(item.time) && item.deadline > item.time
          ? item.deadline - item.time
          : null
        const deadlineReached = Number.isSafeInteger(item.deadline) && Date.now() >= item.deadline
        const remaining = Number.isSafeInteger(item.deadline)
          ? Math.max(0, Math.ceil((item.deadline - Date.now()) / 1000))
          : 0
        const timePercent = deadlineReached || totalWindowMs === null
          ? (deadlineReached ? 100 : 0)
          : Math.min(100, Math.max(0, Math.round((1 - Math.max(0, item.deadline - Date.now()) / totalWindowMs) * 100)))
        const pausedPhase = item.phase === 'paused'
        const noForcedStop = item.noForcedStop === true
        const hint = noForcedStop
          ? t(pausedPhase ? 'noticeDecisionNoAutoPaused' : 'noticeDecisionNoAuto')
          : (deadlineReached
            ? fmt(t('noticeDecisionOverdue'), { autoStopCount })
            : (pausedPhase
              ? fmt(t('noticeDecisionPaused'), { seconds: remaining, autoStopCount })
              : fmt(t('noticeDecisionWatching'), { seconds: remaining, autoStopCount })))
        const progressBars = noForcedStop || targetCount === null
          ? null
          : React.createElement('div', { className: 'dg-progress' },
            React.createElement('div', { className: 'dg-progress-head' },
              React.createElement('span', null, fmt(t('noticeDecisionCountProgress'), { count: progressCount, target: targetCount })),
              React.createElement('span', null, fmt(t('noticeDecisionTimeProgress'), { seconds: remaining }))),
            React.createElement('div', { className: 'dg-progress-track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': targetCount, 'aria-valuenow': Math.min(progressCount, targetCount), 'aria-label': t('noticeDecisionCountProgressLabel') },
              React.createElement('span', { className: 'dg-progress-fill', style: { width: String(countPercent) + '%' } })),
            React.createElement('div', { className: 'dg-progress-track dg-progress-track-time', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': timePercent, 'aria-label': t('noticeDecisionTimeProgressLabel') },
              React.createElement('span', { className: 'dg-progress-fill dg-progress-fill-time', style: { width: String(timePercent) + '%' } })))
        const detailText = fmt(t('noticeDetail'), { count: item.count === null ? '?' : item.count, span: item.span === null ? '?' : item.span }) +
          '｜' + sourceLabel(t, item.source) +
          (item.code === true ? '｜' + t('noticeCodeRegion') : '')
        return React.createElement('div', { className: 'dg-notice dg-notice-decision', key: item.id, role: 'alertdialog', 'aria-label': t('noticeDecisionTitle') },
          React.createElement('div', { className: 'dg-notice-head' },
            React.createElement('span', { className: 'dg-notice-icon', 'aria-hidden': 'true' }, '\u26a0'),
            React.createElement('span', { className: 'dg-notice-title' }, t(pausedPhase ? 'noticeDecisionTitlePaused' : 'noticeDecisionTitle')),
            React.createElement('span', { className: 'dg-notice-time' }, formatNoticeTime(item.time))),
          React.createElement('div', { className: 'dg-notice-rows' },
            row(t('noticeWorkspace'), workspaceText, 'workspace'),
            row(t('noticeSession'), sessionText, 'session'),
            row(t('noticeUnit'), React.createElement('code', { className: 'dg-notice-unit' }, unitText), 'unit'),
            row('\u00a0', detailText, 'detail')),
          React.createElement('p', { className: 'dg-field-hint' }, hint),
          progressBars,
          outcome === null || outcome === undefined
            ? null
            : React.createElement('p', { className: outcome.ok ? 'dg-note' : 'dg-field-error' }, outcome.text),
          React.createElement('div', { className: 'dg-notice-actions' },
            React.createElement('button', {
              className: 'dg-btn dg-btn-primary',
              type: 'button',
              disabled: busyHere,
              onClick: () => act(item, 'stop-now'),
            }, busyHere ? t('noticeSending') : t('noticeDecisionStopNow')),
            React.createElement('button', {
              className: 'dg-btn',
              type: 'button',
              disabled: busyHere,
              onClick: () => act(item, 'allow-repeat'),
            }, t('noticeDecisionAllow')),
            React.createElement('button', {
              className: 'dg-btn',
              type: 'button',
              disabled: busyHere,
              onClick: () => act(item, 'dismiss'),
            }, t('noticeDecisionDismiss')),
            item.sessionId === null || typeof props.openSession !== 'function'
              ? null
              : React.createElement('button', {
                className: 'dg-btn',
                type: 'button',
                disabled: busyHere,
                onClick: () => openItem(item),
              }, t('noticeOpen'))))
      }

      // 允许继续后的追问卡片：不新增宿主动作，直接通过设置通道写白名单。
      const addToWhitelist = () => {
        if (followUp === null || followBusy) return
        const controller = props.settingsController
        if (controller === undefined || controller === null || typeof controller.getSnapshot !== 'function' || typeof controller.set !== 'function') {
          setFollowResult({ ok: false, text: t('whitelistFollowUnavailable') })
          return
        }
        const unit = typeof followUp.unit === 'string' ? followUp.unit : ''
        if (unit === '') {
          setFollowResult({ ok: false, text: t('whitelistFollowTooLong') })
          return
        }
        const snapshot = controller.getSnapshot()
        const value = snapshot !== null && snapshot !== undefined && snapshot.status === 'ready' ? snapshot.value : null
        if (value === null || value === undefined || typeof value !== 'object') {
          setFollowResult({ ok: false, text: t('whitelistFollowUnavailable') })
          return
        }
        const chars = Array.isArray(value.ignoredChars) ? [...value.ignoredChars] : []
        const subs = Array.isArray(value.ignoredSubstrings) ? [...value.ignoredSubstrings] : []
        if (chars.indexOf(unit) !== -1 || subs.indexOf(unit) !== -1) {
          setFollowResult({ ok: true, text: t('whitelistFollowAlready') })
          return
        }
        const isChar = isCharWhitelistEntry(unit)
        const field = isChar ? 'ignoredChars' : 'ignoredSubstrings'
        const next = isChar ? chars : subs
        if (followUp.unitTruncated === true || (!isChar && [...unit].length > MAX_SUBSTRING_LENGTH)) {
          setFollowResult({ ok: false, text: t('whitelistFollowTooLong') })
          return
        }
        if (!isChar && next.length >= MAX_SUBSTRINGS) {
          setFollowResult({ ok: false, text: t('whitelistFollowTooMany') })
          return
        }
        next.push(unit)
        setFollowBusy(true)
        setFollowResult(null)
        Promise.resolve()
          .then(() => controller.set(field, next))
          .then((accepted) => {
            setFollowBusy(false)
            if (accepted === false) throw new Error('settings-write-rejected')
            setFollowResult({ ok: true, text: t('whitelistFollowDone') })
          })
          .catch((error) => {
            setFollowBusy(false)
            setFollowResult({
              ok: false,
              text: t('whitelistFollowFailed') + (error !== null && error !== undefined && error.message ? String(error.message) : String(error)),
            })
          })
      }

      const renderWhitelistCard = () => {
        if (followUp === null) return null
        const unitText = followUp.unit === '' ? t('noticeEmptyUnit') : '"' + followUp.unit + '"'
        const tooLong = followUp.unitTruncated === true || (followUp.unit !== '' && !isCharWhitelistEntry(followUp.unit) && [...followUp.unit].length > MAX_SUBSTRING_LENGTH)
        return React.createElement('div', { className: 'dg-notice dg-notice-whitelist', role: 'alertdialog', 'aria-label': t('whitelistFollowTitle') },
          React.createElement('div', { className: 'dg-notice-head' },
            React.createElement('span', { className: 'dg-notice-icon', 'aria-hidden': 'true' }, '\u2726'),
            React.createElement('span', { className: 'dg-notice-title' }, t('whitelistFollowTitle'))),
          React.createElement('p', { className: 'dg-notice-hint' }, fmt(t('whitelistFollowBody'), { unit: unitText })),
          followResult === null || followResult === undefined
            ? null
            : React.createElement('p', { className: followResult.ok ? 'dg-note' : 'dg-field-error' }, followResult.text),
          React.createElement('div', { className: 'dg-notice-actions' },
            React.createElement('button', {
              className: 'dg-btn dg-btn-primary',
              type: 'button',
              disabled: followBusy || tooLong || (followResult !== null && followResult.ok === true),
              onClick: addToWhitelist,
            }, followBusy ? t('noticeSending') : t('whitelistFollowAdd')),
            React.createElement('button', {
              className: 'dg-btn',
              type: 'button',
              disabled: followBusy,
              onClick: () => setFollowUp(null),
            }, t('whitelistFollowSkip'))))
      }

      /** 思维链填充词提醒卡：只提示，不截停。 */
      const renderFillerCard = (item) => {
        const busyHere = busy === item.id
        const outcome = result[item.id]
        const hits = Array.isArray(item.fillerHits) && item.fillerHits.length > 0
          ? item.fillerHits
          : [{ pattern: item.unit === undefined ? '' : item.unit, count: item.count }]
        const hitsText = hits.map((hit) => String(hit.pattern) + ' ×' + String(hit.count)).join('、')
        const observed = Number.isSafeInteger(item.observedChars)
          ? item.observedChars
          : (Number.isSafeInteger(item.span) ? item.span : '?')
        const workspaceText = item.workspaceTitle !== null && item.workspaceTitle !== undefined
          ? item.workspaceTitle + '（' + String(item.workspacePath) + '）'
          : (item.workspacePath === null || item.workspacePath === undefined ? t('noticeUnknownWorkspace') : String(item.workspacePath))
        const sessionText = item.sessionTitle === null || item.sessionTitle === undefined
          ? t('noticeUnknownSession') + ' ' + String(item.sessionId === null ? '' : item.sessionId).slice(0, 8)
          : item.sessionTitle + '（' + String(item.sessionId === null ? '' : item.sessionId).slice(0, 8) + '）'
        return React.createElement('div', { className: 'dg-notice dg-notice-filler', key: item.id, role: 'alert', 'aria-label': t('noticeFillerTitle') },
          React.createElement('div', { className: 'dg-notice-head' },
            React.createElement('span', { className: 'dg-notice-icon', 'aria-hidden': 'true' }, '\u{1F4AD}'),
            React.createElement('span', { className: 'dg-notice-title' }, t('noticeFillerTitle')),
            React.createElement('span', { className: 'dg-notice-time' }, formatNoticeTime(item.time))),
          React.createElement('div', { className: 'dg-notice-rows' },
            row(t('noticeWorkspace'), workspaceText, 'workspace'),
            row(t('noticeSession'), sessionText, 'session'),
            row('\u00a0', fmt(t('noticeFillerDetail'), { observed, hits: hitsText }), 'detail')),
          React.createElement('p', { className: 'dg-field-hint' }, t('noticeFillerHint')),
          outcome === null || outcome === undefined
            ? null
            : React.createElement('p', { className: outcome.ok ? 'dg-note' : 'dg-field-error' }, outcome.text),
          React.createElement('div', { className: 'dg-notice-actions' },
            React.createElement('button', {
              className: 'dg-btn dg-btn-primary',
              type: 'button',
              disabled: busyHere,
              onClick: () => act(item, 'dismiss'),
            }, busyHere ? t('noticeSending') : t('noticeFillerDismiss')),
            item.sessionId === null || typeof props.openSession !== 'function'
              ? null
              : React.createElement('button', {
                className: 'dg-btn',
                type: 'button',
                disabled: busyHere,
                onClick: () => openItem(item),
              }, t('noticeOpen'))))
      }

      const cards = decisionItems.map(renderDecisionCard)
        .concat(pending.map(renderStopCard))
        .concat(visibleFillerItems.map(renderFillerCard))
      const whitelistCard = renderWhitelistCard()
      return React.createElement('div', {
        className: 'dg-notices',
        'data-dupguard-notices': String(cards.length + (whitelistCard === null ? 0 : 1)),
        'data-dupguard-decisions': String(decisionItems.length),
        'data-dupguard-fillers': String(visibleFillerItems.length),
      }, cards, whitelistCard)

    }

    exports.apply = apply
    exports.inject = inject
    // 测试钩子：系统通知的纯逻辑与文案（不在 README 中作为公开接口承诺）。
    exports.__systemNotify = {
      createSystemNotifyGate,
      selectSystemNotifyStops,
      selectSystemNotifyEvents,
      systemNoticeContent,
      systemTestNoticeContent,
      permissionOf: systemNotifyPermission,
      notifier: systemNotifier,
      clientLoadedAt: CLIENT_LOADED_AT,
    }
    // 测试钩子：派生逻辑的纯函数（与宿主 __derive 做跨实现等价比较，见 tests/client.test.js）。
    exports.__derive = {
      parseTableEntries,
      deriveMaxUnitFromRaw,
      deriveWindowFromForm,
    }
    return module.exports
  },
})
