# YardHorizon

[Try YardHorizon · 在线体验](https://loaff123.github.io/yardhorizon/)

In the opening bay, boxes 6 and 7 block pickup 1. Where should 6 go? The first two schedules agree on five pickups. With six visible, the crane can send 6 to stack 4 in one schedule and stack 3 in the other. That distinction removes the last unavoidable extra move.

YardHorizon explores how much advance notice matters in a small container yard. A dispatcher knows a list of possible pickup orders. The next **k** requests, including the current one, are visible. Each collection reveals one more. Orders that still look alike must get exactly the same decisions. The solver tries every window size and identifies a group of orders that forces the worst penalty.

## Run the example

With Node 22.12 or later, run `node cli.mjs`. The solver works offline without packages. The first six windows show how the penalty falls.

```text
Full-information minima | 8 8 7 7 10 10
Visible | Worst extra | Total | Critical orders
1 | 2 | 53 | 1 2
2 | 1 | 52 | 1 2
3 | 1 | 51 | 1 2
4 | 1 | 51 | 1 2
5 | 1 | 51 | 1 2
6 | 0 | 50 | -
```

To run the browser lab locally, serve this directory with `python3 -m http.server 3000 --bind 127.0.0.1` and open [the lab](http://127.0.0.1:3000/). Module workers require HTTP or HTTPS. Use **Next move** or the replay slider. Compare orders 1 and 2 at windows 5 and 6. Select **Four-way conflict** and move from 1 to 2. The worst extra falls from 2 to 1 while the total rises from 29 to 30. The solver prioritises the worst penalty, then minimises the sum at that ceiling.

## Try your own bay

Paste this into **Edit input**, or save it as `bay.json`. It reconstructs the [six-box example](NOTICE.md) with a known order. The three relocations are 2 from stack 3 to 1, 4 from 3 to 2 and 6 from 2 to 1.

```json
{"height":3,"stacks":[[3],[5,6],[1,4,2]],"orders":[[1,2,3,4,5,6]]}
```

```sh
node cli.mjs --demo paper
node cli.mjs --demo cases/batches.json
node cli.mjs --json bay.json > plan.json
node cli.mjs --verify plan.json
node cli.mjs --csv quartet > windows.csv
```

* Use three keys exactly once and ordinary unsigned decimal integers. CLI files must be regular UTF-8 files up to 2 MB. Presets are `demo`, `paper`, `batches`, `trap` and `quartet`. Prefix a same-named file with `./`.
* Give 2–8 stacks, each **bottom to top**, with the same height limit of 2–6 tiers. Place each ID from 1 through n exactly once, for 2–24 boxes. Supply 1–12 distinct orders, each a permutation of the IDs. Only move the top blocker of the current target. Collect the target as soon as it is exposed.
* Download JSON to keep every window and replay. Each move is `[box, source, destination]`. Stack and order numbers start at one. Destination zero means collection. Verification replays all moves, checks agreement before branching and compares with a fresh canonical solution. A different tie choice can be legal and still fail this version check.
* Exit 1 covers invalid data, a physically impossible order or failed verification. Exit 2 means the search limit was reached with no conclusion. Try fewer orders or a smaller bay. Browser calculations run on the device. Refresh restores the opening example.

## Evidence and limits

On 120 synthetic bays, the exact policy improved the ordered pair of worst excess and total against a priority heuristic in 171 of 1,260 windows and tied in 1,089. It took more CPU time. The scenario list must contain the actual order for the guarantee to apply. A single possible order is known from the start. The model excludes travel time, arrivals, crane interference, special handling and dispatch safety. Results count moves. They cannot predict savings at a real terminal.

`npm test` runs the offline Node checks. The extended run below adds independent enumeration with Python 3.12, dense configurations, work limits and Chromium. Set `CHROMIUM` if the executable differs from `/usr/bin/chromium`. Only the browser tests require npm packages.

```sh
python3 -m venv .venv
npm ci --ignore-scripts --no-audit --no-fund
FULL=1 BROWSER_TESTS=1 PYTHON=.venv/bin/python sh tests/run.sh
```

See [technical report](REPORT.md), [test criteria](ACCEPTANCE.md), [sources](NOTICE.md) and [MIT licence](LICENSE).

---

## 简体中文

默认箱区里，6 号和 7 号箱挡住了要先提走的 1 号箱。前两种提箱顺序直到第六个请求才不同。窗口开到 6 时，调度者可以在两种顺序下分别把 6 号箱放到第 4 栈和第 3 栈，所有候选顺序都能达到各自预知全程时的最少翻箱次数。

**窗口包括当前提箱请求。** 每提走一箱就再揭示一个请求。调度者事先知道候选顺序清单，但只要已知请求完全一样，翻箱决策就必须一致。工具先将各顺序相对预知全程多出的次数取最大值并最小化，再在同一上限内最小化合计。选“四种顺序的冲突”，从窗口 1 切换到 2，最坏额外次数由 2 降至 1，合计却由 29 升至 30。

用 Node 22.12 以上运行 `node cli.mjs` 即可离线计算。运行 `node cli.mjs --demo paper` 复现论文图 2 的 3 次翻箱。网页的“编辑输入”接受上面的 JSON 样例。栈按从底到顶排列，箱号从 1 连续编号，每种顺序都要包含所有箱号各一次。支持 2–8 栈、2–6 层、2–24 箱和 1–12 种不同顺序。仅允许移动当前目标上方的栈顶箱，目标露出后立即提走。

下载 JSON 后用 `node cli.mjs --verify 文件名.json` 复核。每步依次记录箱号、来源栈和目标栈，目标栈 0 表示提走。退出码 1 表示输入、可行性或核验错误，2 表示超出搜索预算，结论未知。上方命令可复跑完整测试。网页在设备上计算，刷新会恢复默认示例。

对照实验使用合成箱区，精确法在 1,260 个窗口中优于优先级启发式 171 次，其余打平，但需要更多计算。保证只覆盖列出的候选顺序。这里计算的是翻箱次数，未模拟新增入场、吊机行程、设备干涉和现场安全限制。
