---
title: Ouroboros 能力吸纳方案
---

本文给出 `/path/to/ouroboros` 前端 AMIS 基座能力进入 PrismUI 的方案。目标不是复制 Ouroboros 的 patch，而是识别通用语义，将它们放回 PrismUI 现有的 renderer、Store、UI 组件、公式和 env 扩展边界。

本文是 Proposed 方案。除已经明确存在的能力外，文中的新属性和 Store API 在完成实现、测试和兼容评审前不能视为 Stable 契约。属性命名遵循 [UI Schema DSL 规范](./ui-schema-dsl-spec)。

## 结论摘要

建议按五个能力阶段设计，并合并为 P0-P3 四个实施批次推进：

1. **契约阶段**：先明确现有动态 schema 属性、`env.schema`、表格状态模型和属性命名；建立 schema 诊断、类型和测试基线。
2. **低风险阶段**：吸纳 JSON value editor、静态多选展示、通用 filters/formulas、动态 schema loader，以及弹窗表单动作的缺口补强。
3. **交互阶段**：吸纳 InputTable 的 dialog/drawer 编辑、Dialog resize/size switch。
4. **选择器阶段**：将对象编辑和三段式 tree transfer 建立在 Picker/Transfer 的公开 value contract 上。
5. **性能阶段**：将 Table/CRUD/InputTable 的性能、列管理、导出和布局能力下沉到正式 Store/API，再按基准测试结果逐项启用。

不建议将 Ouroboros 的 `patch/CRUD.tsx`、`patch/Table.tsx`、`patch/InputTable/*` 或 `EnhancedColumnToggler.tsx` 整体覆盖到本仓库。当前 PrismUI 已有相当多的同类基础能力，整体复制会产生第二套 renderer/store 生命周期。

## 能力分级

| 等级 | 含义                                           | 处理方式                           |
| ---- | ---------------------------------------------- | ---------------------------------- |
| A    | 通用性高且当前存在明确缺口                     | 进入近期实现排期                   |
| B    | 通用性成立，但需要重新设计契约或与现有能力合并 | 先做设计、fixture 和 contract test |
| C    | 局部优化或产品选择                             | 先做基准测试或等待实际需求         |
| X    | 业务绑定或实现风险过高                         | 保留在 Ouroboros 应用层            |

## 总体矩阵

| 能力                           | Ouroboros 来源                                  | PrismUI 归属                      | 等级 | 建议                                            |
| ------------------------------ | ----------------------------------------------- | --------------------------------- | ---- | ----------------------------------------------- |
| JSON 文本到结构化值            | `renderers/JsonDataEditor.tsx`                  | framework Form renderer           | A    | 新增 `json-data-editor`                         |
| 多选静态 label                 | `renderers/StaticCheckboxes.tsx`                | StaticHoc/StaticFieldRenderer     | A    | 复用静态选项路径                                |
| 通用 filters/formulas          | `filters/*`、`formulas/*`                       | core/formula                      | A    | 去重后注册                                      |
| 外部表单错误注入               | `patch/Form.tsx`                                | FormStore/Form renderer           | B    | 形成公开错误契约                                |
| 动态 schema                    | `renderers/AmisSchema.tsx`                      | core env + framework renderer     | A    | 保留 `schemaId`/`source`/`schema`，统一加载管线 |
| 弹窗页面路由引用               | `schemaFilter/modalSchemaFilter.ts`             | Dialog/Drawer + env.modal         | B    | 保留 `url`/`schemaId`，路由解析留在 env         |
| Modal Form actions             | `renderers/modalFormActions.ts`                 | Dialog/Drawer                     | B    | 基础能力已有，补动态场景                        |
| InputTable overlay 编辑        | `patch/InputTable/*`                            | InputTable + Dialog/Drawer        | A    | 拆分迁移                                        |
| Dialog resize/size switch      | `OuroborosDialog.tsx`                           | prismui-ui Modal + Dialog         | B    | 扩展正式 API                                    |
| 选择项对象编辑                 | `SelectionEditor.tsx`、`TabsTransferEditor.tsx` | Picker/Transfer                   | B    | 抽象高阶能力                                    |
| 三段式 tree transfer           | `DynamicTreeTransferPicker.tsx`                 | UI primitive + framework renderer | B/C  | 重新实现后再吸纳                                |
| Table 列管理、导出、性能       | `patch/Table.tsx` 等                            | TableStore/Table                  | B/C  | Store 化、逐项 benchmark                        |
| CRUD 智能布局和 schema policy  | `patch/CRUD.tsx` 等                             | CRUD renderer + policy helper     | B/C  | 边界 normalization                              |
| Tree 虚拟列表刷新              | `patch/TreeSelect.tsx`、`InputTree.tsx`         | prismui-ui Tree                   | B/C  | 修正公共 Tree 生命周期                          |
| TooltipWrapper 点击行为        | `patches/amis-ui.patch`                         | 已在 `prismui-ui`                 | -    | 无需迁移                                        |
| 组织、人员、工作流、模型元数据 | 多个业务 renderer                               | Ouroboros app                     | X    | 不进入基座                                      |

