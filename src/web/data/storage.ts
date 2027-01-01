// What the phone remembers. If the browser will not keep it, the app still works until a reload.
const memory = new Map<string, string>()

export function load<T>(key: string, fallback: T): T {
  try {
    const found = localStorage.getItem(`mp.${key}`) ?? memory.get(key)
    return found === undefined || found === null ? fallback : (JSON.parse(found) as T)
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown): void {
  const text = JSON.stringify(value)
  memory.set(key, text)
  try {
    localStorage.setItem(`mp.${key}`, text)
  } catch {
    // Full or blocked. The copy in memory stands in.
  }
}
