import { strict as assert } from 'node:assert'
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { once } from 'node:events'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { solve } from '../engine.mjs'
import { bay } from './load.mjs'
import { examples } from '../examples.mjs'

const project = fileURLToPath(new URL('../', import.meta.url))
const root = path.resolve(process.env.STATIC_ROOT || project)
const capture = path.resolve(process.env.CAPTURE || 'preview')
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const prefix = '/yardhorizon/'
const files = new Set(
  '.nojekyll LICENSE NOTICE.md index.html style.css app.mjs worker.mjs engine.mjs format.mjs examples.mjs'.split(
    ' ',
  ),
)
const server = createServer(async (req, res) => {
  const file = req.url.slice(prefix.length) || 'index.html'
  if (req.url.startsWith(prefix) && files.has(file)) {
    try {
      const buf = await readFile(path.join(root, file))
      const mime = { '.mjs': 'application/javascript', '.css': 'text/css', '.html': 'text/html' }[
        path.extname(file)
      ]
      res.setHeader('Content-Type', (mime || 'text/plain') + '; charset=utf-8')
      res.end(buf)
      return
    } catch {}
  }
  res.writeHead(404).end()
})
let url = process.argv[2]
if (!url) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = 'http://127.0.0.1:' + server.address().port + prefix
}