## 阶段 0：先锁定公共契约

### 0.1 动态 schema 和弹窗内容

独立动态 schema renderer 保留 AMIS 已有的 `schemaId`、`source`、`schema` 来源属性。Picker 不使用 `schemaId` 或 `schema`，继续通过 `pickerSchema` 配置选择内容，选项数据仍使用其既有的 `source`。Dialog/Drawer 的 inline 内容仍使用 `body`；引用外部 schema 使用 `schemaId`，引用页面路由使用 `url`。不增加新的顶层来源包装对象。

```json
{
  "type": "dialog",
  "title": "编辑订单",
  "schemaId": "order.edit",
  "data": {"mode": "edit"}
}
```

或直接使用 API：

```json
{
  "type": "drawer",
  "body": {
    "type": "ui-schema",
    "source": {
      "method": "get",
      "url": "/ui-schemas/order/edit"
    }
  }
}
```

页面路由引用使用：

```json
{
  "type": "dialog",
  "url": "/system-setting/example/detail",
  "data": {"mode": "edit"},
  "updateActions": true
}
```

应用默认服务地址放在 `env.schema.api`，例如 `{url: '/api/ui-schema', data: {path: '${schemaId}'}}`，不写进 Dialog、Drawer 或 renderer。特殊接口使用 `env.schema.loader` 完全接管请求。

路由引用不把 `url` 当成 schema API。应用通过 `env.modal.resolveUrl` 负责路由解析，并返回标准 schema 或已注册的嵌入 renderer；`internal`、`micro`、业务 route metadata 等只留在应用适配器。

`env.schema` 建议包含：

```ts
{
  api?: Api;
  loader?: (schemaId: string, context: SchemaLoadContext) => Promise<SchemaCollection>;
  resolver?: (schema: SchemaCollection, context: SchemaResolveContext) => SchemaCollection | Promise<SchemaCollection>;
  cache?: false | number | {ttl?: number; key?: (schemaId: string, context: SchemaLoadContext) => string};
  i18n?: {
    resolver?: (schema: SchemaCollection, context: SchemaResolveContext) => SchemaCollection | Promise<SchemaCollection>;
  };
}
```

使用 `schemaId` 时，`api` 与 `loader` 必须配置且只能配置其中一个；同时配置应产生配置诊断。不使用 `schemaId` 时，两者都可以省略；若配置了其中一个，它也只为后续使用 `schemaId` 的节点提供默认入口。`api` 使用标准 AMIS `Payload.data` 响应，`loader` 负责特殊请求协议和响应提取；普通 `source` API 继续使用现有 `env.fetcher`。解析顺序必须固定为：按作用域选择来源（动态 renderer 为 `schemaId` > `source` > `schema`，Dialog/Drawer 为 `schemaId` > `url` > `body`）、数据映射、请求、标准响应提取、核心 locale/device/`replaceText`、应用 i18n resolver、应用 schema resolver、`replaceProps`、`mergeProps`、节点 `onSchemaResolved`。Dialog/Drawer 的 `url` 在进入同一 pipeline 前先经过 `env.modal.resolveUrl`。

