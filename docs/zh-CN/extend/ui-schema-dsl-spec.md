---
title: UI Schema DSL 规范
---

本文是 PrismUI UI Schema 的语法和演进规范，面向两类读者：维护渲染器、Store 和编辑器的开发者，以及编写 UI Schema 的应用开发者。

本文解决两个长期问题：

- 新组件和新特性使用什么属性名，避免同一语义在不同组件中出现多套叫法。
- 需要从 API 或 schema 标识加载 UI Schema 时，如何配置请求地址、解析、缓存和多语言，而不把业务接口写死在 renderer 中。

本文只定义通用 DSL 和运行时扩展点，不定义组织、人员、工作流、模型元数据等业务组件。

## 规范级别

属性或接口按下面的级别管理：

| 级别       | 含义                       | 对实现的要求                                 |
| ---------- | -------------------------- | -------------------------------------------- |
| Stable     | 已进入公共契约             | 新代码必须遵循；只允许向后兼容扩展           |
| Proposed   | 已确定方向，尚未完成实现   | 可以在方案和实验分支使用，不应作为跨项目依赖 |
| Deprecated | 仍可读取的历史写法         | 文档标明替代写法；不能用于新增功能           |
| Private    | renderer 或 Store 内部状态 | 不进入 schema，不保证兼容                    |

新增 Stable 属性前必须同时给出：语义、类型、默认值、数据映射规则、与相近属性的边界、错误行为、版本和迁移方式。

## Schema 基本模型

本文中的 `Schema`、`SchemaCollection` 和 `Api` 是协议层概念类型，对应实现中的 `AMISSchema`、`AMISSchemaCollection` 和 `AMISApi`（framework 层分别导出为 `SchemaObject`、`SchemaCollection` 和 `SchemaApi`）。示意定义如下：

```ts
type Schema = SchemaNode;
type SchemaCollection = Schema | string | Array<Schema | string>;
type Api = string | ApiObject;
```

一个 schema 节点通常由以下部分组成：

```ts
interface SchemaNode {
  type: string;
  name?: string;
  id?: string;
  body?: SchemaCollection;
  data?: Record<string, unknown>;
  visibleOn?: string;
  hiddenOn?: string;
  [property: string]: unknown;
}
```

### 保留属性

以下属性是跨 renderer 的保留名称，但具体语义受 renderer 作用域约束；表中明确给出多态属性的边界：

| 属性                     | 基线含义                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| `type`                   | renderer 类型。组件类型使用 kebab-case，例如 `input-table`                                     |
| `name`                   | 数据域或表单字段名。不是显示标题，也不是 DOM id                                                |
| `id`                     | 节点实例标识，用于 action 定位和调试                                                           |
| `body`                   | 容器的子 schema。单节点和数组都允许的地方必须在类型中明确                                      |
| `data`                   | 当前节点的初始或覆盖数据域                                                                     |
| `source`                 | 选项控件中的选项/数据集合来源，或动态 schema renderer 的专用内容来源；不得扩展出第三种公共语义 |
| `api`                    | 查询、提交或动作请求。不要把它当作任意资源 URL                                                 |
| `url`                    | `api` 对象内的请求地址，或 Dialog/Drawer 的明确路由引用；不作为通用资源属性                    |
| `visibleOn` / `hiddenOn` | 数据表达式控制可见性                                                                           |
| `static`                 | 进入只读展示路径。优先由 `StaticHoc` 处理                                                      |
| `className`              | 外层 DOM 的业务样式类                                                                          |
| `style`                  | 外层 DOM 的内联样式对象                                                                        |

`schema` 只用于动态 UI Schema renderer 的 inline 内容；`schemaId` 可用于动态 UI Schema renderer 以及 Dialog/Drawer 的外部 UI Schema；Picker 使用自身的 `pickerSchema` 配置选择内容，不使用 `schemaId` 或 `schema`。`source` 是按 renderer 作用域解析的多态来源（选项/数据集合或动态 UI Schema），不能把两种语义混为一谈。Dialog/Drawer 的页面路由使用 `url`，而不是把 `source` 当作通用路由属性。

## 属性命名规则

### 基本形式

1. JSON 属性统一使用 lowerCamelCase；组件 `type` 使用 kebab-case。
2. 缩写按语义词处理：使用 `api`、`url`、`id`、`i18n`、`html`，不要出现 `API`、`URL`、`ID`、`I18N` 混用。
3. 名词使用单数表达一种配置，集合使用复数表达一组配置：`column` 表示一列配置，`columns` 表示列集合。
4. 属性名必须表达配置作用域。弹窗宽度使用 `width`，不要新增 `dialogWidth` 或 `modalWidth`；只有跨对象嵌套时才使用对象名作为前缀。
5. 同一语义只能有一个 Stable 名称。历史名称只能作为 Deprecated 别名，在边界层归一化，不能在组件内部保留两套分支逻辑。

### 布尔属性

布尔属性按作用分为三类，新增属性不得混用：

| 作用       | 规范形式                  | 例子                           | 说明                                                         |
| ---------- | ------------------------- | ------------------------------ | ------------------------------------------------------------ |
| 显示或隐藏 | `showX`                   | `showCloseButton`              | 只控制视觉存在性，不改变能力                                 |
| 用户能力   | `allowX` 或现有 `...able` | `allowFullscreen`、`clearable` | `allowX` 是新属性首选；已有 `addable`、`editable` 等保持兼容 |
| 行为开关   | `enableX`                 | `enableNodePath`               | 只有“启用一套行为算法”时使用                                 |

不要为同一含义同时引入 `enabled`、`enableX`、`xable`。例如，弹窗调整尺寸统一使用 `resizable`，不是 `resizeable`、`allowResize` 和 `enableResize` 的混合。

`isX` 只用于运行时只读状态或返回值，例如 `isFullscreen`；不用于新的 schema 配置。

### 模式、位置和尺寸

| 语义               | 规范后缀           | 例子                                     |
| ------------------ | ------------------ | ---------------------------------------- |
| 互斥交互模式       | `mode`             | `CRUD.mode`、`selectionEditor.add.mode`  |
| 方位或按钮布局     | `position`         | `position: 'right'`、`addButtonPosition` |
| 浮层相对目标的方位 | `placement`        | `placement: 'top'`                       |
| 预设尺寸           | `size`             | `size: 'md'`                             |
| 宽高               | `width` / `height` | `width: 640`、`height: '80vh'`           |
| 可选集合           | `options`          | `sizeOptions`、`options`                 |

不要用 `type` 表达模式；`type` 只表示 renderer 类型。不要用 `align` 代替按钮位置，也不要用 `direction` 代替 Drawer 的弹出方位。`input-table` 已有明确的组件语境，新增和编辑行继续使用直接属性 `addMode`、`editMode`，不改写为裸的 `add.mode`。

### 回调、状态和限制

| 语义         | 规范形式                                | 例子                                        | 约束                                                   |
| ------------ | --------------------------------------- | ------------------------------------------- | ------------------------------------------------------ |
| 事件回调     | `on` + 动词现在时                       | `onChange`、`onResize`、`onLoad`            | 不使用 `onChanged`、`onResized` 作为新名称             |
| 事件回调参数 | `event`、`value`、`data`、`context`     | `onChange(value, context)`                  | 同一回调的参数顺序和含义在组件间保持一致               |
| 异步状态     | `loading`、`error`、`status`            | `loading: true`                             | `isLoading` 只用于运行时只读返回值，不用于 schema 配置 |
| 数值边界     | `minX` / `maxX`                         | `minWidth`、`maxHeight`                     | `min`、`max` 后必须带被限制的对象                      |
| 渲染阈值     | 具体对象 + `Threshold` 或动作 + `After` | `virtualThreshold`、`lazyRenderAfter`       | 不使用无作用域的 `lazyThreshold`、`limit`              |
| 对象开关     | 对象内使用 `enabled`                    | `export.enabled`、`selectionEditor.enabled` | 顶层配置仍使用 `showX`、`allowX` 或 `enableX`          |

