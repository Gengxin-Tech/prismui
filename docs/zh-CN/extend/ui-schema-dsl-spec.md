---
title: UI Schema DSL 规范
---

本文是 PrismUI UI Schema 的语法和演进规范，面向两类读者：维护渲染器、Store 和编辑器的开发者，以及编写 UI Schema 的应用开发者。

本文解决两个长期问题：

- 新组件和新特性使用什么属性名，避免同一语义在不同组件中出现多套叫法。
- 需要从 API 或 schema 标识加载 UI Schema 时，如何配置请求地址、解析、缓存和多语言，而不把业务接口写死在 renderer 中。

本文只定义通用 DSL 和运行时扩展点，不定义组织、人员、工作流、模型元数据等业务组件。

Stable 属性以所属组件已经发布的类型和行为为准。Proposed 属性仍处于设计评审或实现阶段，其名称、默认值和适用范围可能调整，采用时应核对具体版本的支持情况。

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
| `source` | 按所属 renderer 表示数据/选项来源，动态 schema 的扩充含义单独声明 |
| `api`                    | 查询、提交或动作请求。不要把它当作任意资源 URL                                                 |
| `url` | 按所属类型表示请求、导航或路由地址，沿用各自已有合同 |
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
5. 同一语义优先复用所属类型及同类组件已有的 Stable 名称。新增属性先搜索 Schema 类型、renderer、editor 和调用方，再确定名称。既有异名按真实合同兼容，弃用需单独发布依据。

### 作用域与契约登记

属性按完整作用域解释。api.url 是请求地址，Dialog.url 是拟扩充的路由引用，Link.url 等现有导航属性继续遵循各自合同。source、type、options 等多态属性按所属类型判定。命名规则约束新增设计，运行时诊断依据已注册的类型及版本。

每个新增公共属性登记类型、默认值、表达式支持、空值语义、事件/回调、适用组件和稳定状态。纯 JSON 使用 onEvent 描述交互，JS/SDK 可传函数 props，内部 Store action 和临时状态另列。未知扩展字段保留，类型诊断不扫描业务 data。

既有 AMISFunction<T> 还允许 JSON 使用字符串函数体。字符串编译与函数值遵循同一参数合同，初始化、搜索和数据更新路径需使用相同解析入口。CRUD.matchFunc 的参数依次为 items、itemsRaw、options，options 提供 query、columns 和 matchSorter。函数体字符串的参数名称以所属属性声明为准。

### 布尔属性

布尔属性按作用分为三类，新增属性不得混用：

| 作用       | 规范形式                  | 例子                           | 说明                                                         |
| ---------- | ------------------------- | ------------------------------ | ------------------------------------------------------------ |
| 显示或隐藏 | `showX`                   | `showCloseButton`              | 只控制视觉存在性，不改变能力                                 |
| 用户能力   | `allowX` 或现有 `...able` | `allowFullscreen`、`clearable` | `allowX` 是新属性首选；已有 `addable`、`editable` 等保持兼容 |
| 行为开关   | `enableX`                 | `enableNodePath`               | 只有“启用一套行为算法”时使用                                 |

已命名能力对象内使用 enabled，例如 smartLayout.enabled。所属类型已有 creatable、editable、resizable、columnsTogglable 等属性时直接复用。仅在确实新增用户能力时使用 allowX，新增行为算法使用 enableX，同一作用域保留一个开关。

`isX` 只用于运行时只读状态或返回值，例如 `isFullscreen`；不用于新的 schema 配置。

### 模式、位置和尺寸

| 语义               | 规范后缀           | 例子                                     |
| ------------------ | ------------------ | ---------------------------------------- |
| 互斥交互模式       | `mode`，多种独立模式带语义前缀 | CRUD.mode、Picker.modalMode、Transfer.selectMode |
| 方位或按钮布局     | `position`         | `position: 'right'`、`addButtonPosition` |
| 浮层相对目标的方位 | `placement`        | `placement: 'top'`                       |
| 预设尺寸           | `size`             | `size: 'md'`                             |
| 宽高               | `width` / `height` | `width: 640`、`height: '80vh'`           |
| 可选集合           | `options`          | `sizeOptions`、`options`                 |

Schema 节点的 `type` 选择 renderer，交互模式使用所属组件的模式属性。API、选项等独立配置对象内的 type 遵循各自类型合同。按钮位置使用 position，Drawer 弹出方位沿用其已有 position。`input-table` 已有明确的组件语境，新增和编辑行继续使用直接属性 `addMode`、`editMode`。

### 回调、状态和限制

| 语义         | 规范形式                                | 例子                                        | 约束                                                   |
| ------------ | --------------------------------------- | ------------------------------------------- | ------------------------------------------------------ |
| 事件回调     | `on` + 动词现在时                       | `onChange`、`onResize`、`onLoad`            | 不使用 `onChanged`、`onResized` 作为新名称             |
| 事件回调参数 | `event`、`value`、`data`、`context`     | `onChange(value, context)`                  | 同一回调的参数顺序和含义在组件间保持一致               |
| 异步状态     | `loading`、`error`、`status`            | `loading: true`                             | `isLoading` 只用于运行时只读返回值，不用于 schema 配置 |
| 数值边界     | `minX` / `maxX`                         | `minWidth`、`maxHeight`                     | `min`、`max` 后必须带被限制的对象                      |
| 渲染阈值     | 具体对象 + `Threshold` 或动作 + `After` | `virtualThreshold`、`lazyRenderAfter`       | 不使用无作用域的 `lazyThreshold`、`limit`              |
| 对象开关 | 对象内使用 `enabled` | smartLayout.enabled | 所属类型已有开关时复用原名 |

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

actionType 表示动作语义，type: 'button' 表示动作的渲染器。Dialog/Drawer 的操作栏使用 actions，拟扩充的 InputTable 行操作使用 operationButtons。Operation、dropdown-button 和 button-toolbar 已有 buttons，继续遵循各自作用域。新增组件应先复用相同语义的既有容器名称。

input-table 的行呈现使用 addMode/editMode，表单字段复用 addControls/editControls，弹窗配置复用 addDialog/editDialog。行编辑自 7.1.0 支持，操作按钮分组仍为 Proposed。

```json
{
  "type": "input-table",
  "addMode": "dialog",
  "editMode": "drawer",
  "addControls": [],
  "editControls": [],
  "operationButtons": {
    "default": [],
    "adding": [],
    "editing": []
  }
}
```

`operationButtons` 的分组键 `default`、`adding`、`editing` 分别对应普通、新增中和编辑中状态；按钮 schema 仍通过标准 `actions`/`actionType` 机制执行。