当前 Dialog/Drawer 已有 `lazySchema`、`body`、`actions` 和 Form footer actions。此次不是再造一套弹窗，而是：

- 将 Dialog/Drawer 的 `schemaId` 接入现有 `lazySchema` 生命周期，复用动态 schema 加载管线；将 `url` 接入 `env.modal.resolveUrl`。
- 对 ID/API 的请求取消、竞态和错误状态使用公共加载管线；具体请求按来源使用 `env.schema.loader` 或 `env.fetcher`。
- 动态 schema 解析后重新执行 actions/title normalization。
- 动态 schema renderer 的 `schemaId`、`source`、`schema` 以及 Dialog/Drawer 的 `url` 都是正式属性；Picker 的正式内容属性仍是 `pickerSchema`，不引入 `schemaId` 或 `schema`。
- `rewriteProps` 归一化为 `replaceProps`；`updateActions` 继续作为 Dialog/Drawer 的直接属性，不改名为嵌套属性。
- 不新增 `dialogUrl`、`drawerUrl`、`schemaUrl`。

### 0.2 多语言和 EventBus

核心体系已经有 `locale`、`translate`、`LocaleContext`、`envOverwrite` 和 `replaceText`。这些能力应继续留在 core，并由动态 schema 加载管线自动调用。Ouroboros 的 schemaId 业务词条目录可以作为 `env.schema.i18n.resolver`，但不能将 `processAmisSchema` 或业务 EventBus 放进 core。

locale 变化通过根 props/LocaleContext 触发 resolver 重新执行，缓存 key 必须包含 locale 和 device。异步词条加载也应由 resolver 返回 Promise 处理；不新增“监听 locale-changed 再 forceUpdate”的平行机制。

如果宿主暂时只能通过 `locale-changed` EventBus 通知语言变化，可以在应用 env 适配层将事件转换为根 props/LocaleContext 更新；EventBus 不进入 renderer、Store 或 core 公共契约。

### 0.3 表格状态模型

将 Ouroboros Table patch 拆成四个可观察状态片段，挂到现有 `TableStore`：

```ts
interface TableStateSlices {
  columnState: {
    visibility: Record<string, boolean>;
    order: string[];
    widths: Record<string, number>;
    fixed: Record<string, 'left' | 'right' | 'none'>;
  };
  renderPolicy: {
    lazyRenderAfter?: number;
    loadingMaxDuration?: number;
    cooperative?: boolean;
  };
  exportState: {
    loading: boolean;
    selectedOnly?: boolean;
  };
  persistKey?: string;
}
```

Store 应公开 `setColumnVisibility`、`setColumnOrder`、`setColumnWidth`、`setColumnFixed`、`resetColumnState`、`cancelCooperativeRendering` 等操作。ColumnToggler、列宽拖拽、固定列和 editor preview 都读取同一份 `columnState`，不能各自维护 local state。

InputTable 继续以 FormStore 为值的权威来源，以公开的表格行操作为协作入口：`insertRow`、`updateRow`、`removeRow`、`moveRow`、`beginEdit`、`commitEdit`、`cancelEdit`。禁止通过 `$path` 拼接子 Store 路径。

CRUD 的查询、选择和分页状态仍归 `CRUDStore`；filter smart layout、export toolbar grouping、选择默认行为属于 renderer 边界的 schema policy，不应复制 CRUDStore。

## 阶段 1：低风险能力

### 1.1 JSON value editor

来源：`/path/to/ouroboros/frontends/web/main-app/src/components/amis/renderers/JsonDataEditor.tsx`。

