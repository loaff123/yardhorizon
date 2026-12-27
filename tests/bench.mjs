// Usage (Node 22.12+)
//   node tests/bench.mjs > comparison.json
//   node tests/bench.mjs preview/bench.json > preview/comparison.json
// Replay an individual seed from the project root
//   node -e 'import("./tests/bench.mjs").then(b => console.log(JSON.stringify(b.generate(1))))'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { solve } from '../engine.mjs'

const names = ['exact', 'shortest', 'priority']
const count = 120

// xorshift32 with distinct, nonzero initial states. Balanced marginal counts
// for each bay size and number of orders. No solver-dependent exclusions.
function sample(seed) {
  let state = Math.imul(seed, 2654435769) >>> 0
  const pick = (n) => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return Math.floor(((state >>> 0) * n) / 2 ** 32)
  }
  const shuffle = (items) => {
    const out = items.slice()
    for (let i = out.length - 1; i > 0; i--) {
      const j = pick(i + 1)
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }
  const index = seed - 1
  const n = 9 + (index % 4)
  const m = 3 + (((index >>> 2) + 2 * (index % 4)) % 4)
  const height = n <= 10 ? 3 : 4
  const boxes = Array.from({ length: n }, (_, i) => i + 1)
  const stacks = [[], [], [], []]
  for (const id of shuffle(boxes)) {
    const free = stacks.filter((s) => s.length < height)
    free[pick(free.length)].push(id)
  }

  // Two sibling groups diverge immediately after p observed requests.
  // Within each group, leaves diverge after q. At least three labels remain
  // there, enough to assign a distinct next request to every sibling.
  const p = seed % 5 === 0 ? 0 : 1 + pick(n - 4)
  const q = p + 1 + pick(n - 3 - p)
  const root = shuffle(boxes)
  const orders = []
  for (let g = 0; g < 2; g++) {
    const rest = shuffle(root.slice(p).filter((x) => x !== root[p + g]))
    const stem = [...root.slice(0, p), root[p + g], ...rest.slice(0, q - p - 1)]
    const tail = rest.slice(q - p - 1)
    for (const id of tail.slice(0, Math.floor((m + g) / 2))) {
      orders.push([...stem, id, ...shuffle(tail.filter((x) => x !== id))])
    }
  }
  return { input: { stacks, height, orders }, n, m, p, q }
}

export function generate(seed) {
  return sample(seed).input
}

// Destination with the fewest compatible orders requiring another move
// of this blocker. Break ties by the smallest sum of absolute pickup-rank
// gaps to the earliest box below (empty = n + 1), then lowest stack index.
function destination(method, stacks, height, source, blocker, compatible) {
  let best = -1,
    bestRisk = Infinity,
    bestGap = Infinity
  for (let j = 0; j < stacks.length; j++) {
    const stack = stacks[j]
    if (j === source || stack.length === height) continue
    let risk = 0,
      gap = 0
    if (method === 'shortest') {
      gap = stack.length
    } else {
      for (const { rank } of compatible) {
        let earliest = rank.length
        for (const id of stack) earliest = Math.min(earliest, rank[id])
        risk += rank[blocker] > earliest ? 1 : 0
        gap += Math.abs(rank[blocker] - earliest)
      }
    }
    if (risk < bestRisk || (risk === bestRisk && gap < bestGap)) {
      best = j
      bestRisk = risk
      bestGap = gap
    }
  }
  assert(best >= 0)
  return best
}

function baseline({ stacks: start, height, orders }, method) {
  const scenarios = orders.map((order) => {
    const rank = Array(order.length + 1)
    order.forEach((id, i) => {
      rank[id] = i + 1
    })
    return { order, rank }
  })
  return orders[0].map((_, i) => {
    const k = i + 1
    const plans = orders.map((order) => {
      const stacks = start.map((s) => s.slice())
      const moves = []
      let compatible = scenarios
      for (let t = 0; t < order.length; t++) {
        const prefix = order.slice(0, t + k)
        if (method === 'priority') {
          compatible = compatible.filter((s) => prefix.every((id, j) => s.order[j] === id))
        }
        const target = prefix[t]
        const src = stacks.findIndex((s) => s.includes(target))
        while (stacks[src].at(-1) !== target) {
          const id = stacks[src].at(-1)
          const dst = destination(method, stacks, height, src, id, compatible)
          stacks[dst].push(stacks[src].pop())
          moves.push([id, src + 1, dst + 1])
        }
        moves.push([stacks[src].pop(), src + 1, 0])
      }
      return moves
    })
    return { k, plans }
  })
}

