import { parse } from './format.mjs'
import { examples } from './examples.mjs'

const $ = (id) => document.getElementById(id)
const strings = {
  tag: ['Container relocation lab', '集装箱翻箱实验室'],
  title: ['How much pickup notice is enough?', '需要预知几个提箱请求？'],
  intro: [
    'The window shows the next k pickups. Widen it to see when extra relocations disappear.',
    '窗口显示接下来的 k 个请求。拖动滑块扩大窗口，看看何时能消除额外翻箱。',
  ],
  download: ['Download JSON', '下载 JSON'],
  example: ['Example bay', '示例箱区'],
  demo: ['Forked orders', '分叉提箱顺序'],
  trap: ['Hidden conflict', '潜在冲突'],
  paper: ['Galle et al. · Fig. 2', 'Galle 等 · 图 2'],
  batches: ['Galle et al. · Fig. 4', 'Galle 等 · 图 4'],
  quartet: ['Four-way conflict', '四种顺序的冲突'],
  custom: ['Custom bay', '自定义箱区'],
  edit: ['Edit input', '编辑输入'],
  replay: ['Bay replay', '箱区回放'],
  order: ['Replay order', '回放顺序'],
  schedule: ['Order', '顺序'],
  notice: ['Window', '可见窗口'],
  upcoming: ['Up next', '待提'],
  collected: ['Collected', '已提'],
  target: ['Next pickup', '下个提箱目标'],
  blocker: ['Blocker to move', '待移阻挡箱'],
  other: ['Other containers', '其他箱'],
  reset: ['Restart replay', '重新播放'],
  previous: ['Previous move', '上一步'],
  next: ['Next move', '下一步'],
  step: ['Moves completed', '已完成操作数'],
  chart: ['Worst extra relocations', '最坏情况下的额外翻箱次数'],
  benchmark: [
    'Compare each order with its minimum under full notice. Take the largest difference.',
    '对每种顺序，计算翻箱次数比预知全部顺序时的最小值多多少次，再取最大差值。',
  ],
  zero: ['First window with zero extra', '首次无额外翻箱的窗口大小'],
  axis: ['Visible pickups (k) · Select a window', '可见请求数 (k) · 选择窗口'],
  compare: ['Relocations by order', '各顺序的翻箱次数'],
  full: ['Full notice', '预知全部'],
  total: ['Total', '合计'],
  extra: ['Extra', '多出'],
  all: ['Reveal all candidate orders', '查看所有候选顺序'],
  guide: ['How the model works', '模型说明'],
  rule: [
    'Only the top container can move. If the requested container is buried, move the top blocker to another stack with space. Collect the target as soon as it is clear. Only relocations count towards cost.',
    '只能移动栈顶的箱子。若目标箱被压住，需将最上面的阻挡箱移到有空位的其他栈。目标箱一旦露出就立即提走。成本只计翻箱次数。',
  ],
  reveal: [
    'The window includes the current pickup. Each collection reveals one more request if any remain. The planner knows the candidate orders. Orders that match on all collected and visible requests must share the same moves until the next collection.',
    '窗口包含当前请求。每提走一个箱子，就再显示一个尚未公开的请求，直到全部显示。规划者知道所有候选顺序。已提和可见部分完全一致的顺序，必须共用相同的操作，直至下一次提箱。',
  ],
  objective: [
    'The planner minimises the worst extra relocations, then the sum of relocations across orders. A zero means every listed order reaches its own minimum. This idealised model excludes travel, timing and actual terminal costs.',
    '规划者先最小化最坏情况下的额外翻箱次数，再最小化所有顺序的翻箱次数之和。零表示所有列出的顺序都达到各自的最小值。这个理想模型不考虑行程、时间和实际码头成本。',
  ],
  synthetic: ['Synthetic example · Idealised bay', '合成示例 · 理想化箱区'],
  adapted: [
    'Adapted from Galle et al. (2018), Fig. 4 · Rolling notice and worst extra moves',
    '改编自 Galle 等（2018），图 4 · 使用滚动窗口及最坏情况指标',
  ],
  published: [
    'Published example · Galle, Barnhart & Jaillet (2017), Fig. 2',
    '文献示例 · Galle、Barnhart 和 Jaillet（2017），图 2',
  ],
  credits: ['Sources', '来源'],
  license: ['Licence', '许可证'],
  editor: ['Edit bay and orders', '编辑箱区与提箱顺序'],
  format: [
    'Set height to 2–6 tiers. List 2–8 stacks from bottom to top, using IDs 1 to n once each (2–24 containers). Supply 1–12 distinct orders, each containing every ID once.',
    'height 为最大层数（2–6）。stacks 包含 2–8 个栈，每栈从下到上列出箱号，共 2–24 个箱，编号 1 至 n 各出现一次。orders 包含 1–12 种不同的完整提箱顺序。',
  ],
  json: ['Bay input in JSON', 'JSON 箱区输入'],
  run: ['Solve all windows', '计算所有窗口'],
  cancel: ['Cancel', '取消'],
  loading: ['Solving all windows…', '正在计算所有窗口…'],
  syntax: [
    'Invalid JSON. Check commas, double quotes and brackets.',
    'JSON 格式错误，请检查逗号、双引号和括号。',
  ],
  input: [
    'Invalid input. Check field names, integer IDs, stack heights and distinct orders.',
    '输入无效，请检查三个字段、栈高、箱号及顺序是否重复。',
  ],
  capacity: [
    'At least one pickup order cannot be cleared with the available slots.',
    '现有空位不足，至少有一种提箱顺序无法完成。',
  ],
  budget: [
    'Search limit reached. No result for this input. Try fewer containers or orders.',
    '达到搜索上限，未得出结果。请减少箱子或顺序数量。',
  ],
  failure: [
    'Could not run the solver. Open this page over HTTP or HTTPS in a browser with module workers.',
    '无法运行求解器。请使用支持模块化 Worker 的浏览器，通过 HTTP 或 HTTPS 打开。',
  ],
}
let chinese = false
const lang = (en, zh) => (chinese ? zh : en)
const t = (key) => lang(...strings[key])
let report, worker, current
const editor = $('editor')
const listOrders = (ids) => new Intl.ListFormat(lang('en', 'zh-Hans')).format(ids.map(String))
const orderIndex = () => Number($('order').value)
const selectedWindow = () => report.windows[Number($('window').value) - 1]