回调名称表达“发生了什么”，配置属性表达“是否允许或启用什么”。例如 `resizable` 是能力配置，`onResize` 是事件回调，`isResizing` 只能作为运行时状态；三者不能互换。

`onSchemaResolved` 是保留的“解析完成”生命周期钩子例外；除该既有语义外，新增回调均使用现在时命名。

### 数据来源和结果映射

本表中的 `source` 仅指选项或数据集合来源；动态 UI Schema renderer 的同名属性及其互斥关系见“动态 Schema 与弹窗内容”表。

| 语义             | 规范名称                   | 说明                             |
| ---------------- | -------------------------- | -------------------------------- |
| 选项/数据集合    | `source`                   | 可为数组、变量或 API             |
| 查询/提交请求    | `api`                      | 使用标准 Api 对象或 API 字符串   |
| 值字段           | `valueField`               | 默认值由控件定义，通常为 `value` |
| 显示字段         | `labelField`               | 默认值由控件定义，通常为 `label` |
| 输出为值数组     | `extractValue`             | 与现有 OptionsControl 保持一致   |
| 输出为分隔字符串 | `joinValues` + `delimiter` | 不新增 `separator`、`joiner`     |

业务字段映射优先使用 `valueField`、`labelField`、`childrenField` 等明确字段名；不要使用含义不清的 `key`、`text`、`field` 作为公共属性。

### 动作和操作按钮

`actionType` 表示动作语义，`type: 'button'` 表示动作的渲染器。组件内的操作按钮使用 `actions` 或明确的 `operationButtons`，不要把按钮 schema 塞入 `controls`、`buttons`、`items` 等同义容器。

`input-table` 的新增和编辑行配置直接使用组件语境中已经明确的属性名。`addMode`、`editMode`、`addFormItems` 和 `editFormItems` 是正式属性，不引入第二套嵌套配置对象。操作按钮仍按生命周期分组，避免为每个状态继续增加顶层前缀：

```json
{
  "type": "input-table",
  "addMode": "dialog",
  "editMode": "drawer",
  "addFormItems": [],
  "editFormItems": [],
  "operationButtons": {
    "default": [],
    "adding": [],
    "editing": []
  }
}
```

`operationButtons` 的分组键 `default`、`adding`、`editing` 分别对应普通、新增中和编辑中状态；按钮 schema 仍通过标准 `actions`/`actionType` 机制执行。

## 属性表

本节穷举本文定义或重新约束的全部公共属性，包括 UI Schema、嵌套配置对象、env 扩展点和公开运行时状态。本文引用的 `ApiObject`、`SchemaCollection` 以及单个 renderer 的既有专用属性仍由对应类型和组件文档维护，不在这里复制。表格按属性的作用分类；同一属性如果只在嵌套对象中成立，会在“属性”或“适用范围”中写明完整路径。除非特别注明，Schema 属性值都允许使用当前 DSL 支持的数据表达式。`Stable` 表示可以作为跨项目契约使用，`Proposed` 表示已经确定方向但必须完成实现和 contract test 后才能升 Stable，`Deprecated` 只用于兼容旧 schema。

### Schema 结构与标识

| 属性     | 类型/取值                      | 默认值或约束                  | 适用范围                      | 级别   | 说明                                                            |
| -------- | ------------------------------ | ----------------------------- | ----------------------------- | ------ | --------------------------------------------------------------- |
| `type`   | `string`                       | 必填；组件类型使用 kebab-case | 所有节点                      | Stable | 选择 renderer；`type: 'button'` 是按钮 renderer，不表示动作语义 |
| `name`   | `string`                       | 可选                          | 表单字段、数据域节点          | Stable | 数据域或字段名，不是标题或 DOM id                               |
| `id`     | `string`                       | 可选；同一渲染树内应唯一      | 所有节点                      | Stable | action 定位、调试和诊断使用的节点标识                           |
| `body`   | `Schema \| Schema[] \| string` | 容器可选                      | 容器、Dialog、Drawer、表单    | Stable | 子 schema；Dialog/Drawer 使用 `url` 或 `schemaId` 时不同时配置  |
| `data`   | `Record<string, unknown>`      | 默认为父级数据域              | 所有节点                      | Stable | 当前节点的初始或覆盖数据域                                      |
| `title`  | `string`/表达式                | 由 renderer 决定              | Dialog、Drawer、Panel         | Stable | 用户可见标题；不作为节点 `name` 或 `id` 的别名                  |
| `static` | `boolean`                      | `false`                       | 可进入静态展示路径的 renderer | Stable | 交给 `StaticHoc`/静态字段 renderer 处理                         |

### 可见性、样式与主题

| 属性        | 类型/取值                          | 默认值或约束       | 适用范围      | 级别   | 说明                                                       |
| ----------- | ---------------------------------- | ------------------ | ------------- | ------ | ---------------------------------------------------------- |
| `visibleOn` | `string`                           | 未配置时不额外限制 | 所有节点      | Stable | 表达式为真时显示                                           |
| `hiddenOn`  | `string`                           | 未配置时不额外限制 | 所有节点      | Stable | 表达式为真时隐藏                                           |
| `className` | `string`                           | 无                 | 所有 renderer | Stable | 外层 DOM 的业务样式类；不得依赖其他应用的 `cxd-*` 私有类名 |
| `style`     | `Record<string, string \| number>` | 无                 | 所有 renderer | Stable | 外层 DOM 的内联样式对象                                    |

### 国际化与文本处理

| 属性          | 类型/取值           | 默认值或约束   | 适用范围                     | 级别     | 说明                                                           |
| ------------- | ------------------- | -------------- | ---------------------------- | -------- | -------------------------------------------------------------- |
| `locale`      | `string`            | 继承根渲染环境 | `env.schema` 请求/解析上下文 | Proposed | 当前 schema 的语言；不是组件显示文本属性                       |
| `translate`   | `function`          | 使用核心 i18n  | 核心运行时                   | Stable   | 由核心环境提供的翻译函数，不在节点中重复声明                   |
| `replaceText` | `function`/规则对象 | 无             | 核心 schema pipeline         | Stable   | 对 schema 文本做统一替换；动态 schema 与根 schema 使用同一规则 |

### 渲染方式、模式与尺寸