## 属性表

本节按作用分类列出本文定义或重新约束的公共属性，包括 UI Schema、嵌套配置、env 扩展和相关运行时属性。已有组件的其余专用属性由所属类型和组件文档维护。表达式支持按具体属性声明确定，函数、枚举和结构配置不能因统一规范而自动获得表达式求值。Stable 表示已有合同，Proposed 表示尚需实现与验收，Deprecated 仅用于已确认的历史兼容。目标组件新增支持既有属性时，该组件的支持状态单独验证。

### Schema 结构与标识

| 属性     | 类型/取值                      | 默认值或约束                  | 适用范围                      | 级别   | 说明                                                            |
| -------- | ------------------------------ | ----------------------------- | ----------------------------- | ------ | --------------------------------------------------------------- |
| `type`   | `string`                       | 必填；组件类型使用 kebab-case | 所有节点                      | Stable | 选择 renderer；`type: 'button'` 是按钮 renderer，不表示动作语义 |
| `name`   | `string`                       | 可选                          | 表单字段、数据域节点          | Stable | 数据域或字段名，不是标题或 DOM id                               |
| `id`     | `string`                       | 可选；同一渲染树内应唯一      | 所有节点                      | Stable | action 定位、调试和诊断使用的节点标识                           |
| `body`   | `Schema \| Schema[] \| string` | 容器可选                      | 容器、Dialog、Drawer、表单    | Stable | 子 schema；Dialog/Drawer 使用 `url` 或 `schemaId` 时不同时配置  |
| `data`   | `Record<string, unknown>`      | 默认为父级数据域              | 所有节点                      | Stable | 当前节点的初始或覆盖数据域                                      |
| `title`  | `AMISSchemaCollection`，具体 renderer 可收窄 | 由 renderer 决定 | Dialog、Drawer、Panel | Stable | 用户可见标题，支持字符串、表达式及子 schema，具体范围以所属 renderer 声明为准 |
| `static` | `boolean`                      | `false`                       | 可进入静态展示路径的 renderer | Stable | 交给 `StaticHoc`/静态字段 renderer 处理                         |

### 可见性、样式与主题

| 属性        | 类型/取值                          | 默认值或约束       | 适用范围      | 级别   | 说明                                                       |
| ----------- | ---------------------------------- | ------------------ | ------------- | ------ | ---------------------------------------------------------- |
| `visibleOn` | `string`                           | 未配置时不额外限制 | 所有节点      | Stable | 表达式为真时显示                                           |
| `hiddenOn`  | `string`                           | 未配置时不额外限制 | 所有节点      | Stable | 表达式为真时隐藏                                           |
| `className` | `AMISClassName`，字符串或类名到布尔值、表达式、null、undefined 的映射 | 无 | 所有 renderer | Stable | 外层 DOM 的业务样式类，按已有条件类名合同求值 |
| `style` | 所属 renderer 定义的样式对象 | 无 | 声明该属性的 renderer | Stable | 保留既有 CSS 值、表达式和组件扩展类型，具体键值范围以所属类型为准 |

### 国际化与文本处理

| 属性          | 类型/取值           | 默认值或约束   | 适用范围                     | 级别     | 说明                                                           |
| ------------- | ------------------- | -------------- | ---------------------------- | -------- | -------------------------------------------------------------- |
| `locale`      | `string`            | 继承根渲染环境 | 根渲染 props、env | Stable | 当前语言，加载上下文继承这一来源 |
| `translate`   | `function`          | 使用核心 i18n  | 核心运行时                   | Stable   | 由核心环境提供的翻译函数，不在节点中重复声明                   |
| `replaceText` | `Record<string, string>` | 无 | 核心 schema pipeline | Stable | 文本替换映射，动态 schema 与根 schema 使用同一规则 |
| `replaceTextIgnoreKeys` | `string[]`/谓词函数 | 由当前 env 决定 | 核心 schema pipeline | Stable | 控制文本替换跳过的配置键，保持既有函数参数合同 |
| `env.isMobile` | `() => boolean` | 由宿主提供或使用当前默认检测 | 根渲染环境 | Stable | 设备投影的环境来源，显式环境优先于视口回退 |
| `useMobileUI` | `boolean` | 使用当前 env 默认值 | 输入控件外观 | Stable | 控制移动端原生控件外观，与设备 schema 投影分别处理 |
| `mobile` | schema 覆写对象 | 无 | 已声明的配置位置 | Stable | 移动端配置覆写，业务 data/value 中同名字段保留原意 |
| `pc` | schema 覆写对象 | 无 | 已声明的配置位置 | Stable（7.1.0） | 桌面端配置覆写，env.isMobile 返回 false 时选中 |

配置边界、显式设备优先级及组合投影修正自 7.1.0 生效，详见“设备与语言投影的扩充合同”。

### 渲染方式、模式与尺寸

| 属性                | 类型/取值                                                      | 默认值或约束                       | 适用范围                                 | 级别     | 说明                                                                               |
| ------------------- | -------------------------------------------------------------- | ---------------------------------- | ---------------------------------------- | -------- | ---------------------------------------------------------------------------------- |
| `mode` | string | 由 renderer 定义枚举 | 声明 mode 的组件 | Stable | 互斥展示或交互模式，多种独立模式保留语义前缀 |
| `position`          | `string`                                                       | 由 renderer 定义枚举               | Drawer、按钮组、InputTable               | Stable   | 方位或按钮布局，例如 `right`、`top-right`                                          |
| `placement`         | `string`                                                       | 由浮层 renderer 定义枚举           | Tooltip、Popover 等                      | Stable   | 浮层相对目标的方位，例如 `top`                                                     |
| `size`              | `string`/数字                                                  | 由组件定义预设或尺寸值             | Dialog、Drawer                   | Stable   | 弹窗预设尺寸；UI Modal 实现 Dialog，UI Drawer 实现抽屉 |
| `sizeOptions`       | `string[]`/`ModalSize[]`                                       | 空数组回退默认预设                 | Dialog                                   | Proposed | Dialog 尺寸切换菜单的可选集合，未知枚举应过滤                                      |
| `width` | `number`/`string` | 由组件默认值决定 | Dialog/Drawer 及对应 UI 组件、布局节点 | Stable | 宽度，沿用直接属性 |
| `height` | `number`/`string` | 由组件默认值决定 | Dialog/Drawer 及对应 UI 组件、布局节点 | Stable | 高度 |
| `minWidth` | `number` | 无 | 可调整尺寸的 UI Modal/Drawer | Proposed | resize 结果和 viewport clamp 的最小宽度 |
| `maxWidth` | `number` | 无 | 可调整尺寸的 UI Modal/Drawer | Proposed | resize 结果和 viewport clamp 的最大宽度 |
| `minHeight` | `number` | 无 | 可调整尺寸的 UI Modal/Drawer | Proposed | resize 结果和 viewport clamp 的最小高度 |
| `maxHeight` | `number` | 无 | 可调整尺寸的 UI Modal/Drawer | Proposed | resize 结果和 viewport clamp 的最大高度 |
| `autoFillHeight`    | `boolean`/配置对象                                             | `false` 或由 renderer 默认策略决定 | Table、InputTable、布局容器              | Stable   | 让内容填充可用高度；由现有布局能力实现                                             |
| `lazyRenderAfter`   | `number`                                                       | Table/Table2 默认为 `100`          | Table、Table2                            | Stable   | 超过阈值后延迟渲染；与虚拟列表的 `virtualThreshold` 分开                           |
| `addButtonPosition` | `'top-left' \| 'top-right' \| 'bottom-left' \| 'bottom-right'` | 由 InputTable 默认值决定           | InputTable                               | Proposed | 新增行按钮的位置                                                                   |
| `lazySchema` | `(props) => SchemaCollection \| PromiseLike<SchemaCollection>` | 无 | Dialog、Drawer framework props | Stable（异步自 7.1.0 支持） | 接纳同步及 PromiseLike 结果，关闭、替换和卸载使旧结果失效。url/schemaId 仍为独立提案 |

