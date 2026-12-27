// Simulate retrieval in priority order, trying every legal destination.
// This check does not use any tier or free-slot test.
import assert from 'node:assert/strict'
import { solve, validate } from '../engine.mjs'
const cases = []
for (const width of [2, 3]) {
  const cache = new Map()
  const row = { width, feasible: 0, impossible: 0, optimalChecks: 0 }
  function play(b, t) {
    if (t === 0) return 0
    const key = b.join('.')
    if (cache.has(key)) return cache.get(key)
    const i = b.findIndex((s) => s.includes(t))
    const x = b[i].pop()
    let best = Infinity
    if (x === t) best = play(b, t - 1)
    else
      for (let j = 0; j < b.length; j++)
        if (i !== j && b[j].length < 3) {
          b[j].push(x)
          best = Math.min(best, 1 + play(b, t))
          b[j].pop()
        }
    b[i].push(x)
    cache.set(key, best)
    return best
  }
  for (const n of [width * 3 - 1, width * 3]) {
    const order = Array.from({ length: n }, (_, i) => n - i)
    function arrange(front, rest) {
      if (rest.length) {
        for (const x of rest)
          arrange(
            [...front, x],
            rest.filter((y) => y !== x),
          )
        return
      }
      for (let short = 0; short < (n % 3 ? width : 1); short++) {
        const a = front.slice()
        const b = Array.from({ length: width }, (_, i) => a.splice(0, n % 3 && short === i ? 2 : 3))
        const input = { height: 3, stacks: b, orders: [order] }
        const best = play(b, n)
        if (best === Infinity) {
          assert.throws(() => validate(input), /^Error: capacity$/)
          row.impossible++
        } else {
          validate(input)
          row.feasible++
          if (width === 2 || row.feasible % 101 === 1) {
            assert.equal(solve(input).oracle[0], best)
            row.optimalChecks++
          }
        }
      }
    }
    arrange([], order)
  }
  cases.push(row)
}
assert.equal(
  cases.reduce((a, b) => a + b.feasible + b.impossible, 0),
  484800,
)
console.log(JSON.stringify(cases))