| 属性                | 类型/取值                                                      | 默认值或约束                       | 适用范围                                 | 级别     | 说明                                                                               |
| ------------------- | -------------------------------------------------------------- | ---------------------------------- | ---------------------------------------- | -------- | ---------------------------------------------------------------------------------- |
| `mode`              | `string`                                                       | 由 renderer 定义枚举               | 按 renderer 定义 `mode` 的节点或嵌套配置 | Stable   | 互斥交互模式，例如 `CRUD.mode`、`selectionEditor.add.mode`；不要用 `type` 表示模式 |
| `position`          | `string`                                                       | 由 renderer 定义枚举               | Drawer、按钮组、InputTable               | Stable   | 方位或按钮布局，例如 `right`、`top-right`                                          |
| `placement`         | `string`                                                       | 由浮层 renderer 定义枚举           | Tooltip、Popover 等                      | Stable   | 浮层相对目标的方位，例如 `top`                                                     |
| `size`              | `string`/数字                                                  | 由组件定义预设或尺寸值             | Modal（Dialog/Drawer）                   | Stable   | 预设尺寸，例如 `sm`、`md`、`lg`；Modal 是 Dialog 和 Drawer 的统称                  |
| `sizeOptions`       | `string[]`/`ModalSize[]`                                       | 空数组回退默认预设                 | Dialog                                   | Proposed | Dialog 尺寸切换菜单的可选集合，未知枚举应过滤                                      |
| `width`             | `number`/`string`                                              | 由组件默认值决定                   | Modal（Dialog/Drawer）、布局节点         | Stable   | 宽度；不新增 `dialogWidth` 或 `modalWidth`                                         |
| `height`            | `number`/`string`                                              | 由组件默认值决定                   | Modal（Dialog/Drawer）、布局节点         | Stable   | 高度                                                                               |
| `minWidth`          | `number`                                                       | 无                                 | 可调整尺寸的 Modal（Dialog/Drawer）      | Proposed | resize 结果和 viewport clamp 的最小宽度                                            |
| `maxWidth`          | `number`                                                       | 无                                 | 可调整尺寸的 Modal（Dialog/Drawer）      | Proposed | resize 结果和 viewport clamp 的最大宽度                                            |
| `minHeight`         | `number`                                                       | 无                                 | 可调整尺寸的 Modal（Dialog/Drawer）      | Proposed | resize 结果和 viewport clamp 的最小高度                                            |
| `maxHeight`         | `number`                                                       | 无                                 | 可调整尺寸的 Modal（Dialog/Drawer）      | Proposed | resize 结果和 viewport clamp 的最大高度                                            |
| `autoFillHeight`    | `boolean`/配置对象                                             | `false` 或由 renderer 默认策略决定 | Table、InputTable、布局容器              | Stable   | 让内容填充可用高度；由现有布局能力实现                                             |
| `lazyRenderAfter`   | `number`                                                       | Table/Table2 默认为 `100`          | Table、Table2                            | Stable   | 超过阈值后延迟渲染；与虚拟列表的 `virtualThreshold` 分开                           |
| `addButtonPosition` | `'top-left' \| 'top-right' \| 'bottom-left' \| 'bottom-right'` | 由 InputTable 默认值决定           | InputTable                               | Proposed | 新增行按钮的位置                                                                   |
| `lazySchema`        | `(props) => SchemaCollection \| Promise<SchemaCollection>`     | 无                                 | Dialog、Drawer framework props           | Proposed | 延迟生成弹窗内容的 framework 回调；外部来源仍使用 `url`/`schemaId`                 |

### 显示与交互能力

| 属性              | 类型/取值 | 默认值或约束             | 适用范围                       | 级别                                | 说明                                                  |
| ----------------- | --------- | ------------------------ | ------------------------------ | ----------------------------------- | ----------------------------------------------------- |
| `showCloseButton` | `boolean` | `true`                   | Modal（Dialog/Drawer）         | Stable                              | 只控制关闭按钮是否显示                                |
| `allowFullscreen` | `boolean` | `false`                  | Dialog                         | Stable                              | 是否允许用户进入全屏                                  |
| `draggable`       | `boolean` | `false`                  | Modal（Dialog/Drawer）         | Stable                              | 是否允许移动位置；不等同于 `resizable`                |
| `resizable`       | `boolean` | `false`                  | Modal（Dialog/Drawer）         | Stable（Drawer）/Proposed（Dialog） | 是否允许调整尺寸；统一替代 `resizeable`/`allowResize` |
| `sizeSwitchable`  | `boolean` | `false`                  | Dialog                         | Proposed                            | 是否显示 Dialog 预设尺寸切换控件；全屏时暂时禁用      |
| `clearable`       | `boolean` | 由控件决定               | 输入控件、选择器               | Stable                              | 是否允许清空值                                        |
| `addable`         | `boolean` | 由控件决定               | 可新增项的控件                 | Stable                              | 是否允许用户新增项                                    |
| `editable`        | `boolean` | 由控件决定               | 选择器、表格编辑器             | Stable                              | 是否允许编辑已有项                                    |
| `enableNodePath`  | `boolean` | `false`                  | Tree/TreeSelect                | Stable                              | 是否启用节点路径计算等一组行为算法                    |
| `searchable`      | `boolean` | `false`                  | 选择器、TreeTransfer           | Stable                              | 是否显示搜索入口                                      |
| `multiple`        | `boolean` | `false`                  | 选择器、Transfer、TreeTransfer | Stable                              | 是否允许多选；与值序列化属性配合使用                  |
| `quickEdit`       | `boolean` | 由 InputTable/Table 决定 | InputTable、Table              | Stable                              | 是否允许行内快速编辑                                  |
| `childrenAddable` | `boolean` | `false`                  | InputTable                     | Stable                              | 是否允许在层级数据中新增子行                          |
| `copyable`        | `boolean` | `false`                  | InputTable                     | Stable                              | 是否允许复制行                                        |
| `needConfirm`     | `boolean` | `false`                  | InputTable 行操作              | Stable                              | 提交或删除等操作是否需要确认                          |

### 数据来源与字段映射

| 属性              | 类型/取值                 | 默认值或约束               | 适用范围                                                    | 级别     | 说明                                                     |
| ----------------- | ------------------------- | -------------------------- | ----------------------------------------------------------- | -------- | -------------------------------------------------------- |
| `source`          | 数组、变量或 `Api`        | 由控件决定                 | 选项、数据集合                                              | Stable   | 只表示选项/数据集合来源；不表示动态 UI Schema 来源       |
| `options`         | 选项数组                  | 由控件决定                 | 选择器、Select、Transfer                                    | Stable   | 静态选项集合；动态集合使用 `source`                      |
| `api`             | `string \| ApiObject`     | 无                         | 查询、提交或动作请求                                        | Stable   | 使用标准 Api 协议；不要把它当作任意资源 URL              |
| `api.method`      | `string`                  | 由 Api 默认值决定          | `api` 对象                                                  | Stable   | 请求方法，例如 `get`、`post`                             |
| `api.url`         | `string`                  | 对象形式的 Api 必填        | `api` 对象                                                  | Stable   | API 请求地址；与 Dialog/Drawer 的 `url` 路由属性语义不同 |
| `api.data`        | `Record<string, unknown>` | 无                         | `api` 对象                                                  | Stable   | 请求数据；与节点自身的 `data` 作用域不同                 |
| `valueField`      | `string`                  | 通常为 `value`             | 选择器、Transfer、TreeTransfer                              | Stable   | 选项输出值字段                                           |
| `labelField`      | `string`                  | 通常为 `label`             | 选择器、Transfer、TreeTransfer                              | Stable   | 选项显示文本字段                                         |
| `childrenField`   | `string`                  | 通常为 `children`          | Tree、TreeTransfer                                          | Stable   | 子节点字段                                               |
| `categorySource`  | 数组、变量或 `Api`        | 必填（TreeTransfer）       | `tree-transfer-picker`                                      | Proposed | 分类树来源                                               |
| `itemSource`      | 数组、变量或 `Api`        | 必填（TreeTransfer）       | `tree-transfer-picker`                                      | Proposed | 当前分类下候选项来源                                     |
| `extractValue`    | `boolean`                 | 遵循 OptionsControl 默认值 | 选择器、Transfer、TreeTransfer（含 `tree-transfer-picker`） | Stable   | 输出值数组而不是完整选项对象                             |
| `joinValues`      | `boolean`                 | `false`                    | 选择器、Transfer、TreeTransfer（含 `tree-transfer-picker`） | Stable   | 是否将多值连接为字符串                                   |
| `delimiter`       | `string`                  | 由控件决定                 | `joinValues` 为真时；上述选择器均适用                       | Stable   | 多值字符串的分隔符；不新增 `separator`/`joiner`          |
| `allowValueTypes` | `string`/`string[]`       | `object`（JSON editor）    | `json-data-editor`                                          | Proposed | 允许输出的 JSON 类型；数组类型使用 `array` 单独表示      |

### 动作、操作按钮与行编辑

