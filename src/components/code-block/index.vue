<script lang="ts" setup>
import type { CodeBlockEmits, CodeBlockProps } from './types'
import IconChevronDown from '@tabler/icons-vue/icons/IconChevronDown'
import IconFile from '@tabler/icons-vue/icons/IconFile'
import { computed, onMounted, onUnmounted, shallowRef, useSlots, watch } from 'vue'
import {
  MAX_HIGHLIGHT_LENGTH,
  useCodeHighlight,
} from '../../composables/_internal/use-code-highlight.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getCssUnitValue } from '../../utils/format.js'
import PButton from '../button/index.vue'
import PCopyButton from '../copy-button/index.vue'

defineOptions({
  name: 'PCodeBlock',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<CodeBlockProps>(), {
  copyBtn: 'hover',
  switcherMode: 'select',
  wrap: false,
})

const emits = defineEmits<CodeBlockEmits>()

const DEFAULT_MAX_HEIGHT = '20rem'
const tabRefs = new Map<string, HTMLElement>()

const bodyEl = shallowRef<HTMLElement | null>(null)
const expanded = shallowRef(false)
const isOverflowing = shallowRef(false)
const activeLine = shallowRef<number | null>(null)
const lines = computed(() => props.content.split('\n'))

const highlightedSet = computed(() => new Set(props.highlightedLines))
const addedSet = computed(() => new Set(props.addedLines))
const removedSet = computed(() => new Set(props.removedLines))
const isLineMode = computed(
  () =>
    props.lineNumbers ||
    highlightedSet.value.size > 0 ||
    addedSet.value.size > 0 ||
    removedSet.value.size > 0,
)
const isOversized = computed(() => props.content.length > MAX_HIGHLIGHT_LENGTH)
const maxHeight = computed(() => getCssUnitValue(props.maxHeight, DEFAULT_MAX_HEIGHT))
const isClipped = computed(() => props.collapsible && !expanded.value)
const languageClass = computed(() => {
  const language = props.language?.trim().toLowerCase()

  // Oversized blocks drop the language class so the scanner skips them instead of tokenizing.
  return language && !isOversized.value ? `language-${language}` : undefined
})
const lineAnchorPrefix = computed(() => getLineAnchorPrefix(props.content))
const activeSwitcherValue = computed(
  () => props.switcher?.value ?? props.switcher?.options[0]?.value,
)
const activeSwitcherLabel = computed(() => {
  const option = props.switcher?.options.find((item) => item.value === activeSwitcherValue.value)

  return option?.label ?? option?.value
})

const configProvider = useConfigProvider()

const resolvedSize = computed(() => props.size || configProvider.size)
const lineRowClass = computed(() => {
  if (props.wrap) {
    return resolvedSize.value === 'lg' ? 'min-h-6 items-start' : 'min-h-5 items-start'
  }

  return resolvedSize.value === 'lg' ? 'h-6 items-center' : 'h-5 items-center'
})
const lineCodeClass = computed(() => (resolvedSize.value === 'lg' ? 'leading-6' : 'leading-5'))

const { scheduleHighlight } = useCodeHighlight(
  () => bodyEl.value,
  () => Boolean(languageClass.value),
)
const slots = useSlots()

const { attrs, classes } = useTailwindVariant(
  {
    base: 'pxd-code-block min-w-0 relative flex max-w-full flex-col text-gray-1000',
    variants: {
      size: {
        sm: 'text-sm',
        md: 'text-xs',
        lg: 'text-[0.9375rem]',
      },
    },
  },
  {
    selection: () => ({
      size: props.size || configProvider.size,
    }),
  },
)

function hasHeader() {
  return !!(
    props.heading ||
    (props.switcher && props.switcherMode === 'select') ||
    slots.header ||
    slots.actions
  )
}

function getLineAnchorPrefix(code: string) {
  let hash = 0x811c9dc5

  for (let index = 0; index < code.length; index++) {
    hash ^= code.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }

  return `C${(hash >>> 0).toString(16).padStart(8, '0')}`
}

function measureOverflow() {
  const element = bodyEl.value

  if (!props.collapsible || expanded.value || !element) {
    return
  }

  isOverflowing.value = element.scrollHeight > element.clientHeight + 1
}

function toggleExpanded() {
  expanded.value = !expanded.value
}

function onCopy(text: string) {
  emits('copy', text)
}

function getLineAnchor(line: number) {
  return `${lineAnchorPrefix.value}-L${line}`
}

function toggleLineAnchor(line: number) {
  const { pathname, search } = window.location

  if (activeLine.value === line) {
    activeLine.value = null
    history.replaceState(null, '', `${pathname}${search}`)

    return
  }

  activeLine.value = line
  history.replaceState(null, '', `#${getLineAnchor(line)}`)
}

function syncActiveLineFromHash() {
  const hash = window.location.hash.slice(1)
  const line = Number(hash.slice(`${lineAnchorPrefix.value}-L`.length))

  if (hash.startsWith(`${lineAnchorPrefix.value}-L`) && line >= 1 && line <= lines.value.length) {
    activeLine.value = line
    document.getElementById(hash)?.scrollIntoView({ block: 'nearest' })

    return
  }

  activeLine.value = null
}

function onHashChange() {
  syncActiveLineFromHash()
}

function onSwitcherChange(event: Event) {
  emits('switcher-change', (event.target as HTMLSelectElement).value)
}

function onTabSelect(value: string) {
  emits('switcher-change', value)
}

function setTabRef(value: string, el: unknown) {
  if (el instanceof HTMLElement) {
    tabRefs.set(value, el)
  } else {
    tabRefs.delete(value)
  }
}

function onTabsKeydown(event: KeyboardEvent) {
  const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']

  if (!keys.includes(event.key)) {
    return
  }

  event.preventDefault()

  const tabEls = props.switcher?.options.map((option) => tabRefs.get(option.value)) ?? []
  const currentIndex = tabEls.findIndex((element) => element === document.activeElement)
  let nextIndex = currentIndex

  if (event.key === 'ArrowRight') {
    nextIndex = (currentIndex + 1) % tabEls.length
  } else if (event.key === 'ArrowLeft') {
    nextIndex = (currentIndex - 1 + tabEls.length) % tabEls.length
  } else if (event.key === 'Home') {
    nextIndex = 0
  } else {
    nextIndex = tabEls.length - 1
  }

  tabEls[nextIndex]?.focus()
  tabEls[nextIndex]?.click()
}

watch(
  () => [
    props.content,
    props.language,
    props.lineNumbers,
    props.highlightedLines,
    props.addedLines,
    props.removedLines,
  ],
  () => {
    scheduleHighlight()
  },
  { flush: 'post' },
)

watch(
  () => [props.maxHeight, props.collapsible, expanded.value, props.content, props.size, props.wrap],
  () => {
    measureOverflow()
  },
  { flush: 'post' },
)

watch(
  () => props.content,
  () => {
    activeLine.value = null
  },
)

onMounted(() => {
  measureOverflow()
  syncActiveLineFromHash()
  window.addEventListener('hashchange', onHashChange)
})

onUnmounted(() => {
  window.removeEventListener('hashchange', onHashChange)
})
</script>

<template>
  <div data-code-block :class="classes" v-bind="attrs">
    <div
      v-if="switcher && switcherMode === 'tabs'"
      class="pxd-code-block--tabs-bar pbs-4 pbe-3 scrollbar-none flex items-center overflow-x-auto"
    >
      <div role="tablist" class="min-w-0 flex items-center" @keydown="onTabsKeydown">
        <button
          v-for="option in switcher.options"
          :key="option.value"
          type="button"
          role="tab"
          :ref="(el: unknown) => setTabRef(option.value, el)"
          :tabindex="option.value === activeSwitcherValue ? 0 : -1"
          :aria-selected="option.value === activeSwitcherValue"
          class="h-8 px-3 font-medium text-xs cursor-pointer rounded-md text-gray-900 not-aria-selected:hover:text-gray-1000 aria-selected:bg-gray-200 aria-selected:text-gray-1000 motion-safe:transition-colors"
          @click="onTabSelect(option.value)"
        >
          {{ option.label || option.value }}
        </button>
      </div>
    </div>

    <div
      v-if="hasHeader()"
      class="pxd-code-block--header gap-2 ps-3 pe-0.75 h-9 flex items-center rounded-t-lg border bg-background-200"
    >
      <slot name="header">
        <IconFile class="size-em shrink-0 text-gray-900" aria-hidden="true" />
        <span class="min-w-0 text-xs truncate text-gray-900">{{ heading }}</span>
      </slot>

      <div class="gap-1 min-w-0 ms-auto flex items-center">
        <slot name="actions" />

        <div
          v-if="switcher && switcherMode === 'select'"
          class="h-7 group/select relative shrink-0"
        >
          <div
            aria-hidden="true"
            class="px-2 gap-1 text-xs flex h-full cursor-pointer items-center rounded-md bg-background-200 whitespace-nowrap text-gray-900 group-hover/select:bg-gray-200 has-focus-visible:self-focus-ring motion-safe:transition-colors"
          >
            <span class="truncate">{{ activeSwitcherLabel }}</span>
            <IconChevronDown aria-hidden="true" class="size-3 shrink-0" />
          </div>

          <select
            class="inset-0 absolute cursor-pointer opacity-0 outline-none"
            :value="activeSwitcherValue"
            @change="onSwitcherChange"
          >
            <option v-for="option in switcher.options" :key="option.value" :value="option.value">
              {{ option.label || option.value }}
            </option>
          </select>
        </div>

        <PCopyButton v-if="copyBtn !== 'hidden'" size="xs" :content="content" @copy="onCopy" />
      </div>
    </div>

    <div
      :data-language="language"
      class="pxd-code-block--content overflow-hidden border border-gray-alpha-300"
      :class="hasHeader() ? 'rounded-b-lg border-t-0' : 'rounded-lg'"
    >
      <div class="group/code-block relative">
        <div
          ref="bodyEl"
          class="pxd-code-block--body overflow-auto outline-none"
          tabindex="0"
          :style="{ maxHeight: expanded ? undefined : maxHeight }"
        >
          <pre
            v-if="isLineMode"
            class="pxd-code-block--pre py-4 notranslate font-mono"
            :class="wrap ? 'w-full' : 'w-max min-w-full'"
            translate="no"
          ><div
              v-for="(line, index) in lines"
              :id="getLineAnchor(index + 1)"
              :key="index"
              class="pxd-code-block--line relative ps-4 pe-4 flex data-highlighted:bg-blue-300 data-highlighted:shadow-[inset_2px_0_0_0_var(--color-blue-900)] data-active:bg-amber-300 data-active:shadow-[inset_2px_0_0_0_var(--color-amber-900)] data-added:bg-green-300 data-added:shadow-[inset_2px_0_0_0_var(--color-green-900)] data-removed:bg-red-300 data-removed:shadow-[inset_2px_0_0_0_var(--color-red-900)]"
              :class="lineRowClass"
              :data-highlighted="highlightedSet.has(index + 1) || undefined"
              :data-added="addedSet.has(index + 1) || undefined"
              :data-removed="removedSet.has(index + 1) || undefined"
              :data-active="activeLine === index + 1 || undefined"
            >
              <button
                v-if="lineNumbers"
                type="button"
                tabindex="-1"
                aria-hidden="true"
                class="pxd-code-block--line-number w-8 pe-4 shrink-0 text-right text-gray-600 tabular-nums cursor-pointer select-none hover:text-gray-1000 motion-safe:transition-colors"
                :class="lineCodeClass"
                @click="toggleLineAnchor(index + 1)"
              >{{ index + 1 }}</button>

              <code
                v-text="line"
                class="pxd-code-block--line-code bg-transparent! border-0! p-0! m-0!"
                :class="[
                  languageClass,
                  lineCodeClass,
                  wrap ? 'min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere' : 'whitespace-pre',
                ]"
              />
            </div></pre>

          <pre
            v-else
            class="pxd-code-block--pre p-3 notranslate font-mono"
            :class="wrap ? 'w-full' : 'w-max min-w-full'"
            translate="no"
          ><code
            v-text="content"
            class="bg-transparent! border-0! p-0! m-0!"
            :class="[languageClass, wrap ? 'whitespace-pre-wrap wrap-anywhere' : '']"
          /></pre>

          <!-- Inside the scroller the scrollbar paints over the fade; the negative margin keeps the
               pinned band out of the scroll range. -->
          <div
            v-if="isClipped"
            class="pxd-code-block--fade bottom-0 start-0 -mt-16 h-16 backdrop-blur-xl pointer-events-none sticky w-full"
          />
        </div>

        <div
          v-if="copyBtn !== 'hidden' && !hasHeader()"
          class="end-3.5 top-1.75 max-sm:opacity-100 absolute focus-within:opacity-100 motion-safe:transition-opacity"
          :class="{ 'opacity-0 group-hover/code-block:opacity-100': copyBtn === 'hover' }"
        >
          <PCopyButton size="xs" :content="content" @copy="onCopy" />
        </div>
      </div>

      <div v-if="collapsible && isOverflowing" class="border-t border-gray-alpha-300">
        <PButton
          variant="ghost"
          size="sm"
          full-width
          :text="configProvider.locale.codeBlock[expanded ? 'collapse' : 'expand']"
          @click="toggleExpanded"
        />
      </div>
    </div>
  </div>
