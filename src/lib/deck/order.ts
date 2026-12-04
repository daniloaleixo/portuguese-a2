export function roundRobin(byTopic: string[][]): string[] {
  const out: string[] = []
  const longest = Math.max(0, ...byTopic.map((t) => t.length))
  for (let i = 0; i < longest; i++) {
    for (const topic of byTopic) if (i < topic.length) out.push(topic[i])
  }
  return out
}

/** Kept headwords keep their first position (deduped, case-insensitive), removed ones drop out, new ones append in round-robin order. */
export function mergeOrder(existing: string[], headwordsByTopic: string[][]): string[] {
  const lower = headwordsByTopic.map((t) => t.map((h) => h.toLowerCase()))
  const current = new Set(lower.flat())
  const kept = [...new Set(existing.map((h) => h.toLowerCase()))].filter((h) => current.has(h))
  const seen = new Set(kept)
  const added = roundRobin(lower.map((t) => t.filter((h) => !seen.has(h))))
  return [...kept, ...added]
}
