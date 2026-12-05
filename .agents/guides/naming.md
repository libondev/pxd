# Component Naming

先判断组件属于哪个家族，再按家族风格命名。没有家族时，用描述行为的独立名字，不要硬套前缀。

## 公共表面

- 目录与文件：kebab-case，例如 `input-number/index.vue`
- 导出与全局名：PascalCase，例如 `InputNumber`、`PInputNumber`
- Props：camelCase
- 事件：kebab-case，例如 `update:model-value`、`update:page-size`
- Slots：kebab-case
- 类型跟随组件名：`XxxProps`、`XxxEmits`、`XxxVariant`

## 家族规则

### Button 系

- 基础：`Button`
- 变体：`<Variant>Button`
  - `SplitButton`、`ToggleButton`、`CopyButton`、`HoldButton`、`ExpandButton`、`LinkButton`
- 分组：`<Base>Group`
  - `ButtonGroup`、`ToggleButtonGroup`

只要它内部是 `PButton` 的包装或变体，就用 `Button` 后缀，不要只留一个动词或名词。

### Input 系

- 基础：`Input`
- 变体：`Input<Variant>`
  - `InputNumber`、`InputSearch`、`InputOtp`
- 例外：`Textarea` 保留独立名。它是独立的多行输入控件，不包装 `Input`，也是主流叫法。
- `Select` 是独立选择器，不算 `Input` 变体。

### Picker 系

- `<Thing>Picker`
  - `DatePicker`、`TimePicker`、`ColorPicker`

### Pagination 系

- 完整分页：`Pagination`
- 只有上一页/下一页：`PaginationNav`
- 不要再用 `Pager` 作为公开组件名。

### 容器 / 子项

- 子项：`<Base>Item`
- 分组：`<Base>Group`
- 基础名取“重复出现的那个角色”：
  - 子项重复的表单控件：`Checkbox` / `CheckboxGroup`、`Radio` / `RadioGroup`、`ToggleButton` / `ToggleButtonGroup`、`Collapse` / `CollapseGroup`
  - 容器承载多个子项：`List` / `ListItem` / `ListGroup`、`Form` / `FormItem`、`Grid` / `GridItem`、`Breadcrumb` / `BreadcrumbItem`、`Timeline` / `TimelineItem`、`Message` / `MessageItem`、`Segmented` / `SegmentedItem`、`Choicebox` / `ChoiceboxItem`

不要在同一家族里混用两种方向。

### Text 系

- `<Qualifier>Text`
  - `EllipsisText`、`HueText`、`ScalableText`、`ScrollText`、`ShimmerText`
- 基础：`Text`

### Image 系

- `Image<Thing>`
  - `ImageCompare`、`ImageCropper`、`ImageGenerate`、`ImagePreview`

### Scroll 系

- `Scroll<Thing>`
  - `ScrollArea`、`ScrollProgress`、`ScrollText`

### Code 系

- `Code<Thing>`
  - `CodeBlock`、`CodeSnippet`

### Loading / Spinner 系

- `Loading<Thing>`
  - `LoadingBar`、`LoadingDots`、`LoadingMask`
- Spinner 子家族：`Spinner`、`SpinnerDots`

### 独立组件

没有明确家族时，用描述行为的独立名字，不要为了统一硬造前缀。例如：

- AI 类：`Bubble`、`Reasoning`、`ToolCall`
- 视觉/动效类：`Gauge`、`Marquee`、`Reveal`、`ShimmerText`
- 独立表单控件：`Textarea`、`Select`
- 独立浮层：`Modal`、`Drawer`、`Popover`、`Tooltip`、`Popconfirm`

## 已确认的例外

- `Textarea`：独立输入控件，不改成 `InputTextarea`。
- `Choicebox`：保留独立名；`ChoiceboxItem` 仍按子项规则。
- `Collapse` / `CollapseGroup`：基础名是子项，和 `Checkbox` / `CheckboxGroup` 同一模式。
- `Modal` / `Drawer`、`Message` / `Toast`：两套都是主流叫法，不为了对称强行统一。

## 新增组件检查清单

1. 先判断有没有现成家族。
2. Button 变体 → `<Variant>Button`。
3. Input 变体 → `Input<Variant>`。
4. Picker → `<Thing>Picker`。
5. 子项 / 分组 → `<Base>Item` / `<Base>Group`。
6. 没有家族 → 独立名，不硬套前缀。
7. 类型名、测试名、文档名跟随组件名。
8. 事件用 kebab-case，Props 用 camelCase。
