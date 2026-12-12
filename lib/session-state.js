'use strict'

/**
 * 会话级临时状态（不落盘）。
 *
 * 只保存“本会话临时关闭重复守卫”和最近一次事件摘要；DSH/插件重启后全部丢失，
 * 与设置页里的全局持久化设置相互独立。
 *
 * 事件摘要刻意只保留 kind / time / decision / count，不保留重复文本、会话标题
 * 或工作区路径，避免会话状态接口扩大隐私面。
 */

const MAX_SESSIONS = 512
const MAX_SESSION_ID_LENGTH = 256
const MAX_FILLER_PATTERNS = 32
const MAX_FILLER_PATTERN_LENGTH = 64

/** 校验并规范化外部传入的 sessionId；非法值返回 null。 */
function normalizeSessionId(value) {
  if (typeof value !== 'string') return null
  if (value.length === 0 || value.length > MAX_SESSION_ID_LENGTH) return null
  // 控制字符不应出现在正常 Session id 中；拒绝可避免日志/响应头注入类问题。
  if (/[\u0000-\u001f\u007f]/.test(value)) return null
  return value
}

function publicRuntime(runtime) {
  if (runtime === null || typeof runtime !== 'object') return null
  return {
    threshold: Number.isSafeInteger(runtime.threshold) ? runtime.threshold : null,
    thresholdMode: typeof runtime.thresholdMode === 'string' ? runtime.thresholdMode : null,
    detectionWindow: Number.isSafeInteger(runtime.detectionWindow) ? runtime.detectionWindow : null,
    maxUnitLength: Number.isSafeInteger(runtime.maxUnitLength) ? runtime.maxUnitLength : null,
    monitorReasoningFillers: runtime.monitorReasoningFillers === true,
    reasoningFillerThresholdPerK: Number.isFinite(runtime.reasoningFillerThresholdPerK)
      ? runtime.reasoningFillerThresholdPerK
      : null,
  }
}

/** 分项样本只保留有限的 pattern/次数/密度；pattern 只驻留内存，不落盘。 */
function publicPatterns(hits) {
  if (!Array.isArray(hits)) return []
  const seen = new Set()
  const patterns = []
  for (const hit of hits) {
    if (hit === null || typeof hit !== 'object') continue
    if (typeof hit.pattern !== 'string') continue
    const pattern = hit.pattern.replace(/[\u0000-\u001f\u007f]/g, '').trim()
    if (pattern === '' || pattern.length > MAX_FILLER_PATTERN_LENGTH || seen.has(pattern)) continue
    if (!Number.isSafeInteger(hit.count) || hit.count <= 0) continue
    if (!Number.isFinite(hit.rate) || hit.rate < 0) continue
    seen.add(pattern)
    patterns.push({ pattern, count: hit.count, rate: hit.rate })
    if (patterns.length >= MAX_FILLER_PATTERNS) break
  }
  return patterns
}