目标：`packages/prismui-framework/src/renderers/Form/JsonDataEditor.tsx`。

契约：

- 编辑器内部值始终是字符串；表单输出值是解析后的 object、array 或 primitive。
- `allowValueTypes` 使用逗号分隔的类型名，默认 `object`，数组单独识别为 `array`。
- 空字符串策略必须明确：建议空值输出 `undefined`，清空时由表单默认值决定。
- 非法 JSON 只产生校验错误，不覆盖上一次合法表单值。
- static 模式只读，外部 value 变化必须同步编辑器文本。

必须补齐 `SchemaFull`、`minimal`、类型声明和单元测试。Ouroboros 版本的 `isEqual(string, object)` 判断错误，不得原样复制。

### 1.2 StaticCheckboxes

来源：`renderers/StaticCheckboxes.tsx`。

现有 `StaticHoc` 已将 `checkboxes` 路由到 `static-select`，因此先建立 fixture 对照：数组值、逗号字符串、数字值、动态 options、`valueField/labelField`、空值和未匹配值。

如果 `static-select` 已满足需求，不新增 renderer；否则扩展 `StaticFieldRenderer` 的共享选项格式化函数。新实现必须使用 PrismUI classnames/theme，不使用 Ouroboros 的 `cxd-*` 类名。

### 1.3 filters、formulas、rules

建议吸纳：

- filters：`addProps`、`arrayToObject`、`kebabCasePath`、`upperCamelCase`。
- formulas：`MERGE`、`CREATEOBJECT`、`OMIT`、修正后的 `PICK`。
- validations：`notEqualsField`、`notIn`、`notMatchRegexp`，前提是确认现有规则没有同义实现。

落点分别是 `packages/prismui-formula/src/filter.ts`、`packages/prismui-formula/src/function.ts` 的公共注册入口，以及 `prismui-core/src/utils/validations.ts`。注册必须发生在这两个公式入口，不能从 Ouroboros 页面入口或某个 renderer 重复注册。当前核心已经有 `notIn`、`notMatch`、`notEquals` 过滤器，不能重复注册。

迁移前置条件：

- 修正 `PICK` 遍历 keys 索引的 bug。
- 明确 `omit` 只支持一层属性，不能暗示支持路径。
- 明确 `addProps` 对 null、数组、非 plain object 和奇数 key/value 参数的行为。
- 明确 `arrayToObject` 缺少 key 时是否丢弃条目，而不是默认产生 `undefined` 键。
- 为字符串转换、重复 key、空输入、类型错误和多语言 message 补测试。

### 1.4 外部表单错误

来源：`patch/Form.tsx` 的 `setExternalErrors`、`clearExternalErrors`。

通用契约建议为：

```ts
formRenderer.setExternalErrors(
  {
    'user.name': ['名称已被占用']
  },
  'remote'
);
formRenderer.clearExternalErrors('remote');
```

错误以 source 分组、按字段路径归并和去重，并与内置校验错误分离。`logicflow-validation`、`external:` 等 Ouroboros tag 只留在应用适配器；core 只定义稳定的 source/tag 机制。

## 阶段 2：交互能力

### 2.1 InputTable dialog/drawer 编辑

来源：`patch/InputTable/inputTableOverlay.ts`、`inputTableOperation.ts`、`inputTableRendererAdapter.tsx`。

建议的公共 schema 形状：

```json
{
  "type": "input-table",
  "addMode": "dialog",
  "editMode": "drawer",
  "addFormItems": [],
  "editFormItems": [],
  "addDialogProps": {"size": "md"},
  "editDrawerProps": {"position": "right"},
  "operationButtons": {
    "default": [],
    "adding": [],
    "editing": []
  }
}
```