function translate() {
  document.documentElement.lang = chinese ? 'zh-Hans' : 'en'
  document.title = 'YardHorizon · ' + t('tag')
  $('language').textContent = lang('简体中文', 'English')
  $('language').lang = lang('zh-Hans', 'en')
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = t(el.dataset.i)
  for (const el of document.querySelectorAll('[data-label]')) {
    el.setAttribute('aria-label', t(el.dataset.label))
    el.title = t(el.dataset.label)
  }
  if ($('loading').textContent) $('loading').textContent = t('loading')
  if ($('problem').textContent) $('problem').textContent = t($('problem').dataset.code)
  if (report) prepare(orderIndex())
}
function stop() {
  worker?.terminate()
  worker = null
  $('loading').textContent = ''
  $('edit').disabled = $('run').disabled = $('input').readOnly = false
  $('run').textContent = t('run')
  $('download').disabled = !report
}

function solve(data, key) {
  stop()
  const custom = key === 'custom'
  $('error').textContent = $('problem').textContent = ''
  $('download').disabled = true
  if (custom) {
    $('run').disabled = $('input').readOnly = true
    $('run').textContent = t('loading')
  } else {
    $('edit').disabled = true
    $('example').querySelector('[value="custom"]').hidden = true
    report = null
    current = key
    $('lab').hidden = true
    $('source').textContent = ''
    $('loading').textContent = t('loading')
  }
  function finish({ code, report: result }) {
    stop()
    if (code) {
      const el = $(custom ? 'error' : 'problem')
      el.dataset.code = code
      el.textContent = t(code)
      return
    }
    current = key
    report = result
    if (custom) {
      $('example').querySelector('[value="custom"]').hidden = false
      $('example').value = key
      editor.close()
    }
    $('orders').parentElement.open = false
    $('window').max = report.windows.length
    $('window').value = 1
    $('step').value = 0
    $('lab').hidden = false
    $('download').disabled = false
    prepare(0)
  }
  try {
    const task = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })
    worker = task
    task.onmessage = ({ data }) => {
      if (worker === task) finish(data)
    }
    task.onerror = () => {
      if (worker === task) finish({ code: 'failure' })
    }
    task.postMessage(data)
  } catch {
    finish({ code: 'failure' })
  }
}