function createSessionState(options) {
  const opts = options === undefined || options === null ? {} : options
  const densityStore = opts.densityStore !== undefined && opts.densityStore !== null ? opts.densityStore : null
  /** @type {Map<string, {disabled:boolean, lastEvent:object|null, lastStop:object|null, lastFiller:object|null, fillerSample:object|null}>} */
  const entries = new Map()

  if (densityStore !== null && typeof densityStore.load === 'function') {
    let loaded = null
    try {
      loaded = densityStore.load()
    } catch (_loadError) {
      loaded = null
    }
    if (loaded instanceof Map) {
      for (const [rawId, rawSample] of loaded) {
        const id = normalizeSessionId(rawId)
        if (id === null || rawSample === null || typeof rawSample !== 'object') continue
        entries.set(id, { disabled: false, lastEvent: null, lastStop: null, lastFiller: null, fillerSample: rawSample })
        if (entries.size >= MAX_SESSIONS) break
      }
    }
  }

  const ensure = (sessionId) => {
    let entry = entries.get(sessionId)
    if (entry === undefined) {
      // 有界缓存：超过上限时淘汰最早插入的会话，防止长进程无限增长。
      if (entries.size >= MAX_SESSIONS) {
        const oldest = entries.keys().next()
        if (!oldest.done) entries.delete(oldest.value)
      }
      entry = { disabled: false, lastEvent: null, lastStop: null, lastFiller: null, fillerSample: null }
      entries.set(sessionId, entry)
    }
    return entry
  }

  return {
    isDisabled(sessionId) {
      const id = normalizeSessionId(sessionId)
      if (id === null) return false
      const entry = entries.get(id)
      return entry !== undefined && entry.disabled === true
    },

    /** 记录最近一次截停/填充词提醒；只保存非敏感摘要。 */
    note(sessionId, event) {
      const id = normalizeSessionId(sessionId)
      if (id === null || event === null || typeof event !== 'object') return
      if (event.kind !== 'stop' && event.kind !== 'filler' && event.kind !== 'allow') return
      const entry = ensure(id)
        const entryEvent = {
          kind: event.kind,
          time: Number.isFinite(event.time) ? event.time : Date.now(),
          decision: typeof event.decision === 'string' ? event.decision : null,
          count: Number.isSafeInteger(event.count) ? event.count : null,
        }
        entry.lastEvent = entryEvent
        if (entryEvent.kind === 'stop') entry.lastStop = entryEvent
        if (entryEvent.kind === 'filler') entry.lastFiller = entryEvent
    },

    /** 记录最近一次填充词采样；分项 pattern 只驻留内存，不落盘。 */
    noteFillerSample(sessionId, sample) {
      const id = normalizeSessionId(sessionId)
      if (id === null || sample === null || typeof sample !== 'object') return
      const rate = Number.isFinite(sample.rate) ? sample.rate : null
      const observedChars = Number.isSafeInteger(sample.observedChars) ? sample.observedChars : null
      const windowChars = Number.isSafeInteger(sample.windowChars) ? sample.windowChars : null
      const thresholdPerK = Number.isFinite(sample.thresholdPerK) ? sample.thresholdPerK : null
      if (rate === null || observedChars === null || observedChars <= 0) return
      const patterns = publicPatterns(sample.hits)
      ensure(id).fillerSample = {
        rate,
        hitsCount: patterns.reduce((sum, hit) => sum + hit.count, 0),
        observedChars,
        windowChars,
        thresholdPerK,
        patterns,
        time: Date.now(),
      }
      if (densityStore !== null && typeof densityStore.schedule === 'function') {
        try {
          densityStore.schedule(id, ensure(id).fillerSample)
        } catch (_scheduleError) {}
      }
    },

    /** 读取当前会话状态；runtime 为当前生效参数快照。 */
    status(sessionId, runtime) {
      const id = normalizeSessionId(sessionId)
      if (id === null) return { sessionId: null, disabled: false, lastEvent: null, fillerSample: null, runtime: publicRuntime(runtime) }
      const entry = entries.get(id)
      return {
        sessionId: id,
        disabled: entry !== undefined && entry.disabled === true,
        lastEvent: entry === undefined || entry.lastEvent === null ? null : { ...entry.lastEvent },
        lastStop: entry === undefined || entry.lastStop === null ? null : { ...entry.lastStop },
        lastFiller: entry === undefined || entry.lastFiller === null ? null : { ...entry.lastFiller },
        fillerSample: entry === undefined || entry.fillerSample === null
          ? null
          : {
              ...entry.fillerSample,
              patterns: Array.isArray(entry.fillerSample.patterns)
                ? entry.fillerSample.patterns.map((hit) => ({ ...hit }))
                : [],
            },
        runtime: publicRuntime(runtime),
      }
    },

    /** 设置/恢复本会话临时关闭；返回最新状态。 */
    setDisabled(sessionId, disabled, runtime) {
      const id = normalizeSessionId(sessionId)
      if (id === null) throw new Error('invalid-session-id')
      const entry = ensure(id)
      entry.disabled = disabled === true
      return this.status(id, runtime)
    },

    /** 测试/宿主重载用：清空所有内存状态。 */
    clear() {
      entries.clear()
    },

    /** 宿主 dispose 时把排队的最新样本写盘。 */
    flush() {
      if (densityStore === null || typeof densityStore.flush !== 'function') return
      try {
        densityStore.flush()
      } catch (_flushError) {}
    },
  }
}

module.exports = {
  createSessionState,
  normalizeSessionId,
  MAX_SESSIONS,
  MAX_SESSION_ID_LENGTH,
}
