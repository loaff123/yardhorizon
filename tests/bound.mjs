// All ordered placements of six labelled boxes in 3 x 3. For a fixed
// departure order this includes every priority permutation. No symmetry,
// estimate or work bound is needed for this independent recursion.
import assert from 'node:assert/strict'
import { floorMoves, solve } from '../engine.mjs'
const order = 'ABCDEF'
const rank = Object.fromEntries([...order].map((x, i) => [x, i]))
const answers = new Map()
let strict = 0,
  exact = 0
function search(stacks, t = 0) {
  if (t === 6) return 0
  const code = stacks.join('/')
  if (answers.has(code)) return answers.get(code)
  const i = stacks.findIndex((s) => s.includes(order[t]))
  const x = stacks[i].at(-1)
  const next = stacks.slice()
  next[i] = next[i].slice(0, -1)
  let truth = Infinity
  if (x === order[t]) truth = search(next, t + 1)
  else
    for (let j = 0; j < 3; j++) {
      if (j === i || stacks[j].length === 3) continue
      next[j] = stacks[j] + x
      truth = Math.min(truth, 1 + search(next, t))
      next[j] = stacks[j]
    }
  const bound = floorMoves(stacks, order, t, 3, rank)
  let simple = 0
  for (const stack of stacks)
    for (const [j, c] of [...stack].entries())
      simple += Number([...stack.slice(0, j)].some((b) => b < c))
  assert(simple <= bound && bound <= truth, JSON.stringify({ stacks, simple, bound, truth }))
  if (bound > simple) strict++
  if (bound === truth) exact++
  answers.set(code, truth)
  return truth
}
let bays = 0
function permute(prefix, rest) {
  if (rest.length) {
    for (const c of rest) permute(prefix + c, rest.replace(c, ''))
    return
  }
  for (let a = 0; a <= 3; a++)
    for (let b = 3 - a; b <= 3; b++) {
      const stacks = [prefix.slice(0, a), prefix.slice(a, a + b), prefix.slice(a + b)]
      const input = {
        height: 3,
        stacks: stacks.map((s) => Array.from(s, (x) => rank[x] + 1)),
        orders: [[1, 2, 3, 4, 5, 6]],
      }
      assert.equal(solve(input).oracle[0], search(stacks))
      bays++
    }
}
permute('', order)
assert.equal(bays, 7200)
assert(strict > 0)
console.log(
  JSON.stringify({
    bays,
    nonemptyStates: answers.size,
    strongerThanBlockers: strict,
    equalsOptimum: exact,
  }),
)
