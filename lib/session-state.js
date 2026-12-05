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
  }
}

function createSessionState() {
  /** @type {Map<string, {disabled:boolean, lastEvent:object|null, fillerSample:object|null}>} */
  const entries = new Map()

  const ensure = (sessionId) => {
    let entry = entries.get(sessionId)
    if (entry === undefined) {
      // 有界缓存：超过上限时淘汰最早插入的会话，防止长进程无限增长。
      if (entries.size >= MAX_SESSIONS) {
        const oldest = entries.keys().next()
        if (!oldest.done) entries.delete(oldest.value)
      }
      entry = { disabled: false, lastEvent: null, fillerSample: null }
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
      entry.lastEvent = {
        kind: event.kind,
        time: Number.isFinite(event.time) ? event.time : Date.now(),
        decision: typeof event.decision === 'string' ? event.decision : null,
        count: Number.isSafeInteger(event.count) ? event.count : null,
      }
    },

    /** 记录最近一次填充词采样（只保留密度与数量，不保存 pattern）。 */
    noteFillerSample(sessionId, sample) {
      const id = normalizeSessionId(sessionId)
      if (id === null || sample === null || typeof sample !== 'object') return
      const rate = Number.isFinite(sample.rate) ? sample.rate : null
      const observedChars = Number.isSafeInteger(sample.observedChars) ? sample.observedChars : null
      const windowChars = Number.isSafeInteger(sample.windowChars) ? sample.windowChars : null
      const thresholdPerK = Number.isFinite(sample.thresholdPerK) ? sample.thresholdPerK : null
      if (rate === null || observedChars === null || observedChars <= 0) return
      const hits = Array.isArray(sample.hits)
        ? sample.hits.filter((hit) => hit !== null && typeof hit === 'object' && Number.isSafeInteger(hit.count) && hit.count > 0)
        : []
      ensure(id).fillerSample = {
        rate,
        hitsCount: hits.reduce((sum, hit) => sum + hit.count, 0),
        observedChars,
        windowChars,
        thresholdPerK,
        time: Date.now(),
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
        fillerSample: entry === undefined || entry.fillerSample === null ? null : { ...entry.fillerSample },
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
  }
}

module.exports = {
  createSessionState,
  normalizeSessionId,
  MAX_SESSIONS,
  MAX_SESSION_ID_LENGTH,
}
