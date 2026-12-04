export function fakeStorage(initial: Record<string, string> = {}) {
  const m = new Map<string, string>(Object.entries(initial))
  return {
    map: m,
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => {
      m.set(k, v)
    },
    get length() {
      return m.size
    },
    key: (i: number) => [...m.keys()][i] ?? null,
  }
}