function prepare(index) {
  const sources = { paper: 'published', batches: 'adapted', custom: 'custom' }
  $('source').textContent = t(sources[current] ?? 'synthetic')
  $('order').replaceChildren(
    ...report.input.orders.map((_, i) => new Option(t('schedule') + ' ' + (i + 1), i)),
  )
  $('order').value = index
  $('orders').innerHTML = report.input.orders
    .map((order, i) => `<p><b>${i + 1}</b> ${order.join(' · ')}</p>`)
    .join('')
  $('zero').textContent = report.zeroAt
  const peak = report.windows[0].worst || 1
  $('bars').replaceChildren(
    ...report.windows.map(({ k, worst }) => {
      const button = document.createElement('button')
      button.dataset.k = k
      button.title = `k = ${k}, ${t('chart')} ${worst}`
      button.setAttribute('aria-label', button.title)
      button.innerHTML = `<span>${worst}</span><i style="height:${3 + (52 * worst) / peak}px"></i><b>${k}</b>`
      button.onclick = () => {
        $('window').value = k
        resetReplay()
      }
      return button
    }),
  )
  $('comparison').tBodies[0].innerHTML = report.oracle
    .map(
      (cost, i) =>
        `<tr><th scope="row"><button>${t('schedule')} ${i + 1}</button></th><td>${cost}</td><td></td><td></td></tr>`,
    )
    .join('')
  ;[...$('comparison').tBodies[0].rows].forEach((row, i) => {
    row.querySelector('button').onclick = () => {
      $('order').value = i
      resetReplay()
      $('order').focus()
    }
  })
  updateResults()
}

function updateResults() {
  const { k, worst, costs, witness, total } = selectedWindow()
  const minimum = report.oracle.reduce((a, b) => a + b, 0)
  $('minimum').textContent = minimum
  $('sum').textContent = total
  $('difference').textContent = total === minimum ? '0' : '+' + (total - minimum)
  $('size').textContent = $('selected').textContent = 'k = ' + k
  $('worst').textContent = worst
  $('worst-label').textContent = lang(`Extra at k=${k}`, `窗口 ${k} 额外次数`)
  const ids = listOrders(witness)
  const group = witness.map((id) => report.input.orders[id - 1])
  const firstDifference = group[0]?.findIndex((id, i) => group.some((order) => order[i] !== id))
  $('witness').textContent = worst
    ? lang(
        `Orders ${ids} first differ at pickup ${firstDifference + 1}. This group alone forces the worst case. Remove any one of them and the group’s worst extra cost falls.`,
        `顺序 ${ids} 从第 ${firstDifference + 1} 个请求开始分歧。仅这组顺序就会出现这一最坏情况。从这组顺序中删去任意一种，组内最坏情况下的额外次数就会降低。`,
      )
    : lang('Every order reaches its full-notice minimum.', '每种顺序均达到预知全部请求时的最小值。')
  for (const button of $('bars').children)
    button.setAttribute('aria-pressed', Number(button.dataset.k) === k)
  ;[...$('comparison').tBodies[0].rows].forEach((row, i) => {
    const extra = costs[i] - report.oracle[i]
    row.cells[2].textContent = costs[i]
    row.cells[3].textContent = extra ? '+' + extra : '0'
    row.classList.toggle('active', i === orderIndex())
    row.querySelector('button').setAttribute('aria-pressed', i === orderIndex())
  })
  replay()
}

function resetReplay() {
  $('step').value = 0
  updateResults()
}

