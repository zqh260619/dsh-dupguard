'use strict'

/** 同一会话两次填充词提醒之间的默认冷却时间。 */
const DEFAULT_FILLER_COOLDOWN_MS = 60 * 1000
const MAX_COOLDOWN_SESSIONS = 512

/**
 * 每个会话的填充词提醒冷却器。
 *
 * 只影响“提醒/日志”，不参与密度采样或检测；同一会话在冷却窗口内只允许
 * 第一次填充词提醒通过。时间函数可注入，便于测试，不依赖真实等待。
 */
function createFillerCooldown(options) {
  const opts = options === undefined || options === null ? {} : options
  const cooldownMs = Number.isFinite(opts.cooldownMs) && opts.cooldownMs >= 0
    ? opts.cooldownMs
    : DEFAULT_FILLER_COOLDOWN_MS
  const now = typeof opts.now === 'function' ? opts.now : Date.now
  const last = new Map()

  return {
    cooldownMs,
    /** 返回 true 表示本次提醒放行；无 sessionId 时不限流。 */
    allow(sessionId) {
      if (sessionId === null || sessionId === undefined || String(sessionId) === '') return true
      if (cooldownMs === 0) return true
      const id = String(sessionId)
      const at = now()
      const previous = last.get(id)
      if (previous !== undefined && at - previous < cooldownMs) return false
      // 重新插入以维持 Map 的最近使用顺序，便于有界淘汰。
      last.delete(id)
      last.set(id, at)
      if (last.size > MAX_COOLDOWN_SESSIONS) {
        const oldest = last.keys().next()
        if (!oldest.done) last.delete(oldest.value)
      }
      return true
    },
    clear() {
      last.clear()
    },
  }
}

module.exports = {
  createFillerCooldown,
  DEFAULT_FILLER_COOLDOWN_MS,
  MAX_COOLDOWN_SESSIONS,
}
