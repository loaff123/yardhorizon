"""Independent exhaustive test. Run from src with python3 -B tests/oracle.py."""

import json
import random
import subprocess
from collections import Counter, defaultdict
from itertools import pairwise

SEED = 734921
FIGURE_2 = dict(height=3, stacks=[[3], [5, 6], [1, 4, 2]], orders=[[1, 2, 3, 4, 5, 6]])
# At k=1 the two groups of orders can make different first decisions.
TRADEOFF = dict(
    height=5,
    stacks=[[1, 2, 3, 4], [5, 6, 7, 8], [9, 10]],
    orders=[
        [1, 9, 6, 8, 4, 2, 5, 7, 10, 3],
        [1, 4, 8, 3, 6, 5, 9, 7, 2, 10],
        [1, 7, 2, 10, 5, 6, 3, 9, 8, 4],
        [5, 10, 6, 9, 7, 1, 8, 3, 4, 2],
        [5, 8, 3, 6, 10, 2, 9, 7, 4, 1],
    ],
)


def cases():
    rng = random.Random(SEED)
    for n in range(4, 9):
        for i in range(50):
            width = rng.choice([2, 3, 3, 3, 4] if n <= 6 else [3, 3, 4])
            height = rng.randint(max(2, 1 + (n - 2) // (width - 1)), 6 if width == 2 else 4)
            stacks = [[] for _ in range(width)]
            labels = list(range(1, n + 1))
            for box in rng.sample(labels, n):
                rng.choice([s for s in stacks if len(s) < height]).append(box)
            # Reuse several early pickups, often starting with a blocked box.
            first = rng.choice([s[0] for s in stacks if s])
            rest = [x for x in labels if x != first]
            prefix = [first] + rng.sample(rest, rng.randrange(n - 2))
            orders = []
            count = rng.randint(3, 6)
            while len(orders) < count:
                p = prefix if len(orders) < 2 else ([first] if i % 2 else [])
                remaining = [x for x in labels if x not in p]
                order = p + rng.sample(remaining, len(remaining))
                if order not in orders:
                    orders.append(order)
            rng.shuffle(orders)
            yield dict(height=height, stacks=stacks, orders=orders)


def paths(stacks, height, order, turns=(), destinations=()):
    """Enumerate complete legal paths for ONE known order, without any pruning.

    The current pickup uniquely determines the source stack. The sequence of
    destinations before each retrieval therefore specifies the entire path.
    """
    if not order:
        yield turns
        return
    source = next(s for s in stacks if order[0] in s)
    box = source.pop()
    if box == order[0]:
        yield from paths(stacks, height, order[1:], turns + (destinations,))
    else:
        for j, stack in enumerate(stacks, 1):
            if stack is not source and len(stack) < height:
                stack.append(box)
                yield from paths(stacks, height, order, turns, destinations + (j,))
                stack.pop()
    source.append(box)


def common_turns(a, b, k):
    first_difference = next(i for i, (x, y) in enumerate(zip(a, b)) if x != y)
    return max(0, first_difference + 1 - k)


def optimum(rows, k):
    """Count compatible tuples of paths, retaining every possible score.

    Sort by pickup order. Every set of orders sharing a prefix is contiguous,
    so checking each pair of neighbours enforces all information constraints.
    Only the turns shared with the next neighbour matter for the next join.
    """
    rows = sorted(rows)
    overlap = [0] + [common_turns(a[0], b[0], k) for a, b in pairwise(rows)] + [0]
    counts = Counter({((), 0, 0): 1})
    for (_, options, minimum), left, right in zip(rows, overlap, overlap[1:]):
        index = defaultdict(Counter)
        for path, cost in options:
            index[path[:left]][path[:right], cost] += 1
        joined = Counter()
        for (previous, worst, total), ways in counts.items():
            for (shared, cost), multiplicity in index[previous].items():
                joined[shared, max(worst, cost - minimum), total + cost] += ways * multiplicity
        counts = joined
    key = min(counts)
    return key[1:], counts[key]


def replay(case, k, plans):
    """Simulate actual triples from scratch and check equality at every reveal."""
    decisions = {}
    costs = []
    for order, moves in zip(case["orders"], plans, strict=True):
        stacks = [s[:] for s in case["stacks"]]
        pickup = cost = 0
        turn = []
        for box, source, dest in moves:
            assert all(type(x) is int for x in (box, source, dest))
            assert 1 <= source <= len(stacks) and 0 <= dest <= len(stacks)
            stack = stacks[source - 1]
            assert order[pickup] in stack and stack[-1] == box
            stack.pop()
            turn.append((box, source, dest))
            if dest:
                assert box != order[pickup] and dest != source
                assert len(stacks[dest - 1]) < case["height"]
                stacks[dest - 1].append(box)
                cost += 1
            else:
                assert box == order[pickup]
                key = pickup, tuple(order[:pickup + k])
                assert decisions.setdefault(key, turn) == turn, "clairvoyant choice"
                turn = []
                pickup += 1
        assert pickup == len(order) and not any(stacks)
        costs.append(cost)
    return costs


def enumerate_case(case):
    rows = []
    for order in case["orders"]:
        options = [(p, sum(map(len, p))) for p in paths(case["stacks"], case["height"], order)]
        rows.append((order, options, min(cost for _, cost in options)))
    return rows


def check(case, report, stats):
    rows = enumerate_case(case)
    minima = [r[2] for r in rows]
    n = len(rows[0][0])
    assert report["input"] == case and report["oracle"] == minima
    assert len(report["windows"]) == n
    previous = (float("inf"), float("inf"))
    zero_at = None
    for k, w in enumerate(report["windows"], 1):
        score, count = optimum(rows, k)
        costs = replay(case, k, w["plans"])
        worst = max(c - m for c, m in zip(costs, minima))
        assert w["k"] == k and costs == w["costs"]
        assert score == (worst, sum(costs)) == (w["worst"], w["total"]), (k, score, w)
        if worst:
            ids = w["witness"]
            assert len(ids) >= 2 and ids == sorted(set(ids)) and 1 <= ids[0] <= ids[-1] <= len(rows)
            conflict = [rows[j-1] for j in ids]
            assert optimum(conflict, k)[0][0] == worst
            for j in range(len(ids)):
                assert optimum(conflict[:j]+conflict[j+1:], k)[0][0] < worst
                stats["witnessDeletions"] += 1
        else:
            assert w["witness"] == []
        assert score <= previous
        previous = score
        if worst == 0 and zero_at is None:
            zero_at = k
        stats["windows"] += 1
        stats["tiedOptima"] += count > 1
        stats["positiveRegret"] += worst > 0
        stats["sharedHistory"] += len({tuple(o[:k]) for o in case["orders"]}) < len(rows)
    assert previous == (0, sum(minima)) and report["zeroAt"] == zero_at
    stats["multipleRoots"] += len({o[0] for o in case["orders"]}) > 1
    stats["paths"] += sum(len(r[1]) for r in rows)
    if case == FIGURE_2:
        assert minima == [3]
    if case == TRADEOFF:
        branches = [optimum(group, 1)[0] for group in (rows[:3], rows[3:])]
        assert branches == [(1, 27), (2, 17)]
        assert optimum(rows, 1)[0] == (2, 43)
        # Full-information paths are each legal but cannot be paired at k=1.
        try:
            replay(case, 1, report["windows"][-1]["plans"])
        except AssertionError as error:
            assert str(error) == "clairvoyant choice"
        else:
            raise AssertionError("missed clairvoyant choice")


def main():
    if not __debug__:
        raise RuntimeError("Run without -O to enable assertions")
    batch = list(cases()) + [FIGURE_2, TRADEOFF]
    script = """
      import fs from 'node:fs';
      import {solve} from './engine.mjs';
      const cases = JSON.parse(fs.readFileSync(0, 'utf8'));
      process.stdout.write(JSON.stringify(cases.map(input => solve(input))));
    """
    result = subprocess.run(["node", "--input-type=module", "-e", script], check=True,
                            input=json.dumps(batch), text=True, stdout=subprocess.PIPE)
    stats = Counter(seed=SEED, generated=len(batch) - 2, fixtures=2)
    for case, report in zip(batch, json.loads(result.stdout), strict=True):
        try:
            check(case, report, stats)
        except Exception as error:
            raise AssertionError(json.dumps(case)) from error
    assert stats["windows"] >= 1000 and stats["positiveRegret"] > 0
    assert min(stats["tiedOptima"], stats["multipleRoots"], stats["sharedHistory"]) > 0
    print(json.dumps(stats, sort_keys=True))


if __name__ == "__main__":
    main()
