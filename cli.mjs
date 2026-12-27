import { readFileSync, statSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { examples } from './examples.mjs'
import { solve, replay } from './engine.mjs'
import { parse } from './format.mjs'

const usage =
  'node cli.mjs [--demo|--json|--csv] [demo|paper|trap|quartet|batches|input.json]  or  node cli.mjs --verify report.json'
function read(path) {
  let data
  try {
    const st = statSync(path)
    if (!st.isFile() || st.size > 2000000) throw Error()
    data = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path))
  } catch {
    throw Error('file')
  }
  return parse(data)
}

function main([mode = '--demo', path, ...more]) {
  if (more.length) throw Error(usage)
  if (mode === '--help') return console.log(usage)
  if (mode === '--verify') {
    const report = read(path)
    replay(report)
    if (!isDeepStrictEqual(report, solve(report.input))) throw Error('mismatch')
    return console.log('Verified moves, shared decisions and canonical report.')
  }
  if (!['--demo', '--json', '--csv'].includes(mode)) throw Error(usage)
  path ??= 'demo'
  const result = solve(Object.hasOwn(examples, path) ? examples[path] : read(path))
  const { oracle, windows, zeroAt } = result
  if (mode === '--json') return console.log(JSON.stringify(result))
  if (mode === '--csv') {
    console.log('window,order,full_information,relocations,excess,worst,total,witness_member')
    for (const row of windows)
      row.costs.forEach((v, i) =>
        console.log(
          [
            row.k,
            i + 1,
            oracle[i],
            v,
            v - oracle[i],
            row.worst,
            row.total,
            Number(row.witness.includes(i + 1)),
          ].join(','),
        ),
      )
    return
  }
  console.log('Full-information minima | ' + oracle.join(' '))
  console.log('Visible | Worst extra | Total | Critical orders')
  for (const row of windows)
    console.log([row.k, row.worst, row.total, row.witness.join(' ') || '-'].join(' | '))
  console.log('First window with no extra moves | ' + zeroAt)
  console.log('One visible pickup, order 1 | box:source>destination')
  console.log(windows[0].plans[0].map(([id, f, d]) => id + ':' + f + '>' + (d || 'out')).join(' '))
}
try {
  main(process.argv.slice(2))
} catch (error) {
  const message = error.message
  const hints = {
    input: 'Use integer IDs 1..n, complete distinct orders and valid stack sizes.',
    capacity: 'At least one order cannot be cleared with the available slots.',
    budget: 'Work limit reached. Result unknown. Try a smaller case.',
    file: 'Expected a regular UTF-8 JSON file of at most 2 MB.',
    future: 'Decisions differ before the orders can be distinguished.',
    report: 'Invalid replay or inconsistent totals.',
    mismatch: 'The report differs from the recomputed result.',
  }
  console.error(message, hints[message] || '')
  process.exitCode = message === 'budget' ? 2 : 1
}
