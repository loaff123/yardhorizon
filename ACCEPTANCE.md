# Pre-run gates

* On every rolling window k from 1 through n, minimise worst excess relocations above each order's full-information minimum, then total relocations at that common ceiling. Return replayable moves for each order. Orders sharing the observed prefix through pickup t+k (t collected) must use identical moves up through the next pickup. Show the first k with zero worst excess. Distinguish invalid data, physically full bays with insufficient buffer and work stops. Only move a top blocker of the current target.
* Reproduce Galle, Barnhart and Jaillet (2017 manuscript) Figure 2. Three tiers with [[3],[5,6],[1,4,2]], pickup 1..6 requires 3 relocations. Independent enumeration on ≥200 small cases, ≥1,000 window comparisons including ties and shared histories. Require exact agreement and legal replays. Reject a deliberately clairvoyant policy even if every path in isolation works. Test ≥12 other damaged reports and ≥20 invalid inputs. Check monotonicity, relabelling and stack permutations.
* Compare with a simple shortest-stack rule and a priority-aware heuristic based only on compatible orders, same inputs and horizons. Record seeds, per-case results, CPU and wall time for ≥100 generated feasible bays of 9–12 boxes and 3–6 schedules. Allow 60 CPU seconds per method per measured batch. No superiority threshold. Publish adverse cases. Run an 18-box 6-order stress case and a hard cutoff counterexample. Per-case ceilings of 10 seconds and 384 MiB process RSS for the default demo, measured batch cases and named stress case. Fail closed on search exhaustion.
* Offline CLI, bilingual teaching lab, explicit reveal history, step-through choices, custom input, exports. Test /yardhorizon/ at 1280, 390 and 320 with keyboard, touch, edit, refresh, download replay, no console or asset errors and axe checks. Independent review, clean rebuild and checked recovery. Live deployment assessed separately.

## Extension following first replay

Explain each positive worst excess with one inclusion-minimal set of orders that alone forces that value. Check its value and every one-order deletion independently on the small oracle corpus. Keep earlier gates. Include a multi-order example where no pair suffices if one is found.

## Dense bay review

A universal free-slot guarantee would exclude some solvable orders. Extend the domain up to full occupancy and compare the per-order tier condition, including both feasible and impossible outcomes, against direct play on every priority arrangement of a 2 by 3 bay. Require the full bay with top-first requests to work.
