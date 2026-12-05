---
title: Ouroboros 能力吸纳方案
---

本文给出 `/path/to/ouroboros` 前端 AMIS 基座能力进入 PrismUI 的方案。吸纳以通用语义为单位，落在 PrismUI 现有的 renderer、Store、UI 组件、公式和 env 扩展边界。

本文是 Proposed 方案。除已经明确存在的能力外，文中的新属性和 Store API 在完成实现、测试和兼容评审前不能视为 Stable 契约。属性命名遵循 [UI Schema DSL 规范](./ui-schema-dsl-spec)。

## dev-next 对照基线与结果

本次复核日期为 2026-12-05。来源固定为 Ouroboros 本地 `dev-next` 提交 `02dc6158421fc73edbc62b74e916931819a46516`，对应工作区为 `/path/to/ouroboros/.worktrees/dev-next`。本地 `origin/dev-next` 指向相同提交。接收方固定为本仓库 `codex/prismui-migration-fixes` 的 `b7be11d902b5512bc5d1a7a09b6abd4bcb9e8186`。后续吸纳应先比较这两个基点之后的相关变更。

`dev-next` 的 AMIS 扩展集中在 `frontends/web/ouroboros-amis-runtime/src`。以下来源路径默认相对该目录，带 frontends/ 前缀的路径相对 Ouroboros 根目录。`main-app/src/components/amis` 主要保留宿主装配，Web 与 IDE 元数据编辑器共同消费运行时包。共享源码通过 `#ouroboros-host/*` 显式访问路由、i18n、消息和平台服务。吸纳时将这些调用分别映射至现有 env、翻译及事件入口。

来源仍基于 AMIS 6.13、React 18、MobX 4 和 MST 3，接收方已使用 React 18/19、MobX 6 与 MST 7。来源中的 Store 全局替换、`.ComposedComponent` 访问和 renderer 重写需要按接收方的公开基类及生命周期重新接入。共享包已经有两个宿主，并不代表其中每项实现已经满足 PrismUI 的发布合同。

### 已批准能力的逐项复核

