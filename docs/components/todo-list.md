# Todo List

Render a checklist that walks items through a workflow.

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  { id: 'types', label: 'Rewrite types.d.ts / utils.ts / index.vue', status: 'in_progress' },
  { id: 'remove', label: 'Delete the legacy components', status: 'pending' },
  { id: 'tests', label: 'Rewrite tests/components/todo-list.test.ts', status: 'pending' },
  { id: 'docs', label: 'Rewrite the docs page', status: 'completed' },
])

function onChange({ item, status }) {
  console.log(item.label, status)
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
  { label: 'Read the failing snapshot diff', status: 'completed' },
  { label: 'Rewrite the todo-list docs page', status: 'in_progress' },
  { label: 'Re-run the component tests', status: 'pending' },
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
  { label: 'Count TODO markers across packages', status: 'completed' },
  { label: 'Read failing test and its fixture', status: 'completed' },
  { label: 'Rename config key in every cordis.yml', status: 'in_progress' },
  { label: 'Summarise the findings', status: 'pending' },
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
  { label: 'Review items in your cart', status: 'pending' },
  { label: 'Choose a payment method', status: 'pending' },
  { label: 'Order confirmed', status: 'pending' },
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
  { label: 'Find files, not directories, whose paths match a glob pattern', status: 'in_progress' },
  { label: 'Search file contents with a ripgrep regular expression', status: 'pending' },
  { label: 'Collect every still-relevant job before the final answer', status: 'pending' },
])

const expanded = ref(false)
</script>

<template>
  <PStack>
    <PButton @click="expanded = !expanded">{{ expanded ? 'Fold' : 'Unfold' }}</PButton>

    <PTodoList :data="items" :expand="expanded" heading="Plan" />
  </PStack>
</template>
```

## Description

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  {
    label: 'Rewrite the splitter types',
    description: 'Double insert plus number[] boundary cases',
    status: 'in_progress',
  },
  { label: 'Run type-check / tests / lint', description: '', status: 'pending' },
  { label: 'Delete three obsolete tests', status: 'completed' },
  { label: 'Write the pitfalls entry', status: 'canceled' },
])
</script>

<template>
  <PTodoList :data="items" heading="Plan" />
</template>
```

## Empty

```vue demo
<template>
  <PTodoList :data="[]" heading="Plan" empty-text="Nothing planned yet" />
</template>
```

## Clear

`clearable` puts a clear button at the right of the header while the list is non-empty; pressing
it empties every item and emits `clear` with the removed list. It stays off by default and works in
either variant. `readonly` only leaves the rows inert: the button and `clear()` follow `clearable`
alone, so a display-only list can still be dismissed.

```vue demo
<script setup>
import { ref } from 'vue'

const items = ref([
  { label: 'Count TODO markers across packages', status: 'completed' },
  { label: 'Read failing test and its fixture', status: 'in_progress' },
  { label: 'Summarise the findings', status: 'pending' },
])
</script>

<template>
  <PTodoList v-model="items" heading="Plan" clearable />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| model-value | `TodoListItem[]` | - | Bound list state; takes precedence over `data`. |
| default-value | `TodoListItem[]` | - | List state used before the consumer binds `v-model`. |
| data | `TodoListItem[]` | `[]` | Items to render while uncontrolled; each entry is `{ id?, label?, description?, status?, disabled? }`. |
| variant | `'default' \| 'simple'` | `default` | `simple` drops the card background, border and header padding. |
| size | `'sm' \| 'md' \| 'lg'` | - | Padding, font size and marker size; falls back to the config provider size. |
| readonly | `boolean` | `false` | Render as a static list: status buttons are disabled and rows ignore clicks. The clear button is not affected. |
| clearable | `boolean` | `false` | Show the header clear button; without it `clear()` is a no-op. |
| expand | `boolean` | `true` | Expanded state, applied whenever the value changes. |
| heading | `ComponentText` | - | Header heading. |
| empty-text | `ComponentText` | `locale.results.noData` | Text shown when there is no item. |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(detail: TodoListChangeDetail, details: ChangeDetails<TodoListChangeReason>) => void` | Emitted when an item moves to another status, or the list is cleared. |
| clear | `(items: TodoListItem[]) => void` | Emitted when the header clear button empties the list, carrying the removed items. |
| update:model-value | `(items: TodoListItem[]) => void` | Emitted together with `change`, carrying the next list state. |
| update:expand | `(open: boolean) => void` | Emitted whenever the open state changes. |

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
| empty | Replaces `empty-text`. |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| stats | `TodoListStats` | Item counts per status, plus `total`. |
| start | `(target: TodoListItemKey) => void` | Move an item to `in_progress`. |
| complete | `(target: TodoListItemKey) => void` | Move an item to `completed`. |
| cancel | `(target: TodoListItemKey) => void` | Move an item to `canceled`. |
| reset | `(target: TodoListItemKey) => void` | Move an item back to `pending`. |
| clear | `() => void` | Remove every item; ignored unless `clearable`. |

Every `target` is an item `id`, falling back to its index.
