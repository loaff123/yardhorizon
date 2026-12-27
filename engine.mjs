// A stack is a string, bottom first. Contents are unique letters A..X.
// Values are invariant under stack permutation. Replay uses the original order.
const letter = (id) => String.fromCharCode(64 + id)
const number = (c) => c.charCodeAt(0) - 64
const encode = (bay) => bay.map((s) => s.map(letter).join(''))
const key = (bay) => bay.slice().sort().join('.')
const requireThat = (ok, reason = 'input') => {
  if (!ok) throw Error(reason)
}
const list = (v, low, high) => Array.isArray(v) && v.length >= low && v.length <= high

export function validate(input) {
  requireThat(
    input && typeof input === 'object' && Object.keys(input).sort().join() === 'height,orders,stacks',
  )
  const { height: h, stacks: b, orders: q } = input
  requireThat(Number.isInteger(h) && h >= 2 && h <= 6 && list(b, 2, 8) && list(q, 1, 12))
  for (const stack of b) {
    requireThat(list(stack, 0, h))
    for (const id of stack) requireThat(Number.isInteger(id))
  }
  const boxes = b.flat()
  const n = boxes.length
  const permutation = (a) => {
    requireThat(list(a, n, n))
    for (const id of a) requireThat(Number.isInteger(id) && id >= 1 && id <= n)
    requireThat(new Set(a).size === n)
  }
  requireThat(n >= 2 && n <= 24)
  permutation(boxes)
  for (const order of q) permutation(order)
  requireThat(new Set(encode(q)).size === q.length)
  // Retrieving the target on tier p must leave every box except its
  // bottom p in the other stacks. The threshold drops after each pickup.
  // Relocations only land above that threshold (see REPORT.md).
  const tier = new Map()
  for (const stack of b) stack.forEach((id, i) => tier.set(id, i + 1))
  for (const order of q)
    order.forEach((id, t) => {
      requireThat(tier.get(id) >= n - t - h * (b.length - 1), 'capacity')
    })
}

function move(bay, src, dest) {
  const next = bay.slice()
  if (dest >= 0) next[dest] += next[src].at(-1)
  next[src] = next[src].slice(0, -1)
  return next
}

// Partition on revealed information only, including the current request.
function groups(ids, orders, end) {
  const by = new Map()
  for (const i of ids) {
    const seen = orders[i].slice(0, end)
    if (!by.has(seen)) by.set(seen, [])
    by.get(seen).push(i)
  }
  return [...by.values()]
}

function choices(bay, src, height, rank) {
  const x = rank[bay[src].at(-1)]
  const dests = []
  for (let j = 0; j < bay.length; j++) {
    const s = bay[j]
    if (src === j || s.length === height || (!s && bay.indexOf('') !== j)) continue
    let first = 25
    for (const c of s) first = Math.min(first, rank[c])
    // Try tight safe placements first, then delay the next conflict.
    dests.push({ j, priority: first > x ? first : 52 - first })
  }
  return dests.sort((a, b) => a.priority - b.priority).map((d) => d.j)
}

// Relax each future pickup by throwing away everything that has already
// moved. A blocker which never moves again needs a free slot above only
// later departures. Match the latest blockers to the safest slots first.
export function floorMoves(bay, order, t, height, rank) {
  const left = bay.slice()
  let cost = 0
  for (; t < order.length; t++) {
    const src = left.findIndex((s) => s.includes(order[t]))
    if (src < 0) continue
    const s = left[src]
    const pos = s.indexOf(order[t])
    left[src] = s.slice(0, pos)
    if (pos + 1 === s.length) continue
    const blockers = Array.from(s.slice(pos + 1), (x) => rank[x]).sort((a, b) => a - b)
    cost += blockers.length
    const slots = []
    for (let d = 0; d < left.length; d++) {
      if (src === d || left[d].length === height) continue
      let first = 25
      for (const x of left[d]) first = Math.min(first, rank[x])
      for (let i = left[d].length; i < height; i++) slots.push(first)
    }
    slots.sort((a, b) => a - b)
    while (blockers.length) {
      if (blockers.pop() < slots.at(-1)) slots.pop()
      else cost++
    }
  }
  return cost
}

