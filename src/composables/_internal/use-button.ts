import type { ButtonVariant } from '../../types/components/button'
import type { ComponentAlign, ComponentShape, ComponentSizeWithXxs } from '../../types/shared/props'
import type { MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import { BASIC_HEIGHTS, SIZE_TEXT_CLASS } from '../../constants/size.js'
import { useButtonGroupContext } from '../../contexts/button.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { isTruthyProp } from '../../utils/format.js'
import { useTailwindVariant } from './use-tailwind-variant.js'

interface UseButtonOptions {
  variant?: MaybeRefOrGetter<ButtonVariant | undefined>
  size?: MaybeRefOrGetter<ComponentSizeWithXxs | undefined>
  shape?: MaybeRefOrGetter<ComponentShape | undefined>
  align?: MaybeRefOrGetter<ComponentAlign | undefined>
  iconOnly?: MaybeRefOrGetter<boolean | undefined>
  fullWidth?: MaybeRefOrGetter<boolean | undefined>
  disabled?: MaybeRefOrGetter<boolean | undefined>
  loading?: MaybeRefOrGetter<boolean | undefined>
}

export function useButton(options: UseButtonOptions = {}) {
  const configProvider = useConfigProvider()
  const buttonGroupContext = useButtonGroupContext()

  const isExplicitlyDisabled = computed(
    () => isTruthyProp(toValue(options.disabled)) || buttonGroupContext?.props.disabled || false,
  )

  const isDisabled = computed(
    () => isExplicitlyDisabled.value || isTruthyProp(toValue(options.loading)),
  )

  const computedVariant = computed(
    () => toValue(options.variant) || buttonGroupContext?.props.variant || 'default',
  )

  const { attrs, classes } = useTailwindVariant(
    {
      base: 'pxd-button relative inline-flex shrink-0 cursor-pointer touch-manipulation items-center font-inherit select-none focus-visible:z-1 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed motion-safe:transition-appearance within-group:not-first:rounded-l-none within-group:not-first:border-l-0 within-group:not-last:rounded-r-none',
      variants: {
        size: {
          xxs: `${BASIC_HEIGHTS.xxs} gap-0.5 px-1 rounded-sm ${SIZE_TEXT_CLASS.xxs}`,
          xs: `${BASIC_HEIGHTS.xs} gap-1 px-1.5 rounded-sm ${SIZE_TEXT_CLASS.xs}`,
          sm: `${BASIC_HEIGHTS.sm} gap-1 px-2 rounded-md ${SIZE_TEXT_CLASS.sm}`,
          md: `${BASIC_HEIGHTS.md} gap-1.5 px-3 rounded-md ${SIZE_TEXT_CLASS.md}`,
          lg: `${BASIC_HEIGHTS.lg} gap-1.5 px-4 rounded-lg ${SIZE_TEXT_CLASS.lg}`,
        },
        shape: {
          square: 'rounded-none',
          rounded: 'rounded-full',
          default: '',
        },
        variant: {
          simple: '',
          link: 'font-medium not-disabled:not-aria-disabled:hover:underline not-disabled:not-aria-disabled:hover:opacity-70 not-disabled:not-aria-disabled:active:opacity-90 motion-safe:transition-opacity',
          default:
            'bg-background-100 text-foreground not-disabled:not-aria-disabled:hover:bg-gray-200 not-disabled:not-aria-disabled:active:bg-gray-300',
          ghost:
            'border-transparent bg-transparent text-foreground not-disabled:not-aria-disabled:hover:bg-background-hover not-disabled:not-aria-disabled:active:bg-background-active',
          primary:
            'border-transparent bg-primary text-primary-foreground not-disabled:not-aria-disabled:hover:bg-primary-hover not-disabled:not-aria-disabled:active:bg-primary-active',
          error:
            'text-white border-transparent bg-red-800 not-disabled:not-aria-disabled:hover:bg-red-700 not-disabled:not-aria-disabled:active:bg-red-900',
          'error-subtle':
            'border-red-300 border-transparent bg-red-200 text-red-900 not-disabled:not-aria-disabled:hover:bg-red-400 not-disabled:not-aria-disabled:active:bg-red-500',
          warning:
            'text-black border-transparent bg-amber-800 not-disabled:not-aria-disabled:hover:bg-amber-700 not-disabled:not-aria-disabled:active:bg-amber-900',
          'warning-subtle':
            'border-amber-300 border-transparent bg-amber-200 text-amber-900 not-disabled:not-aria-disabled:hover:bg-amber-400 not-disabled:not-aria-disabled:active:bg-amber-500',
          success:
            'text-white border-transparent bg-green-900 not-disabled:not-aria-disabled:hover:bg-green-700 not-disabled:not-aria-disabled:active:bg-green-800',
          'success-subtle':
            'border-transparent bg-green-200 text-green-900 not-disabled:not-aria-disabled:hover:bg-green-400 not-disabled:not-aria-disabled:active:bg-green-500',
        },
        disabled: {
          true: 'disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-700 aria-disabled:border-gray-300 aria-disabled:bg-gray-100 aria-disabled:text-gray-700',
        },
        fullWidth: {
          true: 'w-full',
        },
        iconOnly: {
          true: 'px-0 aspect-square',
          false: 'within-group:flex-1',
        },
        align: {
          left: 'justify-start',
          center: 'justify-center',
          right: 'justify-end',
          between: 'justify-between',
        },
      },
      compoundVariants: [
        {
          variant: [
            'default',
            'ghost',
            'primary',
            'error',
            'error-subtle',
            'warning',
            'warning-subtle',
            'success',
            'success-subtle',
          ],
          class: 'border self-focus-ring outline-none',
        },
      ],
    },
    {
      selection: () => {
        const iconOnly = toValue(options.iconOnly) ?? false
        const align = toValue(options.align)
        const isIconOnly = iconOnly ? 'center' : align
        const fallbackAlign = isIconOnly || buttonGroupContext?.props.align || 'center'

        return {
          size: toValue(options.size) || buttonGroupContext?.props.size || configProvider.size,
          shape: buttonGroupContext ? 'default' : (toValue(options.shape) ?? 'default'),
          variant: computedVariant.value,
          fullWidth: toValue(options.fullWidth) ?? false,
          disabled: isExplicitlyDisabled.value,
          iconOnly,
          align: fallbackAlign,
        }
      },
    },
  )

  return { attrs, classes, computedVariant, isExplicitlyDisabled, isDisabled }
}
