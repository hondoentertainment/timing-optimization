import ICAL from 'ical.js'

/** One meeting or appointment, cut to the period that was asked for. */
export interface CalendarEvent {
  title: string
  start: Date
  end: Date
}

const DAY = 86_400_000
/** Enough for a daily event that began decades ago; stops a broken rule from looping. */
const MAX_REPEATS = 20_000

/**
 * Reads the timed events of a calendar file that fall between two moments.
 * Repeats, moved and cancelled dates, and time zones are followed. All-day
 * events are left out, because a birthday does not take 24 hours.
 */
export function readCalendar(text: string, from: Date, to: Date): CalendarEvent[] {
  // Lines before the calendar (a mail header, a byte order mark) are not ours.
  const begin = text.indexOf('BEGIN:VCALENDAR')
  if (begin === -1) throw new Error('This file is not a calendar')

  const parsed = ICAL.parse(text.slice(begin)) as unknown[]
  const calendars = (typeof parsed[0] === 'string' ? [parsed] : parsed) as unknown[][]
  const found: CalendarEvent[] = []

  for (const jcal of calendars) {
    const calendar = new ICAL.Component(jcal as never)
    for (const zone of calendar.getAllSubcomponents('vtimezone')) {
      ICAL.TimezoneService.register(new ICAL.Timezone(zone))
    }

    const events = calendar.getAllSubcomponents('vevent').map((v) => new ICAL.Event(v))
    const changed = events.filter((e) => e.isRecurrenceException())
    for (const event of events) {
      if (event.isRecurrenceException()) continue
      for (const e of changed) if (e.uid === event.uid) event.relateException(e)
      collect(event, from, to, found)
    }
    // A shared single date arrives without the series it belongs to.
    const series = new Set(events.filter((e) => !e.isRecurrenceException()).map((e) => e.uid))
    for (const e of changed) if (!series.has(e.uid)) add(e, e.startDate, e.endDate, from, to, found)
  }
  return found.sort((a, b) => a.start.getTime() - b.start.getTime())
}

function collect(event: ICAL.Event, from: Date, to: Date, found: CalendarEvent[]) {
  if (!event.startDate) return
  if (!event.isRecurring()) {
    add(event, event.startDate, event.endDate, from, to, found)
    return
  }
  const dates = event.iterator()
  // A date can be moved into the period from a little after it.
  const last = to.getTime() + 31 * DAY
  for (let i = 0; i < MAX_REPEATS; i++) {
    const next = dates.next()
    if (!next || next.toJSDate().getTime() > last) return
    const { item, startDate, endDate } = event.getOccurrenceDetails(next)
    add(item, startDate, endDate, from, to, found)
  }
}

function add(
  event: ICAL.Event,
  start: ICAL.Time,
  end: ICAL.Time,
  from: Date,
  to: Date,
  found: CalendarEvent[],
) {
  if (start.isDate) return
  if (String(event.component.getFirstPropertyValue('status')).toUpperCase() === 'CANCELLED') return
  const startsAt = Math.max(start.toJSDate().getTime(), from.getTime())
  const endsAt = Math.min(end.toJSDate().getTime(), to.getTime())
  if (endsAt <= startsAt) return
  found.push({
    title: event.summary?.trim() || 'Untitled event',
    start: new Date(startsAt),
    end: new Date(endsAt),
  })
}
