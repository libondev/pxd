import type { Nullable } from '../types/shared/utils'
import { isNil } from '../utils/is.js'

const INTEGER_REGEX = /^-?\d+$/
const FLOATING_REGEX = /^-?\d+\.?\d*/

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()
}

/** 'kabab-case' -> 'Kabab Case' */
export function humanize(text: string) {
  return text.replace(/-/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
}

// Components that do not actively declare boolean values may pass an empty string.
export function isTruthyProp(value: unknown): boolean {
  return Boolean(value) || value === ''
}

export function clampValue(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max)
}

export function toArray(value: unknown) {
  if (isNil(value)) {
    return []
  }

  if (Array.isArray(value)) {
    return value
  }

  if (value instanceof Set) {
    return Array.from(value)
  }

  if (value instanceof Map) {
    return Array.from(value.entries())
  }

  return [value]
}

export function toNumber(value: unknown) {
  if (isNil(value)) {
    return 0
  }

  if (typeof value === 'number') {
    return value
  }

  return Number(value)
}

export function getCssUnitValue(value: Nullable<string | number>, fallbackValue?: string): string {
  if (isNil(value) || value === '') {
    return fallbackValue!
  }

  if (typeof value === 'number' || INTEGER_REGEX.test(String(value))) {
    return `${String(value)}px`
  }

  return String(value)
}

export function parseUnitValue(target: string | number) {
  if (typeof target === 'string') {
    const string = String(target)
    const value = string.match(FLOATING_REGEX)?.[0] || ''
    const unit = string.slice(value.length)

    return {
      number: Number.parseFloat(value),
      unit,
    }
  }

  return {
    number: target,
    unit: '',
  }
}
