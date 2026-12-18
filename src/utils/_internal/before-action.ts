import type { ComponentBeforeAction } from '../../types/shared/props'

// Only an explicit `false` cancels; thrown errors and rejected promises cancel as well.
export function runBeforeAction<Args extends unknown[]>(
  action: ((...args: Args) => boolean | void) | undefined,
  ...args: Args
): boolean
export function runBeforeAction<Args extends unknown[]>(
  action: ComponentBeforeAction<Args> | undefined,
  ...args: Args
): boolean | Promise<boolean>
export function runBeforeAction<Args extends unknown[]>(
  action: ComponentBeforeAction<Args> | undefined,
  ...args: Args
): boolean | Promise<boolean> {
  if (!action) {
    return true
  }

  let result: boolean | void | PromiseLike<boolean | void>

  try {
    result = action(...args)
  } catch {
    return false
  }

  if (result && typeof (result as PromiseLike<boolean | void>).then === 'function') {
    return Promise.resolve(result).then(
      (allowed) => allowed !== false,
      () => false,
    )
  }

  return result !== false
}