### 显示与交互能力

| 属性              | 类型/取值 | 默认值或约束             | 适用范围                       | 级别                                | 说明                                                  |
| ----------------- | --------- | ------------------------ | ------------------------------ | ----------------------------------- | ----------------------------------------------------- |
| `showCloseButton` | `boolean` | `true` | Dialog/Drawer 及对应 UI 组件 | Stable | 只控制关闭按钮是否显示 |
| `allowFullscreen` | `boolean` | `false`                  | Dialog                         | Stable                              | 是否允许用户进入全屏                                  |
| `draggable`       | `boolean` | `false`                  | UI Modal、Dialog | Stable | 是否允许移动位置，沿用现有能力 |
| `resizable` | boolean | Table 为 true，Drawer 为 false，Dialog 拟为 false | Table、Dialog/Drawer 及对应 UI 组件 | Stable（Table/Drawer）/Proposed（Dialog） | 控制所属对象的尺寸调整，Table 中用于表头拖拽调整列宽 |
| `allowSizeChange` | boolean | false | Dialog | Proposed | 允许用户切换预设尺寸，全屏时暂时禁用 |
| `closeOnEsc` | `boolean` | Dialog/Drawer 默认为 false | Dialog、Drawer | Stable | 是否允许 Esc 关闭，关闭确认沿用 cancel 事件机制 |
| `clearable`       | `boolean` | 由控件决定               | 输入控件、选择器               | Stable                              | 是否允许清空值                                        |
| `addable`         | `boolean` | 由控件决定               | 可新增项的控件                 | Stable                              | 是否允许用户新增项                                    |
| `editable`        | `boolean` | 由控件决定               | 选择器、表格编辑器             | Stable                              | 是否允许编辑已有项                                    |
| `enableNodePath`  | `boolean` | `false`                  | Tree/TreeSelect                | Stable                              | 是否启用节点路径计算等一组行为算法                    |
| `searchable`      | `boolean` | `false`                  | 选择器、TreeTransfer           | Stable                              | 是否显示搜索入口                                      |
| `multiple` | `boolean` | 沿用所属控件默认值，例如 Picker 为 false、Transfer 为 true | 选择器、Transfer、TreeTransfer | Stable | 是否允许多选，与值序列化属性配合使用 |
| `quickEdit`       | `boolean` | 由 InputTable/Table 决定 | InputTable、Table              | Stable                              | 是否允许行内快速编辑                                  |
| `childrenAddable` | `boolean` | `false`                  | InputTable                     | Stable                              | 是否允许在层级数据中新增子行                          |
| `copyable`        | `boolean` | `false`                  | InputTable                     | Stable                              | 是否允许复制行                                        |
| `needConfirm` | `boolean` | 未配置时采用确认编辑 | framework InputTable 行编辑 | Stable | false 使用即时编辑，删除确认由既有删除配置控制 |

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
| `leftOptions` | 选项数组 | 由组件决定 | Transfer/TransferPicker associated 模式 | Stable | 关联选择的分类项 |
| `selectMode` | 所属组件枚举，含 associated | 沿用组件默认值 | Transfer/TransferPicker | Stable | 候选选择模式 |
| `leftMode` | 所属组件枚举，含 tree/list | 沿用组件默认值 | associated 模式 | Stable | 分类区域展示模式 |
| `rightMode` | 所属组件枚举，含 table/list/tree/chained | 沿用组件默认值 | associated 模式 | Stable | 当前分类候选展示模式 |
| `deferApi` | Api | 无 | 选项延迟加载 | Stable | 复用标准 API 加载子选项 |
| `extractValue` | boolean | 遵循所属控件默认值 | 选择器、Transfer 系列 | Stable | 按既有合同输出标量/值数组或完整选项对象 |
| `joinValues` | boolean | 沿用所属控件默认值 | 选择器、Transfer 系列 | Stable | 多值连接为字符串，扩充能力保留原控件的输出合同 |
| `delimiter`       | `string`                  | 由控件决定                 | `joinValues` 为真时；上述选择器均适用                       | Stable   | 多值字符串的分隔符；不新增 `separator`/`joiner`          |
| `allowValueTypes` | `string[]`，兼容逗号字符串 | `['object']` | `json-data-editor` | Stable（7.1.0） | 允许输出的 JSON 类型，array 和 null 分别识别，非法草稿阻止提交 |
| `jsonSchema` | JSON Schema 对象 | 无 | `json-data-editor` | Stable（7.1.0） | 提供编辑器提示与诊断，按当前 model 注册、更新和释放 |

### 值转换与自定义校验

负向规则已实现，待随版本发布。以下规则复用 validations 位置参数约定，空值由 required 约束。