`addMode`、`editMode`、`addFormItems` 和 `editFormItems` 是 InputTable 的正式组件属性，直接传递给 InputTable 的行编辑实现。对应的 Dialog/Drawer 原生配置使用 `addDialogProps`、`editDialogProps`、`addDrawerProps`、`editDrawerProps`。这些属性直接作为公共契约使用，不做别名归一化，也不映射到另一套嵌套模型。

Ouroboros 现有的数组形态 `operationButtons`、`addingOperationButtons`、`editingOperationButtons` 可仅在 schema normalization 边界归并为分组对象的 `operationButtons.default`、`operationButtons.adding`、`operationButtons.editing`；这项兼容不影响四个行编辑正式属性。

实施顺序：

1. 迁移 mode、form item、operation button 的纯函数并测试非法枚举、空数组、quickEdit=false 和操作可用性。
2. 通过公开行操作建立 add/edit session，调用现有 Dialog/Drawer renderer。
3. 接入 `addButtonPosition`，统一为 `top-left`、`top-right`、`bottom-left`、`bottom-right`。
4. 再评估方向键跨行导航、row aggregate、lazy render threshold 和 loading max duration。

新增功能不能破坏现有 `childrenAddable`、`copyable`、`needConfirm`、quick edit 和拖拽排序。

### 2.2 Modal Form actions

当前 PrismUI 的 Dialog/Drawer 已经会在表单 body 中设置 `wrapWithPanel: false`、清除默认 `submitText`，并由外层 `renderFooter()` 生成 actions：[Dialog.tsx](/path/to/prismui/packages/prismui-framework/src/renderers/Dialog.tsx:395)、[Drawer.tsx](/path/to/prismui/packages/prismui-framework/src/renderers/Drawer.tsx:367)。

因此不新增一个 `modalFormActions` renderer。需要吸纳的只是 Ouroboros 对以下场景的补强：

- 动态 `schemaId`/`source` 解析后重新提取 Form actions。
- Dialog/Drawer 的 `url` 经 `env.modal.resolveUrl` 解析出的 schema 也必须走同一套 actions normalization。
- 显式 `actions` 和自动 actions 的优先级一致。
- 嵌套 `amis-schema`/`ui-schema` 中的 Form actions 不重复渲染。
- Form 标题、`wrapWithPanel` 和 footer actions 在 schema clone 上同步。
- `updateActions` 继续作为 Dialog/Drawer 的直接配置；不再增加第二个 footer action renderer。

该逻辑应作为 Dialog/Drawer 共用的纯 normalization helper，并使用 contract test 覆盖 inline、ID、API、异步 resolver 和失败重试。

### 2.3 Dialog resize 和 size switch

来源：`OuroborosDialog.tsx`、`dialog-resize/dialogResizeConfig.ts`。

吸纳到 Modal（Dialog/Drawer）的基础能力，以及 Dialog/Drawer renderer 的正式 props：

```ts
resizable?: boolean;
minWidth?: number;
maxWidth?: number;
minHeight?: number;
maxHeight?: number;
onResize?: (size: {width: number; height: number}) => void;
```

Dialog 专用的尺寸切换 props：

```ts
sizeSwitchable?: boolean;
sizeOptions?: ModalSize[];
onSizeChange?: (size: ModalSize) => void;
```

Dialog 和 Drawer 只负责将通用 schema 属性传给 Modal；Dialog 额外负责将尺寸切换属性传给 Modal。边界 clamp、全屏互斥、拖拽 session 和键盘可达性由 UI 组件负责。已有 `draggable` 表示位置移动，`resizable` 表示尺寸调整，`allowFullscreen` 表示 Dialog 全屏能力，三者语义不能混用。

规则：

- `sizeSwitchable` 为 false 时不渲染尺寸切换控件。
- 全屏时暂时禁用尺寸切换和 resize，退出全屏恢复最近一次尺寸。
- `sizeOptions` 去重并过滤未知枚举；空数组回退默认预设。
- resize 结果必须限制在 viewport 和 min/max 范围内。
- Modal header controls 使用现有 themeable/Icon 机制，不复制 `OuroborosDialog-*` 样式树。