| 属性                       | 类型/取值                          | 默认值或约束           | 适用范围                       | 级别     | 说明                                                      |
| -------------------------- | ---------------------------------- | ---------------------- | ------------------------------ | -------- | --------------------------------------------------------- |
| `actionType`               | `string`                           | 由 action 定义枚举     | Button、Action                 | Stable   | 动作语义；与 `type: 'button'` 分离                        |
| `actions`                  | `Schema[]`                         | 空数组                 | Dialog、Drawer、Form、操作栏   | Stable   | 明确的操作按钮集合；显式配置优先于自动生成                |
| `operationButtons`         | 对象                               | 由生命周期分组         | InputTable                     | Proposed | 操作按钮；可分为 `default`、`adding`、`editing`           |
| `wrapWithPanel`            | `boolean`                          | 由 Form renderer 决定  | Form、Dialog、Drawer 中的 Form | Stable   | 是否由 Form 自己包裹 Panel；弹窗表单通常由外层处理        |
| `submitText`               | `string`/`false`                   | 由 Form 默认值决定     | Form、Dialog、Drawer 中的 Form | Stable   | Form 自带提交按钮文本；弹窗 footer actions 归外层统一生成 |
| `addMode`                  | `'inline' \| 'dialog' \| 'drawer'` | `inline`               | InputTable                     | Proposed | 新增行的编辑呈现模式；InputTable 的正式组件属性           |
| `editMode`                 | `'inline' \| 'dialog' \| 'drawer'` | `inline`               | InputTable                     | Proposed | 编辑行的编辑呈现模式；InputTable 的正式组件属性           |
| `addFormItems`             | `Schema[]`                         | 未配置时由列派生       | InputTable                     | Proposed | 新增行表单字段；空数组表示显式使用空表单                  |
| `editFormItems`            | `Schema[]`                         | 未配置时由可编辑列派生 | InputTable                     | Proposed | 编辑行表单字段；空数组表示显式使用空表单                  |
| `addDialogProps`           | Dialog 配置对象                    | 无                     | `addMode = 'dialog'`           | Proposed | 新增行 Dialog 的原生配置                                  |
| `editDialogProps`          | Dialog 配置对象                    | 无                     | `editMode = 'dialog'`          | Proposed | 编辑行 Dialog 的原生配置                                  |
| `addDrawerProps`           | Drawer 配置对象                    | 无                     | `addMode = 'drawer'`           | Proposed | 新增行 Drawer 的原生配置                                  |
| `editDrawerProps`          | Drawer 配置对象                    | 无                     | `editMode = 'drawer'`          | Proposed | 编辑行 Drawer 的原生配置                                  |
| `operationButtons.default` | `Schema[]`                         | 未配置时使用内置操作   | InputTable                     | Proposed | 非编辑状态的操作按钮                                      |
| `operationButtons.adding`  | `Schema[]`                         | 未配置时使用内置操作   | InputTable                     | Proposed | 新增状态的操作按钮                                        |
| `operationButtons.editing` | `Schema[]`                         | 未配置时使用内置操作   | InputTable                     | Proposed | 编辑状态的操作按钮                                        |

### 布局策略

| 属性                         | 类型/取值     | 默认值或约束     | 适用范围   | 级别     | 说明                        |
| ---------------------------- | ------------- | ---------------- | ---------- | -------- | --------------------------- |
| `smartLayout`                | 对象          | `enabled: false` | CRUD、Form | Proposed | renderer 边界的默认布局策略 |
| `smartLayout.enabled`        | `boolean`     | `false`          | CRUD、Form | Proposed | 是否启用智能布局            |
| `smartLayout.labelStyle`     | `string`/对象 | 由表单决定       | CRUD、Form | Proposed | 标签布局样式                |
| `smartLayout.columnCount`    | `number`      | 由容器宽度决定   | CRUD、Form | Proposed | 布局列数                    |
| `smartLayout.smallItemLimit` | `number`      | 由策略决定       | CRUD、Form | Proposed | 小字段合并或折叠阈值        |

### Store 状态片段

以下属性描述 Store 对外暴露的可观察状态；它们不是用于渲染器分支判断的私有字段。实现时应保持状态由唯一 Store 持有，renderer 只通过公开 action 读写。顶层 schema 属性 `lazyRenderAfter` 是输入配置；Store 的 `renderPolicy.lazyRenderAfter` 只是归一化后的运行时镜像，不是第二个可配置属性。

| 属性                              | 类型/取值                                     | 默认值或约束         | 适用范围       | 级别     | 说明                                                                 |
| --------------------------------- | --------------------------------------------- | -------------------- | -------------- | -------- | -------------------------------------------------------------------- |
| `columnState`                     | 对象                                          | 由 TableStore 初始化 | TableStore     | Proposed | 列设置的统一状态片段                                                 |
| `columnState.visibility`          | `Record<string, boolean>`                     | 默认全部可见         | `columnState`  | Proposed | 列可见性                                                             |
| `columnState.order`               | `string[]`                                    | 使用 schema 声明顺序 | `columnState`  | Proposed | 列顺序                                                               |
| `columnState.widths`              | `Record<string, number>`                      | 使用列默认宽度       | `columnState`  | Proposed | 列宽                                                                 |
| `columnState.fixed`               | `Record<string, 'left' \| 'right' \| 'none'>` | `none`               | `columnState`  | Proposed | 固定列位置                                                           |
| `renderPolicy`                    | 对象                                          | 由 TableStore 初始化 | TableStore     | Proposed | 延迟、协作和加载策略                                                 |
| `renderPolicy.lazyRenderAfter`    | `number`                                      | 无                   | `renderPolicy` | Proposed | 顶层 `lazyRenderAfter` 的运行时镜像；不作为第二个 schema 输入属性    |
| `renderPolicy.loadingMaxDuration` | `number`                                      | 无                   | `renderPolicy` | Proposed | 加载状态最长显示时间                                                 |
| `renderPolicy.cooperative`        | `boolean`                                     | `false`              | `renderPolicy` | Proposed | 是否启用协作式分片渲染                                               |
| `exportState`                     | 对象                                          | 由 TableStore 初始化 | TableStore     | Proposed | 导出过程状态                                                         |
| `exportState.loading`             | `boolean`                                     | `false`              | `exportState`  | Proposed | 导出请求是否进行中                                                   |
| `exportState.selectedOnly`        | `boolean`                                     | `false`              | `exportState`  | Proposed | 当前导出是否只处理选中项                                             |
| `persistKey`                      | `string`                                      | 无                   | TableStore     | Proposed | TableStore 状态持久化键；schema 入口使用 `columnSettings.persistKey` |

### 动态 Schema 与弹窗内容

| 属性               | 类型/取值                                                            | 默认值或约束                                                                | 适用范围                                            | 级别     | 说明                                                                |
| ------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------- | -------- | ------------------------------------------------------------------- |
| `schema`           | `SchemaCollection`                                                   | 与 `source`、`schemaId` 互斥                                                | `amis-schema`、`ui-schema` renderer                 | Proposed | 直接提供 inline schema；优先级低于 `source` 和 `schemaId`           |
| `source`           | `Api \| SchemaCollection`                                            | 与 `schema`、`schemaId` 互斥                                                | `amis-schema`、`ui-schema` renderer                 | Proposed | 动态 Schema 来源；变量可解析为 schema 或 API                        |
| `schemaId`         | `string`/表达式                                                      | 动态 renderer 与 `schema`/`source` 互斥；Dialog/Drawer 与 `body`/`url` 互斥 | `amis-schema`、`ui-schema` renderer、Dialog、Drawer | Proposed | 通过 `env.schema.api` 或 `env.schema.loader` 按标识加载；优先级最高 |
| `autoRemapping`    | `boolean \| string[]`                                                | `false`                                                                     | `amis-schema`、`ui-schema` renderer                 | Proposed | 加载后对指定 schema 属性执行数据映射                                |
| `replaceProps`     | `Record<string, unknown>`                                            | 无                                                                          | 动态 schema renderer、Dialog、Drawer                | Proposed | 对解析结果做浅层属性覆盖                                            |
| `mergeProps`       | `Record<string, unknown>`                                            | 无                                                                          | 动态 schema renderer、Dialog、Drawer                | Proposed | 对解析结果做 schema 对象深度合并                                    |
| `onSchemaResolved` | `(schema, context) => SchemaCollection \| Promise<SchemaCollection>` | 无                                                                          | 动态 schema renderer、Dialog、Drawer                | Proposed | 最终 schema 进入 renderer 前的校验或转换                            |
| `url`              | `string`/表达式                                                      | 与 `body`、`schemaId` 互斥                                                  | Dialog、Drawer                                      | Proposed | 通过 `env.modal.resolveUrl` 解析弹窗页面或 schema                   |
| `updateActions`    | `boolean`                                                            | `true`                                                                      | Dialog、Drawer                                      | Proposed | 是否同步引用 Form 的 actions 到弹窗 footer                          |