// Use the blocker-only relaxation in the ablation experiment.
function blockersOnly(bay, rank) {
  let count = 0
  for (const stack of bay) {
    let first = 25
    for (const id of stack) {
      if (rank[id] > first) count++
      else first = rank[id]
    }
  }
  return count
}

export function solve(input, { simple = false, stats } = {}) {
  validate(input)
  const { height, stacks, orders } = input
  const n = orders[0].length
  const ids = orders.map((_, i) => i)
  const seq = encode(orders)
  const start = encode(stacks)
  const ranks = seq.map((order) => Object.fromEntries([...order].map((x, i) => [x, i])))
  let visits = 0
  function charge() {
    if (stats) stats.visits = visits + 1
    if (++visits > 240000) throw Error('budget')
  }
  // Perfect information subproblems are shared across window sizes.
  const cache = ids.map(() => new Map())
  const lower = (i, bay, t) =>
    simple ? blockersOnly(bay, ranks[i]) : floorMoves(bay, seq[i], t, height, ranks[i])
  // Answer exactly if within cap. An overrun proves only a lower bound.
  function perfect(i, bay, t, cap = Infinity) {
    if (cap < 0) return Infinity
    if (t === n) return 0
    const code = key(bay)
    const record = cache[i].get(code)
    if (record?.exact !== undefined) return record.exact <= cap ? record.exact : Infinity
    if (record && record.lb > cap) return Infinity
    charge()
    const target = seq[i][t]
    const src = bay.findIndex((s) => s.includes(target))
    let best = Infinity
    let lb = record?.lb ?? 0
    if (bay[src].at(-1) === target) best = perfect(i, move(bay, src, -1), t + 1, cap)
    else {
      if (!record) lb = lower(i, bay, t)
      if (lb <= cap) {
        for (const j of choices(bay, src, height, ranks[i])) {
          const limit = Math.min(best - 2, cap - 1)
          const value = perfect(i, move(bay, src, j), t, limit)
          best = Math.min(best, 1 + value)
          if (best === lb) break
        }
      }
    }
    if (best < Infinity) cache[i].set(code, { exact: best })
    else cache[i].set(code, { lb: Math.max(lb, cap + 1) })
    return best
  }
  const oracle = ids.map((i) => {
    for (let cap = lower(i, start, 0); cap <= (n * (n - 1)) / 2; cap++) {
      if (perfect(i, start, 0, cap) < Infinity) return cap
    }
    throw Error('internal')
  })

  function windowAt(k, ceiling, subset = ids) {
    // room is the maximum remaining regret relative to the ORIGINAL optima.
    // It can be negative. At a branch the same room passes to every child.
    const memo = new Map()
    const plans = ids.map(() => [])
    function price(bay, t, active, room, emit = false) {
      if (t === n) return active.every((i) => oracle[i] + room >= 0) ? 0 : Infinity
      const lone = active.length === 1
      const i = active[0]
      const code = lone ? '' : active.join(',') + '|' + room + '|' + key(bay)
      if (!lone && !emit && memo.has(code)) return memo.get(code)
      let bound = 0
      if (lone) {
        bound = perfect(i, bay, t, room + oracle[i])
        if (bound > room + oracle[i]) return Infinity
        if (!emit) return bound
      } else {
        charge()
        for (const a of active) {
          const lb = lower(a, bay, t)
          if (lb > room + oracle[a]) return Infinity
          bound += lb
        }
      }
      const target = seq[i][t]
      const src = bay.findIndex((s) => s.includes(target))
      const box = bay[src].at(-1)
      let best = Infinity
      if (box === target) {
        const next = move(bay, src, -1)
        best = 0
        if (emit) for (const a of active) plans[a].push([number(box), src + 1, 0])
        for (const child of groups(active, seq, t + 1 + k)) {
          best += price(next, t + 1, child, room, emit)
          if (best === Infinity) break
        }
      } else {
        let chosen
        for (const j of choices(bay, src, height, ranks[i])) {
          const score = active.length + price(move(bay, src, j), t, active, room - 1)
          if (score < best) {
            best = score
            chosen = j
          }
          if (best === bound) break
        }
        if (emit && best < Infinity) {
          for (const a of active) plans[a].push([number(box), src + 1, chosen + 1])
          price(move(bay, src, chosen), t, active, room - 1, true)
        }
      }
      if (!lone) memo.set(code, best)
      return best
    }

    const roots = groups(subset, seq, k)
    let total = 0
    for (const group of roots) {
      total += price(start, 0, group, ceiling)
      if (!Number.isFinite(total)) return null
    }
    if (subset !== ids) return true
    for (const group of roots) price(start, 0, group, ceiling, true)
    const costs = plans.map((plan) => plan.length - n)
    return { k, worst: ceiling, total, costs, plans }
  }

  const windows = []
  for (let k = 1; k <= n; k++) {
    let row
    for (let ceiling = 0; !row; ceiling++) {
      requireThat(ceiling <= (n * (n - 1)) / 2, 'internal')
      row = windowAt(k, ceiling)
    }
    // Removing orders relaxes the shared-history constraints. A successful
    // deletion test at R-1 stays successful as the set shrinks further.
    let conflict = []
    if (row.worst > 0) {
      conflict = ids.slice()
      for (const i of ids.toReversed()) {
        const trial = conflict.filter((j) => j !== i)
        if (!windowAt(k, row.worst - 1, trial)) conflict = trial
      }
    }
    row.witness = conflict.map((i) => i + 1)
    windows.push(row)
  }
  const report = { input, oracle, windows, zeroAt: windows.find((row) => row.worst === 0).k }
  replay(report)
  return report
}

