import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { cpus, platform, arch } from 'node:os'
import { solve } from '../engine.mjs'
import { examples } from '../examples.mjs'

import { bay } from './load.mjs'
const results = {
  platform: platform(),
  arch: arch(),
  cpu: cpus()[0].model,
  node: process.version,
  runs: [],
}
function time(input, stride, simple, mayStop = false) {
  const stats = { n: input.orders[0].length, stride, simple }
  const start = performance.now()
  const cpu = process.cpuUsage()
  let value
  try {
    value = solve(input, { simple, stats })
    stats.worst = value.windows.map((w) => w.worst)
    stats.total = value.windows.map((w) => w.total)
    stats.oracle = value.oracle
  } catch (error) {
    if (!mayStop || error.message !== 'budget') throw error
    stats.stop = 'budget'
  }
  stats.wallMs = +(performance.now() - start).toFixed(3)
  const { user, system } = process.cpuUsage(cpu)
  stats.cpuMs = (user + system) / 1000
  stats.processPeakKiB = process.resourceUsage().maxRSS
  results.runs.push(stats)
  assert(stats.wallMs < 10000 && stats.cpuMs < 10000 && stats.processPeakKiB < 384 * 1024)
  return value
}
const demo = time(examples.demo, null, false)
assert.equal(demo.zeroAt, 6)
for (const stride of [1, 5, 7, 11, 13, 17]) {
  const input = bay(18, stride)
  const matched = time(input, stride, false)
  const basic = time(input, stride, true, true)
  if (basic) assert.deepEqual(matched, basic)
}
const hard = bay(24, 1)
assert.equal(time(hard, 1, false, true), undefined)
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(hard) + '\n')
writeFileSync(process.argv[2], JSON.stringify(results, null, 2) + '\n')
console.table(
  results.runs.map(({ n, stride, simple, visits, wallMs, cpuMs, processPeakKiB, stop }) => ({
    n,
    stride,
    simple,
    visits,
    wallMs,
    cpuMs,
    processPeakKiB,
    stop,
  })),
)
