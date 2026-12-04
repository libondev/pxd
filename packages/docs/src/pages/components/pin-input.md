# Pin Input

Used to capture a pin code or otp from the user

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const code = ref('1234')
</script>

<template>
  <PPinInput v-model="code" />
</template>
```

## Disabled

```vue demo
<script setup>
import { ref } from 'vue'

const code = ref('12')
</script>

<template>
  <PPinInput v-model="code" disabled />
</template>
```

## Placeholder

```vue demo
<template>
  <PPinInput placeholder="🥳" />
</template>
```

## Modes

Set the `mode` attribute to limit what can be entered. (Default: `numeric`)

```vue demo
<template>
  <PStack direction="vertical">
    <PPinInput label="numeric" mode="numeric" />
    <PPinInput label="alphabetic" mode="alphabetic" />
    <PPinInput label="alphanumeric" mode="alphanumeric" />
    <PPinInput label="numeric-password" mode="numeric-password" />
    <PPinInput label="alphabetic-password" mode="alphabetic-password" />
    <PPinInput label="alphanumeric-password" mode="alphanumeric-password" />
  </PStack>
</template>
```

## Pattern

Use `pattern` to accept characters beyond the built-in modes. It is a regular expression matched
against each character and replaces the character filter from `mode`; `mode` still controls masking
and the mobile keyboard hint.

```vue demo
<template>
  <PStack direction="vertical">
    <PPinInput mode="alphanumeric" pattern="[0-9a-fA-F]" />
    <PPinInput :length="6" mode="alphanumeric" pattern="[A-Z0-9]" />
  </PStack>
</template>
```

## Complete

`complete` fires whenever a change leaves every box filled, including changing an already-complete
code. Clearing a box does not fire it.

```vue demo
<script setup>
import { ref } from 'vue'

const code = ref('')
const completed = ref('')
</script>

<template>
  <p>complete: {{ completed || '-' }}</p>
  <PPinInput v-model="code" @complete="completed = $event" />
</template>
```

## Length

```vue demo
<template>
  <PPinInput :length="6" />
</template>
```

## Invalid

```vue demo
<template>
  <PPinInput invalid />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| size | `'xs' \| 'sm' \| 'md' \| 'lg'` | - | Component size |
| invalid | `boolean` | - | Turn on the invalid border and focus ring |
| required | `boolean` | - | Mark the field required |
| length | `number` | `4` | Number of single-character boxes to render |
| readonly | `boolean` | - | Allow focus and selection but block typing |
| disabled | `boolean` | - | Disable all boxes and ignore typed or pasted input |
| model-value | `string` | `` | Current pin code, one character per box |
| placeholder | `string` | `○` | Character shown in each empty box |
| mode | `'numeric' \| 'alphabetic' \| 'alphanumeric' \| 'numeric-password' \| 'alphabetic-password' \| 'alphanumeric-password'` | `numeric` | Restrict input to the given character set, the `-password` variants also mask it |
| pattern | `string` | - | Regular expression matched against each character; overrides the `mode` character filter |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(value: string, details: ChangeDetails<PinInputChangeReason>) => void` | Emitted when a box is filled or cleared, when the whole code is pasted, or when an IME composition ends. |
| update:model-value | `(value: string) => void` | Emitted alongside `change` on every value update. |
| complete | `(value: string) => void` | Emitted whenever a change leaves every box filled, including changes to an already-complete code. |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| focus | `() => void` | Select the first box so the next keystroke starts from the beginning. |
| blur | `() => void` | Blur every box at once. |