| 能力 | dev-next 的实际行为与证据 | 接收方已有基础及剩余缺口 | 吸纳结论 |
| --- | --- | --- | --- |
| JSON value editor | `renderers/JsonDataEditor.tsx` 已区分原始文本、已发送结构值和外部值，支持 array/null 根类型，异常 JSON 保留上次结构值。另有按 model URI 注册 JSON Schema 和宿主代码智能 | 已有字符串型 `json-editor` 与 Editor 挂载/释放入口，缺少这层结构值适配 | A。吸纳结构值与草稿语义，复用 Editor。JSON Schema 提示须验证更新和释放，宿主 `codeContext` 的接口与调试全局变量留在应用适配器。旧方案的字符串/对象比较缺陷已修正 |
| 静态多选 | `renderers/StaticCheckboxes.tsx` 仍调用 `value.split(',')`，数组值抛错，数字 0 被视为空值，使用固定 `cxd-*` 类 | `Form/StaticHoc.tsx` 已把 checkboxes 路由至 words，选项 label 应来自现有 OptionsControl | A，先验证现有静态路径；存在具体缺口时扩展共享格式化。独立 `static-checkboxes` 仅作为旧来源别名评估 |
| filters/formulas/rules | `formulas/pick.ts` 仍按 keys 数组下标取对象属性。`arrayToObject` 会为缺失 key 生成 `undefined` 属性。其他 helpers 的 null、重复键、原型键和正则状态行为需定约 | formula 提供公共注册器，core 的 `utils/filter.ts` 注册内置业务无关 filters，`utils/validations.ts` 管理验证规则 | A。先修正行为并对照既有函数去重，再注册。filter 与 validation rule 属于不同命名空间，不能因 filter 已有 notIn 就判定 rule 已覆盖 |
| 外部错误 | `renderers/patch/Form.tsx` 按 source 保存错误、恢复内置校验清掉的外部错误、支持声明式错误，并临时给活动 Store 挂方法 | 已修复结构化/只读错误、嵌套路径分发与摘要，但 `setErrors` 仍替换字段错误，clear/reset 会清空错误，没有按来源保存与重放 | A/B。缺口明确，进入 FormStore 正式 API。保留当前 `setErrors` 合同，新增错误来源管理；动态字段注册时按路径重放，清理选定来源时保留其他来源及内置错误 |
| 动态 schema | `renderers/AmisSchema.tsx` 已有来源签名、实例内 Promise 复用和请求序号，可在 debounce 前使旧结果失效。仍固定 `/api/ui-schema`、业务上下文、宿主 i18n/EventBus，回调尚未形成完整异步解析合同 | 已有 fetcher、API 归一化、请求归属工具、locale/replaceText，缺少通用 ID loader 和统一派生生命周期 | A。使用 `env.schema.api` 或 loader 注入请求，保留 source/schemaId/schema。序号机制只证明响应归属，不能视为取消或 TTL 缓存已经完成 |
| 弹窗 url/schemaId | `schemaFilter/modalSchemaFilter.ts` 根据路由类型生成 amis-schema、内部 React 或微前端 body，并合并宿主 params/query/SystemContext | Dialog/Drawer 具有同步 lazySchema 和 ModalStore，缺少通用路由解析与异步外部 schema 内容合同 | B。url 经 `env.modal.resolveUrl`，schemaId 经同一加载服务。宿主生成路由数据，组件消费显式结果。扩展 lazySchema 时保留同步用法，等待 Promise 后再写 Store |
| Modal Form actions | `renderers/modalFormActions.ts` 已处理 readonly clone、显式空 actions/title、派生元数据来源、异步重复归一化和 loader 保持挂载 | 已有 inline Form 面板与 footer 处理，动态加载后的元数据接纳仍有缺口 | B，优先复用纯归一化规则。显式空数组优先于默认动作，旧异步结果不得更新当前 title/actions，关闭重开应清理派生结果 |
| InputTable overlay | `renderers/patch/InputTable` 已拆出模式、表单项和按钮规则，并把 inline、自动 inline、原生即时编辑、overlay 分成可释放 session。显式空表单与 quickEdit=false 已有用例 | framework InputTable 已有确认/即时编辑、增删、复制、嵌套行和排序；UI 层 InputTable 是另一套 RHF 组件，不能混用行 Store | A/B。先接入纯规则及 dialog/drawer 两种 session，编辑值仍经原有 Form onChange/onBulkChange 管线写回。复杂自动 inline 单独推进 |
| Dialog resize/size switch | `renderers/OuroborosDialog.tsx` 和 `renderers/dialog-resize/dialogResizeConfig.ts` 有预设、viewport 限制和全屏互斥，默认值读取宿主 SystemConfig | UI Modal 有 draggable，UI Drawer 已有 resizable，二者为独立组件；framework Dialog/Drawer 分别使用它们 | B。UI Modal 承担新增 Dialog 尺寸能力，Drawer 复用自身 resize。共用可复用的几何计算，header controls 通过正式插槽/props 接入。默认值由显式 env 注入 |
| TreeSelect/InputTree | `renderers/patch/TreeSelect.tsx` 仍依赖 VirtualList ref.forceUpdate；`renderers/patch/InputTree.tsx` 新增的通用价值主要是填充高度和 move 事件，通过遍历渲染元素注入 props | 公共 Tree 已在 value/options 变化时替换 renderItem。InputTree 是否透传拖拽和高度需按实际 schema 验证 | B/C。刷新、填高、拖拽分别验证，成立的缺口落回公共 Tree/renderer 属性传递，避免把三者合成一项重写 |
| 已选对象编辑 | SelectionEditor 仍按 `$path` 定位 table2 并调用 initRows/updateSelected，更新判断只看 value。TabsTransferEditor 也访问内部 FormItemStore | Picker/Transfer 已有输出序列化、选择和候选加载，缺少公开的对象编辑事务 | B。以 `valueField` 统一选中对象身份，复用选项序列化合同。编辑 session 隔离草稿，提交时合并当前选中对象并保留新鲜候选信息 |
| Table/CRUD/列设置 | enhancedTableStore 已把宽度、固定、顺序和异步行实体化集中管理，仍替换全局 Store，使用 sessionStorage。EnhancedColumnToggler 的 localColumns 是确认/取消草稿 | Column 已有 toggled、index、width、fixed 和 columnKey；TableStore 已有 persistKey、顺序/显隐/搜索持久化及 exportExcelLoading | B。在既有 Column 模型上补原子 apply/reset API。列设置草稿允许局部保存，提交后的唯一权威为原 Store。columnState/exportState 如保留，只提供派生视图 |
| 静态 cell、精度与导出 | tableStaticTextCell 已扩展至数字/日期/mapping；tableExcelExport 已处理选中项/远端/当前页、临时 Store、格式与分组入口，也包含创建人名称和权限宿主约定 | 已有 scoped renderer、数字格式化与 ExcelJS 导出。前轮修复已降低 Store 卸载协调和表格几何读取开销，缺少新优化的同基点数据 | B/C。先扩展现有 export-excel toolbar 与原导出工具，precision 同时核对数值和 numFmt。快路径必须保留 pipeIn/defaultValue、事件、主题、注册 renderer 覆盖，数据与功能基线通过后启用 |
| DynamicTreeTransferPicker | 仍固定 api.cache、直接读取 result.data，仅 mount 时解析初值，searchable 仍为 TODO。输出已有 joinValues/extractValue 分支，完整的输入回显与单选 UI 合同仍不足 | TransferPicker、树和候选列表可组合，缺少分类变更、异步候选与选中项之间的统一完成归属 | B/C。保留三段交互设计，按分类请求、候选请求、选中项补全分别管理归属，再使用现有 value contract 接入 |

### 应新增到近期批次的环境投影能力

`platform/schemaEnvironment.ts` 把配置投影限制在已声明的 schema、API、选项、动作及样式位置，保留 data、defaultParams、请求参数、value 和静态业务 records。设备覆写先于 locale 覆写，原始 schema 保留，可在环境改变后重新派生。`renderers/patch/serviceSchemaEnvironment.ts` 还保存原始 schemaApi 响应，切换环境时仅重建显示 schema，保持初始化数据和响应 key。

对照本仓库 `prismui-core/src/envOverwrite.ts` 的方法级探针确认三项缺口，业务对象中的 mobile 会被展开，窄视口下显式 pc 仍可能走移动配置，同一节点的 locale 分支会阻止 mobile 配置合并。它们涉及功能正确性，优先级高于新增 ID loader。

公共根入口 `packages/prismui-core/src/index.tsx` 已调用 envOverwrite，并传入 env.isMobile() 的结果。ServiceStore.fetchSchema 也调用该函数，但只传 locale。缺口可从现有渲染链触发，具体影响如下。

