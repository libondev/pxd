# Input Otp

Used to capture a pin code or otp from the user

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const code = ref('1234')
</script>

<template>
  <PInputOtp v-model="code" />
</template>
```

## Disabled

```vue demo
<script setup>
import { ref } from 'vue'

const code = ref('12')
</script>

<template>
  <PInputOtp v-model="code" placeholder="○" disabled />
</template>
```

## Placeholder

Empty boxes show no character by default; set `placeholder` to fill vacant boxes with a decorative
character that hides while the box is focused.

```vue demo
<template>
  <PStack direction="vertical">
    <PInputOtp placeholder="○" />
    <PInputOtp placeholder="🥳" />
  </PStack>
</template>
```

## Modes

Set the `mode` attribute to limit what can be entered. (Default: `numeric`)

```vue demo
<template>
  <PStack direction="vertical">
    <PInputOtp label="numeric" mode="numeric" placeholder="○" />
    <PInputOtp label="alphabetic" mode="alphabetic" placeholder="○" />
    <PInputOtp label="alphanumeric" mode="alphanumeric" placeholder="○" />
  </PStack>
</template>
```

## Mask

Set `mask` to hide the entered characters, or pass a string to pick the mask character.

```vue demo
<template>
  <PStack direction="vertical">
    <PInputOtp mask placeholder="○" />
    <PInputOtp mode="alphanumeric" mask="*" placeholder="○" />
  </PStack>
</template>
```

## Pattern

Use `pattern` to accept characters beyond the built-in modes. It is a regular expression matched
against each character and replaces the character filter from `mode`; `mode` still controls the
mobile keyboard hint.

```vue demo
<template>
  <PStack direction="vertical">
    <PInputOtp mode="alphanumeric" pattern="[0-9a-fA-F]" placeholder="○" />
    <PInputOtp :length="6" mode="alphanumeric" pattern="[A-Z0-9]" placeholder="○" />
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
  <PInputOtp v-model="code" placeholder="○" @complete="completed = $event" />
</template>
```

## Length

```vue demo
<template>
  <PInputOtp :length="6" placeholder="○" />
</template>
```

## Invalid

```vue demo
<template>
  <PInputOtp invalid placeholder="○" />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| size | `'xs' \| 'sm' \| 'md' \| 'lg'` | - | Component size |
| invalid | `boolean` | - | Turn on the invalid border and focus ring |
| required | `boolean` | - | Mark the field required |
| name | `string` | - | Name submitted with the form through a hidden input |
| autofocus | `boolean` | - | Focus the first box when the component mounts |
| length | `number` | `4` | Number of single-character boxes to render |
| readonly | `boolean` | - | Allow focus and selection but block typing |
| disabled | `boolean` | - | Disable all boxes and ignore typed or pasted input |
| model-value | `string` | `''` | Current pin code, one character per box |
| placeholder | `string` | `''` | Decorative character shown in each empty box; hidden while the box is focused |
| mode | `'numeric' \| 'alphabetic' \| 'alphanumeric'` | `numeric` | Restrict input to the given character set |
| pattern | `string` | - | Regular expression matched against each character; overrides the `mode` character filter |
| mask | `boolean \| string` | - | Hide filled boxes behind `•` or the given character |
| paste-transformer | `(text: string) => string` | - | Transform pasted text before it is matched against the character filter |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(value: string, details: ChangeDetails<InputOtpChangeReason>) => void` | Emitted when a box is filled or cleared, when the whole code is pasted, or when an IME composition ends. |
| update:model-value | `(value: string) => void` | Emitted alongside `change` on every value update. |
| complete | `(value: string) => void` | Emitted whenever a change leaves every box filled, including changes to an already-complete code. |
| focus | `(event: FocusEvent) => void` | Emitted when focus enters the component. |
| blur | `(event: FocusEvent) => void` | Emitted when focus leaves the component. |
| keydown | `(event: KeyboardEvent) => void` | Emitted when a key is pressed in any box. |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| focus | `() => void` | Focus the first empty box, or the first box when every box is filled. |
| blur | `() => void` | Blur every box at once. |
