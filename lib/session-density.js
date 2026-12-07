'use strict'

/**
 * 会话填充词密度缓存（每个会话只保留最新一份样本）。
 *
 * 文件位于 stop-log 同目录的 session-density.json；stop-log 关闭时同样禁用。
 * 只保存 sessionId、密度计数和配置的填充词，不保存会话标题、工作区或回答文本。
 * 写入采用 750ms 防抖 + 临时文件替换，宿主 dispose 时再 flush 一次。
 */

const fs = require('fs')
const path = require('path')
const { resolveFillerLogFile } = require('./stop-log')

const FILE_VERSION = 1
const MAX_SESSIONS = 512
const MAX_SESSION_ID_LENGTH = 256
const MAX_PATTERNS = 32
const MAX_PATTERN_LENGTH = 64
const WRITE_DELAY_MS = 750

function resolveSessionDensityFile(env) {
  const fillerFile = resolveFillerLogFile(env)
  if (fillerFile === null) return null
  return path.join(path.dirname(fillerFile), 'session-density.json')
}

function normalizeSessionId(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_SESSION_ID_LENGTH) return null
  if (/[\u0000-\u001f\u007f]/.test(value)) return null
  return value
}

function normalizePatterns(value) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const patterns = []
  for (const hit of value) {
    if (hit === null || typeof hit !== 'object') continue
    if (typeof hit.pattern !== 'string') continue
    const pattern = hit.pattern.replace(/[\u0000-\u001f\u007f]/g, '').trim()
    if (pattern === '' || pattern.length > MAX_PATTERN_LENGTH || seen.has(pattern)) continue
    if (!Number.isSafeInteger(hit.count) || hit.count <= 0) continue
    if (!Number.isFinite(hit.rate) || hit.rate < 0) continue
    seen.add(pattern)
    patterns.push({ pattern, count: hit.count, rate: hit.rate })
    if (patterns.length >= MAX_PATTERNS) break
  }
  return patterns
}

function normalizeSample(value) {
  if (value === null || typeof value !== 'object') return null
  const rate = Number.isFinite(value.rate) ? value.rate : null
  const observedChars = Number.isSafeInteger(value.observedChars) ? value.observedChars : null
  const windowChars = Number.isSafeInteger(value.windowChars) ? value.windowChars : null
  const thresholdPerK = Number.isFinite(value.thresholdPerK) ? value.thresholdPerK : null
  if (rate === null || observedChars === null || observedChars <= 0) return null
  const patterns = normalizePatterns(value.patterns)
  return {
    rate,
    hitsCount: Number.isSafeInteger(value.hitsCount) ? value.hitsCount : patterns.reduce((sum, hit) => sum + hit.count, 0),
    observedChars,
    windowChars,
    thresholdPerK,
    patterns,
    time: Number.isFinite(value.time) ? value.time : Date.now(),
  }
}

function pruneSessions(sessions) {
  if (sessions.size <= MAX_SESSIONS) return sessions
  const kept = [...sessions.entries()]
    .sort((a, b) => b[1].time - a[1].time)
    .slice(0, MAX_SESSIONS)
  sessions.clear()
  for (const [id, sample] of kept) sessions.set(id, sample)
  return sessions
}

function readSessions(filePath) {
  if (filePath === null) return new Map()
  let text
  try {
    text = fs.readFileSync(filePath, 'utf8')
  } catch (_readError) {
    return new Map()
  }
  let payload
  try {
    payload = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch (_parseError) {
    return new Map()
  }
  if (payload === null || typeof payload !== 'object' || payload.sessions === null ||
    typeof payload.sessions !== 'object' || Array.isArray(payload.sessions)) {
    return new Map()
  }
  const sessions = new Map()
  for (const [rawId, rawSample] of Object.entries(payload.sessions)) {
    const id = normalizeSessionId(rawId)
    if (id === null) continue
    const sample = normalizeSample(rawSample)
    if (sample === null) continue
    sessions.set(id, sample)
    if (sessions.size >= MAX_SESSIONS) break
  }
  return pruneSessions(sessions)
}

function serializeSessions(sessions) {
  const object = {}
  for (const [id, sample] of pruneSessions(sessions)) {
    object[id] = sample
  }
  return JSON.stringify({
    version: FILE_VERSION,
    updatedAt: new Date().toISOString(),
    sessions: object,
  })
}

function createSessionDensityStore(options) {
  const opts = options === undefined || options === null ? {} : options
  const env = opts.env === undefined ? process.env : opts.env
  const filePath = opts.filePath === undefined ? resolveSessionDensityFile(env) : opts.filePath
  const enabled = opts.enabled === undefined ? true : opts.enabled
  const sessions = readSessions(filePath)
  let timer = null
  let dirty = false
  let lastWriteError = null

  const isEnabled = () => {
    if (filePath === null) return false
    try {
      return typeof enabled === 'function' ? enabled() === true : enabled !== false
    } catch (_enabledError) {
      return false
    }
  }

  const writeNow = () => {
    if (filePath === null || !dirty) return false
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true })
      const tempFile = filePath + '.tmp'
      fs.writeFileSync(tempFile, serializeSessions(sessions), { encoding: 'utf8', mode: 0o600 })
      try {
        fs.renameSync(tempFile, filePath)
      } catch (_renameError) {
        fs.copyFileSync(tempFile, filePath)
        fs.unlinkSync(tempFile)
      }
      dirty = false
      lastWriteError = null
      return true
    } catch (error) {
      lastWriteError = error && error.message ? error.message : String(error)
      return false
    }
  }

  const flush = () => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    return writeNow()
  }

  const scheduleFlush = () => {
    if (timer !== null) return
    timer = setTimeout(() => {
      timer = null
      writeNow()
    }, WRITE_DELAY_MS)
    if (typeof timer.unref === 'function') timer.unref()
  }

  return {
    filePath,
    enabled: isEnabled,
    /** 读取最新的全部会话样本（副本）。 */
    load() {
      const copy = new Map()
      for (const [id, sample] of sessions) {
        copy.set(id, {
          ...sample,
          patterns: sample.patterns.map((hit) => ({ ...hit })),
        })
      }
      return copy
    },
    /** 更新某会话最新样本并排队写盘；关闭时只保留内存。 */
    schedule(sessionId, sample) {
      const id = normalizeSessionId(sessionId)
      const normalized = normalizeSample(sample)
      if (id === null || normalized === null) return false
      sessions.set(id, normalized)
      pruneSessions(sessions)
      if (!isEnabled()) return false
      dirty = true
      scheduleFlush()
      return true
    },
    flush,
    close() {
      flush()
    },
    lastError() {
      return lastWriteError
    },
  }
}

module.exports = {
  createSessionDensityStore,
  resolveSessionDensityFile,
  normalizeSample,
  MAX_SESSIONS,
  WRITE_DELAY_MS,
}