| 已验证前提 | 性质与严重程度 | 影响范围及处理 |
| --- | --- | --- |
| 移动环境下业务 data 中存在对象型 mobile 字段 | 高。递归会改变字段结构，影响表单默认值、表达式读取和后续提交数据 | 根 schema 与 schemaApi 内容均可能受影响。先以配置位置约束遍历，并补业务数据保真 fixture |
| 窄视口下宿主显式指定 pc | 中。显式环境被模块加载时的视口结果覆盖，配置选择错误 | 使用 env.isMobile 覆盖默认检测的宿主受影响。显式设备优先，并统一 ServiceStore 的设备来源 |
| 同一配置节点同时提供 mobile 和当前 locale 覆写 | 中。两项配置无法组合，移动样式或布局可能丢失 | 同时使用语言和设备变体的页面受影响。约定设备先于语言，覆盖冲突时由语言变体决定 |

该能力吸纳到核心环境处理与 ServiceStore。根渲染的 locale 和 `env.isMobile()` 仍是公共环境来源，`useMobileUI` 只控制控件外观。来源包的 schemaEnvironment 根属性承担环境变化通知，PrismUI 应通过既有根更新链生成内部环境快照，复用统一投影函数。应用词条加载继续放在 `env.schema.i18n.resolver`。

迁移需保留既有自定义 renderer 的配置扩展方式。已知配置位置可直接投影，未知对象默认保留，新增 renderer 的子 schema 位置应有可扩充声明。这里先形成共享遍历/投影入口，所需声明机制在首批实现时与现有 Schema 类型、renderer 注册信息一同验证。

### 其他新增候选的处理

| 候选与来源 | 对照结果 | 处理与验收边界 |
| --- | --- | --- |
| Esc 关闭前检查表单修改，renderers/OuroborosDialog.tsx、renderers/dialogEscConfig.ts | 来源会遍历 scoped FormStore，并在 Esc 时显示宿主中文确认框。接收方已有 closeOnEsc 和 cancel 事件阻止机制 | B。优先通过已有 cancel 事件配置确认流程。先验证嵌套弹窗、未修改/已修改表单及重复 Esc，若缺少公开的修改状态聚合，再补 Form/Modal 协作 API |
| 操作栏按宽度收纳，renderers/patch/Operation.tsx、operationLayout.ts | 已有纯分配算法和 ResizeObserver，仍绑定 hasAuth、mobilePrimary、中文标签及隐藏测量按钮。接收方 Operation 逐项渲染，已有 dropdown-button | B。宽度不足自动收纳有独立价值。复用 dropdown-button 和公开动作渲染，测量副本需验证事件、焦点和无障碍。operationMode 等来源名暂不进入 Stable，命名评审优先核对组件自身的 mode |
| 移动端表格记录与树形明细，renderers/patch/MobileTableBody.tsx、crudMobilePolicy.ts | 来源复用活动行 Store，实现字段明细、树分支及编辑行保留，仍包含权限和宿主默认策略。接收方 CRUD 已支持 list/cards，Table 已有嵌套行及选择 | B/C。先比较 mobile 配置覆写为 list/cards 是否足够。需要保留表格树、列显隐和编辑状态时，再评估共享记录视图。mobileAutoList 的默认开启属于来源产品策略 |
| CRUD 查询排队，renderers/patch/crudSearchQueue.ts、CRUD.tsx | 来源串行执行当前请求并只保留最后一个待执行查询，还特判删除后页码纠正。接收方 CRUDStore 已有 data 请求通道和完成归属 | C。先覆盖快速筛选、翻页、删除空页纠正及卸载。若现有 tracker 已保证正确性，排队收益需以服务端负载和响应延迟衡量。队列会增加最后一次查询的等待时间 |
| 弹窗调度标记，schemaFilter/dialogSchedulingSchemaFilter.ts | 本文件只在未显式声明 lazyRender 的 inline 弹窗上补 lazyRender=true。接收方已经支持该属性 | 复用 lazyRender。ouroborosDialogScheduling 不作为新增公共配置，宿主需要的并行调度由其自身承担 |
| 字符串 pipeIn/pipeOut 与 validate，schemaFilter/pipeInAndOutSchemaFilter.ts、schemaFilter/validateStrFunctionSchemaFilter.ts | 来源在 schema filter 中编译函数字符串。接收方 wrapControl 已通过 callStrFunction 执行 pipeIn/pipeOut，pipeIn 的第二参数为 formStore，来源编译为 props。自定义 schema validate 当前直接调用函数 bind | pipeIn/pipeOut 复用既有入口和参数合同。字符串 validate 有可配置价值，作为 B 类候选在公共字段校验入口评估。需保留 this、data/value/name 顺序、异步结果及错误标签，补正式 FormItem 入口 fixture |

这批候选先进入 fixture 和契约评估，尚未确定的属性不加入稳定属性表。新增实现沿用设备投影、事件及请求归属的共同规则。

### 本次调整的设计约束