## 阶段 3：选择器和动态传输选择

### 3.1 选择结果对象编辑

`SelectionEditor` 和 `TabsTransferEditor` 的通用产品能力是“选择候选项后，可以编辑已选对象的其他字段，并支持新增对象”。建议抽象为选择器能力，而不是新增两个与具体 renderer 绑定的特殊组件。

第一版可以在 Picker、Transfer、TabsTransfer 和 TabsTransferPicker 的 schema 中增加：

```json
{
  "selectionEditor": {
    "enabled": true,
    "primaryField": "id",
    "edit": {"mode": "dialog", "body": []},
    "add": {"mode": "dialog", "body": []}
  }
}
```

实现要求：

- value contract 与现有 `multiple`、`valueField`、`labelField`、`joinValues`、`extractValue` 完全一致。
- 选中对象的合并、去重、编辑提交和取消由公开 helper/Store API 处理。
- 候选列表异步刷新不能覆盖用户刚编辑的对象。
- 不通过 `$path` 查找 `selection-table/0/table2`，不直接调用内部 `initRows/updateSelected`。
- `shouldComponentUpdate` 不能只依赖 value 引用；需要对 value、options 和编辑 session 做稳定比较。

### 3.2 DynamicTreeTransferPicker

左侧分类树、右侧分类数据、底部已选标签的交互在权限、资源、标签、目录选择等场景都可能复用，因此概念有通用性；但 Ouroboros 当前实现不能直接吸纳。

建议拆成：

- `prismui-ui` 的 `CascadingTransfer` 展示原语：分类树、候选列表、已选列表、搜索和虚拟滚动。
- framework 的 `tree-transfer-picker` 表单 renderer：负责 `categorySource`、`itemSource`、value contract、事件和 schema。

建议属性：

```json
{
  "type": "tree-transfer-picker",
  "categorySource": [],
  "itemSource": {"method": "get", "url": "/items?category=${category}"},
  "valueField": "id",
  "labelField": "name",
  "multiple": true,
  "extractValue": true,
  "searchable": true
}
```

这里 `categorySource` 和 `itemSource` 明确表示两个候选来源；提交 API 仍使用 `api`，不要让 `source` 同时表示三种含义。数据请求统一走 `env.fetcher` 和 API response helper，不能直接修改 `normalizeApi` 结果或假定 `result.data` 永远成功。

必须支持 props value 更新、取消竞态、空分类、搜索、移动端布局、`joinValues`/`extractValue`/`multiple`，再考虑是否进入 Stable。

## 阶段 4：CRUD、Table、InputTable 和性能

### 4.1 Table 列管理

Ouroboros 的列显示、排序、固定和宽度设置具备通用性，但 `EnhancedColumnToggler` 不应作为第二个列 Store。当前 Table 已有 ColumnToggler 和列宽逻辑，迁移目标是让它们共享 `TableStore.columnState`。

新 schema 建议集中为：

```json
{
  "columnSettings": {
    "enabled": true,
    "persistKey": "orders.list",
    "allowReorder": true,
    "allowColumnResize": true,
    "allowFixed": true
  }
}
```

注意：`allowColumnResize` 只表示列设置入口是否允许调整列宽；Modal 的尺寸能力仍统一使用 `resizable`。历史 `columnSettings.allowResize` 只在 normalization 边界兼容，不进入新的 Stable schema。`onResize` 只用于事件回调，不能作为列宽或弹窗尺寸的配置值。

持久化应通过 env 注入的 storage adapter 或明确的 TableStore persistence API 完成。不要在 renderer 内直接读写 localStorage，也不要以 schema path 作为唯一持久化 key。

### 4.2 Table 导出

当前 PrismUI 已有 Excel 导出入口。Ouroboros 的分组导出、当前页/全部/选中项和数字 precision 可以作为导出能力补充：

