const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh'

const vietnamDatePartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: VIETNAM_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const vietnamDateTimePartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: VIETNAM_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function getPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((part) => part.type === type)?.value ?? ''
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0')
}

function getVietnamDateParts(date: Date) {
  const parts = vietnamDatePartsFormatter.formatToParts(date)
  return {
    year: getPart(parts, 'year'),
    month: getPart(parts, 'month'),
    day: getPart(parts, 'day'),
  }
}

export function getVietnamTodayIso(date: Date = new Date()): string {
  const { year, month, day } = getVietnamDateParts(date)
  return `${year}-${month}-${day}`
}

export function getVietnamMonthRangeIso(date: Date = new Date()): { from: string; to: string } {
  const { year, month } = getVietnamDateParts(date)
  const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate()
  return {
    from: `${year}-${month}-01`,
    to: `${year}-${month}-${padTwo(lastDay)}`,
  }
}

export function formatVietnamDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const parts = vietnamDateTimePartsFormatter.formatToParts(date)
  const hour = getPart(parts, 'hour')
  const minute = getPart(parts, 'minute')
  const day = getPart(parts, 'day')
  const month = getPart(parts, 'month')
  const year = getPart(parts, 'year')
  return `${hour}:${minute} ${day}/${month}/${year}`
}

export function formatDurationSeconds(value: number | null): string {
  if (value === null) return '—'
  const totalSeconds = Math.max(0, Math.floor(value))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) {
    return `${hours}:${padTwo(minutes)}:${padTwo(seconds)}`
  }
  return `${padTwo(minutes)}:${padTwo(seconds)}`
}