1. Table 的 Column 状态和 exportExcelLoading 继续作为既有权威。columnState 与 exportState 是拟提供的派生视图，不能再存一份可独立修改的字段。ColumnToggler 当前就有 tempColumns，取消能力需要这类编辑草稿。
2. 持久化键沿用顶层 `persistKey`，列设置入口沿用 `columnsTogglable`。columnSettings 仅配置新增能力。storage adapter 应覆盖既有读写并兼容旧记录，保留默认浏览器行为，宿主可显式替换；现有 localStorage 与来源 sessionStorage 的差异不能直接改变默认持久期。
3. 导出先扩展现有 `ExportExcelToolbar`，以 `scope` 表示 current/all/selected。旧的未声明 scope 用法保留现有 API/当前页行为，all 需有可完整取数的 API。分组菜单和多级列头分别验收。原先顶层 export 对象的提案暂收回，避免与现有 toolbar 建立两套配置入口。
4. 选择对象身份统一复用顶层 `valueField`，不增加 selectionEditor.primaryField。来源独立 selection-editor 的 primaryField 如需兼容，由该旧 renderer 的边界适配为 valueField。
5. 新属性继续标为 Proposed。已确定的 InputTable addMode/editMode/addFormItems/editFormItems 保留为拟采用的直接属性。对象级能力开关统一为 enabled，顶层能力与历史 ...able 属性按 DSL 命名规则处理。
6. public filter 注册器位于 formula/filter.ts，当前大部分内置 filters 实现在 core/utils/filter.ts。普通无上下文的新增 filter 可以随 formula 暴露，需要 core 的数据映射或路径工具时放在 core 的现有注册处。公式进入 function.ts，验证规则进入 core/utils/validations.ts，并分别检查同步和异步求值入口。

### 证据和验收范围

来源的相关行为测试仍位于 `frontends/web/main-app/tests/unit/src/components/amis`，包括 json-data-editor、modal-form-actions、AmisSchema、form-external-errors、input-table-overlay、table-excel-workbook 和 schema-environment 等主题。这些用例可作为迁移规格，接收方需在自身正式入口重新执行。

本次运行了 11 项方法和纯函数探针，证据位于 `output/adoption-dev-next/probe-results.json`。探针确认 JSON 修正、PICK 缺陷、缺失数组键、静态数组值、环境投影、InputTable 显式空配置和只读弹窗归一化等行为，其中目标环境覆写探针控制了视口输入。注册器与未使用的宿主 import 使用隔离替身。本次结论属于吸纳分析，未实施上述新组件，也未将这些探针计为完整 renderer、编辑器或双宿主回归。

## 结论摘要

建议按能力依赖推进，P0-P3 清单区分基础、交互和需要基准的工作，同一批内无依赖的能力可独立落地。

1. **契约阶段**：先处理核心环境投影的正确性，明确现有动态 schema 属性、`env.schema`、原有 Column 状态模型和属性命名。
2. **低风险阶段**：吸纳 JSON value editor、静态多选展示、通用 filters/formulas、动态 schema loader，以及弹窗表单动作的缺口补强。
3. **交互阶段**：吸纳 InputTable 的 dialog/drawer 编辑、Dialog resize/size switch。
4. **选择器阶段**：将对象编辑和三段式 tree transfer 建立在 Picker/Transfer 的公开 value contract 上。
5. **性能阶段**：将 Table/CRUD/InputTable 的性能、列管理、导出和布局能力下沉到正式 Store/API，再按基准测试结果逐项启用。

CRUD、Table、InputTable 和列设置的吸纳按以下能力分级和实施清单推进，复用接收方的 renderer/store 生命周期。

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
| 设备与语言配置投影 | `platform/schemaEnvironment.ts`、`renderers/patch/serviceSchemaEnvironment.ts` | core envOverwrite + ServiceStore | A | 先修正业务数据保真、显式设备和组合覆写 |
| JSON 文本到结构化值            | `renderers/JsonDataEditor.tsx`                  | framework Form renderer           | A    | 新增 `json-data-editor`                         |
| 多选静态 label                 | `renderers/StaticCheckboxes.tsx`                | StaticHoc/StaticFieldRenderer     | A    | 复用静态选项路径                                |
| 通用 filters/formulas          | `filters/*`、`formulas/*`                       | core/formula                      | A    | 去重后注册                                      |
| 外部表单错误注入               | `renderers/patch/Form.tsx`                      | FormStore/Form renderer           | A/B  | 形成公开错误契约                                |
| 动态 schema                    | `renderers/AmisSchema.tsx`                      | core env + framework renderer     | A    | 保留 `schemaId`/`source`/`schema`，统一加载管线 |
| 弹窗页面路由引用               | `schemaFilter/modalSchemaFilter.ts`             | Dialog/Drawer + env.modal         | B    | 保留 `url`/`schemaId`，路由解析留在 env         |
| Modal Form actions             | `renderers/modalFormActions.ts`                 | Dialog/Drawer                     | B    | 基础能力已有，补动态场景                        |
| InputTable overlay 编辑        | `renderers/patch/InputTable/*`                  | InputTable + Dialog/Drawer        | A    | 拆分迁移                                        |
| Dialog resize/size switch      | `renderers/OuroborosDialog.tsx`                | prismui-ui Modal + Dialog         | B    | 扩展正式 API                                    |
| 选择项对象编辑                 | `renderers/SelectionEditor.tsx`、`renderers/TabsTransferEditor.tsx` | Picker/Transfer | B | 抽象高阶能力 |
| 三段式 tree transfer           | `renderers/DynamicTreeTransferPicker.tsx`      | UI primitive + framework renderer | B/C  | 重新实现后再吸纳                                |
| Table 列管理、导出、性能       | `renderers/patch/Table.tsx` 等                 | TableStore/Table                  | B/C  | Store 化、逐项 benchmark                        |
| CRUD 智能布局和 schema policy  | `renderers/patch/CRUD.tsx` 等                  | CRUD renderer + policy helper     | B/C  | 边界 normalization                              |
| Tree 虚拟列表刷新              | `renderers/patch/TreeSelect.tsx`、`renderers/patch/InputTree.tsx` | prismui-ui Tree | B/C | 先复现，再判断公共生命周期缺口 |
| TooltipWrapper 点击行为        | `frontends/web/patches/amis-ui.patch`           | 已在 `prismui-ui`                 | -    | 无需迁移                                        |
| 组织、人员、工作流、模型元数据 | 多个业务 renderer                               | Ouroboros app                     | X    | 不进入基座                                      |