</template>

<style>
.pxd-code-block {
  --syntax-comment: color-mix(
    in srgb,
    hsl(var(--color-gray-700-value)) 80%,
    hsl(var(--color-gray-1000-value))
  );
  --syntax-keyword: hsl(var(--color-red-900-value));
  --syntax-operator: hsl(var(--color-gray-1000-value));
  --syntax-string: color-mix(
    in srgb,
    hsl(var(--color-blue-1000-value)) 60%,
    hsl(var(--color-blue-900-value))
  );
  --syntax-constant: color-mix(
    in srgb,
    hsl(var(--color-blue-900-value)) 80%,
    hsl(var(--color-blue-1000-value))
  );
  --syntax-function: hsl(var(--color-purple-900-value));
  --syntax-type: hsl(var(--color-purple-900-value));
  --syntax-variable: color-mix(
    in srgb,
    hsl(var(--color-amber-900-value)) 80%,
    hsl(var(--color-amber-1000-value))
  );
  --syntax-property: color-mix(
    in srgb,
    hsl(var(--color-blue-900-value)) 80%,
    hsl(var(--color-blue-1000-value))
  );
  --syntax-tag: color-mix(
    in srgb,
    hsl(var(--color-green-900-value)) 80%,
    hsl(var(--color-green-1000-value))
  );
  --syntax-selector: hsl(var(--color-purple-900-value));
  --syntax-inserted: color-mix(
    in srgb,
    hsl(var(--color-green-900-value)) 80%,
    hsl(var(--color-green-1000-value))
  );
  --syntax-deleted: color-mix(
    in srgb,
    hsl(var(--color-red-1000-value)),
    hsl(var(--color-red-900-value))
  );
}

