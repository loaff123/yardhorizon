import { solve } from './engine.mjs'

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ report: solve(data) })
  } catch (error) {
    const code = ['input', 'capacity', 'budget'].includes(error?.message) ? error.message : 'failure'
    self.postMessage({ code })
  }
}