| 属性 | 类型/取值 | 默认值或约束 | 适用范围 | 级别 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `validations.notEquals` | 比较值或单参数数组 | false 关闭规则，比较 false 用 `[false]` | FormItem | Stable（7.1.0） | 比较语义沿用 equals，0/false 参与比较 |
| `validations.notEqualsField` | 字段名 | 无 | FormItem | Stable（7.1.0） | 在当前数据域按字段名定位 |
| `validations.notIn` | 字符串、列表表达式或位置参数数组 | 数组列表使用 `[[...]]` | FormItem | Stable（7.1.0） | 文本列表按分隔符拆分，数组保留元素类型 |
| `validations.notMatchRegexp` | 字符串，JS props 可为 RegExp | 无 | FormItem | Stable（7.1.0） | 不匹配正则，重复验证保留输入正则状态，非法模式产生校验错误 |

| 属性 | 类型/取值 | 默认值或约束 | 适用范围 | 级别 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `pipeIn` | 函数或函数字符串 | 无 | FormItem 值包装 | Stable | 现有调用参数为 value、formStore、data，保留当前 this 绑定 |
| `pipeOut` | 函数或函数字符串 | 无 | FormItem 值包装 | Stable | 现有调用参数为 value、oldValue、data |
| `validate` | 函数，拟扩充函数字符串 | 无 | FormItem schema 自定义校验 | Stable（函数）/Proposed（字符串） | 运行时调用参数为 data、value、name，this 指向控件，支持异步结果 |

来源 filter 对 pipeIn 的第二参数声明为 props，接收方运行时传递 formStore。扩充时保留所属入口的参数合同，字符串 validate 的解析、异常及错误标签需经正式表单入口验证后稳定。

### 动作、操作按钮与行编辑

| 属性                       | 类型/取值                          | 默认值或约束           | 适用范围                       | 级别     | 说明                                                      |
| -------------------------- | ---------------------------------- | ---------------------- | ------------------------------ | -------- | --------------------------------------------------------- |
| `actionType`               | `string`                           | 由 action 定义枚举     | Button、Action                 | Stable   | 动作语义；与 `type: 'button'` 分离                        |
| `actions` | `Schema[]` | 未配置时按 renderer 默认规则生成 | Dialog、Drawer、Form、操作栏 | Stable | 显式配置优先于自动生成，空数组表示明确清空 |
| `buttons` | 按钮 schema 数组 | 由所属 renderer 决定 | Operation、dropdown-button、button-toolbar | Stable | 已有按钮容器，只在所属作用域解释 |
| `operationButtons`         | 对象                               | 由生命周期分组         | InputTable                     | Proposed | 操作按钮；可分为 `default`、`adding`、`editing`           |
| `wrapWithPanel`            | `boolean`                          | 由 Form renderer 决定  | Form、Dialog、Drawer 中的 Form | Stable   | 是否由 Form 自己包裹 Panel；弹窗表单通常由外层处理        |
| `submitText`               | `string`/`false`                   | 由 Form 默认值决定     | Form、Dialog、Drawer 中的 Form | Stable   | Form 自带提交按钮文本；弹窗 footer actions 归外层统一生成 |
| `addMode`                  | `'inline' \| 'dialog' \| 'drawer'` | `inline`               | framework InputTable                     | Stable（7.1.0） | 新增行的编辑呈现模式，采用直接属性 |
| `editMode`                 | `'inline' \| 'dialog' \| 'drawer'` | `inline`               | framework InputTable                     | Stable（7.1.0） | 编辑行的编辑呈现模式，采用直接属性 |
| `addControls` | Schema 数组 | 未声明时由列派生，空数组表示空表单 | InputTable | Stable（7.1.0） | 复用选项新增的字段名称 |
| `editControls` | Schema 数组 | 未声明时由可编辑列派生，空数组表示空表单 | InputTable | Stable（7.1.0） | 复用选项编辑的字段名称 |
| `addDialog` | Dialog 配置对象 | 无 | addMode=dialog | Stable（7.1.0） | 复用选项新增弹窗名称 |
| `editDialog` | Dialog 配置对象 | 无 | editMode=dialog | Stable（7.1.0） | 复用选项编辑弹窗名称 |
| `addDrawer` | Drawer 配置对象 | 无 | addMode=drawer | Stable（7.1.0） | 新增行抽屉配置 |
| `editDrawer` | Drawer 配置对象 | 无 | editMode=drawer | Stable（7.1.0） | 编辑行抽屉配置 |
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

### 持久化与表格运行时

| 属性 | 类型/取值 | 默认值或约束 | 适用范围 | 级别 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `persistKey` | string | 沿用当前默认键规则 | Table、CRUD、TableStore | Stable | 现有持久化键，列设置继续使用顶层属性 |
| `exportExcelLoading` | boolean | false | TableStore | Stable | 既有导出加载状态，由所属操作更新 |

列设置复用现有 Column。columnState、renderPolicy 和 exportState 的公共对象提案收回，内部实现形状随需要选择。

### 动态 Schema 与弹窗内容

| 属性               | 类型/取值                                                            | 默认值或约束                                                                | 适用范围                                            | 级别     | 说明                                                                |
| ------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------- | -------- | ------------------------------------------------------------------- |
| `schema`           | `SchemaCollection`                                                   | 与 `source`、`schemaId` 互斥                                                | `amis-schema`、`ui-schema` renderer                 | Proposed | 直接提供 inline schema；优先级低于 `source` 和 `schemaId`           |
| `source`           | `Api \| SchemaCollection`                                            | 与 `schema`、`schemaId` 互斥                                                | `amis-schema`、`ui-schema` renderer                 | Proposed | 动态 Schema 来源；变量可解析为 schema 或 API                        |
| `schemaId`         | `string`/表达式                                                      | 动态 renderer 与 `schema`/`source` 互斥；Dialog/Drawer 与 `body`/`url` 互斥 | `amis-schema`、`ui-schema` renderer、Dialog、Drawer | Proposed | 通过 `env.schema.api` 或 `env.schema.loader` 按标识加载；优先级最高 |
| `autoRemapping`    | `boolean \| string[]`                                                | `false`                                                                     | `amis-schema`、`ui-schema` renderer                 | Proposed | 加载后对指定 schema 属性执行数据映射                                |
| `replaceProps`     | `Record<string, unknown>`                                            | 无                                                                          | 动态 schema renderer、Dialog、Drawer                | Proposed | 对解析结果做浅层属性覆盖                                            |
| `mergeProps`       | `Record<string, unknown>`                                            | 无                                                                          | 动态 schema renderer、Dialog、Drawer                | Proposed | 对解析结果做 schema 对象深度合并                                    |
| `onSchemaResolved` | `(schema, context) => unknown` | 返回值忽略 | 动态 schema renderer、Dialog、Drawer 的 JS/SDK props | Proposed | 提交后的完成通知，异步失败沿用事件错误报告 |
| `url`              | `string`/表达式                                                      | 与 `body`、`schemaId` 互斥                                                  | Dialog、Drawer                                      | Proposed | 通过 `env.modal.resolveUrl` 解析弹窗页面或 schema                   |
| `updateActions`    | `boolean`                                                            | `true`                                                                      | Dialog、Drawer                                      | Proposed | 是否同步引用 Form 的 actions 到弹窗 footer                          |