.pxd-code-block code::highlight(comment),
.pxd-code-block code::highlight(quote) {
  color: var(--syntax-comment);
}

.pxd-code-block code::highlight(keyword),
.pxd-code-block code::highlight(storage),
.pxd-code-block code::highlight(at-rule),
.pxd-code-block code::highlight(doctype),
.pxd-code-block code::highlight(important),
.pxd-code-block code::highlight(section) {
  color: var(--syntax-keyword);
}

.pxd-code-block code::highlight(operator),
.pxd-code-block code::highlight(punctuation) {
  color: var(--syntax-operator);
}

.pxd-code-block code::highlight(string),
.pxd-code-block code::highlight(regexp),
.pxd-code-block code::highlight(attribute-value),
.pxd-code-block code::highlight(link),
.pxd-code-block code::highlight(raw) {
  color: var(--syntax-string);
}

.pxd-code-block code::highlight(numeric),
.pxd-code-block code::highlight(boolean),
.pxd-code-block code::highlight(constant),
.pxd-code-block code::highlight(symbol),
.pxd-code-block code::highlight(character-entity),
.pxd-code-block code::highlight(anchor),
.pxd-code-block code::highlight(entity) {
  color: var(--syntax-constant);
}

.pxd-code-block code::highlight(function),
.pxd-code-block code::highlight(decorator),
.pxd-code-block code::highlight(animation) {
  color: var(--syntax-function);
}

