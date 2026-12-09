import type { PluginFunc } from 'dayjs/esm/index.js'

export interface MillisecondTokenOptions {
  maxDigits?: number
}

type FormatMethod = (formatStr?: string, ...args: unknown[]) => string

interface DayjsLike {
  millisecond?: () => number
}

interface DurationLike {
  milliseconds?: () => number
}

const MIN_DIGITS = 1
const MAX_DIGITS = 3
const MAX_MILLISECONDS = 999
const MILLISECOND_TOKEN_RE = /S+/g

function clampMaxDigits(maxDigits?: number): number {
  const value = maxDigits ?? MAX_DIGITS
  if (Number.isNaN(value)) {
    return MAX_DIGITS
  }

  return Math.max(MIN_DIGITS, Math.min(MAX_DIGITS, value))
}

function normalizeMilliseconds(value: number): string {
  if (!Number.isFinite(value)) {
    return '000'
  }

  return String(Math.min(MAX_MILLISECONDS, Math.floor(Math.abs(value)))).padStart(MAX_DIGITS, '0')
}

function replaceMillisecondTokens(formatStr: string, ms: number, maxDigits: number): string {
  const padded = normalizeMilliseconds(ms)
  return formatStr.replace(MILLISECOND_TOKEN_RE, (token) =>
    padded.slice(0, Math.min(token.length, maxDigits)),
  )
}

function patchFormat<T extends object>(
  proto: T,
  getMs: (instance: T) => number,
  maxDigits: number,
): void {
  const original = Reflect.get(proto, 'format') as FormatMethod | undefined
  if (typeof original !== 'function') {
    return
  }

  Reflect.set(proto, 'format', function (this: T, formatStr?: string, ...args: unknown[]): string {
    if (typeof formatStr !== 'string' || !formatStr.includes('S')) {
      return original.call(this, formatStr, ...args)
    }

    const processed = replaceMillisecondTokens(formatStr, getMs(this), maxDigits)
    return original.call(this, processed, ...args)
  })
}

function getDurationPrototype(dayjsFactory: Parameters<PluginFunc>[2]): DurationLike | null {
  if (typeof dayjsFactory.duration !== 'function') {
    return null
  }

  try {
    const sample = dayjsFactory.duration(0)
    if (!sample || typeof sample !== 'object') {
      return null
    }

    return Object.getPrototypeOf(sample) as DurationLike | null
  } catch {
    return null
  }
}

export const dayjsMillisecondTokenPlugin: PluginFunc<MillisecondTokenOptions> = (
  options,
  DayjsClass,
  dayjsFactory,
) => {
  const maxDigits = clampMaxDigits(options?.maxDigits)

  patchFormat<DayjsLike>(
    DayjsClass.prototype,
    (instance) => instance.millisecond?.() ?? 0,
    maxDigits,
  )

  const durationProto = getDurationPrototype(dayjsFactory)
  if (durationProto) {
    patchFormat<DurationLike>(
      durationProto,
      (instance) => instance.milliseconds?.() ?? 0,
      maxDigits,
    )
  }
}