function replay() {
  const { k, plans } = selectedWindow()
  const { stacks, orders } = report.input
  const active = orderIndex()
  const plan = plans[active]
  const order = orders[active]
  $('step').max = plan.length
  const step = Number($('step').value)
  const bay = stacks.map((s) => [...s])
  let collected = 0
  for (const [id, from, to] of plan.slice(0, step)) {
    bay[from - 1].pop()
    if (to) bay[to - 1].push(id)
    else collected++
  }
  const next = plan[step]
  $('count').textContent = lang(
    `Done ${step} / ${plan.length}  ·  Relocations ${step - collected}`,
    `操作 ${step} / ${plan.length}  ·  已翻箱 ${step - collected} 次`,
  )
  $('previous').disabled = $('reset').disabled = !step
  $('next').disabled = !next
  const history = order.slice(0, collected)
  $('history').textContent = history.join(' → ') || '—'
  const visible = order.slice(collected, collected + k)
  const hidden = order.length - collected - visible.length
  $('tape').innerHTML =
    visible.map((id) => `<b>${id}</b>`).join('') +
      (hidden ? `<span>${lang(hidden + ' hidden', '隐藏 ' + hidden + ' 个')}</span>` : '') || '—'
  const seen = order.slice(0, collected + k)
  const matches = orders.map((_, i) => i).filter((i) => seen.every((id, j) => orders[i][j] === id))
  const labels = listOrders(matches.map((i) => i + 1))
  $('shared').textContent = !next
    ? lang('All pickups complete.', '已完成全部提箱。')
    : matches.length === 1
      ? lang(
          `Only order ${labels} matches the revealed requests. The remaining sequence is known.`,
          `只有顺序 ${labels} 符合已公开的请求，因此可推断剩余顺序。`,
        )
      : lang(
          `Orders ${labels} still match. They must use the same moves through the next pickup.`,
          `顺序 ${labels} 仍然吻合。在完成下一次提箱前，这些顺序必须共用相同操作。`,
        )
  const [id, from, to] = next || []
  $('move').textContent = !next
    ? lang('Bay cleared', '箱区已清空')
    : to
      ? lang(`Move #${id} from stack ${from} to ${to}`, `将 ${id} 号箱从栈 ${from} 移到栈 ${to}`)
      : lang(`Collect #${id} from stack ${from}`, `从栈 ${from} 提走 ${id} 号箱`)
  drawBay(bay, visible[0], next)
}

$('language').onclick = () => {
  chinese = !chinese
  translate()
}
$('example').onchange = (e) => solve(examples[e.target.value], e.target.value)
$('step').oninput = replay
$('order').onchange = $('window').oninput = resetReplay
$('previous').onclick = () => {
  $('step').stepDown()
  replay()
}
$('next').onclick = () => {
  $('step').stepUp()
  replay()
}
$('reset').onclick = resetReplay
$('edit').onclick = () => {
  const { height, stacks, orders } = report?.input ?? examples[current]
  $('input').value = `{
  "height": ${height},
  "stacks": ${JSON.stringify(stacks)},
  "orders": [
    ${orders.map((q) => JSON.stringify(q)).join(',\n    ')}
  ]
}`
  $('error').textContent = ''
  $('input').setSelectionRange(0, 0)
  editor.showModal()
}
$('run').onclick = () => {
  let data
  try {
    data = parse($('input').value)
  } catch {
    const text = $('input').value
    $('error').textContent = t('input')
    if (text.length <= 2_000_000) {
      try {
        JSON.parse(text)
      } catch {
        $('error').textContent = t('syntax')
      }
    }
    return
  }
  solve(data, 'custom')
}
$('cancel').onclick = () => {
  stop()
  editor.close()
}
editor.oncancel = stop
$('download').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report)], { type: 'application/json' }))
  link.download = 'yardhorizon-' + current + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
translate()
$('example').value = 'demo'
solve(examples.demo, 'demo')
new ResizeObserver(() => {
  if (report && $('bay').clientWidth !== $('bay').viewBox.baseVal.width) replay()
}).observe($('bay'))

