'use strict'

/**
 * 会话填充词密度磁盘缓存测试。
 *
 * 覆盖：文件路径、原子写入/读回、session-state 重启回填、关闭时不写盘、坏文件降级。
 * 全部使用临时目录，不触碰真实 profile。
 */

const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {
  createSessionDensityStore,
  resolveSessionDensityFile,
} = require('../lib/session-density.js')
const { createSessionState } = require('../lib/session-state.js')
const { createReport } = require('./helpers/report.cjs')

const report = createReport()
const { test } = report

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'dupguard-density-'))
}

function sample(overrides) {
  return {
    rate: 40.6,
    hitsCount: 487,
    observedChars: 12000,
    windowChars: 12000,
    thresholdPerK: 15,
    time: 1700000000000,
    patterns: [{ pattern: 'hmm', count: 487, rate: 40.5833333333 }],
    ...overrides,
  }
}

async function main() {
  console.log('dupguard 会话密度缓存测试')

  await test('路径解析与会话日志同目录，关闭日志时不启用', () => {
    const home = tmpDir()
    const env = { DSH_HOME: home }
    assert.strictEqual(
      resolveSessionDensityFile(env),
      path.join(home, 'dupgard', 'session-density.json'),
      'DSH_HOME 下应使用 dupgard/session-density.json',
    )
    assert.strictEqual(resolveSessionDensityFile({ DSH_DUPGUARD_STOP_LOG: 'off' }), null, '日志关闭时密度缓存也关闭')
    fs.rmSync(home, { recursive: true, force: true })
  })

  await test('写入/读回最新样本，并由 session-state 在重启后回填', () => {
    const dir = tmpDir()
    const file = path.join(dir, 'session-density.json')
    const first = createSessionDensityStore({ filePath: file })
    assert.strictEqual(first.enabled(), true)
    first.schedule('sess-density', sample())
    assert.strictEqual(first.flush(), true)
    assert.ok(fs.existsSync(file), '应写出缓存文件')
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    assert.strictEqual(raw.version, 1)
    assert.strictEqual(raw.sessions['sess-density'].patterns[0].pattern, 'hmm')

    // 模拟宿主重启：新 store 从磁盘加载，新 session-state 回填。
    const second = createSessionDensityStore({ filePath: file })
    const state = createSessionState({ densityStore: second })
    const status = state.status('sess-density', {
      threshold: 10,
      thresholdMode: 'table',
      detectionWindow: 12000,
      maxUnitLength: 1000,
      monitorReasoningFillers: true,
      reasoningFillerThresholdPerK: 15,
    })
    assert.strictEqual(status.fillerSample.rate, 40.6)
    assert.strictEqual(status.fillerSample.thresholdPerK, 15)
    assert.deepStrictEqual(status.fillerSample.patterns, [
      { pattern: 'hmm', count: 487, rate: 40.5833333333 },
    ])
    status.fillerSample.patterns[0].count = 0
    assert.strictEqual(state.status('sess-density').fillerSample.patterns[0].count, 487, '状态应返回副本')
    fs.rmSync(dir, { recursive: true, force: true })
  })

  await test('关闭时不写盘；坏文件不影响启动', () => {
    const dir = tmpDir()
    const file = path.join(dir, 'session-density.json')
    const disabled = createSessionDensityStore({ filePath: file, enabled: false })
    disabled.schedule('sess-disabled', sample())
    disabled.flush()
    assert.strictEqual(fs.existsSync(file), false, '关闭时不应创建文件')

    fs.writeFileSync(file, '{bad json', 'utf8')
    const broken = createSessionDensityStore({ filePath: file })
    assert.strictEqual(broken.load().size, 0, '坏文件应降级为空缓存')
    fs.rmSync(dir, { recursive: true, force: true })
  })

  console.log('')
  console.log('全部通过：' + String(report.passed) + ' 项（会话密度缓存）')
  report.summary()
}

main().catch((error) => {
  console.error('测试失败：' + (error && error.stack ? error.stack : String(error)))
  process.exitCode = 1
})
