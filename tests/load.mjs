// Round-robin loading. Every order starts with four common requests.
// Rotate the remaining queue to generate six scenarios.
export function bay(n, stride) {
  const stacks = Array.from({ length: 5 }, () => [])
  const order = Array.from({ length: n }, (_, i) => {
    stacks[i % 5].push(i + 1)
    return ((i * stride) % n) + 1
  })
  const orders = Array.from({ length: 6 }, (_, j) => [
    ...order.slice(0, 4),
    ...order.slice(4 + j),
    ...order.slice(4, 4 + j),
  ])
  return { height: n === 18 ? 5 : 6, stacks, orders }
}
