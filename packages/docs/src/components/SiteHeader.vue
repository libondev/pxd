<script lang="ts" setup>
import IconArrowRight from '@tabler/icons-vue/icons/IconArrowRight'
import IconBrandGithub from '@tabler/icons-vue/icons/IconBrandGithub'
import IconExternalLink from '@tabler/icons-vue/icons/IconExternalLink'
import IconSearch from '@tabler/icons-vue/icons/IconSearch'
import IconSparkles from '@tabler/icons-vue/icons/IconSparkles'
import { version } from 'pxd'
import { cachedOff, cachedOn } from 'pxd/utils/event'
import { isServer } from 'pxd/utils/is'
import { onBeforeUnmount, onMounted, shallowRef, computed } from 'vue'
import { githubLink } from '../consts/link'
import { asideMenus } from '../consts/navbar'
import CustomVariables from './CustomVariables.vue'

const showCommand = shallowRef(false)

const commandOptions = computed(() => {
  return asideMenus.map((menu) => ({
    type: 'group' as const,
    label: menu.group,
    options: menu.children.map((item) => ({
      label: item.label,
      value: item.path,
      ...(item.externalIcon
        ? { as: 'a', href: item.path, target: '_blank', rel: 'noopener noreferrer' }
        : { as: 'RouterLink', to: item.path }),
      externalIcon: item.externalIcon,
    })),
  }))
})

const prereleaseVersion = (() => {
  const versions = version.split('.')
  versions[2] = String(Number(versions[2]) + 1)
  return versions.join('.')
})()

function openCommand() {
  showCommand.value = true
}

function onKeydown(ev: KeyboardEvent) {
  if (!(ev.ctrlKey || ev.metaKey) || ev.key !== 'k') {
    return
  }

  ev.preventDefault()
  openCommand()
}

onMounted(() => {
  if (isServer()) {
    return
  }

  cachedOn(window, 'keydown', onKeydown)
})

onBeforeUnmount(() => {
  cachedOff(window, 'keydown', onKeydown)
})
</script>

<template>
  <header
    class="top-0 md:max-w-screen-2xl sm:border-x h-12 max-sm:max-w-full sticky z-5 mx-auto flex w-full items-center justify-between border-b bg-background-100 select-none"
  >
    <h2 class="sm:w-56 md:border-r h-full">
      <RouterLink
        to="/"
        class="px-3 gap-2 flex h-full cursor-pointer items-center self-focus-ring outline-none"
      >
        <span class="sm:font-bold font-medium">PXD</span>

        <PTooltip
          content="Internal development version"
          desktop-only
          position="bottom-start"
          z-index="5"
        >
          <PTag size="sm" variant="gray-subtle" class="max-sm:hidden">
            v{{ prereleaseVersion }}-dev
          </PTag>
        </PTooltip>
      </RouterLink>
    </h2>

    <nav class="flex h-full items-center">
      <div class="h-full border-l">
        <PButton variant="ghost" shape="square" class="max-sm:px-4 h-full" @click="openCommand">
          <IconSearch class="size-em" />

          <span class="sm:block ms-1.5 hidden">Search</span>

          <PKbd ctrl label="K" size="sm" class="sm:inline-flex! hidden!" />
        </PButton>

        <PCommand v-model="showCommand" virtual :options="commandOptions" placeholder="Search...">
          <template #item="{ item }">
            <IconArrowRight class="size-em text-gray-600" />
            <span>{{ item.label }}</span>
            <IconExternalLink v-if="item.externalIcon" class="size-em" />
          </template>

          <template #footer>
            <div
              class="sm:flex p-2 gap-1 hidden items-center justify-end border-t bg-background-200"
            >
              <PText variant="secondary" class="text-[13px]"> Open </PText>
              <PKbd enter />

              <PDivider class="mx-1" />

              <PText variant="secondary" class="text-[13px]"> Toggle </PText>
              <PKbd label="↑" />
              <PKbd label="↓" />
            </div>
          </template>
        </PCommand>
      </div>

      <div class="h-full border-l">
        <PLinkButton
          variant="ghost"
          shape="square"
          class="max-sm:px-4 h-full"
          target="_blank"
          :href="githubLink"
        >
          <IconBrandGithub class="size-em" />

          <span class="sm:block ms-1.5 hidden">Github</span>
        </PLinkButton>
      </div>

      <div class="h-full border-l">
        <CustomVariables width="200" position="bottom-end">
          <PButton variant="ghost" shape="square" class="max-sm:px-4 h-full">
            <IconSparkles class="size-em" />

            <span class="sm:block ms-1.5 hidden">Customize</span>
          </PButton>
        </CustomVariables>
      </div>

      <div class="h-full border-r border-l border-r-transparent">
        <PThemeSwitcher variant="ghost" shape="square" class="h-full" />
      </div>
    </nav>
  </header>
</template>