// Independent numeric simulation. A legal path for each order is insufficient
// evidence of a causal policy. Compare entire move runs per observed history.
export function replay(report) {
  const check = (ok) => requireThat(ok, 'report')
  check(report && typeof report === 'object')
  const { input, oracle, windows, zeroAt } = report
  validate(input)
  const { orders, stacks, height } = input
  const n = orders[0].length,
    m = orders.length
  check(list(windows, n, n) && list(oracle, m, m))
  for (const v of oracle) check(Number.isInteger(v) && v >= 0)
  let prior = Infinity
  for (const [index, row] of windows.entries()) {
    check(row && row.k === index + 1 && list(row.plans, m, m) && list(row.costs, m, m))
    const history = new Map()
    let worst = 0,
      total = 0
    for (const [i, order] of orders.entries()) {
      const b = stacks.map((s) => s.slice())
      const path = row.plans[i]
      check(list(path, n, (n * (n + 1)) / 2))
      let p = 0
      for (let t = 0; t < n; t++) {
        const prefix = order.slice(0, t + row.k).join(',')
        const src = b.findIndex((s) => s.includes(order[t]))
        const run = []
        while (true) {
          const x = path[p++]
          check(list(x, 3, 3))
          const [box, f, d] = x
          check(f === src + 1 && b[src].pop() === box && Number.isInteger(d))
          run.push(d)
          if (box === order[t]) {
            check(d === 0)
            break
          }
          check(d > 0 && d <= b.length && f !== d && b[d - 1].length < height)
          b[d - 1].push(box)
        }
        const obs = t + '|' + prefix
        requireThat(!history.has(obs) || history.get(obs) === run.join(','), 'future')
        history.set(obs, run.join(','))
      }
      const cost = p - n
      check(p === path.length && cost === row.costs[i] && cost >= oracle[i])
      total += cost
      worst = Math.max(worst, cost - oracle[i])
    }
    check(worst === row.worst && total === row.total && worst <= prior)
    prior = worst
  }
  check(prior === 0 && windows.find((x) => x.worst === 0).k === zeroAt)
  return true
}