// Lay out the bay in screen units so IDs stay readable even with eight stacks.
function drawBay(stacks, target, next) {
  const svg = $('bay')
  const width = Math.max(270, svg.clientWidth)
  const tiers = report.input.height
  const pitch = Math.min(155, (width - (width < 450 ? 16 : 58)) / stacks.length)
  const h = Math.min(53, Math.max(33, width / 13))
  const w = pitch - (pitch < 60 ? 4 : 10)
  const floor = 55 + h * tiers
  const centre = (i) => width / 2 + (i - (stacks.length - 1) / 2) * pitch
  const [id, from, to] = next || []
  const ink = '#0b303b'
  const accent = to ? '#71e4c8' : '#ffc061'
  svg.setAttribute('viewBox', `0 0 ${width} ${floor + 33}`)
  svg.setAttribute(
    'aria-label',
    stacks
      .map(
        (stack, i) =>
          lang(`Stack ${i + 1} from bottom `, `栈 ${i + 1} 自下而上 `) +
          (stack.join(', ') || lang('empty', '空')),
      )
      .join('. '),
  )
  let scene = `<defs>
    <pattern id="ribs" patternUnits="userSpaceOnUse" width="8" height="8">
      <path stroke="#062a36" opacity=".21" stroke-width="3" d="M3 0V8"/>
      <path stroke="#fff" opacity=".38" d="M5 0V8"/>
    </pattern>
    <pattern id="stripe" patternUnits="userSpaceOnUse" width="12" height="12">
      <path stroke="${ink}" stroke-width="5" d="M0 12L12 0"/>
    </pattern>
  </defs>
  <path stroke="#699098" d="M0 9H${width}M0 15H${width}M0 ${floor}H${width}"/>
  <path stroke="#699098" stroke-dasharray="8 4" stroke-width="3" d="M0 12H${width}"/>
  <g font-family="inherit" font-weight="700" text-anchor="middle">`
  stacks.forEach((stack, i) => {
    const mid = centre(i)
    scene += `<text x="${mid}" y="${floor + 21}" font-size="13" fill="#cde1e7">${i + 1}</text>`
    for (let j = 0; j < tiers; j++) {
      const box = stack[j]
      const colour = box === target ? '#ffc061' : box === id ? '#71e4c8' : '#acccdf'
      const y = floor - (j + 1) * h + 1
      const size = Math.min(24, w * 0.47, h * 0.54)
      scene += `<g transform="translate(${mid - w / 2} ${y})">`
      if (box) {
        const plate = Math.min(w - 5, size * 1.9)
        scene += `<rect rx="2" width="${w}" height="${h - 3}" fill="${colour}"/>
          <rect x="3" y="3" width="${w - 6}" height="${h - 9}" fill="url(#ribs)" stroke="${ink}" stroke-opacity=".23"/>
          <rect x="${(w - plate) / 2}" y="${(h - 3 - size * 1.26) / 2}" width="${plate}" height="${size * 1.26}" rx="2" fill="${colour}"/>
          <text x="${w / 2}" y="${(h - 3) / 2 + size * 0.35}" fill="${ink}" font-size="${size}">${box}</text>`
      } else {
        scene += `<rect rx="2" width="${w}" height="${h - 4}" fill="none" stroke="#53737c" stroke-dasharray="4 4"/>`
      }
      scene += '</g>'
    }
  })
  if (next) {
    const src = centre(from - 1)
    const dest = to ? centre(to - 1) : src < width / 2 ? width - 16 : 16
    const y = floor - stacks[from - 1].length * h
    const drop = to ? floor - (stacks[to - 1].length + 0.5) * h : 34
    const d = Math.min(w * 0.32, 25)
    const trolley = Math.min(d, 16)
    scene += `<g transform="translate(${src} 0)">
      <path fill="none" stroke="${accent}" stroke-width="1.6" d="M${-trolley} 17L${-d} ${y - 5}M${trolley} 17L${d} ${y - 5}"/>
      <rect fill="${accent}" x="${-trolley - 4}" y="4" width="${2 * trolley + 8}" height="17" rx="2"/>
      <rect fill="url(#stripe)" x="${-trolley - 2}" y="7" width="${2 * trolley + 4}" height="11"/>
      <rect fill="${accent}" x="${-d - 5}" y="${y - 7}" width="${2 * d + 10}" height="6"/>
    </g>`
    const start = src + (dest < src ? -1 : 1) * (d + 4)
    scene += `<path stroke="${accent}" stroke-width="2.5" stroke-dasharray="6 4" d="M${start} 34H${dest}V${drop}" fill="none"/>
      <path transform="translate(${dest} ${drop}) rotate(${to ? 90 : dest < src ? 180 : 0})" d="M7 0L-6 -7V7Z" fill="${accent}"/>`
  }
  svg.innerHTML = scene + '</g>'
}