### 环境与请求解析配置

| 属性                       | 类型/取值                                                            | 默认值或约束                                                           | 适用范围           | 级别     | 说明                                                           |
| -------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------ | -------- | -------------------------------------------------------------- |
| `env.schema`               | `SchemaRuntimeConfig`                                                | 无                                                                     | 环境配置           | Proposed | 动态 schema 请求、缓存和解析配置的命名空间                     |
| `env.schema.api`           | `Api`                                                                | 使用 `schemaId` 时与 `loader` 互斥且必须二选一；无 `schemaId` 时可省略 | 环境配置           | Proposed | 通过 `${schemaId}` 映射标识；使用标准 AMIS `Payload.data` 响应 |
| `env.schema.loader`        | `(schemaId, context) => Promise<SchemaCollection>`                   | 使用 `schemaId` 时与 `api` 互斥且必须二选一；无 `schemaId` 时可省略    | 环境配置           | Proposed | 完全接管 schemaId 的请求协议和响应提取                         |
| `env.schema.resolver`      | `(schema, context) => SchemaCollection \| Promise<SchemaCollection>` | 无                                                                     | 环境配置           | Proposed | 应用级 schema 业务转换                                         |
| `env.schema.cache`         | `false \| number \| object`                                          | 由环境决定                                                             | 环境配置           | Proposed | 动态 schema 缓存开关或 TTL                                     |
| `env.schema.cache.ttl`     | `number`                                                             | 无                                                                     | `env.schema.cache` | Proposed | 缓存有效期                                                     |
| `env.schema.cache.key`     | `(schemaId, context) => string`                                      | 默认由 source/context 生成                                             | `env.schema.cache` | Proposed | 自定义缓存键；应包含 locale/device 等影响因素                  |
| `env.schema.i18n`          | 对象                                                                 | 无                                                                     | 环境配置           | Proposed | 应用级多语言扩展命名空间                                       |
| `env.schema.i18n.resolver` | `(schema, context) => SchemaCollection \| Promise<SchemaCollection>` | 无                                                                     | `env.schema.i18n`  | Proposed | 业务词条或远程翻译转换；核心 locale pipeline 仍先执行          |
| `env.modal`                | `ModalRuntimeConfig`                                                 | 无                                                                     | 环境配置           | Proposed | Dialog/Drawer 外部 URL 的解析配置                              |
| `env.modal.resolveUrl`     | `(request) => Promise<SchemaCollection>`                             | 配置 `url` 时必填；缺少时诊断并进入 `error`                            | 环境配置           | Proposed | 将 URL 解析为标准 schema 或已注册嵌入 renderer                 |

### 请求与解析上下文

| 属性                            | 类型/取值                  | 默认值或约束                 | 适用范围                | 级别     | 说明                       |
| ------------------------------- | -------------------------- | ---------------------------- | ----------------------- | -------- | -------------------------- |
| `SchemaLoadContext.data`        | `Record<string, unknown>`  | 当前数据域                   | schema loader、resolver | Proposed | 模板表达式和请求上下文数据 |
| `SchemaLoadContext.locale`      | `string`                   | 当前 LocaleContext           | schema loader、resolver | Proposed | 语言上下文                 |
| `SchemaLoadContext.device`      | `'pc' \| 'mobile'`         | 当前设备                     | schema loader、resolver | Proposed | 设备上下文                 |
| `SchemaLoadContext.signal`      | `AbortSignal \| undefined` | 未提供时表示没有可取消的请求 | schema loader、resolver | Proposed | 取消来源变化或卸载时的请求 |
| `ModalUrlRequest.url`           | `string`                   | 必填                         | `env.modal.resolveUrl`  | Proposed | 待解析的页面路由地址       |
| `ModalUrlRequest.data`          | `Record<string, unknown>`  | 当前数据域                   | `env.modal.resolveUrl`  | Proposed | 路由解析的数据上下文       |
| `ModalUrlRequest.locale`        | `string`                   | 当前 LocaleContext           | `env.modal.resolveUrl`  | Proposed | 路由解析的语言上下文       |
| `ModalUrlRequest.device`        | `'pc' \| 'mobile'`         | 当前设备                     | `env.modal.resolveUrl`  | Proposed | 路由解析的设备上下文       |
| `ModalUrlRequest.signal`        | `AbortSignal \| undefined` | 未提供时表示没有可取消的请求 | `env.modal.resolveUrl`  | Proposed | 取消过期路由解析请求       |
| `SchemaResolveContext.schemaId` | `string`                   | ID 来源时提供                | schema resolver         | Proposed | 当前 schema 标识符         |
| `SchemaResolveContext.source`   | `Api \| SchemaCollection`  | source 来源时提供            | schema resolver         | Proposed | 当前动态来源               |
| `SchemaResolveContext.scope`    | `unknown`                  | 无                           | schema resolver         | Proposed | 宿主传入的解析作用域       |

### 运行时状态

| 属性           | 类型/取值                                                | 默认值或约束 | 适用范围                        | 级别     | 说明                                                             |
| -------------- | -------------------------------------------------------- | ------------ | ------------------------------- | -------- | ---------------------------------------------------------------- |
| `loading`      | `boolean`                                                | `false`      | 动态 renderer、导出等运行时状态 | Stable   | 只读运行时状态；不替代 `enableX` 配置                            |
| `error`        | `Error`/错误对象                                         | `undefined`  | 动态 renderer、导出等运行时状态 | Stable   | 最近一次失败信息                                                 |
| `status`       | `'idle' \| 'loading' \| 'success' \| 'error' \| 'stale'` | `idle`       | Store/renderer 运行时状态       | Proposed | 异步生命周期状态；首次失败为 `error`，已有结果刷新失败为 `stale` |
| `isFullscreen` | `boolean`                                                | `false`      | Modal、Dialog 运行时返回值      | Stable   | 当前是否全屏；不是新的配置属性                                   |
| `isLoading`    | `boolean`                                                | 无           | 运行时返回值                    | Stable   | 只读状态别名；schema 配置使用 `loading` 或专用能力属性           |

### 回调与事件

| 属性               | 类型/取值                                                            | 默认值或约束                    | 适用范围                             | 级别     | 说明                                   |
| ------------------ | -------------------------------------------------------------------- | ------------------------------- | ------------------------------------ | -------- | -------------------------------------- |
| `onChange`         | `(value, context) => void`                                           | 无                              | 输入控件、选择器、表格               | Stable   | 值变化事件；使用现在时命名             |
| `onResize`         | `(size: {width: number; height: number}) => void`                    | 无                              | Modal（Dialog/Drawer）、列设置       | Proposed | 尺寸变化事件；不能作为 resize 能力配置 |
| `onSizeChange`     | `(size: ModalSize) => void`                                          | 无                              | Dialog                               | Proposed | Dialog 预设尺寸变化事件                |
| `onLoad`           | `(result, context) => void`                                          | 无                              | 异步 renderer、动态来源              | Stable   | 数据或 schema 加载完成事件             |
| `onSchemaResolved` | `(schema, context) => SchemaCollection \| Promise<SchemaCollection>` | 必须返回合法 `SchemaCollection` | 动态 schema renderer、Dialog、Drawer | Proposed | 最终进入 renderer 前的校验或转换回调   |

### 表格、导出与选择器扩展

