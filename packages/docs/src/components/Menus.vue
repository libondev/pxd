<script lang="ts" setup>
import { isExternalLink } from 'pxd/utils/is'

interface Props {
  menus: any
}

defineProps<Props>()

const emits = defineEmits<{
  click: [MouseEvent]
}>()

function onLinkClick(event: MouseEvent) {
  emits('click', event)
}
</script>

<template>
  <ul>
    <li v-for="menu of menus" :key="menu.label" class="mbe-0.5">
      <template v-if="'children' in menu">
        <ul>
          <li class="sm:text-sm my-1 px-0.5 text-[13px] text-foreground-secondary">
            {{ menu.group }}
          </li>

          <li v-for="child of menu.children" :key="child.path" class="mbe-0.5">
            <PLinkButton
              variant="ghost"
              :href="child.path"
              :target="isExternalLink(child.path) ? '_blank' : '_self'"
              :external-icon="isExternalLink(child.path)"
              full-width
              @click="onLinkClick"
            >
              {{ child.label }}
            </PLinkButton>
          </li>
        </ul>
      </template>

      <template v-else>
        <PLinkButton
          variant="ghost"
          :href="menu.path"
          :target="isExternalLink(menu.path) ? '_blank' : '_self'"
          full-width
          @click="onLinkClick"
        >
          {{ menu.label }}
        </PLinkButton>
      </template>
    </li>
  </ul>
</template>
