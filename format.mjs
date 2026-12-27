// Inputs and reports consist solely of named fields, arrays and small natural
// numbers. Skip quoted JSON tokens while counting keys and bounding nesting.
export function parse(text) {
  if (typeof text !== 'string' || text.length > 2000000) throw Error('input')
  const bare = text.replace(/"(?:[^"\\]|\\.)*"/g, '')
  if (/[.eE+-]/.test(bare)) throw Error('input')
  let depth = 0,
    keys = 0
  for (const c of bare) {
    if (c === '[' || c === '{') depth++
    if (c === ']' || c === '}') depth--
    if (depth > 12) throw Error('input')
    if (c === ':') keys++
  }
  let value
  try {
    value = JSON.parse(text, (_, v) => {
      if (v && !Array.isArray(v) && typeof v === 'object') keys -= Object.keys(v).length
      return v
    })
  } catch {
    throw Error('input')
  }
  if (keys !== 0) throw Error('input')
  return value
}
