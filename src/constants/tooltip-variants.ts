export const TOOLTIP_VARIANTS = {
  inverted: {
    bg: 'var(--color-background-100)',
    base: 'text-foreground border variant-inverted',
  },
  default: {
    bg: 'var(--color-gray-1000)',
    base: 'text-gray-100',
  },
  error: {
    bg: 'var(--color-red-700)',
    base: 'text-gray-100 dark:text-gray-1000',
  },
  warning: {
    bg: 'var(--color-amber-700)',
    base: 'text-gray-1000 dark:text-gray-100',
  },
  success: {
    bg: 'var(--color-green-700)',
    base: 'text-gray-100 dark:text-gray-1000',
  },
  violet: {
    bg: 'var(--color-purple-700)',
    base: 'text-gray-100 dark:text-gray-1000',
  },
}

export const TOOLTIP_CONTENT_CLASS =
  'rounded-md! text-[0.8125rem] whitespace-pre-wrap break-words bg-(--popover-arrow-color)! shadow-tooltip! motion-safe:transition-colors'

export const TOOLTIP_WRAPPER_CLASS =
  '[--popover-arrow-radius:0.375rem]! max-sm:data-[position^=top]:px-1 max-sm:data-[position^=bottom]:px-1 max-sm:data-[position^=left]:ps-1 max-sm:data-[position^=right]:pe-1'

export type TooltipVariant = keyof typeof TOOLTIP_VARIANTS