| 属性                               | 类型/取值                              | 默认值或约束     | 适用范围                                                                                        | 级别     | 说明                                                         |
| ---------------------------------- | -------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------ |
| `columnSettings`                   | 对象                                   | `enabled: false` | Table、CRUD                                                                                     | Proposed | 列可见性、顺序、宽度和固定状态的统一配置                     |
| `columnSettings.enabled`           | `boolean`                              | `false`          | `columnSettings`                                                                                | Proposed | 是否启用列设置入口                                           |
| `columnSettings.persistKey`        | `string`                               | 无               | `columnSettings`                                                                                | Proposed | 列状态持久化键；不默认使用 schema path                       |
| `columnSettings.allowReorder`      | `boolean`                              | `false`          | `columnSettings`                                                                                | Proposed | 是否允许调整列顺序                                           |
| `columnSettings.allowColumnResize` | `boolean`                              | `false`          | `columnSettings`                                                                                | Proposed | 是否允许从列设置入口调整列宽；不与 Modal 的 `resizable` 混用 |
| `columnSettings.allowFixed`        | `boolean`                              | `false`          | `columnSettings`                                                                                | Proposed | 是否允许固定列                                               |
| `export`                           | 对象                                   | `enabled: false` | Table、CRUD                                                                                     | Proposed | 导出能力配置                                                 |
| `export.enabled`                   | `boolean`                              | `false`          | `export`                                                                                        | Proposed | 是否显示导出入口                                             |
| `export.scopes`                    | `('current' \| 'all' \| 'selected')[]` | `['current']`    | `export`                                                                                        | Proposed | 当前页、全部或选中项导出范围                                 |
| `export.groups`                    | `{label, scopes}[]`                    | 无               | `export`                                                                                        | Proposed | 将导出范围分组展示                                           |
| `export.groups[].label`            | `string`                               | 必填             | `export.groups[]`                                                                               | Proposed | 分组标题                                                     |
| `export.groups[].scopes`           | `('current' \| 'all' \| 'selected')[]` | 至少一个         | `export.groups[]`                                                                               | Proposed | 分组内可用范围                                               |
| `selectionEditor`                  | 对象                                   | `enabled: false` | Picker、Transfer、TabsTransfer、TabsTransferPicker                                              | Proposed | 选中对象的编辑和新增能力                                     |
| `selectionEditor.enabled`          | `boolean`                              | `false`          | `selectionEditor`                                                                               | Proposed | 是否启用对象编辑                                             |
| `selectionEditor.primaryField`     | `string`                               | 通常为值字段     | `selectionEditor`                                                                               | Proposed | 对象去重和回填使用的主键字段                                 |
| `selectionEditor.edit`             | 对象                                   | 无               | `selectionEditor`                                                                               | Proposed | 已选对象编辑表单配置                                         |
| `selectionEditor.edit.mode`        | `'dialog' \| 'drawer'`                 | `dialog`         | `selectionEditor.edit`                                                                          | Proposed | 编辑表单呈现模式                                             |
| `selectionEditor.edit.body`        | `SchemaCollection`                     | 无               | `selectionEditor.edit`                                                                          | Proposed | 编辑表单内容                                                 |
| `selectionEditor.add`              | 对象                                   | 无               | `selectionEditor`                                                                               | Proposed | 新增对象表单配置                                             |
| `selectionEditor.add.mode`         | `'dialog' \| 'drawer'`                 | `dialog`         | `selectionEditor.add`                                                                           | Proposed | 新增表单呈现模式                                             |
| `selectionEditor.add.body`         | `SchemaCollection`                     | 无               | `selectionEditor.add`                                                                           | Proposed | 新增表单内容                                                 |
| `virtualThreshold`                 | `number`                               | 由组件决定       | Select、Tree、TreeSelect、InputTree、Transfer、TransferPicker、TabsTransfer、TabsTransferPicker | Stable   | 超过阈值后启用虚拟列表                                       |

### Deprecated 兼容属性

下列名称仍可由归一化边界读取，但不能用于新增 schema。兼容转换必须只执行一次，并在开发模式输出包含节点路径、替代写法和移除版本的诊断。

注意：编辑器宿主配置中的 `$schemaUrl`（带 `$` 前缀，用于代码编辑器加载 schema.json 提示）属于编辑器配置，不是动态 schema renderer 属性；本节对 `schemaUrl` 的约束不影响 `$schemaUrl`。

| 旧属性                       | 适用范围                    | 统一替代                           | 备注                          |
| ---------------------------- | --------------------------- | ---------------------------------- | ----------------------------- |
| `schemaUrl`                  | 独立动态 renderer           | `source: {url: '...'}`             | 不再新增                      |
| `dialogUrl`                  | Dialog                      | `url`                              | 不再新增                      |
| `drawerUrl`                  | Drawer                      | `url`                              | 不再新增                      |
| `rewriteProps`               | 动态 schema、Dialog、Drawer | `replaceProps`                     | 浅层覆盖                      |
| `resizeable`                 | Modal（Dialog/Drawer）      | `resizable`                        | 历史拼写错误                  |
| `allowResize`                | Modal（Dialog/Drawer）      | `resizable`                        | 尺寸能力统一名称              |
| `columnSettings.allowResize` | Table、CRUD                 | `columnSettings.allowColumnResize` | 列宽能力与弹窗尺寸能力分开    |
| `separator`                  | 多值选择器                  | `delimiter`                        | 分隔符统一名称                |
| `joiner`                     | 多值选择器                  | `delimiter`                        | 分隔符统一名称                |
| `textField`                  | 选项显示字段                | `labelField`                       | 不表示任意文本字段            |
| `titleField`                 | 选项显示字段                | `labelField`                       | 不表示任意标题字段            |
| `keyField`                   | 选项值字段                  | `valueField`                       | 不表示任意对象键              |
| `idField`                    | 选项值字段                  | `valueField`                       | 不表示节点实例 id             |
| `buttons`                    | 弹窗或操作栏按钮            | `actions` 或 `operationButtons`    | 按作用域选择对象              |
| `controls`                   | 弹窗或操作栏按钮            | `actions` 或 `operationButtons`    | 按作用域选择对象              |
| 数组形态 `operationButtons`  | InputTable                  | `operationButtons.default`         | 仅兼容 Ouroboros 的旧数组形态 |
| `addingOperationButtons`     | InputTable                  | `operationButtons.adding`          | 仅在 normalization 边界归并   |
| `editingOperationButtons`    | InputTable                  | `operationButtons.editing`         | 仅在 normalization 边界归并   |
| `lazyThreshold`              | Table、InputTable           | `lazyRenderAfter`                  | 延迟渲染阈值必须带动作语义    |
| `virtualLimit`               | Tree、Table、Transfer       | `virtualThreshold`                 | 虚拟列表阈值统一名称          |
| `onSizeChanged`              | Dialog                      | `onSizeChange`                     | 回调使用现在时                |
| `sizeChanged`                | Dialog                      | `onSizeChange`                     | 回调必须带 `on` 前缀          |
| `onResized`                  | Modal（Dialog/Drawer）      | `onResize`                         | 回调使用现在时                |
| `resized`                    | Modal（Dialog/Drawer）      | `onResize`                         | 回调必须带 `on` 前缀          |

## 动态 UI Schema 来源

### 设计目标

Dialog、Drawer 和独立动态 schema renderer 都可能需要加载 UI Schema。它们共享同一套加载实现，但继续保留各自已有的来源属性：

- inline schema 不需要请求。
- `schemaId` 来源不写死服务端 URL，由环境配置决定。
- API `source` 可以继续使用标准 AMIS API 配置。
- 数据映射、内置语言覆盖、应用级 resolver 的顺序固定。
- 请求取消、竞态、缓存和错误状态由共享加载管线负责；具体请求仍按来源交给 `env.schema.loader` 或 `env.fetcher`。

### 动态 Schema renderer 的来源契约

`amis-schema` 和 `ui-schema` renderer 继续使用 AMIS 已有的 `schemaId`、`source` 和 `schema` 属性，保持现有 schema 的可读性和编辑器兼容性。Picker 不属于这一来源契约，继续使用 `pickerSchema`：

