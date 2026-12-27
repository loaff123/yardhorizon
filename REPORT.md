# What the next pickup tells you

In the demo the crane should move box 6 to stack 3 when only pickup 1 is visible. For order 1, an equally informed planner cannot simply copy the best fully informed route to stack 4 without committing the other still possible orders to the same first move. Orders 1 and 2 coincide through pickup 5. At pickup 6 one requests 11 and the other 9. With a six-request window those orders can be distinguished before moving box 6. With a five-request window, the information arrives one collection too late.

## Decision problem

The [restricted relocation literature](NOTICE.md) motivates the bay and its top-only moves. The stochastic literature studies partial information, including batch revelation. Here the input is a short explicit list of distinct complete orders. A teaching or scenario-analysis use is a hypothesis. No operational trial was conducted.

Let Oᵢ be the minimum number of relocations if order i is known from the outset, and Cᵢ be the number used by a policy. We minimise the pair **(maxᵢ(Cᵢ − Oᵢ), Σᵢ Cᵢ)** lexicographically. A fixed collection costs zero. At t completed pickups the observed history consists of the first min(n, t+k) requests. There is no new information between relocations. All orders sharing that history must agree until the next pickup. A larger window can always simulate a smaller one by ignoring information.

The sum counts one run of each scenario. No probabilities are estimated. Minimising the sum at a fixed worst penalty would also minimise the mean for equally weighted orders. The sum can rise when a tighter worst penalty becomes possible.

## Why the solver works

**Capacity.** With S stacks of height H and m boxes left, every stack holds at least D = m − H(S−1) boxes. Before a collection the target must be exposed on tier p, counted from 1 at the bottom. The other stacks must accommodate m−p boxes, so p ≥ D is necessary and sufficient to clear the blockers. Every relocation lands above D, and D decreases by one with every collection. An unmoved box keeps its original tier. If its initial tier is too low for its scheduled collection it could never have been moved earlier, since even a blocker being moved must be above the earlier threshold. Check each initial tier against its threshold in every order. This also proves any sequence of legal blocker placements can continue on an accepted input.

**Single schedule.** The engine sorts stacks for memo keys. Relabelling stacks preserves costs, so only the first empty destination needs to be searched. Physical stack numbers stay in the replay. The remaining box set determines the pickup index. Iterative deepening starts at a lower bound. A search within a cap either finds the exact best value or proves the required cost exceeds the cap. Failed calls store only lower bounds. To improve an incumbent of b, a relocation must lead to a continuation costing at most b−2. At most n(n−1)/2 relocations are possible because each blocker can move at most once per pickup.

**Matching bound.** Starting from the current bay, process requests in order. Discard each exposed target and the blockers above it. Skip boxes already discarded. This leaves exactly the previously untouched boxes, since a top blocker only moves when uncovering a target below. Each discarded blocker must move once. For a blocker never to move again, it must land over untouched boxes that all depart later. Give each free slot the earliest departure rank of its stack, or a value beyond n in an empty stack. Ignore boxes moved earlier, and ignore the placement order within destinations. Both relaxations can only increase the number of safe placements. Match the latest-departing blocker with the safest available slot if possible. If it fits, exchanging its slot with any easier blocker preserves that other match. If it cannot fit, it is unmatched in every matching of the remaining items. Each unmatched unit therefore forces at least one additional relocation. The discarded groups are disjoint, so these lower bounds add.

**Shared decisions.** For each window, increase an integer ceiling R from zero. At a node with g compatible orders and r shared relocations already made, each order i can spend Oᵢ + R − r more. Cache by the bay, compatible IDs and R − r. Try all legal destinations up to symmetry. A relocation adds g to the sum and reduces room by one. A collection partitions the group by the newly observed prefix and adds the independent child minima, each subject to the same inherited ceiling. One remaining order uses the single-schedule solver. Induction over the remaining collections and blockers proves the cost recursion. The first feasible ceiling is optimal. A second walk emits a deterministic plan using the same ties. The first compatible order helps sort candidates, and every indistinguishable scenario receives the same chosen move.

**Critical orders.** At a positive optimum R, drop an order if the remainder still fails at R−1. Once a deletion permits R−1, later deletions cannot make it fail. The survivors alone force R, and removing any one lowers their worst penalty. Other such groups may exist and may be smaller. The solver returns one inclusion-minimal group. The table numbers refer to the original order list.

