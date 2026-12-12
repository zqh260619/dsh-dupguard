'use strict'

const assert = require('node:assert')
const { createFillerCooldown, DEFAULT_FILLER_COOLDOWN_MS } = require('../lib/filler-cooldown.js')
const { createReport } = require('./helpers/report.cjs')

const report = createReport()
const { test } = report

async function main() {
  console.log('dupguard 填充词提醒冷却测试')

  await test('同会话 60 秒内只放行一次，跨会话互不影响', () => {
    let now = 0
    const cooldown = createFillerCooldown({ now: () => now })
    assert.strictEqual(cooldown.cooldownMs, DEFAULT_FILLER_COOLDOWN_MS)
    assert.strictEqual(cooldown.allow('sess-a'), true)
    now = 1000
    assert.strictEqual(cooldown.allow('sess-a'), false, '1 秒后应被冷却')
    assert.strictEqual(cooldown.allow('sess-b'), true, '其他会话不受影响')
    now = 59_999
    assert.strictEqual(cooldown.allow('sess-a'), false, '不足 60 秒仍应被冷却')
    now = 60_000
    assert.strictEqual(cooldown.allow('sess-a'), true, '达到 60 秒后应重新放行')
    cooldown.clear()
    assert.strictEqual(cooldown.allow('sess-a'), true, 'clear 后应清除冷却')
  })

  await test('零冷却与空 sessionId 不限制', () => {
    const noWait = createFillerCooldown({ cooldownMs: 0 })
    assert.strictEqual(noWait.allow('sess-a'), true)
    assert.strictEqual(noWait.allow('sess-a'), true)
    const normal = createFillerCooldown()
    assert.strictEqual(normal.allow(null), true)
    assert.strictEqual(normal.allow(undefined), true)
  })

  console.log('')
  console.log('全部通过：' + String(report.passed) + ' 项（填充词冷却）')
  report.summary()
}

main().catch((error) => {
  console.error('测试失败：' + (error && error.stack ? error.stack : String(error)))
  process.exitCode = 1
})
