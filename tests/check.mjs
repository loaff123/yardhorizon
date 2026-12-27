import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { solve, replay } from '../engine.mjs'
import { examples } from '../examples.mjs'
import { parse } from '../format.mjs'
import { generate } from './bench.mjs'
const { demo, paper, trap } = examples
const report = solve(demo)
assert.equal(report.zeroAt, 6)
assert.deepEqual(
  report.windows.map((w) => w.worst),
  [2, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0],
)
assert.deepEqual(
  report.windows.slice(0, 5).map((w) => w.witness),
  Array(5).fill([1, 2]),
)
assert.deepEqual(
  report.windows.map((w) => w.total),
  [53, 52, 51, 51, 51, 50, 50, 50, 50, 50, 50, 50],
)
assert.deepEqual(solve(paper).oracle, [3])
assert.deepEqual(
  solve(paper).windows[0].plans[0].filter((m) => m[2]),
  [
    [2, 3, 1],
    [4, 3, 2],
    [6, 2, 1],
  ],
)
const batches = solve(parse(readFileSync('cases/batches.json', 'utf8')))
assert.deepEqual(batches.input, examples.batches)
assert(batches.windows.every((w) => w.total === 26 && w.worst === 0))
const quartet = parse(readFileSync('cases/quartet.json', 'utf8'))
assert.deepEqual(quartet, examples.quartet)
const [full, next] = solve(quartet).windows
assert.deepEqual(full.witness, [1, 2, 3, 4])
assert.deepEqual([full.worst, full.total, next.worst, next.total], [2, 29, 1, 30])
const proper = []
for (let mask = 1; mask < 15; mask++) {
  const orders = quartet.orders.filter((_, i) => mask & (1 << i))
  const worst = solve({ ...quartet, orders }).windows[0].worst
  proper.push(worst)
  assert(worst < 2)
}
const trade = solve(trap)
assert.deepEqual(trade.windows[0].costs, [13, 6, 7, 12, 5])
let invalid = 0,
  corrupted = 0
for (const input of [
  null,
  [],
  {},
  undefined,
  1,
  ...[1, 0, 7, 2.5, '3'].map((height) => ({ ...paper, height })),
  { ...paper, extra: 1 },
  { ...paper, stacks: [[1]] },
  ...[
    null,
    [[], []],
    [[0], [1]],
    [[1], [3]],
    [[1, 2, 3, 4], []],
    [[1, 1], []],
    [[null], []],
    [[1.1], [2]],
    [[1], [2], [], [], [], [], [], [], []],
  ].map((stacks) => ({ ...paper, stacks })),
  ...[
    [],
    [[]],
    [[1, 2, 3, 4, 5, 7]],
    [[1, 2, 3, 4, 5, 5]],
    ['123456'],
    [paper.orders[0], paper.orders[0]],
    Array(13).fill(paper.orders[0]),
  ].map((orders) => ({ ...paper, orders })),
  {
    height: 6,
    stacks: Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => 5 * i + j + 1)),
    orders: [Array.from({ length: 25 }, (_, i) => i + 1)],
  },
]) {
  assert.throws(() => solve(input), /^Error: input$/)
  invalid++
}
assert.throws(
  () =>
    solve({
      height: 2,
      stacks: [
        [1, 2],
        [3, 4],
      ],
      orders: [[1, 2, 3, 4]],
    }),
  /capacity/,
)
assert.equal(
  solve({
    height: 3,
    stacks: [
      [1, 2, 3],
      [4, 5],
    ],
    orders: [[3, 2, 1, 5, 4]],
  }).oracle[0],
  0,
)
for (const text of [
  '{"a":1,"a":2}',
  '{"a":1,"\\u0061":2}',
  '1.0000000000000000001',
  '1e400',
  '[',
  '[] trailing',
  '['.repeat(14) + ']'.repeat(14),
])
  assert.throws(() => parse(text), /input/)
for (const edit of [
  (r) => r.windows.pop(),
  (r) => r.windows.reverse(),
  (r) => r.zeroAt++,
  (r) => r.oracle[1]++,
  (r) => r.windows[0].plans.pop(),
  (r) => r.windows[0].worst++,
  (r) => r.windows[0].costs[1]--,
  (r) => r.windows[0].total--,
  (r) => r.windows[0].k++,
  (r) => r.windows[0].plans[0].pop(),
  (r) => r.windows[0].plans[0].reverse(),
  (r) => (r.windows[0].plans[0][0][0] = 1),
  (r) => (r.windows[0].plans[0][0][1] = 3),
  (r) => (r.windows[0].plans[0][0][2] = 1),
  (r) => (r.windows[0].plans[0][0][2] = 0),
  (r) => (r.windows[0].plans[0][0][2] = 5),
  (r) => (r.windows[0].plans[0][0][2] = '3'),
  (r) => (r.windows[0].plans[0][1][2] = 3),
]) {
  const copy = structuredClone(report)
  edit(copy)
  assert.throws(() => replay(copy), /report/)
  corrupted++
}
// Reuse individually optimal paths at k=1, fixing all their totals.
// Only a check across indistinguishable orders can expose this violation.
const leaky = structuredClone(report)
leaky.windows[0] = { ...leaky.windows.at(-1), k: 1 }
assert.throws(() => replay(leaky), /^Error: future$/)
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(leaky) + '\n')

function scores(input) {
  return solve(input).windows.map((w) => [w.worst, w.total])
}
for (let seed = 1; seed <= 100; seed++) {
  const x = generate(seed),
    goal = scores(x)
  const rename = (v) => x.orders[0].length + 1 - v
  assert.deepEqual(scores({ ...x, orders: x.orders.toReversed() }), goal)
  assert.deepEqual(scores({ ...x, stacks: x.stacks.toReversed() }), goal)
  assert.deepEqual(
    scores({
      ...x,
      stacks: x.stacks.map((s) => s.map(rename)),
      orders: x.orders.map((s) => s.map(rename)),
    }),
    goal,
  )
}
console.log(
  JSON.stringify({
    invalid,
    corrupted,
    rejectedFuture: true,
    transforms: 300,
    quartetProperSubsets: proper,
    batchesTotal: batches.windows[0].total,
  }),
)