// Recompute every cost from legal top moves. At each step compare the
// entire block of moves through pickup, keyed only by revealed history.
function replay({ stacks: start, height, orders }, { k, plans }, oracle) {
  assert.equal(plans.length, orders.length)
  const observed = new Map()
  const costs = orders.map((order, a) => {
    const stacks = start.map((s) => s.slice())
    const plan = plans[a]
    let pos = 0
    for (let t = 0; t < order.length; t++) {
      const begin = pos
      const source = stacks.findIndex((s) => s.includes(order[t]))
      for (;;) {
        const [id, from, to] = plan[pos++]
        assert.equal(from, source + 1)
        assert.equal(stacks[source].pop(), id)
        if (id === order[t]) {
          assert.equal(to, 0)
          break
        }
        assert(Number.isInteger(to) && to >= 1 && to <= stacks.length && to !== from)
        assert(stacks[to - 1].length < height)
        stacks[to - 1].push(id)
      }
      const key = t + '/' + order.slice(0, t + k).join(',')
      const moves = plan.slice(begin, pos)
      if (observed.has(key)) assert.deepEqual(moves, observed.get(key), 'future leak')
      else observed.set(key, moves)
    }
    assert.equal(pos, plan.length)
    assert(stacks.every((s) => !s.length))
    assert(pos - order.length >= oracle[a])
    return pos - order.length
  })
  return {
    costs,
    worst: Math.max(...costs.map((v, j) => v - oracle[j])),
    total: costs.reduce((sum, v) => sum + v, 0),
  }
}

function byMethod(make) {
  return Object.fromEntries(names.map((name) => [name, make()]))
}

function measure(cases) {
  const stats = byMethod(() => ({
    cpuMs: 0,
    wallMs: 0,
    maxCpuMs: 0,
    maxWallMs: 0,
    peakKiB: 0,
    runs: [],
  }))
  const examples = []
  for (const { seed, input, n, m, p, q } of cases) {
    const outputs = {}
    for (const name of names) {
      const copy = structuredClone(input)
      const cpu = process.cpuUsage()
      const start = performance.now()
      const result = name === 'exact' ? solve(copy) : baseline(copy, name)
      const wallMs = performance.now() - start
      const { user, system } = process.cpuUsage(cpu)
      const cpuMs = (user + system) / 1000
      const peakKiB = process.resourceUsage().maxRSS
      const s = stats[name]
      s.cpuMs += cpuMs
      s.wallMs += wallMs
      s.maxWallMs = Math.max(s.maxWallMs, wallMs)
      s.maxCpuMs = Math.max(s.maxCpuMs, cpuMs)
      s.peakKiB = Math.max(s.peakKiB, peakKiB)
      s.runs.push([seed, cpuMs, +wallMs.toFixed(3), peakKiB])
      assert(
        s.cpuMs <= 60000 && wallMs <= 10000 && cpuMs <= 10000 && peakKiB <= 384 * 1024,
        JSON.stringify({ name, seed, cpuMs, wallMs, peakKiB, batchCpuMs: s.cpuMs }),
      )
      outputs[name] = result
    }
    const { oracle, windows, zeroAt } = outputs.exact
    assert.equal(oracle.length, m)
    const report = { seed, n, m, p, q, oracle }
    const checked = {}
    for (const name of names) {
      const rows = name === 'exact' ? windows : outputs[name]
      assert.equal(rows.length, n)
      checked[name] = rows.map((row, i) => {
        assert.equal(row.k, i + 1)
        const values = replay(input, row, oracle)
        if (name === 'exact') {
          for (const key of ['costs', 'worst', 'total']) assert.deepEqual(row[key], values[key])
          if (i > 0) assert(values.worst <= rows[i - 1].worst)
        } else {
          const exact = windows[i]
          assert(
            exact.worst < values.worst ||
              (exact.worst === values.worst && exact.total <= values.total),
          )
        }
        return values
      })
      report[name] = checked[name].map((v) => [v.worst, v.total, v.costs])
    }
    assert.equal(windows.at(-1).worst, 0)
    assert.equal(zeroAt, windows.find((w) => !w.worst).k)
    examples.push({ report, checked })
  }
  const peakKiB = process.resourceUsage().maxRSS
  assert(peakKiB <= 384 * 1024)
  return {
    examples,
    measurements: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      note: 'One process, fixed method order per seed. Timed all windows including plan generation and the exact solver’s internal checks, excluding input copies, independent replay and summarisation. CPU = process user + system. RSS is cumulative process high water, shared across methods. Runs = [seed, cpuMs, wallMs, peakKiB].',
      peakKiB,
      stats,
    },
  }
}

