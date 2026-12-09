<script lang="ts" setup>
import IconBrandFigma from '@tabler/icons-vue/icons/IconBrandFigma'
import IconBrandGithub from '@tabler/icons-vue/icons/IconBrandGithub'
import IconWorld from '@tabler/icons-vue/icons/IconWorld'

const LINKS = [
  {
    name: 'Assets',
    children: [
      {
        label: 'Geist Design System',
        href: 'https://vercel.com/geist/introduction',
        icon: IconWorld,
      },
      {
        label: 'Geist Design System',
        href: 'https://www.figma.com/community/file/1330020847221146106/geist-design-system-vercel',
        icon: IconBrandFigma,
      },
      {
        label: 'UI SDK',
        href: 'https://github.com/vercel-labs/ui',
        icon: IconBrandGithub,
      },
    ],
  },
]
</script>

<template>
  <footer class="p-6 gap-4 flex flex-wrap border-t bg-background-200">
    <div v-for="group in LINKS" :key="group.name">
      <div class="text-xl font-medium mbe-1 ps-2.75">
        {{ group.name }}
      </div>

      <ul class="max-h-40 gap-x-2 sm:flex-wrap flex flex-col">
        <li v-for="link in group.children" :key="link.href" class="sm:w-auto w-full">
          <PLinkButton variant="ghost" :href="link.href" external-icon target="_blank" full-width>
            <template #prefix>
              <Component :is="link.icon" class="size-em" />
            </template>

            {{ link.label }}
          </PLinkButton>
        </li>
      </ul>
    </div>
  </footer>
</template>
