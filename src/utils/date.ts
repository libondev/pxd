import dayjs from 'dayjs/esm/index.js'
import dayjsDurationPlugin from 'dayjs/esm/plugin/duration/index.js'
import { dayjsMillisecondTokenPlugin } from './_internal/dayjs-millisecond-token.js'

export { dayjs, dayjsDurationPlugin, dayjsMillisecondTokenPlugin }

interface Result<T> {
  years: number[]
  months: number[]
  weeks: number[]
  dates: T[]
}

export function getAllDatesBetween(
  startDate: Date | string,
  endDate: Date | string,
  format?: 'string',
): Result<string>
export function getAllDatesBetween(
  startDate: Date | string,
  endDate: Date | string,
  format?: 'object',
): Result<Date>
export function getAllDatesBetween(
  startDate: Date | string,
  endDate: Date | string,
  format: 'string' | 'object' = 'string',
): Result<string | Date> {
  const start = dayjs(startDate)
  const end = dayjs(endDate)

  if (!start.isValid() || !end.isValid()) {
    throw new TypeError('Invalid date input')
  }

  const startDateNormalized = start.isAfter(end) ? end : start
  const endDateNormalized = start.isAfter(end) ? start : end

  const startOfStart = startDateNormalized.startOf('day')
  const startOfEnd = endDateNormalized.startOf('day')
  const daysDiff = startOfEnd.diff(startOfStart, 'day')

  const dates = Array.from({ length: daysDiff + 1 }, (_, index) => {
    return startOfStart.add(index, 'day')
  })

  const yearsSet = new Set<number>()
  const monthsSet = new Set<number>()
  const weeksSet = new Set<number>()

  dates.forEach((date) => {
    yearsSet.add(date.year())
    monthsSet.add(date.month() + 1)
    weeksSet.add(date.day())
  })

  const formattedDates = dates.map((date) => {
    return format === 'object' ? date.toDate() : date.format('YYYY-MM-DD')
  })

  return {
    years: Array.from(yearsSet),
    months: Array.from(monthsSet),
    weeks: Array.from(weeksSet),
    dates: formattedDates,
  }
}
