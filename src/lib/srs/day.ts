const DAY_START_HOUR = 4

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Local YYYY-MM-DD of `at` minus 4 hours (the study day starts at 04:00). */
export function studyDay(at: Date): string {
  const d = new Date(at.getFullYear(), at.getMonth(), at.getDate(), at.getHours() - DAY_START_HOUR, at.getMinutes())
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The next local 04:00 strictly after `at`. */
export function nextDayStart(at: Date): Date {
  const today = new Date(at.getFullYear(), at.getMonth(), at.getDate(), DAY_START_HOUR)
  if (today.getTime() > at.getTime()) return today
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1, DAY_START_HOUR)
}

function utcDay(s: string): number {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** Whole calendar days from a to b (b - a) for YYYY-MM-DD strings; DST-safe. */
export function daysBetween(a: string, b: string): number {
  return Math.round((utcDay(b) - utcDay(a)) / 86_400_000)
}

/** The YYYY-MM-DD string one calendar day before `day`. */
export function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}
