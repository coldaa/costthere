// The phone's own calendar day, as YYYY-MM-DD. No timeZone is passed, so the
// browser's zone applies: a trip can cross countries, and the traveller's phone
// follows them.
export function todayOnThisPhone(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