### 环境与请求解析配置

| 属性                       | 类型/取值                                                            | 默认值或约束                                                           | 适用范围           | 级别     | 说明                                                           |
| -------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------ | -------- | -------------------------------------------------------------- |
| `env.schema` | SchemaRuntimeConfig | 无 | 环境配置 | Proposed | ID 请求与应用 schema 变换 |
| `env.schema.api`           | `Api`                                                                | 使用 `schemaId` 时与 `loader` 互斥且必须二选一；无 `schemaId` 时可省略 | 环境配置           | Proposed | 通过 `${schemaId}` 映射标识；使用标准 AMIS `Payload.data` 响应 |
| `env.schema.loader`        | `(schemaId, context) => Promise<SchemaCollection>`                   | 使用 `schemaId` 时与 `api` 互斥且必须二选一；无 `schemaId` 时可省略    | 环境配置           | Proposed | 完全接管 schemaId 的请求协议和响应提取                         |
| `env.schema.resolver`      | `(schema, context) => SchemaCollection \| PromiseLike<SchemaCollection>` | 无                                                                     | 环境配置           | Proposed | 应用级 schema 业务转换                                         |
| `env.schema.api.cache` | number | 默认不启用 | 拟扩充 env.schema 内的标准 Api | Proposed，Api.cache 已有 | 单位毫秒，共享缓存需满足身份与消费者隔离 |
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
| `SchemaResolveContext.source` | `Api \| SchemaCollection` | source 来源时提供 | schema resolver | Proposed | 来源快照，保持输入不可变 |
| `SchemaResolveContext.url` | string | URL 来源时提供 | schema resolver | Proposed | 已解析的页面路由来源 |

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
| `onChange` | 所属组件定义的函数签名 | 无 | JS/SDK props | Stable | 保留既有参数顺序、返回值和事件对应关系 |
| `onResize` | `(size: {width: number; height: number}) => void` | 无 | UI Modal/Drawer 及对应 renderer | Proposed | 拟统一的弹窗尺寸变化回调，列宽继续使用既有 Column action |
| `onSizeChange`     | `(size: ModalSize) => void`                                          | 无                              | Dialog                               | Proposed | Dialog 预设尺寸变化事件                |
| `onLoad` | 所属组件已有回调签名 | 无 | 声明该回调的 JS/SDK props | Stable | 新动态 renderer 的完成事件按现有 onEvent 体系定义 |
| `onSchemaResolved` | `(schema, context) => unknown` | 返回值忽略 | 动态 schema renderer、Dialog、Drawer 的 JS/SDK props | Proposed | 内容提交后的完成通知 |
| `onEvent` | 事件与动作配置对象 | 无 | Schema renderer | Stable | JSON 中声明交互，动态加载沿用所属组件的加载事件 |

### 表格、导出与选择器扩展

| 属性                               | 类型/取值                              | 默认值或约束     | 适用范围                                                                                        | 级别     | 说明                                                         |
| ---------------------------------- | -------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------ |
| `columnsTogglable` | `boolean \| 'auto'` | 沿用当前组件默认值 | Table、CRUD | Stable | 现有列设置入口开关 |
| `mode` | `'settings' \| 'simple'` | settings | `columns-toggler` toolbar | Stable（7.1.0） | 同行列设置面板或原有显隐菜单，按工具栏作用域解释 |
| `draggable` | boolean | settings 为 true，simple 为 false | `columns-toggler` toolbar | Stable（7.1.0 调整默认值） | 复用排序开关，手柄支持键盘上下排序 |
| `maxFixedLeft` / `maxFixedRight` | number | 3 | `columns-toggler` toolbar | Stable（7.1.0） | 允许固定到对应侧的列数，0 禁止新增该侧固定 |
| `locked` | boolean | 操作列默认 true | Table 列 | Stable（7.1.0） | 锁定顺序和固定位置，toggable=false 的列也锁定 |
| `scope` | `'current' \| 'all' \| 'selected'` | 未声明时保留现有 API/当前页行为 | `type: 'export-excel'` toolbar | Proposed | all 支持本地完整数据或全集 API，selected 需涵盖跨页选择 |
| `matchFunc` | `AMISFunction<(items, itemsRaw, options) => items>` | 无 | CRUD、Picker.pickerSchema 的 CRUD | Stable | 自定义过滤，字符串与函数值共享三参数合同，options 提供 query、columns、matchSorter |
| `creatable` | boolean | 沿用 OptionsControl 默认值 | 选项控件 | Stable | 既有选项新增能力，目标 Picker/Transfer 的选中项 UI 接入为 Proposed |
| `addControls` | Schema 数组 | 沿用 OptionsControl 默认规则 | 选项新增 | Stable | 既有新增表单字段 |
| `editControls` | Schema 数组 | 沿用 OptionsControl 默认规则 | 选项编辑 | Stable | 既有编辑表单字段 |
| `addDialog` | Dialog schema 配置 | 沿用既有默认值 | 选项新增 | Stable | 既有新增弹窗合同，Drawer 支持单独扩充 |
| `editDialog` | Dialog schema 配置 | 沿用既有默认值 | 选项编辑 | Stable | 既有编辑弹窗合同，Drawer 支持单独扩充 |
| `addApi` | Api | 无 | 选项新增 | Stable | 既有新增保存请求 |
| `editApi` | Api | 无 | 选项编辑 | Stable | 既有编辑保存请求，ID 输出模式明确完整对象的保存或事件消费 |
| `virtualThreshold`                 | `number`                               | 由组件决定       | Select、Tree、TreeSelect、InputTree、Transfer、TransferPicker、TabsTransfer、TabsTransferPicker | Stable   | 超过阈值后启用虚拟列表                                       |

### 兼容属性与命名替换

下表给出限定作用域内的替换方向。只有已确认被接收方或来源旧组件支持的名称才建立 Deprecated 兼容读取，并在边界转换一次。其余名称用于新增代码的命名诊断。尚未发布的提案无需创建兼容分支。Operation 等组件既有 buttons、旧布局中的 controls 及其他作用域中的同名属性继续遵循自身合同。

注意：编辑器宿主配置中的 `$schemaUrl`（带 `$` 前缀，用于代码编辑器加载 schema.json 提示）属于编辑器配置，不是动态 schema renderer 属性；本节对 `schemaUrl` 的约束不影响 `$schemaUrl`。