**Cost.** For m remaining labels there are at most m! times the number of weak compositions of m into S parts before capacity and symmetry reductions, for any given order suffix. Groups follow the order prefix tree. Remaining budgets add a quadratic factor in n, and multiple windows and subset searches repeat work. Search can be exponential. A shared limit of 240,000 charged visits covers uncached single-order work and shared decisions, including reconstruction and witness searches. Budget exhaustion raises an error and produces no partial claim. The amount of time and memory used within this limit can vary.

## Independent checks

| Test | Input | Outcome |
|---|---|---|
| [Paper](NOTICE.md) | 3 stacks, 3 tiers, 6 boxes | Recovered the three specified relocations in Figure 2 |
| [Batch example](cases/batches.json) | Figure 4b, all 3! × 2! orders | 26 moves across 12 orders at every window. The mean coincides with the published batch value 13/6. The policies and objectives differ |
| [Python enumeration](oracle.json) | Seed 734921, 250 generated plus 2 fixed cases | 54,953 complete paths, all 1,516 windows agree, including 110 critical deletions |
| [Lower bound](bound.json) | Every six-box priority arrangement in 3 × 3 | All 7,200 optima agree. Among 9,003 nonempty states the bound was tight in 8,097, stronger than the blocker count in 1,830, and never too high |
| [Dense stacks](dense.json) | All ordered arrangements with zero or one empty slot in 2 × 3 and 3 × 3 | 151,488 feasible and 333,312 infeasible. All capacity decisions agree with direct play |
| [Regression](tests/check.mjs) | 300 label, stack and order permutations, 29 bad inputs, 18 damaged plans | Objective pairs preserved, errors rejected. A separate full-information substitution fails the history check |

The Python checker enumerates all paths separately, sorts orders lexicographically, then joins neighbouring path sets on the moves before their histories diverge. Every prefix class is contiguous in that sort. This approach counts compatible tuples independently of the production recursion. The CLI checks the moves and shared decisions with a numeric replay and then recomputes the complete canonical report. Replay alone cannot certify optimality or a minimal witness. Verification cannot establish who created the report.

Two counterexamples matter. In **trap**, optimising the two initial branches separately yields (1, 27) and (2, 17). The global ceiling of two lets the first spend only 26, reducing the combined cost from 44 to 43. In [quartet](cases/quartet.json) every proper nonempty subset has worst penalty below two at k=1. All four orders together force two. Increasing k to two changes (2, 29) to (1, 30). A pairwise check would miss the conflict.

## Measurements and limits

[Comparison](comparison.json) and [raw timings](bench.json) use the same 120 synthetic four-stack bays, seeds 1–120, 9–12 boxes and 3–6 orders, all windows. Each method gets 60 CPU seconds. The shortest rule chooses the least filled stack. The priority rule minimises the number of compatible orders requiring another move of this blocker, then the sum of absolute rank gaps to the earliest box below. Remaining ties go left. All three strategies passed independent replay over 5,674 paths each.

| Method | Zero-penalty windows of 1,260 | Sum of all per-order costs | Batch CPU ms | Wall ms |
|---|---:|---:|---:|---:|
| Shortest | 294 | 32,570 | 24.56 | 21.16 |
| Priority | 1,039 | 28,866 | 45.40 | 27.90 |
| Exact | 1,182 | 28,385 | 879.08 | 661.99 |

Exact improved the objective pair against shortest in 958 windows and priority in 171. The rest tied. Relative to priority, 36 individual paths used an extra move. At seed 88, k=2, worst penalty fell from two to one but the total increased from 42 to 43. These windows share inputs. Totals describe this corpus only. The exact solver also performs internal checks and extracts witnesses. Timings include that work and exclude independent replay. Fixed method order, short runs and a shared process make small timing differences unreliable.

[Stress and ablation](stress.json) used Node 24.22.3 on Linux x64, AMD EPYC 9V74. The opening example took 43.74 ms. All six 18-box stride cases finished in under 0.8 s each with matching. The blocker-only version exhausted its budget at stride 7. On the other five it returned identical reports and ran faster. At stride 1 matching reduced visits from 161,738 to 88,458 but took 779 ms versus 370 ms. The 24-box stride-1 case stopped at the work limit. Cumulative process high water was 227.42 MiB including that stop. Tests enforce the resource thresholds rather than exact timings.

[Browser checks](tests/browser.mjs) exercise the project subpath with Chromium 156 at widths 1280, 390 and 320. Tests include mobile emulation, keyboard, cancellation, errors, reload, language changes, downloads, resource checks and axe scans. The 390 run compares every rendered stack and visible request list to the replay at every step of the presets and a custom case. No physical handset, screen reader or other browser engine was tested. No port productivity or safety claim follows.
