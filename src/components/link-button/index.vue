<script lang="ts" setup>
import type { LinkButtonEmits, LinkButtonProps } from './types'
import IconExternalLink from '@tabler/icons-vue/icons/IconExternalLink'
import IconLoader from '@tabler/icons-vue/icons/IconLoader'
import { computed, getCurrentInstance, useAttrs } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useButton } from '../../composables/_internal/use-button.js'
import { isExternalLink } from '../../utils/is.js'

defineOptions({
  name: 'PLinkButton',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<LinkButtonProps>(), {
  align: 'left',
  target: '_self',
  iconOnly: false,
  shape: 'default',
})

const emits = defineEmits<LinkButtonEmits>()

const hasRouterLink = Boolean(getCurrentInstance()?.appContext.components.RouterLink)

const rootTag = computed(() => {
  const { href } = props

  if (!href) {
    return 'button'
  }

  if (isExternalLink(href)) {
    return 'a'
  }

  return hasRouterLink ? 'router-link' : 'a'
})

const isNativeButton = computed(() => rootTag.value === 'button')

const rawAttrs = useAttrs()

const linkAttrs = computed(() => {
  const { href, target } = props

  if (!href) {
    return {}
  }

  if (isExternalLink(href)) {
    return { href, target, rel: rawAttrs.rel ?? 'noopener noreferrer' }
  }

  return hasRouterLink ? { to: href } : { href }
})

const { attrs, classes, computedVariant, isDisabled } = useButton({
  variant: () => props.variant,
  size: () => props.size,
  shape: () => props.shape,
  align: () => props.align,
  iconOnly: () => props.iconOnly,
  fullWidth: () => props.fullWidth,
  disabled: () => props.disabled,
  loading: () => props.loading,
})
const rootAttrs = computed(() => ({ ...linkAttrs.value, ...attrs.value }))

useAgentNode({
  name: 'button',
  state: () => ({
    disabled: isDisabled.value,
    loading: props.loading ?? false,
  }),
  actions: {},
})

function onDisabledActivation(event: MouseEvent) {
  if (!isDisabled.value) {
    return
  }

  event.preventDefault()
  event.stopImmediatePropagation()
}

function onLinkClick(event: MouseEvent) {
  emits('click', event)
}
</script>

<template>
  <component
    :is="rootTag"
    data-link-button
    class="pxd-link-button"
    :type="isNativeButton ? 'button' : undefined"
    :disabled="isNativeButton ? isDisabled : undefined"
    :aria-busy="loading"
    :aria-disabled="!isNativeButton && isDisabled ? true : undefined"
    :tabindex="!isNativeButton && isDisabled ? -1 : undefined"
    :class="[classes, { 'is-disabled': isDisabled }]"
    :data-icon-only="iconOnly"
    :data-variant="computedVariant"
    :data-loading="loading || undefined"
    @click.capture="onDisabledActivation"
    @auxclick.capture="onDisabledActivation"
    @click="onLinkClick"
    v-bind="rootAttrs"
  >
    <slot name="prefix" />

    <span data-button-content class="min-w-0 flex items-center whitespace-nowrap">
      <slot>{{ text }}</slot>
    </span>

    <IconExternalLink
      v-if="externalIcon"
      aria-hidden="true"
      class="text-xs size-em scale-y-90 opacity-50"
    />

    <slot name="suffix" />

    <span
      v-if="loading"
      aria-hidden="true"
      data-button-loading
      class="inset-0 pointer-events-none absolute z-1 flex items-center justify-center rounded-inherit bg-inherit text-foreground-secondary"
    >
      <IconLoader class="motion-safe:animate-spin size-em" />
    </span>
  </component>
</template>