| 旧属性                       | 适用范围                    | 统一替代                           | 备注                          |
| ---------------------------- | --------------------------- | ---------------------------------- | ----------------------------- |
| `schemaUrl`                  | 独立动态 renderer           | `source: {url: '...'}`             | 不再新增                      |
| `dialogUrl`                  | Dialog                      | `url`                              | 不再新增                      |
| `drawerUrl`                  | Drawer                      | `url`                              | 不再新增                      |
| `rewriteProps`               | 动态 schema、Dialog、Drawer | `replaceProps`                     | 浅层覆盖                      |
| `resizeable` | Dialog/Drawer 及对应 UI 组件 | `resizable` | 拼写统一，兼容读取须先确认历史用法 |
| `allowResize` | Dialog/Drawer 及对应 UI 组件 | `resizable` | 尺寸能力统一名称 |
| `columnSettings.allowResize` / `columnSettings.allowColumnResize` | 来源列设置扩展 | 现有 Table.resizable | 未发布提案收回，仅按已确认的来源用法适配 |
| `addFormItems` / `editFormItems` | 来源 InputTable | addControls / editControls | 旧组件边界转换 |
| `addDialogProps` / `editDialogProps` | 来源 InputTable | addDialog / editDialog | 旧组件边界转换 |
| `addDrawerProps` / `editDrawerProps` | 来源 InputTable | addDrawer / editDrawer | 旧组件边界转换 |
| `sizeSwitchable` | 来源 Dialog | allowSizeChange | 拟扩充名称按新增用户能力统一 |
| `separator`                  | 多值选择器                  | `delimiter`                        | 分隔符统一名称                |
| `joiner`                     | 多值选择器                  | `delimiter`                        | 分隔符统一名称                |
| `textField`                  | 选项显示字段                | `labelField`                       | 不表示任意文本字段            |
| `titleField`                 | 选项显示字段                | `labelField`                       | 不表示任意标题字段            |
| `keyField`                   | 选项值字段                  | `valueField`                       | 不表示任意对象键              |
| `idField`                    | 选项值字段                  | `valueField`                       | 不表示节点实例 id             |
| `primaryField` | 旧 selection-editor | `valueField` | 仅由旧组件边界读取，选择对象身份继续使用 valueField |
| `buttons` | 新增 Dialog/Drawer 操作栏配置 | `actions` | 既有 Operation、dropdown-button、button-toolbar 继续使用 buttons |
| `controls` | 新增弹窗/行操作配置 | `actions` 或 `operationButtons` | 旧布局及表单中的 controls 按原合同处理 |
| 数组形态 `operationButtons`  | InputTable                  | `operationButtons.default`         | 仅兼容 Ouroboros 的旧数组形态 |
| `addingOperationButtons`     | InputTable                  | `operationButtons.adding`          | 仅在 normalization 边界归并   |
| `editingOperationButtons`    | InputTable                  | `operationButtons.editing`         | 仅在 normalization 边界归并   |
| `lazyThreshold`              | Table、InputTable           | `lazyRenderAfter`                  | 延迟渲染阈值必须带动作语义    |
| `virtualLimit`               | Tree、Table、Transfer       | `virtualThreshold`                 | 虚拟列表阈值统一名称          |
| `onSizeChanged`              | Dialog                      | `onSizeChange`                     | 回调使用现在时                |
| `sizeChanged`                | Dialog                      | `onSizeChange`                     | 回调必须带 `on` 前缀          |
| `onResized` | Dialog/Drawer 及对应 UI 组件 | `onResize` | 回调使用现在时 |
| `resized` | Dialog/Drawer 及对应 UI 组件 | `onResize` | 回调必须带 on 前缀 |

## 动态 UI Schema 来源

### 设计目标

Dialog、Drawer 和独立动态 schema renderer 共享拟建设的加载实现。扩充方案沿用来源中的 schemaId/source/schema/url 名称，Dialog/Drawer 的 inline body 保持现有合同。

- inline schema 不需要请求。
- `schemaId` 来源不写死服务端 URL，由环境配置决定。
- API `source` 可以继续使用标准 AMIS API 配置。
- 数据映射、内置语言覆盖、应用级 resolver 的顺序固定。
- 请求取消、竞态、缓存和错误状态由共享加载管线负责；具体请求仍按来源交给 `env.schema.loader` 或 `env.fetcher`。

### 动态 Schema renderer 的来源契约

`amis-schema` 和 `ui-schema` renderer 的设计沿用 Ouroboros 现有 schemaId、source 和 schema 名称，在本仓库仍为 Proposed。Picker 继续使用自身已有的 pickerSchema。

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
| `onSchemaResolved` | 内容提交后的完成通知，返回值忽略 | 提交后执行 |

历史 rewriteProps 在来源组件适配器中转为 replaceProps。replaceProps 浅覆盖根对象，mergeProps 递归合并普通对象并整体替换数组，显式空数组可清空配置。二者按自身声明执行数据映射，输出 SchemaCollection 必须合法。根为数组或字符串时，非空属性覆盖产生配置诊断，调用方改为显式 wrapper 或通过 resolver 变换。

onSchemaResolved 是 JS/SDK 完成通知，允许 void 及任意副作用返回值，返回结果统一忽略。thenable 的失败沿用事件错误报告，已提交的合法内容保持 success。schema 转换由 env.schema.resolver 执行并返回合法 SchemaCollection。来源旧组件把回调返回对象作为 schema 的行为在应用适配器中迁移，尚未发布的公共接口按本合同实现。

### Dialog/Drawer 的外部内容

