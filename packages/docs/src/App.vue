<script setup>
import IconArrowUp from '@tabler/icons-vue/icons/IconArrowUp'
// import zhCN from 'pxd/locales/zh-cn'
</script>

<template>
  <!-- :locale="zhCN" -->
  <PConfigProvider size="md" class="min-w-0 flex w-full flex-col">
    <SiteHeader />

    <PMessage width="180" group="website" />
    <PLoadingBar group="website" />
    <PBackTop class="right-6 bottom-6 shadow-lg rounded-full" :visible-threshold="100">
      <PButton size="sm" class="group px-0.5">
        <span class="min-w-9 grid place-items-center">
          <IconArrowUp
            class="max-sm:opacity-100 col-start-1 row-start-1 size-em opacity-0 group-hover:opacity-100 motion-safe:transition-opacity"
          />
          <PScrollProgress
            class="text-xs max-sm:hidden col-start-1 row-start-1 opacity-100 group-hover:opacity-0 motion-safe:transition-opacity"
          />
        </span>
      </PButton>
    </PBackTop>

    <div
      class="md:max-w-screen-2xl min-w-0 relative mx-auto flex w-full max-w-full flex-1 bg-background-100"
    >
      <RouterView />
    </div>
  </PConfigProvider>
</template>