```json
{
  "export": {
    "enabled": true,
    "scopes": ["current", "all", "selected"],
    "groups": [{"label": "导出", "scopes": ["current", "all"]}]
  }
}
```

列数字格式应优先复用现有列 schema 的格式化规则，导出时使用同一 formatter，避免页面显示和 Excel 值精度不一致。先补导出 contract tests，再处理分组 UI。

### 4.3 Cooperative rendering 和静态文本快路径

Ouroboros 的 cooperative rendering、lazy row、静态文本 cell 都有潜在性能价值，但必须先有基线：

- 100、1,000、10,000 行；10、30、100 列。
- 普通文本、复杂 cell、quickEdit、popover、operation 列。
- 首次可交互时间、滚动帧率、内存和导出时间。

只有在基线显示稳定收益时才进入 `TableStore.renderPolicy`。静态文本快路径必须在没有 quickEdit、popover、事件、HTML 模板和自定义 cell renderer 时才启用，并支持显式关闭。

### 4.4 CRUD schema policy 和智能布局

Ouroboros `crudSchemaPolicy`、filter smart layout、form smart layout 的可复用部分是“在 renderer 边界根据 schema 和环境生成默认布局”，不是 CRUD 的业务逻辑。

建议：

- 继续使用纯函数 normalization，输入 schema clone，输出新 schema。
- smart layout 使用 `smartLayout` 对象，包含 `enabled`、`labelStyle`、`columnCount`、`smallItemLimit`。
- export toolbar grouping 使用 `export` 对象，不继续增加 `exportCurrentPage`、`exportAllRows` 等平行布尔属性。
- system config 通过 env/config 注入，不能从 `data.SystemConfig`、全局 store 和 window 对象多处猜测。

### 4.5 InputTable Store 升级

InputTable 的复杂编辑 session 不应继续依赖组件实例字段和隐藏 Store 路径。建议新增可测试的 session API：

```ts
interface InputTableSession {
  status: 'idle' | 'adding' | 'editing';
  rowPath?: string;
  draft: Record<string, unknown>;
}

interface InputTableStoreActions {
  beginAdd(seed?: unknown): InputTableSession;
  beginEdit(rowPath: string): InputTableSession;
  commit(session: InputTableSession): void;
  cancel(session: InputTableSession): void;
}
```

Dialog/drawer 只持有 session，不直接修改原始 rows；commit 时由 Store 做校验、写入和事件通知。这样可以覆盖 inline、dialog、drawer 三种模式，而不会复制 AMIS 内部渲染流程。

## TreeSelect/InputTree 虚拟列表

来源：`patch/TreeSelect.tsx`、`patch/InputTree.tsx`。

当前 `prismui-ui Tree` 已在 value/options 变化时更新 `renderItem`，并支持 `virtualThreshold`。因此先增加回归测试：

- 虚拟列表启用后选中/取消选中是否立即更新 checkbox 和 label。
- options 异步替换后旧列表是否残留。
- TreeSelect 的 joinValues/extractValue 是否与非虚拟模式一致。
- InputTree 的 drag/drop 和 autoFillHeight 是否改变列表刷新。

如果仍能复现，优先在 Tree 公共组件中增加单调递增的 `renderVersion` 或稳定 key，让 VirtualList 依据数据版本刷新；不要在 TreeSelect/InputTree renderer 中保存子组件 ref 并调用 `forceUpdate`。修复后删除对应 patch override。

## 已经具备或应留在应用层的能力

### 已经具备

- TooltipWrapper 点击行为已经在 `packages/prismui-ui/src/components/TooltipWrapper.tsx`。
- InputTable 已有 children add、copy、quick edit、needConfirm、拖拽等基础能力。
- Table 已有 autoFillHeight、lazy/virtual list、列搜索筛选、列宽、ColumnToggler 和 Excel 导出。
- IconPicker 已有 vendor、搜索、清空和内部图标数据入口。
- Dialog 已有 fullscreen，Modal 已有 draggable，Drawer 已有 resizable。