function summarise(examples) {
  const totals = byMethod(() => ({ sumWorst: 0, sumTotal: 0, zeroWorst: 0 }))
  const comparisons = {}
  const adverse = {}
  let windows = 0,
    paths = 0,
    sumOracle = 0
  function record(name, diff, witness) {
    const row = (adverse[name] ??= { count: 0, largest: 0 })
    if (diff > 0) {
      row.count++
      if (diff > row.largest) Object.assign(row, { largest: diff, witness })
    }
  }
  for (const {
    report: { seed, n, m, oracle },
    checked,
  } of examples) {
    windows += n
    paths += n * m
    sumOracle += n * oracle.reduce((a, b) => a + b, 0)
    for (let i = 0; i < n; i++) {
      const k = i + 1
      for (const name of names) {
        const { worst, total } = checked[name][i]
        totals[name].sumWorst += worst
        totals[name].sumTotal += total
        totals[name].zeroWorst += Number(worst === 0)
      }
      for (const [left, right] of [
        ['exact', 'shortest'],
        ['exact', 'priority'],
        ['priority', 'shortest'],
      ]) {
        const a = checked[left][i],
          b = checked[right][i]
        const key = left + 'Vs' + right[0].toUpperCase() + right.slice(1)
        const counts = (comparisons[key] ??= { wins: 0, ties: 0, losses: 0 })
        const delta = a.worst - b.worst || a.total - b.total
        counts[delta < 0 ? 'wins' : delta > 0 ? 'losses' : 'ties']++
        record(key + 'HigherTotal', a.total - b.total, { seed, k, totals: [a.total, b.total] })
        for (let j = 0; j < m; j++) {
          record(key + 'HigherPathCost', a.costs[j] - b.costs[j], {
            seed,
            k,
            order: j + 1,
            costs: [a.costs[j], b.costs[j]],
          })
        }
      }
      const current = checked.priority[i]
      record('priorityVsShortestHigherWorst', current.worst - checked.shortest[i].worst, { seed, k })
      if (i)
        record('priorityWorstIncreased', current.worst - checked.priority[i - 1].worst, { seed, k })
    }
  }
  return {
    design:
      'Seeds 1..120. Xorshift32 starts at (2654435769 * seed) mod 2^32. Replay via generate(seed) in tests/bench.mjs. Four stacks, height 3 for n <= 10 and 4 otherwise. Orders branch after p requests and again after q within sibling groups.',
    methods: {
      exact:
        'Minimise worst excess over each order’s full-information optimum, then total moves excluding pickups.',
      shortest: 'Shortest legal destination. Break ties by lowest stack number.',
      priority:
        'Minimise count of compatible orders where this blocker must move again, then summed absolute rank gap to earliest pickup underneath (empty = n+1), then stack number.',
    },
    units:
      'Each method lists [worst excess, total relocations, per-order relocations] for k=1..n. Oracle lists per-order minima. Comparisons count windows lexicographically, worst first. HigherPathCost counts individual order-window pairs, numbered from 1. Witnesses give the first maximum difference. sumOracle repeats the minima for each window.',
    summary: { bays: examples.length, windows, paths, sumOracle, totals, comparisons, adverse },
    cases: examples.map((x) => x.report),
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const cases = Array.from({ length: count }, (_, i) => {
    const seed = i + 1
    return { seed, ...sample(seed) }
  })
  const { examples, measurements } = measure(cases)
  if (process.argv[2]) {
    mkdirSync(dirname(process.argv[2]), { recursive: true })
    writeFileSync(process.argv[2], JSON.stringify(measurements, null, 2) + '\n')
  }
  console.log(JSON.stringify(summarise(examples)))
}