| 优先级 | 配置       | 解析方式                                                                      |
| ------ | ---------- | ----------------------------------------------------------------------------- |
| 1      | `schemaId` | 对表达式做数据映射后，通过 `env.schema.api` 或 `env.schema.loader` 按标识加载 |
| 2      | `source`   | 映射后是 schema/数组时直接渲染；是 API 时通过 `env.fetcher` 加载              |
| 3      | `schema`   | 直接渲染 inline schema                                                        |

三种来源同时配置属于错误；实现可以在过渡期按上述优先级工作并输出诊断，Stable 校验应要求调用方只保留一种来源。`source` 在选项控件中仍表示选项或数据集合来源，它的含义由 renderer 作用域决定，不应通过增加新的全局包装对象来消除这种既有多态。

典型的 ID 来源写法：

```json
{
  "type": "ui-schema",
  "schemaId": "order.edit"
}
```

API 或 inline 来源仍使用原有 `source`/`schema` 写法：

```json
{
  "type": "ui-schema",
  "source": {
    "method": "get",
    "url": "/ui-schemas/order/edit",
    "data": {
      "version": "latest"
    }
  },
  "autoRemapping": true
}
```

### 动态 Schema 的结果变换

动态 schema renderer 和 Dialog/Drawer 的外部内容，均在解析出最终 schema 后使用以下通用结果变换：

| 属性               | 语义                                               | 处理顺序 |
| ------------------ | -------------------------------------------------- | -------- |
| `replaceProps`     | 对加载结果做浅层属性覆盖                           | 先执行   |
| `mergeProps`       | 对加载结果做 schema 对象深度合并                   | 后执行   |
| `onSchemaResolved` | 在最终 schema 进入 renderer 前做最后一次校验或转换 | 最后执行 |

历史 `rewriteProps` 只在 schema 归一化时转为 `replaceProps`。`schemaId`、`source` 和 `schema` 不做这种转换，它们就是动态 schema renderer 的正式来源属性。`onSchemaResolved` 必须返回合法 `SchemaCollection`；返回 `undefined` 或非法值等同于解析失败：首次加载（尚无成功结果）时 `status` 为 `error`，已有成功结果后刷新失败时保留上一次结果并将 `status` 置为 `stale`，同时保留 `error` 信息并提供重试入口。因来源变化或卸载而取消的请求不应被当作业务错误。

### Dialog/Drawer 的外部内容

Dialog 和 Drawer 保留现有顶层属性：

- `body`：直接提供 inline 内容。
- `schemaId`：通过 `env.schema.api` 或 `env.schema.loader` 获取 UI Schema。
- `url`：通过 `env.modal.resolveUrl` 解析页面路由；解析结果可以是 UI Schema，也可以是应用注册的嵌入 renderer schema。

`body`、`schemaId` 和 `url` 至多配置一个。过渡期按 `schemaId` > `url` > `body` 的顺序处理并输出诊断；Stable schema 校验要求只保留一种来源。`replaceProps`、`mergeProps`、`onSchemaResolved` 直接作用于解析后的内容，`updateActions` 继续控制引用 Form actions 是否同步到弹窗 footer；显式 `actions` 优先级最高。

示例：

```json
{
  "type": "dialog",
  "url": "/system-setting/example/detail",
  "updateActions": true
}
```

路由如何解析、如何携带当前数据域和路由参数属于 env 配置，不由 DSL 另造新的来源联合对象。`schemaId` 的请求地址同样由 `env.schema` 配置，不在节点里硬编码应用默认接口。

### `schemaId` 和 `url` 的配置关系

`schemaId` 和 `url` 是不同层次的来源：`schemaId` 指向 UI Schema 资源，`url` 指向页面或应用路由。两者都可以使用表达式，但必须交给不同的 env hook 解析：

| 节点属性        | 解析入口                                                 | 解析结果                            |
| --------------- | -------------------------------------------------------- | ----------------------------------- |
| `schemaId`      | `env.schema.loader`，或 `env.schema.api` + `env.fetcher` | `SchemaCollection`                  |
| `source`（API） | `env.fetcher`                                            | `SchemaCollection`                  |
| `schema`        | 无请求                                                   | `SchemaCollection`                  |
| `url`           | `env.modal.resolveUrl`                                   | UI Schema 或应用注册的内容 renderer |

不新增 `schemaUrl`、`dialogUrl`、`drawerUrl`，也不把现有 `schemaId`、`url` 改写成新的嵌套属性。

### `env.schema` 运行时配置

动态 schema 的应用级配置放在环境对象的 `schema` 命名空间中：

```ts
interface SchemaRuntimeConfig {
  api?: Api;
  loader?: (
    schemaId: string,
    context: SchemaLoadContext
  ) => Promise<SchemaCollection>;
  resolver?: (
    schema: SchemaCollection,
    context: SchemaResolveContext
  ) => SchemaCollection | Promise<SchemaCollection>;
  cache?:
    | false
    | number
    | {
        ttl?: number;
        key?: (schemaId: string, context: SchemaLoadContext) => string;
      };
  i18n?: {
    resolver?: (
      schema: SchemaCollection,
      context: SchemaResolveContext
    ) => SchemaCollection | Promise<SchemaCollection>;
  };
}
```

使用 `schemaId` 时，`env.schema.api` 和 `env.schema.loader` 必须配置且只能配置其中一个；同时配置应产生配置诊断。不使用 `schemaId` 时，两者都可以省略；若配置了其中一个，它也只为后续使用 `schemaId` 的节点提供默认入口。配置 `api` 时，它是 `schemaId` 的请求配置；执行前把当前数据域与 `{schemaId}` 合并为 API 数据映射上下文，因此应用可以直接声明 `data.path: '${schemaId}'`，并从标准 AMIS `Payload.data` 读取 schema。配置 `loader` 时，由 loader 完全接管 `schemaId` 的请求协议和响应提取。普通 API `source` 始终使用现有的 `env.fetcher`，不经过 `env.schema.loader`。`env.schema.resolver` 和 `env.schema.i18n.resolver` 只负责业务转换与应用词条。

### `env.modal` 运行时配置

```ts
interface ModalRuntimeConfig {
  resolveUrl?: (request: ModalUrlRequest) => Promise<SchemaCollection>;
}

interface ModalUrlRequest {
  url: string;
  data: Record<string, unknown>;
  locale: string;
  device: 'pc' | 'mobile';
  signal?: AbortSignal;
}

interface SchemaLoadContext {
  data: Record<string, unknown>;
  locale: string;
  device: 'pc' | 'mobile';
  signal?: AbortSignal;
}

interface SchemaResolveContext extends SchemaLoadContext {
  schemaId?: string;
  source?: Api | SchemaCollection;
  scope?: unknown;
}
```

配置 ID 来源时，`api` 是最小配置：

```ts
const env = {
  schema: {
    api: {
      method: 'get',
      url: '/api/ui-schema',
      data: {path: '${schemaId}'}
    }
  },
  modal: {
    resolveUrl: async ({url, data, signal}) => {
      // 应用层在这里解析内部页面、微应用或 amis schema 路由。
      return resolveRouteToSchema({url, data, signal});
    }
  }
};
```

如果应用的 ID 接口协议或响应结构不同，使用 `loader`，不要在 renderer 内拼接应用字段：

```ts
const env = {
  schema: {
    loader: async (schemaId, {data, locale, signal}) => {
      const result = await fetcher(
        {
          method: 'post',
          url: '/gateway/ui-schema/query',
          data: {schemaId, locale, context: data}
        },
        data,
        {signal}
      );
      return result.data.schema;
    }
  }
};
```

`api`/`loader` 负责 ID 来源请求，`resolver` 负责 schema 业务变换，`modal.resolveUrl` 负责弹窗 URL 的路由解析。配置 `url` 时必须提供 `env.modal.resolveUrl`；缺少该配置应产生可定位的配置诊断并进入 `error` 状态。它们是共享实现，不应在不同 renderer 内各自实现一遍。