Dialog 和 Drawer 保留 body，并拟增加两种外部来源。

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
}
```

使用 schemaId 时，env.schema.api 和 loader 必须配置且二选一，同时配置产生诊断。api 执行前将当前数据域与 schemaId 合并为映射上下文，经既有 env.fetcher 执行和响应 adaptor 后检查 Payload.ok，再提取 Payload.data。loader 接管特殊协议和响应提取。source API 直接使用 env.fetcher。resolver 统一处理应用词条和业务 schema 转换，调用方可在单个 resolver 中组合步骤。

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
  url?: string;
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

共享实现分为加载、派生和拥有者提交三个职责，步骤在内部固定。

1. 判断已声明来源及其表达式。动态 renderer 在过渡期使用 schemaId > source > schema，Dialog/Drawer 使用 schemaId > url > body，多个来源按互斥规则诊断。source 中的字面字符串按 API 解释，纯变量先求值。数组和 Schema 对象直接作为内容，含 url 的 Api 对象作为请求。存在 type 的对象按 schema 处理，歧义内容通过 schema 或明确 Api 对象表达。
2. 创建本次操作归属，取消或使旧操作失效。ID 使用 api 或 loader，source API 使用 fetcher，弹窗 url 使用 resolveUrl，inline 来源直接接纳。标准响应先经过既有 adaptor 和成功状态检查，再提取 data。空字符串和空数组是合法内容，响应缺失与空内容分别处理。
3. 从原始成功结果建立本次派生副本。autoRemapping 默认为 false，显式 true 才映射整个结果，数组配置只映射列出的自有属性，包含 false/0/空字符串。之后执行 replaceProps 与 mergeProps。
4. 使用共享投影函数依次执行设备、locale 和 replaceText，然后执行可选 env.schema.resolver。resolver 返回最终可渲染内容，若主动生成新的环境变体，由 resolver 显式使用同一投影工具。每次 await 后检查拥有者、来源及本次操作所依赖输入的版本。
5. 校验最终 schema，Dialog/Drawer 提取唯一主 Form 的元数据，内容、标题和 footer 一次提交。完成事件沿用既有 onEvent 机制，JS/SDK onSchemaResolved 在提交后通知并忽略返回值。

| 场景 | 内容及状态 |
| --- | --- |
| 来源表达式尚未就绪 | idle，等待可用来源，保持显式空内容的语义 |
| 首次加载或切换来源身份 | loading，先清除旧内容及派生表单元数据，失败进入 error |
| 同一来源身份的刷新失败 | 可保留上一次成功内容并进入 stale，保留错误与重试入口 |
| 被取消或已失效操作 | 静默结束，不提交内容、错误或完成事件 |

来源身份涵盖 session、来源类型/标识、求值后的实际请求参数及 loader 的有效配置。URL、schemaId 或这些依赖输入改变时重新确认身份。普通父级数据编辑沿用现有数据域更新和显式映射机制，不能以整个 data 对象的引用或序列化结果决定重新加载或重建表单。宿主切换记录生命周期时，使用既有 key 或组件挂载边界使旧操作失效。自定义 loader 在挂载、来源改变及显式 reload 时接收当前上下文，其函数内部的数据读取无法自动推导为请求依赖。依赖额外记录标识的 loader 应通过来源表达式或既有 key 明确加载边界。

仅 locale/device 的显示派生可以重用原始结果，请求依赖变化时重新加载。每次派生使用当前所需输入的快照和版本，迟到结果通过操作归属判断。相同记录中的普通字段编辑保留表单草稿，切换记录生命周期后旧内容与 actions 随拥有者一起失效。

请求完成归属复用既有 tracker，来源变化、关闭重开和卸载都使旧操作失效。实际传输取消通过现有 fetcher cancelExecutor 或 loader 的 signal 接入，即使宿主无法中断传输，迟到的结果和回调也不能进入当前状态。

首版复用标准 Api.cache 且默认不启用缓存，loader 自管缓存策略，env.schema.cache 提案收回。同实例可复用原始成功结果，变换和完成通知按实例的当前操作执行。共享缓存需在通用 API 层验证宿主/身份、headers、adaptor 与实际参数隔离，以及消费者独立取消。现有 isSameApi 只比较 method/url/data，不能作为新 schema 共享缓存已满足隔离的依据。

### 多语言归属

多语言分两层：

1. `locale`、`translate`、设备覆盖、`replaceText` 属于 PrismUI 核心体系。动态 schema 无论来自 `schema`、`source` 还是 `schemaId`，都必须经过同一内置 pipeline。
2. schemaId 对应的业务词条目录、远程翻译服务或特殊命名空间属于应用环境，由 env.schema.resolver 组合处理。

locale 变化通过现有 LocaleContext/根 props 触发重新派生，异步词条由 resolver 等待。词条与业务转换共用操作上下文和错误归属，env.schema.i18n.resolver 提案收回。EventBus 可在应用适配器中驱动根环境更新。

### 设备与语言投影的扩充合同

公共设备来源为 env.isMobile()，加载上下文的 device 统一使用 pc/mobile。显式环境优先，视口检测仅作默认来源。useMobileUI 控制输入控件外观，不能代替设备数据环境。

设备覆写先执行，locale 覆写随后执行，最后应用 replaceText。根 schema 和 Service/schemaApi 已接入共享 projectSchema，Service 保留 schemaRaw 并缓存派生结果。动态 ID/API 内容和新弹窗 URL/schemaId 入口仍按 Proposed 设计接入。设备/语言投影保留 data、defaultData、defaultParams、value、API 参数和静态业务 records 中同名业务字段的含义。配置识别依据声明的遍历位置。

显式 replaceText 仍按既有字符串映射与 replaceTextIgnoreKeys 合同执行，业务文本可由该映射改写。设备/语言投影的数据保真要求针对覆写对象的解释和合并。

原始 schema 及原始成功响应应保留。环境变化后从原始来源重新派生，单纯重投影不重复写入初始化数据或发布新的请求完成事件。来源包 schemaEnvironment 是刷新通知机制，本规范不将其新增为必填的业务 schema 属性。

当前遍历 body、columns、tabs、actions、dialog/drawer、form/controls、options、Each.items、VBox.rows 等已有配置位置。definitions、mapping、onEvent 按字典逐项遍历，字典键保持原义。Table/CRUD/List/Cards 的 items/rows 作为业务记录保留，未知元数据保留。自定义 renderer 复用标准子配置位置，或在消费专用位置时调用公开 envOverwrite。新的自动位置注册 API 继续待设计。

每个资源边界只派生一次。动态 renderer 的原始 inline 来源、远端结果和 Service schemaApi 响应保留在对应拥有者，父级遍历对这些原始资源保持边界。派生结果经 scoped render 接入，禁止重复执行会增量改写的 replaceText 或应用 resolver。切换语言/设备时只重投影显示部分，已有 schemaApi 初始化数据与完成事件维持原有加载语义。

## Store 与 Renderer 的边界

### 编辑值与提交

JSON value editor 在语法和允许类型均合法后输出结构值。非法草稿不覆盖上次合法值，但必须参与 FormItem.valid 并阻止提交。空白文本输出 undefined，required 沿用字段规则。显式 reset/clear 和记录身份改变需要清除草稿，即使结构值与上次输出深相等。Monaco 提示及 JSON Schema 诊断的状态与提交校验分别管理。

选中对象编辑使用已有 creatable/editable、add/editControls、add/editDialog 和 add/editApi。对象输出模式随 value 保存完整对象，ID/字符串模式通过保存 API 或公开完成事件交付完整对象。选中 ID 没变时仍需通知编辑字段变化。首版编辑保持 valueField 不变，新增对象需要唯一身份。提交时草稿字段覆盖，其他字段读取最新候选，外部 reset 或目标消失使旧编辑失效。

InputTable 的 addMode/editMode 只改变表单呈现方式。确认/即时编辑、addApi/updateApi、onChange/onBulkChange 和修改标记继续遵循所属组件的合同。saveImmediately=false 更新本地草稿，显式保存或启用即时保存才调用保存入口。排序、目标删除、外部 value 重置、取消和异步失败均由当前编辑拥有者处理。

### 外部错误动作

| 动作 | 参数及结果 | 适用范围 | 级别 | 合同 |
| --- | --- | --- | --- | --- |
| `setExternalErrors` | errors: FormErrors，source?: string，返回 void | FormStore、Form JS/SDK | Stable（7.1.0） | 替换指定来源的完整集合，空集合清除此来源，默认来源为 external |
| `clearExternalErrors` | source?: string，返回 void | FormStore、Form JS/SDK | Stable（7.1.0） | 清除指定来源，省略来源清除全部外部错误，内置错误保留 |

输入支持已有 FormErrors 的只读和结构化消息。按来源、字段路径、消息及 rule 管理，字段 errors、errorData、valid 和未匹配摘要读取同一合成结果。内置校验刷新保留当前外部来源，全量 clearErrors/reset/clear 清理来源记录。

来源绑定当前数据域版本，记录切换和 reset 使旧错误失效，字段修改使其绑定错误失效。异步注入方复核请求和数据版本。字段暂时卸载时保留当前版本的未匹配错误，重新注册后按既有字段路径归位，数组重排需验证索引与对象身份。

### 生命周期归属

缓存根负责其创建的独立 renderer Store，Store 负责请求和订阅，UI 组件负责 DOM 监听与计时器。真正卸载最终释放全部资源，StrictMode 暂时卸载及重挂保留仍被使用的状态。session 清理、重复清理和新根复用相同 session 名称时，旧延迟操作只作用于旧拥有者。

Schema、编辑草稿及异步上下文中的活动 Store、函数和回调维持其原有运行时身份。仅可序列化数据进入持久化快照，活动引用使用现有 volatile 或实例生命周期。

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
| 公式/filter    | formula/filter.ts 公共注册器、formula/function.ts；依赖 core 的内置 filter 复用 core/utils/filter.ts | 在业务页面重复注册 |
| 自定义事件动作 | registerAction 注册运行时实现，ActionRegistry 声明合并配置类型 | 将 onEvent.actions 放宽为任意字符串动作，丢失内置及扩展动作的参数检查 |
| 主题和样式     | theme/classnames 契约                                  | 复制 `cxd-*` 或覆盖内部 class 建第二条行为路径 |

从 7.3.0 起，自定义事件动作可通过 ActionRegistry 声明配置类型。原有 AMISActionRegistry 继承该接口，并继续作为内置及新旧扩展的汇合点。原有声明合并保持有效。运行时注册和配置声明分别完成，配置数组保留具体动作类型，避免用宽泛的 ListenerAction[] 擦除 actionType 和必填参数信息。

```ts
import type {AMISAction, AMISActionBase} from 'prismui-core';