async function run(browser, width) {
  const touch = width < 600
  const page = await browser.newPage({
    viewport: { width, height: touch ? 840 : 960 },
    isMobile: touch,
    hasTouch: touch,
    acceptDownloads: true,
  })
  const issues = [],
    seen = new Set()
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) issues.push(msg.text())
  })
  page.on('requestfailed', (r) => issues.push(r.url()))
  page.on('response', (res) => {
    const u = res.url()
    if (!u.startsWith(url) || res.status() >= 400) issues.push([res.status(), u])
    seen.add(u.slice(url.length))
  })
  page.setDefaultTimeout(10000)
  const el = (s) => page.locator(s)
  const enter = (s) => (touch ? el(s).tap() : el(s).press('Enter'))
  const text = (s) => el(s).innerText()
  const snap = async (name) => {
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      name,
    )
    await page.screenshot({ path: path.join(capture, width + '-' + name + '.png'), fullPage: true })
  }
  let scans = 0
  async function audit(name) {
    await snap(name)
    const errors = await page.evaluate(async () =>
      (await window.axe.run()).violations.map((x) => [x.id, x.nodes.map((n) => n.target)]),
    )
    assert.deepEqual(errors, [], name)
    scans++
  }
  async function download(name, input) {
    const saved = path.join(capture, width + '-' + name + '.json')
    const transfer = page.waitForEvent('download')
    await enter('#download')
    await (await transfer).saveAs(saved)
    const report = JSON.parse(await readFile(saved, 'utf8'))
    assert.deepEqual(report, solve(input))
    if (width === 390) {
      const count = await page.evaluate((report) => {
        const $ = (id) => document.getElementById(id)
        const set = (id, val, event = 'input') => {
          $(id).value = val
          $(id).dispatchEvent(new Event(event))
        }
        let count = 0
        for (const { k, plans } of report.windows) {
          set('window', k)
          for (let i = 0; i < plans.length; i++) {
            set('order', i, 'change')
            const order = report.input.orders[i]
            const stacks = report.input.stacks.map((s) => [...s])
            let collected = 0
            const check = () => {
              const ids = [...$('bay').querySelectorAll('g g text')].map((node) => +node.textContent)
              const tape = [...$('tape').querySelectorAll('b')].map((node) => +node.textContent)
              if (
                String(stacks.flat()) !== String(ids) ||
                String(tape) !== String(order.slice(collected, collected + k))
              )
                throw Error([k, i, collected])
              count++
            }
            check()
            for (const [box, from, to] of plans[i]) {
              if (stacks[from - 1].pop() !== box) throw Error('Unexpected source')
              if (to) stacks[to - 1].push(box)
              else collected++
              $('next').click()
              check()
            }
            if (!$('next').disabled) throw Error('Not done')
          }
        }
        set('window', 1)
        set('order', 0, 'change')
        return count
      }, report)

      console.log(name, count, 'bay and visible tape checks')
    }
  }
  async function preset(name) {
    await el('#example').selectOption(name)
    await el('#lab').waitFor()
    await download(name, examples[name])
  }
  try {
    await page.goto(url)
    await el('#lab').waitFor()
    await page.addScriptTag({ path: axe })
    assert.equal(await text('#worst'), '2')
    assert.equal(await text('#zero'), '6')
    assert.match(await text('#move'), /#6.*1.*3/)
    assert.equal(await el('#tape b').count(), 1)
    await audit('demo')
    await download('demo', examples.demo)
    await enter('#next')
    assert.match(await text('#move'), /#7.*1.*4/)
    await enter('#next')
    assert.match(await text('#move'), /Collect #1/)
    await enter('#next')
    assert.equal(await text('#history'), '1')
    assert.equal(await text('#tape b'), '5')
    await enter('#previous')
    await enter('#reset')
    await el('#window').press('ArrowRight')
    assert.equal(await text('#worst'), '1')
    await enter('[data-k="6"]')
    assert.equal(await text('#worst'), '0')
    assert.equal(await el('#tape b').count(), 6)
    assert.match(await text('#move'), /#6.*1.*4/)
    await el('#order').selectOption('1')
    assert.match(await text('#move'), /#6.*1.*3/)
    await el('#step').press('End')
    assert.equal(await text('#move'), 'Bay cleared')
    assert(await el('#next').isDisabled())
    await el('#step').press('Home')
    await enter('#language')
    assert((await el('html').getAttribute('lang')).startsWith('zh'))
    assert.equal(await el('#window').inputValue(), '6')
    await audit('zh')
    await enter('#language')
    for (const name of ['paper', 'batches', 'trap', 'quartet']) await preset(name)
    assert.equal(await text('#worst'), '2')
    assert.equal(await text('#sum'), '29')
    await enter('[data-k="2"]')
    assert.equal(await text('#worst'), '1')
    assert.equal(await text('#sum'), '30')
    await enter('[data-k="1"]')
    await audit('quartet')
    await enter('#edit')
    const original = JSON.stringify(examples.demo)
    const full = {
      height: 2,
      stacks: [
        [1, 2],
        [3, 4],
      ],
      orders: [[1, 2, 3, 4]],
    }
    for (const [bad, reason] of [
      ['{', /JSON/],
      [original.replace('{', '{"height":4,'), /Invalid input/],
      [original.replace('4,', '4.000000000000000001,'), /Invalid input/],
      [JSON.stringify(full), /cannot be cleared/],
    ]) {
      await el('#input').fill(bad)
      await enter('#run')
      await el('#error').filter({ hasText: reason }).waitFor()
    }
    await audit('invalid')
    const hard = JSON.stringify(bay(24, 1))
    await el('#input').fill(hard)
    await enter('#run')
    await page.keyboard.press('Escape')
    await el('#editor').waitFor({ state: 'hidden' })
    await el('#download:enabled').waitFor()
    assert.equal(await text('#worst'), '2')
    await enter('#edit')
    if (width === 1280) {
      await el('#input').fill(hard)
      await enter('#run')
      await el('#error')
        .filter({ hasText: /Search limit/ })
        .waitFor()
      await snap('limit')
    }
    await page.keyboard.press('Escape')
    await el('#editor').waitFor({ state: 'hidden' })
    await enter('#edit')
    const custom = {
      height: 3,
      stacks: [
        [1, 2, 3],
        [4, 5],
      ],
      orders: [[3, 2, 1, 5, 4]],
    }
    await el('#input').fill(JSON.stringify(custom))
    await enter('#run')
    await el('#editor').waitFor({ state: 'hidden' })
    await download('custom', custom)
    assert.equal(await text('#zero'), '1')
    await page.reload()
    await el('#lab').waitFor()
    assert.equal(await el('#example').inputValue(), 'demo')
    for (const f of ['', ...Array.from(files).filter((x) => /mjs|css/.test(x))])
      assert(seen.has(f), f)
    assert.deepEqual(issues, [])
    console.log(
      width,
      touch ? 'touch' : 'keyboard',
      scans,
      'axe scans, 6 download replays, edits, errors, refresh, network and console passed',
    )
  } finally {
    if (issues.length) console.error(issues)
    await page.close()
  }
}
try {
  await mkdir(capture, { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  })
  try {
    console.log('Chromium', browser.version())
    for (const width of [1280, 390, 320]) await run(browser, width)
  } finally {
    await browser.close()
  }
} finally {
  if (server.listening) server.close()
}