## 阶段 0：先锁定公共契约

### 0.1 动态 schema 和弹窗内容

独立动态 schema renderer 沿用 Ouroboros 的 `schemaId`、`source`、`schema` 来源名称，这组能力在接收方为 Proposed。Picker 继续通过既有 pickerSchema 配置选择内容，选项数据仍使用其既有 source。Dialog/Drawer 保留 inline body，并拟扩充 schemaId 引用外部 schema、url 引用页面路由。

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
  cache?: false | number | {ttl: number; key?: (schemaId: string, context: SchemaLoadContext) => string};
  i18n?: {
    resolver?: (schema: SchemaCollection, context: SchemaResolveContext) => SchemaCollection | Promise<SchemaCollection>;
  };
}
```

使用 schemaId 时，api 与 loader 必须配置且只能配置其中一个，同时配置应产生配置诊断。api 使用标准 AMIS Payload.data 响应，loader 负责特殊请求协议和响应提取，普通 source API 继续使用现有 env.fetcher。解析依次执行来源选择、数据映射、请求与响应提取、核心设备覆写、locale 覆写、replaceText、应用 i18n resolver、应用 schema resolver、replaceProps、mergeProps、节点 onSchemaResolved。动态 renderer 的过渡期来源优先级为 schemaId > source > schema，Dialog/Drawer 为 schemaId > url > body。url 的路由解析由 env.modal.resolveUrl 承担。具体互斥、取消和回调合同见 DSL 规范。

当前 Dialog/Drawer 已有 `lazySchema`、`body`、`actions` 和 Form footer actions。此次不是再造一套弹窗，而是：

- 将 Dialog/Drawer 的 `schemaId` 接入现有 `lazySchema` 生命周期，复用动态 schema 加载管线；将 `url` 接入 `env.modal.resolveUrl`。
- 对 ID/API 的请求取消、竞态和错误状态使用公共加载管线；具体请求按来源使用 `env.schema.loader` 或 `env.fetcher`。
- 动态 schema 解析后重新执行 actions/title normalization。
- 动态 renderer 的 schemaId/source/schema 和弹窗的 url/schemaId 都是拟采用的直接属性，目前为 Proposed。Picker 的 pickerSchema 保持现有合同。
- `rewriteProps` 归一化为 `replaceProps`；`updateActions` 继续作为 Dialog/Drawer 的直接属性，不改名为嵌套属性。
- 不新增 `dialogUrl`、`drawerUrl`、`schemaUrl`。

### 0.2 多语言和 EventBus

核心体系已经有 `locale`、`translate`、`LocaleContext`、`envOverwrite` 和 `replaceText`。这些能力应继续留在 core，并由动态 schema 加载管线自动调用。Ouroboros 的 schemaId 业务词条目录可以作为 `env.schema.i18n.resolver`，但不能将 `processAmisSchema` 或业务 EventBus 放进 core。

locale 变化通过根 props/LocaleContext 触发 resolver 重新执行，缓存 key 必须包含 locale 和 device。异步词条加载也应由 resolver 返回 Promise 处理；不新增“监听 locale-changed 再 forceUpdate”的平行机制。

如果宿主暂时只能通过 `locale-changed` EventBus 通知语言变化，可以在应用 env 适配层将事件转换为根 props/LocaleContext 更新；EventBus 不进入 renderer、Store 或 core 公共契约。

### 0.3 表格状态模型

TableStore 已持有 Column 模型、持久化键和导出加载状态。新增可观察视图从这些状态派生，拟提供的读取形状如下。

```ts
interface TableStateViews {
  readonly columnState: {
    readonly visibility: Readonly<Record<string, boolean>>;
    readonly order: readonly string[];
    readonly widths: Readonly<Record<string, number>>;
    readonly fixed: Readonly<Record<string, 'left' | 'right' | 'none'>>;
  };
  renderPolicy: {
    lazyRenderAfter?: number;
    loadingMaxDuration?: number;
    cooperative?: boolean;
  };
  readonly exportState: {
    readonly loading: boolean;
    readonly scope?: 'current' | 'all' | 'selected';
  };
  persistKey?: string;
}
```

Store 在原有 Column actions 上补齐列设置的原子 apply/reset 操作。`setColumnVisibility`、`setColumnOrder`、`setColumnWidth`、`setColumnFixed`、`resetColumnState` 是候选 API，应按现有调用面确定最小集合。ColumnToggler、列宽拖拽、固定列和 editor preview 的已提交结果都读取原有 Column；弹窗的临时草稿在确认时一次提交，取消时丢弃。`cancelCooperativeRendering` 属于后续性能批次。

InputTable 继续以 FormStore 为值的权威来源，以公开的表格行操作为协作入口：`insertRow`、`updateRow`、`removeRow`、`moveRow`、`beginEdit`、`commitEdit`、`cancelEdit`。禁止通过 `$path` 拼接子 Store 路径。

CRUD 的查询、选择和分页状态仍归 `CRUDStore`；filter smart layout、export toolbar grouping、选择默认行为属于 renderer 边界的 schema policy，不应复制 CRUDStore。

## 阶段 1：低风险能力

### 1.1 JSON value editor

来源为上述 dev-next 基点的 `renderers/JsonDataEditor.tsx`。

目标：`packages/prismui-framework/src/renderers/Form/JsonDataEditor.tsx`。

契约：

- 编辑器内部值始终是字符串；表单输出值是解析后的 object、array 或 primitive。
- `allowValueTypes` 接受类型名数组，兼容来源的逗号字符串，内部统一为数组，默认 `['object']`，array 和 null 单独识别。
- 空字符串策略必须明确：建议空值输出 `undefined`，清空时由表单默认值决定。
- 非法 JSON 只产生校验错误，不覆盖上一次合法表单值。
- static 模式只读，外部 value 变化必须同步编辑器文本。

必须补齐 `SchemaFull`、`minimal`、类型声明和单元测试。dev-next 已修正原始文本与结构值的比较，迁移时覆盖非法草稿、父级回显、外部 reset、可选空值和 JSON Schema 注册更新/释放。代码智能的宿主订阅、接口和窗口调试变量由应用适配器维护。

### 1.2 StaticCheckboxes

来源：`renderers/StaticCheckboxes.tsx`。

现有 `StaticHoc` 已将 `checkboxes` 路由到 `static-select`，因此先建立 fixture 对照：数组值、逗号字符串、数字值、动态 options、`valueField/labelField`、空值和未匹配值。

如果 `static-select` 已满足需求，不新增 renderer；否则扩展 `StaticFieldRenderer` 的共享选项格式化函数。新实现必须使用 PrismUI classnames/theme，不使用 Ouroboros 的 `cxd-*` 类名。

### 1.3 filters、formulas、rules

建议吸纳：

- filters：`addProps`、`arrayToObject`、`kebabCasePath`、`upperCamelCase`。
- formulas：`MERGE`、`CREATEOBJECT`、`OMIT`、修正后的 `PICK`。
- validations：`notEqualsField`、`notIn`、`notMatchRegexp`，前提是确认现有规则没有同义实现。

公共 filter 注册器为 `packages/prismui-formula/src/filter.ts`，目前大部分内置 filters 的实现和注册位于 `packages/prismui-core/src/utils/filter.ts`。按依赖放置新增 filter，公式进入 `packages/prismui-formula/src/function.ts`，验证规则进入 `packages/prismui-core/src/utils/validations.ts`。页面和 renderer 消费这些入口。filter 名称、筛选指令和验证规则分别去重，检查实际语义与参数后再合并。

迁移前置条件：

- 修正 `PICK` 遍历 keys 索引的 bug。
- 明确 `omit` 只支持一层属性，不能暗示支持路径。
- 明确 `addProps` 对 null、数组、非 plain object 和奇数 key/value 参数的行为。
- 明确 `arrayToObject` 缺少 key 时是否丢弃条目，而不是默认产生 `undefined` 键。
- 为字符串转换、重复 key、空输入、类型错误和多语言 message 补测试。

### 1.4 外部表单错误

来源为 renderers/patch/Form.tsx 的 setExternalErrors、clearExternalErrors。

通用契约建议为：

```ts
formStore.setExternalErrors(
  {
    'user.name': ['名称已被占用']
  },
  'remote'
);
formStore.clearExternalErrors('remote');
```

错误以 source 分组、按字段路径归并和去重。持有者为 FormStore，renderer 调用正式方法，不在挂载时临时替换 Store API。普通字段校验可以刷新内置错误，已注入的外部错误持续到该来源被替换或清除；字段晚注册时按保存路径接纳错误。`clearErrors()`、reset 和 clear 的全量清理合同同步覆盖来源记录。`clearExternalErrors(source)` 仅清该来源，未匹配字段的摘要也按来源处理。当前 setErrors 的替换行为保持兼容。`logicflow-validation` 和旧 external tag 的迁移由应用适配器负责。

## 阶段 2：交互能力

### 2.1 InputTable dialog/drawer 编辑

来源为 renderers/patch/InputTable 下的 inputTableOverlay.ts、inputTableOperation.ts 和 inputTableRendererAdapter.tsx。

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

`addMode`、`editMode`、`addFormItems` 和 `editFormItems` 是本方案确定的直接属性，当前仍为 Proposed，实施时直接传递给 framework InputTable 的行编辑实现。对应的 Dialog/Drawer 原生配置使用 `addDialogProps`、`editDialogProps`、`addDrawerProps`、`editDrawerProps`，沿用这组名称。

Ouroboros 现有的数组形态 `operationButtons`、`addingOperationButtons`、`editingOperationButtons` 可仅在 schema normalization 边界归并为分组对象的 `operationButtons.default`、`operationButtons.adding`、`operationButtons.editing`；这项兼容不影响四个行编辑正式属性。

实施顺序：

1. 迁移 mode、form item、operation button 的纯函数并测试非法枚举、空数组、quickEdit=false 和操作可用性。
2. 通过公开行操作建立 add/edit session，调用现有 Dialog/Drawer renderer。
3. 接入 `addButtonPosition`，统一为 `top-left`、`top-right`、`bottom-left`、`bottom-right`。
4. 再评估方向键跨行导航、row aggregate、lazy render threshold 和 loading max duration。

新增功能不能破坏现有 `childrenAddable`、`copyable`、`needConfirm`、quick edit 和拖拽排序。

### 2.2 Modal Form actions

当前 PrismUI 的 Dialog/Drawer 已经会在表单 body 中设置 `wrapWithPanel: false`、清除默认 `submitText`，并由外层 renderFooter 生成 actions。源码归属为 packages/prismui-framework/src/renderers/Dialog.tsx 和 packages/prismui-framework/src/renderers/Drawer.tsx。

因此不新增一个 `modalFormActions` renderer。需要吸纳的只是 Ouroboros 对以下场景的补强：

- 动态 `schemaId`/`source` 解析后重新提取 Form actions。
- Dialog/Drawer 的 `url` 经 `env.modal.resolveUrl` 解析出的 schema 也必须走同一套 actions normalization。
- 显式 `actions` 和自动 actions 的优先级一致。
- 嵌套 `amis-schema`/`ui-schema` 中的 Form actions 不重复渲染。
- Form 标题、`wrapWithPanel` 和 footer actions 在 schema clone 上同步。
- `updateActions` 继续作为 Dialog/Drawer 的直接配置；不再增加第二个 footer action renderer。

该逻辑应作为 Dialog/Drawer 共用的纯 normalization helper，并使用 contract test 覆盖 inline、ID、API、异步 resolver 和失败重试。

### 2.3 Dialog resize 和 size switch

来源为 renderers/OuroborosDialog.tsx 和 renderers/dialog-resize/dialogResizeConfig.ts。

UI Modal 和 UI Drawer 是两个组件，分别由 Dialog 和 Drawer renderer 使用。UI Modal 补齐下列尺寸能力，UI Drawer 在既有 resizable 基础上对齐范围及事件合同。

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

Dialog renderer 将对应属性传给 UI Modal，Drawer renderer 将对应属性传给 UI Drawer。边界 clamp、全屏互斥、拖拽 session 和键盘可达性由 UI 组件负责，几何计算按需要共用。已有 draggable 表示位置移动，resizable 表示尺寸调整，allowFullscreen 表示 Dialog 全屏能力。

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
  "valueField": "id",
  "selectionEditor": {
    "enabled": true,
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

Ouroboros 的列显示、排序、固定和宽度设置具备通用性。当前 Table 已有 ColumnToggler、Column 和列宽逻辑，迁移在这些实现上增加操作。columnState 如提供，仅作为原状态的派生视图。

新 schema 建议集中为：

```json
{
  "columnsTogglable": true,
  "persistKey": "orders.list",
  "columnSettings": {
    "allowReorder": true,
    "allowColumnResize": true,
    "allowFixed": true
  }
}
```

allowColumnResize 表示列设置入口是否允许调整列宽，UI Modal/Drawer 的尺寸能力使用 resizable，onResize 用于弹窗尺寸回调。来源旧属性只有在确认被使用后才进入兼容归一化。

TableStore 目前直接读写 localStorage，来源增强使用 sessionStorage。storage adapter 应覆盖既有的完整读写链，默认继续原有的浏览器行为，宿主可显式替换存储。兼容既有 persistKey、列键及记录，新增列、删除列和同名列应有恢复规则。新增 settings 入口不引入第二个 persistKey。

### 4.2 Table 导出

当前 PrismUI 已有 export-excel toolbar、API 取数和 ExcelJS 导出入口。先在 ExportExcelToolbar 上增加 Proposed scope，沿用原有 columns、exportColumns、rowSlice、filename、pageField 和 perPageField。

```json
{
  "type": "export-excel",
  "scope": "selected"
}
```

scope 枚举为 current/all/selected，未声明时保留原有 API/当前页行为。all 必须配置可完整取数的 API，selected 读取当前选择结果。来源 exportSelected 可在应用边界归一化为 scope。分组按钮 UI 的结构在正式 toolbar 扩展中确定，第一批先完成数据合同；多级列头/合并单元格是独立的 workbook 验收。创建人 ID 转中文姓名和宿主权限检查由应用提供映射。

数字 precision 同时核对显示 formatter、Excel 数值和 numFmt。导出流程可以复用纯规则，但来源的临时 TableStore 会创建行模型，应在原有数据导出边界判断是否需要完整实体化，并确保失败后释放。导出完成不能修改活动表格的选择、列设置或行数据。

### 4.3 Cooperative rendering 和静态文本快路径

Ouroboros 的 cooperative rendering、lazy row、静态文本 cell 都有潜在性能价值，但必须先有基线：

- 100、1,000、10,000 行；10、30、100 列。
- 普通文本、复杂 cell、quickEdit、popover、operation 列。
- 首次可交互时间、滚动帧率、内存和导出时间。

基准采用本次接收方基点，包含已经修复的 Store 卸载协调和几何读取成本。收益成立后再进入 TableStore.renderPolicy。静态文本快路径要逐项验证 scoped render、pipeIn/defaultValue、注册 renderer 覆盖、条件 className、主题和原生选区，再检查 quickEdit、popover、事件、HTML 模板等回退条件，并支持显式关闭。

### 4.4 CRUD schema policy 和智能布局

Ouroboros `crudSchemaPolicy`、filter smart layout、form smart layout 的可复用部分是“在 renderer 边界根据 schema 和环境生成默认布局”，不是 CRUD 的业务逻辑。

建议：

- 继续使用纯函数 normalization，输入 schema clone，输出新 schema。
- smart layout 使用 `smartLayout` 对象，包含 `enabled`、`labelStyle`、`columnCount`、`smallItemLimit`。
- export toolbar grouping 复用现有 export-excel 入口，取数范围用 scope 表示。
- system config 通过 env/config 注入，不能从 `data.SystemConfig`、全局 store 和 window 对象多处猜测。

### 4.5 InputTable Store 升级

InputTable 的复杂编辑 session 不应继续依赖组件实例字段和隐藏 Store 路径。建议新增可测试的 session API：

```ts
interface InputTableSession {
  readonly id: string;
  status: 'idle' | 'adding' | 'editing';
  rowId?: string;
  draft: Record<string, unknown>;
}

