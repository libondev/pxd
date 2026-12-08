# Todo List

Render a checklist that walks items through a workflow.

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  { id: 'types', content: 'Rewrite types.d.ts / utils.ts / index.vue', status: 'in_progress' },
  { id: 'remove', content: 'Delete the legacy components', status: 'pending' },
  { id: 'tests', content: 'Rewrite tests/components/todo-list.test.ts', status: 'pending' },
  { id: 'docs', content: 'Rewrite the docs page', status: 'completed' },
])

function onChange({ item, status }) {
  console.log(item.content, status)
}
</script>

<template>
  <PTodoList v-model="items" heading="Tasks" @change="onChange" />
</template>
```

## Simple

`variant="simple"` drops the card background, border and header padding, so the plan sits inline like `PReasoning`.

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  { content: 'Read the failing snapshot diff', status: 'completed' },
  { content: 'Rewrite the todo-list docs page', status: 'in_progress' },
  { content: 'Re-run the component tests', status: 'pending' },
])
</script>

<template>
  <PTodoList :data="items" variant="simple" heading="Plan" />
</template>
```

## Readonly

`readonly` renders an agent's plan without any interaction — the status buttons are disabled
and rows no longer react to clicks, while the exposed methods stay inert.

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  { content: 'Count TODO markers across packages', status: 'completed' },
  { content: 'Read failing test and its fixture', status: 'completed' },
  { content: 'Rename config key in every cordis.yml', status: 'in_progress' },
  { content: 'Summarise the findings', status: 'pending' },
])
</script>

<template>
  <PTodoList :data="items" readonly heading="Plan" />
</template>
```

## Uncontrolled

Without `v-model` the component keeps the new status internally and emits `change`; replacing
the `data` array re-syncs it.

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  { content: 'Review items in your cart', status: 'pending' },
  { content: 'Choose a payment method', status: 'pending' },
  { content: 'Order confirmed', status: 'pending' },
])

const last = ref('')
</script>

<template>
  <PTodoList
    :data="items"
    heading="Plan"
    @change="({ status }) => (last = `${last ? last + ' → ' : ''}${status}`)"
  >
  </PTodoList>

  <p class="mt-3 text-sm text-foreground-secondary">{{ last }}</p>
</template>
```

## Expanded

`expand` is a command, not a binding: the list applies it whenever the value changes and keeps folding itself on click.

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  { content: 'Find files, not directories, whose paths match a glob pattern', status: 'in_progress' },
  { content: 'Search file contents with a ripgrep regular expression', status: 'pending' },
  { content: 'Collect every still-relevant job before the final answer', status: 'pending' },
])

const expanded = ref(false)
</script>

<template>
  <PButton @click="expanded = !expanded">{{ expanded ? 'Fold' : 'Unfold' }}</PButton>

  <PTodoList :data="items" :expand="expanded" heading="Plan" class="mt-3" />
</template>
```

## Description

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  {
    content: 'Rewrite the splitter types',
    description: 'Double insert plus number[] boundary cases',
    status: 'in_progress',
  },
  { content: 'Run type-check / tests / lint', description: '', status: 'pending' },
  { content: 'Delete three obsolete tests', status: 'completed' },
  { content: 'Write the pitfalls entry', status: 'canceled' },
])
</script>

<template>
  <PTodoList :data="items" heading="Plan" />
</template>
```

## Empty

```vue demo
<template>
  <PTodoList :data="[]" heading="Plan" empty="Nothing planned yet" />
</template>
```

## Clear

The default variant carries a clear button at the right of the header while the list is non-empty; pressing it empties every item and emits `clear` with the removed list. The `simple` variant has no clear button, and `readonly` hides it and makes `clear()` inert.

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  { content: 'Count TODO markers across packages', status: 'completed' },
  { content: 'Read failing test and its fixture', status: 'in_progress' },
  { content: 'Summarise the findings', status: 'pending' },
])
</script>

<template>
  <PTodoList v-model="items" heading="Plan" />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| model-value | `TodoListItem[]` | - | Bound list state; takes precedence over `data`. |
| default-value | `TodoListItem[]` | - | List state used before the consumer binds `v-model`. |
| data | `TodoListItem[]` | `[]` | Items to render while uncontrolled; each entry is `{ id?, content?, description?, status?, disabled? }`. |
| variant | `'default' \| 'simple'` | `default` | `simple` drops the card background, border and header padding. |
| size | `'sm' \| 'md' \| 'lg'` | - | Padding, font size and marker size; falls back to the config provider size. |
| readonly | `boolean` | `false` | Render as a static list: status buttons are disabled and rows ignore clicks. |
| expand | `boolean` | `true` | Expanded state, applied whenever the value changes. |
| heading | `ComponentText` | - | Header heading. |
| empty | `ComponentText` | `locale.results.noData` | Text shown when there is no item. |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(detail: TodoListChangeDetail, details: ChangeDetails<TodoListChangeReason>) => void` | Emitted when an item moves to another status, or the list is cleared. |
| clear | `(items: TodoListItem[]) => void` | Emitted when the header clear button empties the list, carrying the removed items. |
| update:model-value | `(items: TodoListItem[]) => void` | Emitted together with `change`, carrying the next list state. |

`detail` reports which item moved and what the whole list becomes. A clear reports the first
removed item, with `prevItems` holding the list it emptied and `details.reason` set to `cleared`:

```ts
interface TodoListChangeDetail {
  item: TodoListItem
  index: number
  status: TodoListStatus
  prevStatus: TodoListStatus
  items: TodoListItem[]
  prevItems?: TodoListItem[]
}
```

## Slots

| Name | Description |
| --- | --- |
| item | Replaces a whole row, including its status button. Slot props: `item`, `index`, `status`, `toggle`. |
| item-content | Replaces the text block of a row. Slot props: `item`, `index`, `status`. |
| empty | Replaces the empty-state text. |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| stats | `TodoListStats` | Item counts per status, plus `total`. |
| start | `(target: TodoListItemKey) => void` | Move an item to `in_progress`. |
| complete | `(target: TodoListItemKey) => void` | Move an item to `completed`. |
| cancel | `(target: TodoListItemKey) => void` | Move an item to `canceled`. |
| reset | `(target: TodoListItemKey) => void` | Move an item back to `pending`. |
| clear | `() => void` | Remove every item. |

Every `target` is an item `id`, falling back to its index.