interface PrintDocumentAction extends AMISActionBase {
  actionType: 'printDocument';
  args: {templateId: string};
}

declare module 'prismui-core/lib/schema' {
  interface ActionRegistry {
    printDocument: PrintDocumentAction;
  }
}

const actions = [
  {actionType: 'printDocument', args: {templateId: 'invoice'}}
] satisfies AMISAction[];
```

上例的声明需要配合原有 `registerAction('printDocument', implementation)` 注册实现。根入口 `prismui-core` 与深入口 `prismui-core/lib/schema` 共享同一定义。`keyof ActionRegistry` 仅包含声明在该接口上的扩展键，完整集合使用 `AMISActionType` 或 `keyof AMISActionRegistry`。同名键的新旧声明必须兼容，事件动作的读取类型仍为 `AMISAction`，已有 `Action` 继续表示按钮动作配置。

新增配置先核对已有作用域。新增列操作集中在 columns-toggler toolbar，开关、排序和持久化键分别沿用 columnsTogglable、draggable 与 persistKey。导出复用 export-excel，取数范围用 scope。对象增改复用 OptionsControl，关联选择复用 Transfer.associated。columnSettings 对象、selectionEditor、CascadingTransfer、新 tree-transfer-picker、专用 schema cache、独立 i18n resolver 及 Table 状态对象暂不进入首版公共契约。尚未发布的提案无需创建兼容层。

## 命名对照表

以下名称作为本次扩展的统一词汇：

| 不再新增                                  | 统一使用                                                                |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| `schemaUrl`、`dialogUrl`、`drawerUrl` | 动态 renderer 拟使用 source: {url: '...'}，Dialog/Drawer 拟扩充直接属性 url |
| `resizeable`、`allowResize`               | `resizable`                                                             |
| `columnSettings.allowResize`、`columnSettings.allowColumnResize` | Table.resizable |
| `addFormItems`、`editFormItems` | addControls、editControls |
| `addDialogProps`、`editDialogProps` | addDialog、editDialog |
| `addDrawerProps`、`editDrawerProps` | addDrawer、editDrawer |
| `sizeSwitchable` | allowSizeChange |
| `separator`、`joiner`                     | `delimiter`                                                             |
| `textField`、`titleField`（用于选项显示） | `labelField`                                                            |
| `keyField`、`idField`（用于选项值）       | `valueField`                                                            |
| `primaryField`（用于选择对象身份） | `valueField` |
| `columnSettings.persistKey` | 现有顶层 `persistKey` |
| `columnSettings.enabled` | 现有 `columnsTogglable` |
| `exportSelected`（新增导出取数配置） | export-excel toolbar 的 `scope: 'selected'` |
| `buttons`、`controls`（新增弹窗操作配置） | actions，已有 Operation/dropdown-button 的 buttons 继续使用 |
| `lazyThreshold`、`virtualLimit`           | `lazyRenderAfter` 或已有 `virtualThreshold`，按渲染对象区分             |
| `onSizeChanged`、`sizeChanged`            | `onSizeChange`                                                          |
| `onResized`、`resized`                    | `onResize`                                                              |
| `rewriteProps`                            | `replaceProps`                                                          |

表中被标为“不再新增”的名称仍可能在兼容层读取，但不再进入新的公共 schema。