### 保留在 Ouroboros 应用层

以下能力绑定具体业务模型、接口、权限或宿主事件，不进入 PrismUI core/framework：

- `OrganizationPicker`、`OrganizationPeoplePicker`、`CompanyRef`、`DepartmentRef`、`EmployeeRef`、`UserRef`。
- `PersonnelProfileField`、`WorkflowTimeline`、`DevAppDashboard`。
- `EmbedInternal`、`EmbedMicroApp`、`ExportExcelTemplate`。
- `StatisticsQueryDefinitionEditor`、Groovy `ScriptEditor` intelligence bridge。
- Where/Populate 的模型元数据 loader 和业务关系编辑。
- STOMP Service/Log patch、业务 EventBus、tabs/menu actions。

这些组件可以在 Ouroboros 中使用 PrismUI 的公开 renderer、env 和 Store API，但不应反向成为基座依赖。

## 测试和验收

每个阶段都必须同时覆盖 schema、运行时和 editor/SDK：

| 层级   | 必测内容                                               |
| ------ | ------------------------------------------------------ |
| 类型   | SchemaFull、minimal、TS 类型、非法属性诊断             |
| 归一化 | 新旧属性、默认值、互斥配置、schema clone               |
| 运行时 | 空值、异步请求、取消、竞态、错误、locale/device 变化   |
| Store  | 状态变更、重复操作、取消/提交、跨页面持久化            |
| UI     | 键盘可达性、全屏互斥、resize clamp、移动端、主题作用域 |
| 性能   | Table/InputTable 行列规模、首屏、滚动、导出            |
| 编辑器 | 属性面板、默认值、代码模式、预览和 schema 回写         |
| 兼容   | 旧 amis schema、Ouroboros 过渡别名、Deprecated 诊断    |

## 实施清单

### P0：契约和基础设施

- [ ] 为 `schemaId`/`source`/`schema` 建立统一动态 schema 加载管线（含可注入 loader）和 `env.schema` 类型。
- [ ] 实现 Dialog/Drawer 的 `url`/`schemaId` 接入、`env.modal.resolveUrl` 和必要的 Deprecated 别名归一化。
- [ ] 统一 locale/device/replaceText 的动态 schema pipeline。
- [ ] 为 Dialog/Drawer 增加外部 URL/schemaId 生命周期和错误状态。
- [ ] 在 TableStore 中建立 columnState/renderPolicy/exportState 草案。
- [ ] 建立属性命名 lint 或 schema 诊断规则。

### P1：第一批落地

- [ ] `json-data-editor`。
- [ ] StaticCheckboxes 的 fixture 对照和共享静态选项格式化。
- [ ] filters/formulas/rules 去重、修正 PICK、补测试。
- [ ] Modal Form actions 的动态 schema normalization。
- [ ] InputTable overlay 纯函数和 contract tests。

### P2：交互和 Store

- [ ] InputTable add/edit dialog/drawer session。
- [ ] Modal resizable 正式 API；Dialog sizeSwitchable 正式 API。
- [ ] selectionEditor 高阶能力。
- [ ] Table columnState、导出 scopes 和持久化 adapter。
- [ ] Tree 公共虚拟列表刷新修复。

### P3：按数据验证后推进

- [ ] tree-transfer-picker / CascadingTransfer。
- [ ] cooperative Table rendering、静态 cell 快路径。
- [ ] CRUD/form smart layout 默认策略。
- [ ] row aggregate、方向键导航和复杂 auto-inline session。

## 开放决策

1. schema cache 是否只做内存 TTL，还是开放跨页面持久化；后者需要明确失效和隐私边界。
2. `selectionEditor` 输出始终是对象数组，还是允许沿用 Picker 的值数组；建议第一版严格保持现有 value contract。
3. Table 列状态持久化是否进入公共 env 接口；在确定宿主存储能力前，不应直接绑定 localStorage。