interface InputTableStoreActions {
  beginAdd(seed?: unknown): InputTableSession;
  beginEdit(rowId: string): InputTableSession;
  commitEdit(session: InputTableSession): void;
  cancelEdit(session: InputTableSession): void;
}
```

Dialog/drawer 持有编辑草稿，commitEdit 经原有表单 onChange/onBulkChange 管线完成校验、写入和事件通知。session 以稳定行身份定位，rowPath 只用于导航。排序、删除、外部 value 重置和关闭重开都应校验 session 的归属，目标行已移除时使旧提交失效。候选 API 在 framework InputTable 的现有行 Store 上实现，并保留 FormStore 的值来源合同。

## TreeSelect/InputTree 虚拟列表

来源为 renderers/patch/TreeSelect.tsx 和 renderers/patch/InputTree.tsx。

当前 `prismui-ui Tree` 已在 value/options 变化时更新 `renderItem`，并支持 `virtualThreshold`。因此先增加回归测试：

- 虚拟列表启用后选中/取消选中是否立即更新 checkbox 和 label。
- options 异步替换后旧列表是否残留。
- TreeSelect 的 joinValues/extractValue 是否与非虚拟模式一致。
- InputTree 的 drag/drop 和 autoFillHeight 是否改变列表刷新。

若仍能复现，应根据依赖变化修正公共 Tree/VirtualList 的更新逻辑。renderVersion 只在证明现有依赖无法表达变化后评估，key 变化引起的重挂载需验证滚动位置和焦点。高度和拖拽的透传缺口分别处理。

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

- [ ] 核心环境投影约束配置边界，修正显式设备和语言组合，并统一根渲染与 ServiceStore 的入口。
- [ ] 为 `schemaId`/`source`/`schema` 建立统一动态 schema 加载管线（含可注入 loader）和 `env.schema` 类型。
- [ ] 实现 Dialog/Drawer 的 `url`/`schemaId` 接入、`env.modal.resolveUrl` 和必要的 Deprecated 别名归一化。
- [ ] 统一 locale/device/replaceText 的动态 schema pipeline。
- [ ] 为 Dialog/Drawer 增加外部 URL/schemaId 生命周期和错误状态。
- [ ] 明确现有 Column、exportExcelLoading 和编辑草稿的权威边界，派生视图按实际消费需求设计。
- [ ] 建立属性命名 lint 或 schema 诊断规则。

环境投影验收需经过公共根 render 与 Service/schemaApi，覆盖业务同名字段、自定义 renderer 子 schema、语言/设备切换及原始响应保留。加载管线验收需覆盖同步 lazySchema、异步取消/重试、关闭重开、无返回值完成回调及只读输入。JSON 编辑器、纯函数和外部错误可独立于加载管线与表格状态设计实施。

### P1：第一批落地

- [ ] `json-data-editor`。
- [ ] StaticCheckboxes 的 fixture 对照和共享静态选项格式化。
- [ ] filters/formulas/rules 去重、修正 PICK、补测试。
- [ ] FormStore 按来源注入/清理外部错误、内置校验重放和晚注册字段分发。
- [ ] Modal Form actions 的动态 schema normalization。
- [ ] InputTable overlay 纯函数和 contract tests。

### P2：交互和 Store

- [ ] InputTable add/edit dialog/drawer session。
- [ ] Modal resizable 正式 API；Dialog sizeSwitchable 正式 API。
- [ ] selectionEditor 高阶能力。
- [ ] 现有 Column 上的原子 apply/reset、export-excel.scope 和兼容旧记录的持久化 adapter。
- [ ] Tree 公开入口的虚拟刷新复现，按证实的缺口修复，并分别验证高度与拖拽。
- [ ] 验证既有 cancel 事件能否满足修改确认，评估 Operation 自动收纳的公共 API。

列设置验收覆盖草稿取消、一次提交、重开恢复、schema 增删列及已有持久化记录。行编辑和选择对象编辑覆盖外部重置、目标删除、排序及候选异步刷新。导出范围分别核对数据、精度、表头和失败后资源释放。

### P3：按数据验证后推进

- [ ] tree-transfer-picker / CascadingTransfer。
- [ ] cooperative Table rendering、静态 cell 快路径。
- [ ] CRUD/form smart layout 默认策略。
- [ ] 对照既有 list/cards 评估移动记录视图，并以快速查询基准判断是否需要额外排队。
- [ ] row aggregate、方向键导航和复杂 auto-inline session。

## 首版默认值与剩余设计工作

1. schema cache 首版采用内存 TTL，可关闭，默认关闭。缓存原始成功结果，派生与回调按使用实例执行。身份作用域与加载器配置版本进入分区，键覆盖来源、实际映射参数、locale 和 device；无法稳定形成身份或参数键时关闭共享缓存。共享进行中请求还需独立的消费者归属及取消管理。
2. selectionEditor 沿用所属 Picker/Transfer 的 multiple、valueField、joinValues、extractValue 和 delimiter 合同。值数组/字符串模式所需完整编辑对象通过现有候选与补全通道获得，缺失对象需有明确加载或不可编辑状态。
3. Table 持久化首版保留已有 localStorage 默认行为和记录，注入 adapter 的精确接口待覆盖所有现有读写点后确定。存储生命周期由宿主显式配置。
4. 自定义 renderer 子 schema 位置声明、集合根 schema 的属性覆盖、移动记录视图和 Operation 收纳的具体 API 仍需 fixture 与命名评审。这些接口稳定前继续为 Proposed。