### 解析顺序和失败行为

公共解析流程固定为：

1. 按作用域选择来源：动态 schema renderer 按 `schemaId` > `source` > `schema`，Dialog/Drawer 按 `schemaId` > `url` > `body`；对表达式执行数据映射。
2. 创建 `AbortController`，取消上一次同一 renderer 实例的未完成请求。
3. 对 `schemaId` 使用 `env.schema.loader`，或将 `env.schema.api` 交给 `env.fetcher`；对 API `source` 直接使用 `env.fetcher`；对 Dialog/Drawer 的 `url` 使用 `env.modal.resolveUrl`；inline `schema`/`body` 不发起请求。
4. 对 `env.schema.api` 和 API `source` 从标准 AMIS `Payload.data` 读取 schema；特殊响应路径由自定义 `loader` 或 `resolveUrl` 处理。
5. 执行核心内置的 locale/device 覆盖和 `replaceText`，与根 schema 使用同一规则。
6. 执行 `env.schema.i18n.resolver`（如果配置）。
7. 执行 `env.schema.resolver`。
8. 执行节点级 `replaceProps`。
9. 执行节点级 `mergeProps`。
10. 执行节点级 `onSchemaResolved`，再渲染结果。

首次请求失败、响应不是合法 schema 或 resolver 抛错时（尚无成功结果），组件进入 `error` 状态并保留重试入口；已有成功结果的刷新失败进入 `stale` 状态，继续展示旧结果并保留 `error` 信息和重试入口。不能静默渲染“未指定 Schema 来源”文本来掩盖网络错误。组件卸载或来源变化时必须取消旧请求，旧响应不能覆盖新 schema。Dialog/Drawer 的 `url` 解析失败时由 `env.modal.resolveUrl` 返回错误，不在 core 猜测应用路由类型。

### 多语言归属

多语言分两层：

1. `locale`、`translate`、设备覆盖、`replaceText` 属于 PrismUI 核心体系。动态 schema 无论来自 `schema`、`source` 还是 `schemaId`，都必须经过同一内置 pipeline。
2. `schemaId` 对应的业务词条目录、远程翻译服务或特殊命名空间属于应用环境，使用 `env.schema.i18n.resolver` 注入。

不要把业务 schemaId、EventBus 或某个应用的 `processAmisSchema` 放进 core。locale 变化通过现有 `LocaleContext`/根渲染 props 触发重新解析；需要异步词条时由 `i18n.resolver` 把 locale 纳入缓存 key。除非已有宿主框架无法传递 locale，否则不新增 EventBus。

## Store 与 Renderer 的边界

- Renderer 负责 schema 归一化、视图、事件转发和环境 hook。
- Store 负责可观察状态、数据变更、选择状态、请求状态和可复用动作。
- UI 组件负责纯展示和 DOM 生命周期。
- 不允许通过 `$path` 拼接字符串查找兄弟 Store；需要跨组件协作时，扩展公开 Store API 或通过父 renderer 传递回调。
- 不允许通过覆盖 AMIS 内部 class 来创建第二条行为路径。覆盖内置 renderer 必须使用 `override: true`，且新逻辑最终应回收到正式 renderer 或 Store。

## 扩展和兼容策略

### 新能力的选择

按以下顺序选择落点：

1. 纯数据变换放 `prismui-formula` 或 `prismui-core` 工具，不放组件。
2. 多个组件共享的值转换、选项归一化、动态 schema 加载放 core helper。
3. 可观察状态和跨渲染生命周期行为放 Store。
4. 单个组件的展示和交互放 framework renderer 或 prismui-ui。
5. 应用接口、权限、模型元数据和事件总线放 env/应用层。

### 版本和别名

新增属性先进入 Proposed，至少经过以下验证后才升 Stable：

- 类型声明和 SchemaFull/minimal 注册一致。
- 正常值、空值、表达式值和非法值有明确测试。
- 与同类组件的命名和默认值完成对照。
- 旧 schema 不改变行为，或有可执行迁移说明。
- editor 面板、运行时、SDK schema 检查共享同一属性定义。

Deprecated 属性必须在一个归一化函数中转换，并在开发模式发出一次诊断。禁止在 renderer 的每个分支中分别判断新旧名称。

### 诊断要求

以下情况必须产生可定位诊断：

- 互斥属性同时配置，例如 Dialog/Drawer 的 `body` 与 `url`，或 `body` 与 `schemaId`。
- 属性类型错误或枚举值未知。
- Deprecated 属性被使用。
- 动态来源响应缺少 schema 或 resolver 返回非法值。
- 同一节点同时声明两个具有相同语义的配置。

诊断应包含节点路径、属性名、建议写法和版本，不应泄露请求头、token 或完整业务数据。

## DSL 演进与扩充

新增组件或属性按下面的闭环进入公共契约：

1. **盘点**：先搜索现有 schema、SchemaFull/minimal、editor 控件和 Store，确认是否已有同义属性或行为；存在同义能力时优先扩展原属性。
2. **提案**：以 Proposed 级别提交类型、默认值、归一化规则、错误行为、迁移别名和 fixture/contract tests；未完成这些内容不得让应用依赖。
3. **实现**：在唯一的边界 normalization 中处理旧写法，再把规范模型传给 renderer、Store 和 editor。renderer 内不得保留新旧属性双分支。
4. **稳定**：运行时、编辑器、SDK/schema 校验和文档同时发布，确认旧 schema 行为不变后才升为 Stable。
5. **弃用**：Deprecated 属性继续可读但只在边界转换，并输出一次诊断；替代属性、移除版本和自动迁移方式必须写入文档。

扩充能力必须落在已有扩展面：

| 能力类型       | 规范落点                                               | 禁止做法                                       |
| -------------- | ------------------------------------------------------ | ---------------------------------------------- |
| 新 renderer    | `Renderer({type})`、SchemaFull/minimal、renderer props | 在页面入口手动分发同一 `type`                  |
| 可观察行为     | 对应 Store 的公开 state/action                         | 从组件 ref 或 `$path` 访问私有 Store           |
| 多组件共享配置 | core helper 或 env 命名空间                            | 每个 renderer 各自解析一份配置                 |
| 公式/filter    | `prismui-formula/src/filter.ts`、`function.ts`         | 在业务页面重复注册                             |
| 主题和样式     | theme/classnames 契约                                  | 复制 `cxd-*` 或覆盖内部 class 建第二条行为路径 |

跨 renderer 的新属性优先放入语义明确的对象（例如 `columnSettings`、`export`、`selectionEditor`），而不是继续增加带组件前缀的顶层属性。只有在现有 AMIS 属性已经是公共兼容契约时，才保留其顶层名称。

## 命名对照表

以下名称作为本次扩展的统一词汇：

| 不再新增                                  | 统一使用                                                                |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| `schemaUrl`、`dialogUrl`、`drawerUrl`     | 动态 renderer 使用 `source: {url: '...'}`；Dialog/Drawer 使用现有 `url` |
| `resizeable`、`allowResize`               | `resizable`                                                             |
| `columnSettings.allowResize`（新代码）    | `columnSettings.allowColumnResize`                                      |
| `separator`、`joiner`                     | `delimiter`                                                             |
| `textField`、`titleField`（用于选项显示） | `labelField`                                                            |
| `keyField`、`idField`（用于选项值）       | `valueField`                                                            |
| `buttons`、`controls`（表示弹窗操作）     | `actions`                                                               |
| `lazyThreshold`、`virtualLimit`           | `lazyRenderAfter` 或已有 `virtualThreshold`，按渲染对象区分             |
| `onSizeChanged`、`sizeChanged`            | `onSizeChange`                                                          |
| `onResized`、`resized`                    | `onResize`                                                              |
| `rewriteProps`                            | `replaceProps`                                                          |

表中被标为“不再新增”的名称仍可能在兼容层读取，但不再进入新的公共 schema。
