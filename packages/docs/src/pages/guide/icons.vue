<script lang="ts" setup>
import type { Component } from 'vue'
import { useCopyClick, useMessage } from 'pxd'
import { uncapitalize } from 'pxd/utils/format'
import { getFuzzyMatchScore, isFuzzyMatch } from 'pxd/utils/fuzzy-match'
import { isServer } from 'pxd/utils/is'
import { debounce, throttle } from 'pxd/utils/timing'
import Grids from '@/components/Grids.vue'

interface IconItem {
  name: string
  icon: Component
}

const allIcons = shallowRef<IconItem[]>([])
const iconCount = ref(0)

const route = useRoute()
const { copyText } = useCopyClick()

type CopyType = 'name' | 'import' | 'element' | 'prefix'

const cachedCopyTypeKey = 'fe.icons.copyType'
const cachedCopyType = isServer() ? '' : localStorage.getItem(cachedCopyTypeKey) || 'import'

const cachedCustomPrefixKey = 'fe.icons.customPrefix'
const cachedCustomPrefix = isServer() ? '' : localStorage.getItem(cachedCustomPrefixKey) || ''

const copyType = ref<CopyType>(cachedCopyType as CopyType)
const customPrefix = ref(cachedCustomPrefix as string)

const searchKeyword = ref(route.query.q as string)
const filteredComponents = shallowRef<IconItem[]>([])

onMounted(async () => {
  const icons = await import('@gdsicon/vue')

  allIcons.value = Object.entries(icons).map(([name, icon]) => ({ name, icon: icon as Component }))
  iconCount.value = allIcons.value.length
  filteredComponents.value = getFilteredComponents(searchKeyword.value)
})

function getFilteredComponents(value: string) {
  if (!value || !value.trim()) {
    return allIcons.value
  }

  return allIcons.value
    .filter((item) => isFuzzyMatch(item.name, value))
    .map((item, index) => ({ item, index, score: getFuzzyMatchScore(item.name, value) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item)
}

const handleSearch = debounce((value: string) => {
  window.history.replaceState(history.state, '', `${route.path}?q=${value}`)

  filteredComponents.value = getFilteredComponents(value)
}, 300)

function getCopyContents(iconName: string) {
  let contents = iconName

  if (copyType.value === 'import') {
    const filename = uncapitalize(iconName.replace('Icon', ''))
    contents = `import ${iconName} from '@gdsicon/vue/${filename}'`
  } else if (copyType.value === 'element') {
    contents = `<${iconName} />`
  } else if (copyType.value === 'prefix') {
    contents = `<${customPrefix.value}${iconName.replace('Icon', '')} />`
  }

  return contents
}

const onIconClick = throttle(async (ev: MouseEvent) => {
  const target = (ev.target as HTMLElement).closest<HTMLElement>('[data-value]')

  if (!target) {
    return
  }

  const iconName = target.dataset.value!
  const contents = getCopyContents(iconName)

  await copyText(contents)
  useMessage.success('Copied successful', { group: 'website' })
}, 300)

function handleCopyTypeChange(value: string | number) {
  localStorage.setItem(cachedCopyTypeKey, value as string)
}

function handleCustomPrefixChange(event: Event) {
  const value = (event.target as HTMLInputElement).value
  localStorage.setItem(cachedCustomPrefixKey, value)
}
</script>

<template>
  <h1 class="text-2xl font-medium">Icons</h1>

  <PText variant="secondary" class="mbs-2">
    A total of <span class="font-medium text-foreground">{{ iconCount }}</span> icons
  </PText>

  <div class="pbs-4 pbe-2 z-10 bg-background-100">
    <PInput
      v-model="searchKeyword"
      placeholder="Search icons"
      clearable
      @update:model-value="handleSearch"
    />
  </div>

  <div class="gap-4 flex">
    <PSegmented v-model="copyType" @change="handleCopyTypeChange">
      <PSegmentedItem label="Import" value="import" />
      <PSegmentedItem label="Element" value="element" />
      <PSegmentedItem label="Name" value="name" />
      <PSegmentedItem label="Prefix" value="prefix">
        <input
          v-model="customPrefix"
          class="w-25 h-full outline-none"
          placeholder="Prefix element"
          @change="handleCustomPrefixChange"
        />
      </PSegmentedItem>
    </PSegmented>
  </div>

  <Grids :data="filteredComponents" data-key="name" class="mbs-2" @click="onIconClick">
    <template #default="{ item }">
      <button
        role="button"
        class="icon-item h-28 px-4 relative w-full appearance-none font-inherit self-focus-ring outline-none hover:bg-background-200 focus-visible:z-10 focus-visible:bg-background-200 active:bg-background-hover motion-safe:transition-colors"
      >
        <Component :is="item.icon" class="my-2 mx-auto" />

        <p
          class="icon-name m-0! pbs-2 relative truncate text-center text-[13px] text-foreground-secondary"
        >
          {{ getCopyContents(item.name) }}
        </p>
      </button>
    </template>
  </Grids>

  <template v-if="iconCount > 0 && filteredComponents.length === 0">
    <PEmpty class="col-span-full" heading="No data" description="No icons found" />
  </template>
</template>