.pxd-code-block code::highlight(type),
.pxd-code-block code::highlight(support) {
  color: var(--syntax-type);
}

.pxd-code-block code::highlight(variable),
.pxd-code-block code::highlight(interpolation) {
  color: var(--syntax-variable);
}

.pxd-code-block code::highlight(property),
.pxd-code-block code::highlight(key),
.pxd-code-block code::highlight(attribute-name) {
  color: var(--syntax-property);
}

.pxd-code-block code::highlight(tag) {
  color: var(--syntax-tag);
}

.pxd-code-block code::highlight(selector) {
  color: var(--syntax-selector);
}

.pxd-code-block code::highlight(inserted) {
  color: var(--syntax-inserted);
}

.pxd-code-block code::highlight(deleted) {
  color: var(--syntax-deleted);
}

.pxd-code-block--fade {
  mask-image: linear-gradient(to top, black, transparent);
}

.pxd-code-block--content:has(.pxd-code-block--body:focus-visible) {
  outline: 2px solid hsl(var(--ring));
  outline-offset: 2px;
}

.pxd-code-block--line[data-added='true']::after,
.pxd-code-block--line[data-removed='true']::after {
  position: absolute;
  inset: 0;
  padding-left: 0.5rem;
  font-weight: 500;
  pointer-events: none;
}

.pxd-code-block--line[data-added='true']::after {
  content: '+';
  color: var(--color-green-900);
}

.pxd-code-block--line[data-removed='true']::after {
  content: '-';
  color: var(--color-red-900);
}

@media (max-width: 600px) {
  .pxd-code-block--line-number {
    display: none;
  }
}
</style>
