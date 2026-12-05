# Ouroboros 组件与特性吸纳方案

本文供 PrismUI 维护者评估 Ouroboros 前端基座的通用能力、选择合并范围及安排实现。文档归入内部设计目录，用户手册和站点搜索只消费公开 docs 目录。

当前状态为 Proposed，候选范围待选择。新属性、组件形态和 Store API 需在完成设计、实现及兼容验收后稳定。属性命名参考 [UI Schema DSL 规范](../../../docs/zh-CN/extend/ui-schema-dsl-spec.md)，本次复审重新判定的接口需在对应实现定稿时同步规范。来源路径按仓库内相对路径记录。

用户已授权先实现没有争议的能力，并明确要求迁入 Ouroboros 的完整列编辑交互。当前实施范围包括列设置、JSON 结构值编辑、InputTable Dialog/Drawer 行编辑、外部错误来源管理、Modal 异步完成归属、语言设备投影修正和语义明确的负向规则。其余候选继续按各项证据与未决契约评估。

## 复审基线与判定方式

复核日期为 2026-12-05，固定基线如下。后续更新先核对相关代码在这些提交之后的变化。

| 对象 | 分支或用途 | 提交 |
| --- | --- | --- |
| Ouroboros | 来源 dev-next | `02dc6158421fc73edbc62b74e916931819a46516` |
| PrismUI | 本次对照的主干 master | `8e1c39295756aa50bf209aab96be177143e0f8db` |
| PrismUI | 已包含迁移修复的接收分支 codex/prismui-migration-fixes | `fd130fd51c47e8686f5401134d7958365cfc46b3` |

本文中的 dev-next 指 Ouroboros 来源分支。来源扩展集中在 `frontends/web/ouroboros-amis-runtime/src`，下文来源路径默认相对该目录。接收方源码路径相对 PrismUI 仓库根目录。

来源使用 AMIS 6.13、React 18、MobX 4 和 MST 3，接收方使用 React 18/19、MobX 6 和 MST 7。来源的 Store 全局替换、`.ComposedComponent` 和私有路径访问需按接收方公开合同重新接入。共享包通过 `#ouroboros-host/*` 访问的路由、词条及平台服务归入应用 env 适配器。

### 判定维度

原 A/B/C 分级混合了通用性、风险和优先级，现改为分别登记。

| 维度 | 判定内容 |
| --- | --- |
| 通用价值 | 说明跨应用用途及业务边界 |
| 缺口证据 | 主干已有、接收分支已修复、已证实缺口、待验证差异 |
| 实施风险 | 公共兼容面、值和状态所有权、异步及数据写回风险 |
| 交付状态 | 复用现有、已实现待合并、待设计、待实现、待验证 |

每项先确认前提，再评估性质、影响范围、功能正确性和架构影响。通用性高的候选仍可能需要复杂实现。功能选择以完整用户能力为单位，取消、竞态、失败处理和资源释放随所属功能验收。

## 事实修正与架构决定

| 旧判断 | 复核事实 | 处理 |
| --- | --- | --- |
| MERGE、OMIT、修正后的 PICK 都需新增 | 三者在主干已有实现和测试，来源 PICK 反而存在 keys 下标错误 | 沿用主干公式，核对来源 schema 的兼容差异 |
| PICK、OMIT 同时列作新增 Filter | 来源注册的是小写 omit Filter，其数组行为与 OMIT 公式不同 | 分别记录公式、Filter 和验证规则 |
| 静态多选需要立即增强或新增 renderer | 正式静态入口已通过数组、逗号字符串、0、自定义字段和空值验证 | 复用 StaticHoc 到 words 的路径，异步选项和未匹配值继续对照 |
| 列设置需要先新增 apply/reset API | ColumnToggler 已有 tempColumns、确认、取消和拖拽排序，Table 已调用 updateColumns 和持久化 | 聚焦固定、宽度设置及其持久化差量 |
| precision 是新的数字显示能力 | Number renderer 已有 precision | 分别核对单元格显示、静态渲染和 Excel numFmt |
| 自定义动作注册与类型扩展需要新增 | 主干已有 registerAction 和 AMISActionRegistry | 作为既有扩展机制使用 |
| lazySchema 的 Promise 支持需从零实现 | ModalStore.setSchema 已接纳 thenable，但旧结果可覆盖新 schema | 补操作归属、关闭重开失效、错误与取消合同 |
| 选择关系附加字段可完全套用候选项编辑 | OptionsControl 更新候选项，SelectionEditor 还输出当前选择关系的附加值 | 共享编辑基础，明确不同提交目标 |
| 新动态 renderer 需要独立加载生命周期 | Service/schemaApi 已有请求、状态、事件、刷新和 request tracker | 先确定与 ServiceStore 的复用方式，再决定 renderer 形态 |
| 基础修复仍列为待开发特性 | 多项在接收分支已经完成并验证 | 记录提交和合并状态，避免重复实施 |

同一能力只保留一个主项。内部 Store、共享 helper、env 配置和 editor 面板作为该能力的依赖记录。selectionEditor 配置对象、CascadingTransfer、新 tree-transfer-picker、通用 InputTable Session Store、Table 状态镜像对象、专用 schema cache 和独立 i18n resolver 均保留为已收回提案。

## 候选能力与合并范围

以下表格记录待选择的功能方向。属性示例均为 Proposed，最终公共 API 随实现评审确定。

### 组件与交互增强

| 能力 | 接收方现状与实际差量 | 通用价值 | 实施风险 | 当前处理 |
| --- | --- | --- | --- | --- |
| JSON 结构值编辑 | 已增加 json-data-editor，复用 Editor，区分合法结构值与非法草稿 | 高 | 中，影响字段有效性和 reset | 已实现并验证，待合并 |
| 静态多选 | 已覆盖本轮五类输入 | 基础能力已有 | 待验证差异 | 复用现有，继续核对异步选项和未匹配值 |
| InputTable Dialog/Drawer 行编辑 | 已接入标准 Form、Dialog/Drawer 与原有保存链，草稿确认后写回 | 高 | 高，涉及排序、删除、重置和异步保存 | 已实现，行为、浏览器、类型及构建已验证 |
| 按来源管理外部错误 | FormStore 与 Form renderer 已增加来源替换、独立清理、晚注册和摘要 | 高 | 高，影响 valid 和提交 | 已实现并验证，待合并 |
| 弹窗 URL/schemaId 内容 | 已有 lazySchema 和部分 thenable 接纳 | 高 | 高，涉及异步结果和动作归属 | 与动态加载复用设计一起推进 |
| 动态 Form actions/title | 已有 inline Form 面板及 footer 处理 | 高 | 中，影响提交目标和数据域 | 并入动态弹窗内容合同 |
| Dialog resize | Modal 已有 draggable，Drawer 已有 resizable | 高 | 中，涉及几何和受控状态 | 独立候选，扩展 Modal/Dialog 正式 API |
| Dialog 预设尺寸切换 | 已有 size 和全屏 | 高 | 中，涉及全屏互斥及恢复 | 可与 resize 分别选择 |
| 选择关系附加数据编辑 | 候选项编辑已有，关系数据提交语义待明确 | 高 | 高，可能写错对象或丢失字段 | 先确定操作目标和完整输出 |
| 三段式关联选择 | Transfer associated 已有分类、候选和结果区 | 高 | 差异待验证 | 比较动态分类、补全、字段映射、搜索和标签布局 |
| 列固定/宽度设置及持久化 | 已迁入同行勾选、拖拽、左右固定、列宽及恢复默认，沿用 Column 和 persistKey | 高 | 中，涉及旧记录及稳定列身份 | 已实现并验证，待合并 |
| 导出范围 | 已有 export-excel/API 导出，缺少明确的 current/all/selected | 高 | 高，可能漏行或导错范围 | 锁定取数与完整性合同后实施 |
| 分组导出菜单 | 已有 toolbar 和 dropdown-button | 中 | 中 | 单独评估入口与动作复用 |
| 多级表头、合并单元格导出 | 已有基础 workbook 和部分合并处理 | 高 | 差量待验证 | 建立数据和 workbook 对照 |
| 数值导出格式 | 已有 precision 和部分整数 numFmt | 高 | 中，涉及显示与原始精度 | 分别验收显示、Excel 格式及高精度字符串 |
| Tree 虚拟刷新 | value/options 变化已更新 renderItem | 基础能力已有 | 缺口未证实 | 按公开入口复现后决定 |
| InputTree 填高与拖拽 | UI Tree 已有 onMove，InputTree 已有 heightAuto | 中 | 差异待验证 | 分别验证布局、属性及事件透传 |
| Operation 自动收纳 | 已有按钮和 dropdown-button，缺少按宽度收纳 | 高 | 中，测量副本可能重复挂载动作 | 保留候选，先定测量与焦点方案 |
| 智能布局、移动记录视图 | 已有 Form 布局、CRUD list/cards 和嵌套行 | 中 | 产品差异待验证 | 以真实页面证明差量后设计 |
| 查询排队、协作渲染、cell 快路径 | 接收分支已修复请求归属、卸载和几何读取成本 | 收益待验证 | 高，可能改变时序和渲染合同 | 在当前基点重新 benchmark |

### Core 与环境能力

| 能力组 | 现有基础 | 实际工作与依赖 | 当前处理 |
| --- | --- | --- | --- |
| 设备与语言投影修正 | locale、mobile/pc、envOverwrite、replaceText | 配置位置遍历、业务数据保真、显式设备优先、组合覆写、根和 Service 统一入口 | 已实现并验证，待合并 |
| schemaId 加载 | 标准 API、Service/schemaApi | 默认 ID API、特殊协议 loader、ServiceStore 复用 | 保留需求，先定复用边界 |
| URL 弹窗解析 | Dialog/Drawer、lazySchema | env 路由解析、操作归属和关闭重开 | 依赖动态内容生命周期 |
| schema 派生与覆盖 | adaptor、数据映射、环境投影 | 保留原始结果、replace/merge 顺序、避免重复转换 | 随动态内容设计 |
| 加载完成通知 | Service 已有加载事件 | 核对既有事件和 JS/SDK 回调是否覆盖需求 | onSchemaResolved 是否新增仍待确定 |
| 通用缓存 | Api.cache | 身份、headers、adaptor 和消费者取消隔离 | 专用 schema cache 提案收回 |
| 属性命名与诊断 | 现有 Stable 属性和扩展入口 | 类型、默认值、空值、表达式、版本和适用范围登记 | 全部新功能的共同要求 |

内置 device、locale 和 replaceText 处理归 core，应用词条与业务 schema 转换由 env 注入。根 schema、Service/schemaApi 和动态内容要明确处理边界，每个原始资源只派生一次。业务 EventBus 在应用适配器中驱动根环境更新。

## 已有能力与已完成修复

### 主干已有能力

| 能力 | 源码依据 | 本次处理 |
| --- | --- | --- |
| PICK、OMIT、MERGE、FROMTUPLE、INDEXBY | [evalutor.ts](../../../packages/prismui-formula/src/evalutor.ts) | 复用既有公式 |
| 静态多选 | [StaticHoc.tsx](../../../packages/prismui-framework/src/renderers/Form/StaticHoc.tsx)、Words | 复用正式静态入口 |
| 列设置草稿、确认、取消和排序 | [ColumnToggler.tsx](../../../packages/prismui-framework/src/renderers/Table/ColumnToggler.tsx)、Table.handleColumnToggle | 聚焦设置差量 |
| Number.precision | [Number.tsx](../../../packages/prismui-framework/src/renderers/Number.tsx) | 核对渲染和导出一致性 |
| 字符串 validations、pipeIn/pipeOut | validations.str2rules、wrapControl.callStrFunction | 保持参数合同 |
| 自定义 Action 注册及类型扩展 | actions.registerAction、schema.AMISActionRegistry | 复用声明合并机制 |
| Service/schemaApi 和 ModalStore thenable 接纳 | Service、store/service、store/modal | 补缺口及异步归属 |

### 接收分支已实现、待主干合并

此表只描述基线提交之间的差量，合并状态应在实际合并后更新。

| 修复组 | 接收分支状态与提交依据 | 与候选功能的关系 |
| --- | --- | --- |
| session、Scoped 与 Store 所有权清理 | 已实现，`1d5376614` | 新异步能力复用其生命周期 |
| quickEdit 本地草稿保存条件 | 已实现，`d4897e15b` | 保留 InputTable/Table 原有保存语义 |
| fetcher 原始 errors 与错误归一化 | 已实现，`0534cb8b0` | 来源错误管理在此基础上增加 |
| 编辑器原生占位 DOM 标记 | 已实现，`f780d2def` | 自定义插件可选中 |
| CRUD.matchFunc 参数和传递 | 已实现，`cc5c222ed`、`fd130fd51` | 既有字符串/函数合同一致 |
| 子编辑器运行时上下文、Monarch 字符范围 | 已实现，`9ba1dcb4b` | 独立编辑器兼容修复 |
| Page 与 portal 主题、公开 renderer 继承 | 已实现，修复见 Page、Modal/Drawer/PopUp 及 renderer 基类相关提交 | 沿用公开扩展与主题合同 |
| 发布运行/类型入口及消费验证 | 已实现，`7831d9f24`、`eec0df444`、`7aa2a3f36` | 独立发布合同修复 |
| 请求、字段校验和表单提交完成归属 | 已实现，包含 `5ff06ba4a`、`10895dc3b`、`fc000ce49` 等后续修复 | 新 loader、编辑事务复用并补专属验收 |

## 证据和验证边界

来源行为测试集中在 `frontends/web/main-app/tests/unit/src/components/amis`，可作为迁移规格。接收方验收需通过自身正式 renderer、Store、editor 和 SDK 入口。

本轮新增 23 项方法及纯函数探针，另有 6 项正式入口行为验证。结果包括以下事实。

- PICK、OMIT、MERGE 和 FROMTUPLE 的同步、异步公式结果一致。
- 来源 MERGE 的字符串/数组行为与目标不同，CREATEOBJECT 的 tuple 用法可由 FROMTUPLE 表达，arrayToObject 的主要用途可由 INDEXBY/MAPVALUES 组合表达。
- 来源 REDUCE 使用原生回调，不能直接消费公式 lambda。路径 Filter、负向规则和 Cron 的问题见各自章节。
- 正式静态多选入口通过数组、逗号字符串、0、自定义 label/value 字段和 null 五类用例。异步选项和未匹配值的完整等价性仍待验证。
- ModalStore 已接受 Promise，迟到的旧 Promise 可以覆盖新 schema。该探针通过表示缺陷得到复现。
- 前轮探针另已复现 JSON 类型限制和 reset 缺口、环境覆写问题，以及 API 缓存比较忽略 headers。

本地验证文件按仓库根相对路径记录在 `output/adoption-dev-next/reassessment-results.json`、`reassessment-public-entry.log`、`reassessment-summary.json`。这些文件属于被忽略的运行产物，干净 checkout 需重新生成，本文的代码与测试描述承担可复核依据。

修复分支基线已通过 305 个测试集、2125 项测试、649 个快照，以及类型检查、React 18/19 的 11 个实际 tarball 消费验证和 SDK 检查。以上结果只覆盖已有实现。新增候选仍需各自实现及验收。平台已反馈 session 相关 40 项、移动 CRUD 75 项，以及占位画布选择和模板保存重开通过，RPC 最终宿主复测在本次记录中仍待反馈。

## 阶段 0：先锁定公共契约

### 0.1 动态 schema 和弹窗内容

Service/schemaApi 已有请求、加载状态、刷新、加载事件和请求 tracker。动态内容先确定与 Service/ServiceStore 的复用方式，再决定扩展 Service、增加 normalization 别名或新增独立 renderer。新增 renderer 的独立价值需要通过具体场景说明。

schemaId、source、schema 和 Dialog/Drawer 的 url 均保留为来源兼容及公共设计候选。示例表达目标能力，renderer 名称与公共属性在实现前仍需评审。

```json
{
  "type": "dialog",
  "title": "编辑订单",
  "schemaId": "order.edit",
  "data": {"mode": "edit"}
}
```

现有 API 加载场景先核对 Service 的组合方式。

```json
{
  "type": "drawer",
  "body": {
    "type": "service",
    "schemaApi": {
      "method": "get",
      "url": "/ui-schemas/order/edit"
    }
  }
}
```

URL 内容的拟议配置如下。

```json
{
  "type": "dialog",
  "url": "/system-setting/example/detail",
  "data": {"mode": "edit"},
  "updateActions": true
}
```

ID 默认请求入口通过 env 配置，例如 `env.schema.api = {url: '/api/ui-schema', data: {path: '${schemaId}'}}`。特殊协议由 loader 接管，URL 路由由 env.modal.resolveUrl 解析。应用生成路由数据，并返回 schema 或已注册嵌入 renderer。

拟议环境扩展如下。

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

实施前明确以下合同。

1. ID 请求在 api/loader 间选择，普通 schemaApi/source API 沿用标准 fetcher、adaptor 和 Payload 成功判定。
2. 保留原始成功结果，明确 autoRemapping、replaceProps、mergeProps、环境投影和应用转换顺序。数组或字符串根的非空属性覆盖需产生可定位诊断。
3. Schema 依赖使用有效来源和实际请求输入。普通字段编辑保留当前草稿，记录生命周期通过既有 key/挂载边界表达。
4. 首次加载和来源身份切换清理旧内容与派生动作，同身份刷新失败才可保留 stale 内容。
5. ModalStore.setSchema 已有 thenable 接纳，需补关闭重开、来源变化和旧 Promise 失效，以及拒绝结果、取消和卸载处理。
6. 加载完成通知先比较 Service 既有事件。onSchemaResolved 如保留，只承担提交后的通知，返回值忽略。
7. 来源 schema 的多来源优先级由旧适配器承担。新配置互斥规则在接口定稿时同步 DSL，尚未发布的提案无需新增过渡兼容。
8. 动态 Form actions/title 归一化随内容原子提交，显式空值和动作所属 Form 的数据域得到保留。

请求取消、完成归属、失败和资源释放为所选动态内容功能的验收要求。

### 0.2 多语言和 EventBus

核心体系已经有 locale、translate、LocaleContext、envOverwrite 和 replaceText。内置配置投影留在 core，应用词条和业务转换统一由 env.schema.resolver 处理。应用可在该 resolver 内组合多个步骤，各步骤共享一个操作上下文。

locale/device 改变时重新派生。实际请求依赖改变时重新加载，其余情况可重用原始成功结果。自定义 loader 的额外记录依赖通过来源表达式或既有 key 明确边界，普通字段编辑沿用当前数据域及表单草稿。异步 resolver 返回 Promise，并复核完成归属。

如果宿主暂时只能通过 `locale-changed` EventBus 通知语言变化，可以在应用 env 适配层将事件转换为根 props/LocaleContext 更新；EventBus 不进入 renderer、Store 或 core 公共契约。

### 0.3 表格状态模型

TableStore 已持有 Column、persistKey 和 exportExcelLoading。ColumnToggler 已有 tempColumns、确认、取消及拖拽排序，Table.handleColumnToggle 已调用 updateColumns 和持久化。首批在这些入口上补固定、宽度设置和对应记录恢复，是否增加 Store action 由具体实现的不变量决定。

InputTable 以 FormStore 为值的权威来源，复用 framework renderer 的行操作与 onChange/onBulkChange。稳定行身份、草稿和操作令牌属于现有编辑实现。columnState、renderPolicy、exportState 和通用 Session Store 提案继续收回。

CRUD 查询、选择和分页状态归 CRUDStore。智能布局、分组菜单及移动策略先对照既有布局、list/cards 和 toolbar，在证实差量后确定公共 API。

## 阶段 1：结构值、验证与兼容工具

### 1.1 JSON value editor

来源为上述 dev-next 基点的 `renderers/JsonDataEditor.tsx`。

已实现 json-data-editor renderer，继承未装饰的 EditorControl，共享 Monaco 挂载和展示。SchemaFull、SchemaMinimal、minimal 注册和独立编辑器插件均已接入。FormStore.resetVersion 表示显式重置/清空，保证相同结构值的重置也会清掉非法草稿。清空使用 FormItemStore 的 undefined 重置值合同，表单 clear/reset 在同步验证前更新临时值，避免提交旧值。

契约：

- 编辑器内部值始终是字符串；表单输出值是解析后的 object、array 或 primitive。
- `allowValueTypes` 接受类型名数组，兼容来源的逗号字符串，内部统一为数组，默认 `['object']`，array 和 null 单独识别。
- 空白文本清空字段，输出 undefined。required 由 FormItem 处理，初始化默认值按既有表单规则执行。
- JSON 语法及 allowValueTypes 都通过后才输出。非法草稿保留上次合法值，同时使 FormItem 无效，提交必须失败。
- 普通外部 value 同步保留未被替换的本地草稿，显式 reset/clear 及记录身份变化重新建立草稿。即使 reset 值与上次已发送值深相等，也要清掉非法草稿。
- static 模式复用只读展示，Monaco 的提示和诊断按 model 注册及释放。提示状态与表单提交校验分别验证。

`SchemaFull`、`minimal`、类型声明和单元测试已接入。非法草稿、父级回显、外部 reset、可选空值和 JSON Schema 注册更新/释放已覆盖，并完成真实 Monaco 浏览器验证。代码智能的宿主订阅、接口和窗口调试变量由应用适配器维护。

### 1.2 静态多选复用

来源 `renderers/StaticCheckboxes.tsx` 只调用 value.split，数组会抛错，0 被当作空值，还依赖固定 cxd-* 类。接收方 StaticHoc 把 checkboxes 经 static-select 渲染区域交给 words，实际 renderer 类型为 words。

本轮正式入口已验证数组、逗号字符串、数字 0、自定义 valueField/labelField 和 null。当前结论为复用已有能力。异步 options、未匹配值和来源所需的展示外观继续用 fixture 对照，只有具体差异成立时才扩展共享静态路径。

### 1.3 Filter 兼容候选

公共 Filter 注册器位于 prismui-formula/src/filter.ts，该入口建议新表达式优先使用公式。来源 schema 的兼容收益需结合实际调用量判定，通用变换可先比较已有公式和组合能力。

| Filter | 实际语义 | 问题与已有替代 | 处理 |
| --- | --- | --- | --- |
| addProps | 给对象或对象数组追加属性，来源另注册 addAttribute | null 数组项变成新对象，奇数 key/value 参数被忽略，可比较 MERGE/ARRAYMAP | 保留为兼容候选，先定输入及空值合同 |
| arrayToObject | 按 key 字段索引数组，可选提取 value 字段 | INDEXBY 覆盖基本索引，MAPVALUES 可提取值，来源缺失键生成 undefined 属性且 null 项抛错 | 根据实际迁移收益决定是否提供旧语法适配 |
| kebabCasePath | 点分名称转斜线路径，可加前导斜线 | 缩写边界不完整，例如 XMLHttpRequest.APIKey 转成 /xmlhttp-request/apikey | 先确定通用路径规则和调用需求 |
| upperCamelCase | 斜线路径转点分 PascalCase 名称 | /foo-bar/baz_qux 输出 FooBar.BazQux，名称未完整表达路径语义 | 重新命名或在旧来源适配器保留别名 |
| omit | 一级属性剔除，对数组逐项执行 | 现有 OMIT 公式对数组的行为不同 | 按数组映射合同独立评估 |

PICK、OMIT 属于大写公式名称，来源 Filter 中只有小写 omit。Filter、公式和验证规则的注册空间分别核对。

### 1.4 公式复用与候选

| 公式 | 主干与来源对照 | 处理 |
| --- | --- | --- |
| PICK | 主干已有实现及测试，来源按 keys 数组下标读取对象，得到错误结果 | 沿用主干，迁移 schema 使用正式属性选择合同 |
| OMIT | 主干已有一级属性剔除，来源对 null、数组和非对象输入的行为不同 | 保持主干合同，按真实消费核对差异 |
| MERGE | 主干浅合并 plain object，来源 Object.assign 还会处理字符串和数组 | 沿用主干，避免来源注册覆盖已有同名公式 |
| CREATEOBJECT | tuple 形式可由 FROMTUPLE 表达，交替键值形式是额外语法，奇数参数会保留 undefined 属性 | 降为语法兼容候选，先衡量调用量 |
| REDUCE | 来源存在但旧清单漏列，原生 reduce 不能直接接收公式 lambda 节点 | 通用价值成立，需按公式求值器重新设计 |

新增公式走 prismui-formula 的函数注册入口。涉及 lambda 时同时验证同步与异步求值、空数组、有无初始值和上下文，不能直接迁移原生 JavaScript 回调实现。

### 1.5 验证规则与字符串自定义校验

| 规则或能力 | 对照结论 | 实施前要求 |
| --- | --- | --- |
| notEquals | 来源有注册，旧清单漏列，主干缺少同名规则 | 修正 0/false 被跳过的问题，与 equals 的比较及空值规则对齐 |
| notEqualsField | 通用字段比较需求成立 | 修正假值处理，字段定位和比较语义与 equalsField 一致 |
| notIn | 通用集合排除需求成立 | 修正 0 被跳过的问题，确定列表解析及类型比较 |
| notMatchRegexp | 通用否定正则需求成立 | 处理 g/y lastIndex、字符串正则格式、空值和非法模式，来源重复验证结果会改变 |
| isCron | 来源有多方言验证器，旧清单漏列 | 需专门语义审查，来源会接受 invalid * * * *，不能直接吸收 |
| 字符串 schema.validate | 自定义函数体配置存在缺口 | 在公共字段入口保留 this、data/value/name、异步返回和错误标签 |
| 字符串 validations | str2rules 已解析既有规则字符串 | 复用现有 |
| 字符串 pipeIn/pipeOut | wrapControl 已通过 callStrFunction 执行 | 保持 pipeIn(value, store, data)、pipeOut(value, oldValue, data)，来源参数差异由适配器处理 |

notEquals、notEqualsField、notIn、notMatchRegexp 已进入 core/utils/validations.ts，并接入字段类型、三种内置语言和编辑器规则配置。可选空值跳过，0/false 正常比较。相等判断沿用主干 equals，列表保留类型和既有位置参数约定，正则验证复制状态并拒绝非法模式。规则探针覆盖边界，正式 Form 入口验证提交阻止。Cron 与字符串 schema.validate 继续按各自契约评估。字段请求完成归属沿用接收分支既有实现。

### 1.6 外部表单错误来源管理

来源为 renderers/patch/Form.tsx 的 setExternalErrors、clearExternalErrors。接收分支已有结构化、只读及未匹配字段摘要的处理，新增差量为来源独立管理。

拟议公共调用如下。

```ts
formStore.setExternalErrors(
  {
    'user.name': ['名称已被占用']
  },
  'remote'
);
formStore.clearExternalErrors('remote');
```

setExternalErrors 替换指定来源的完整集合，空集合清除此来源。clearExternalErrors 仅清指定来源，其他外部来源和内置错误保留。保留当前 setErrors 的替换合同，内部校验刷新与外部来源合成错误，errors、errorData、valid 和未匹配摘要读取同一结果。

来源记录与当前数据生命周期关联。reset/clear、记录切换使旧错误失效，字段修改清除其绑定错误，其他字段保留。异步注入方复核请求与输入版本，此两参数 setter 本身无法推断任意外部请求是否过期。

动态字段卸载后错误保留为当前版本摘要，晚注册时按既有路径接纳。数组重排、同名字段、rule 和 tag、只读错误输入及组合校验分别验收。Ouroboros 专用 tag 由应用适配器处理。

## 阶段 2：交互能力

### 2.1 InputTable dialog/drawer 编辑

来源为 renderers/patch/InputTable 下的 inputTableOverlay.ts、inputTableOperation.ts 和 inputTableRendererAdapter.tsx。

已实现的公共 schema 形状如下。

```json
{
  "type": "input-table",
  "addMode": "dialog",
  "editMode": "drawer",
  "addControls": [],
  "editControls": [],
  "addDialog": {"size": "md"},
  "editDrawer": {"position": "right"}
}
```

addMode/editMode 已接入现有 InputTable，表单字段复用 addControls/editControls，Dialog 配置复用 addDialog/editDialog，Drawer 配置采用 addDrawer/editDrawer。显式 overlay 模式始终确认，needConfirm 继续控制行内编辑。来源 addFormItems/editFormItems 和 *DialogProps/*DrawerProps 在旧组件适配器中转换。新 InputTable 未声明字段时从列派生，显式空数组使用空表单。已有 OptionsControl 对空 controls 回退默认字段的行为作为历史差异保留，扩充时覆盖并说明该差异。

弹窗配置描述外观和用户 actions。编辑拥有者保留提交、取消、行身份和异步完成归属，通过既有事件与回调组合接入。显式 actions: [] 清空默认按钮，但公开行操作仍可调用。重复提交合并到当前操作，远端 addApi/updateApi 失败保留草稿，成功后只写回一次。disabled/static、确认/即时编辑、嵌套父行、排序、删除及外部 value 重置均需验证。

Ouroboros 现有的数组形态 `operationButtons`、`addingOperationButtons`、`editingOperationButtons` 可在旧组件适配器的 schema normalization 边界归并为分组对象的 `operationButtons.default`、`operationButtons.adding`、`operationButtons.editing`。操作按钮分组与 addButtonPosition 仍为独立候选。

行编辑已接入现有 renderer 的稳定行身份、独立草稿和原保存 API。16 项行为用例覆盖 Dialog/Drawer、校验、确认取消、失败重试、重复提交、复制、子行、排序、重置及异步 change 期间的并发更新。公开文档、编辑器模式选项和浏览器验证已完成。

操作按钮分组、`addButtonPosition`、方向键跨行导航、row aggregate 和 lazy render threshold 继续按独立候选评估。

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

自动提取只针对唯一、可定位的主 Form，原动作保持所属 Form 的提交目标和数据域。多 Form body 不自动选第一个。嵌套容器需通过已声明的 schema 区域识别，原始输入及 data/metadata 保留。显式 title: ''、actions: [] 与 updateActions=false 优先，来源切换时清除旧派生值。整个提取在派生完成后、内容和 footer 原子提交前执行。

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
allowSizeChange?: boolean;
sizeOptions?: ModalSize[];
onSizeChange?: (size: ModalSize) => void;
```

Dialog renderer 将对应属性传给 UI Modal，Drawer renderer 将对应属性传给 UI Drawer。边界 clamp、全屏互斥、拖拽 session 和键盘可达性由 UI 组件负责，几何计算按需要共用。已有 draggable 表示位置移动，resizable 表示尺寸调整，allowFullscreen 表示 Dialog 全屏能力。

规则：

- allowSizeChange 为 false 时不渲染尺寸切换控件。
- 全屏时暂时禁用尺寸切换和 resize，退出全屏恢复最近一次尺寸。
- `sizeOptions` 去重并过滤未知枚举；空数组回退默认预设。
- resize 结果必须限制在 viewport 和 min/max 范围内。
- Modal header controls 使用现有 themeable/Icon 机制，不复制 `OuroborosDialog-*` 样式树。

边界数值使用 CSS 像素。初始百分比/视口单位在实际容器中解析，手动调整保存像素结果。容器小于最小尺寸时以可用区域为上限，保证关闭控件可达，min 大于 max 产生诊断。受控 width/height 由宿主更新，非受控尺寸由 UI 组件保存。onResize 在一次手势或键盘调整完成时通知最终结果，拖动中的坐标不写入业务 data。

## 阶段 3：选择器和动态传输选择

### 3.1 候选项编辑与选择关系数据编辑

SelectionEditor 和 TabsTransferEditor 的产品用途包括选中候选对象后编辑附加字段。这里存在两类写入目标，接口设计需先明确。

| 目标 | 示例 | 写入与保存合同 |
| --- | --- | --- |
| 候选项本身 | 修改商品名称、维护候选资源 | OptionsControl 已有 creatable/editable、add/editControls、add/editDialog、add/editApi，可更新 options 或保存远端 |
| 当前选择关系 | 订单商品的数量、当前授权的范围、关系备注 | 附加字段归当前 value 或明确的完整对象输出，候选目录保持自身数据语义 |

复用表单、弹窗、校验、valueField 和序列化工具。来源 SelectionEditor 的 relation 数据语义不能仅用 creatable/editable 推定覆盖。独立 renderer、高阶选择能力或组合配置的最终形态仍待设计，尚未发布的 selectionEditor 对象继续收回。

当前 OptionsControl 的 editConfirm 只提取 label/value；Transfer change 事件已有 selectedItems。完整编辑数据需要在相应公开输出合同上明确，不能在 label/value 提取后丢失。

验收包括以下条件。

- 保留 multiple、valueField、labelField、joinValues、extractValue 和 delimiter 的现有值合同。
- 对象模式的关系字段写入 value，ID/字符串模式通过明确 API 或完整对象事件交付，避免静默丢失。
- 首版编辑保持 valueField 身份稳定，0 等合法假值有效，新增对象具有唯一身份。
- 当前编辑字段在提交时覆盖，未编辑字段取新候选值。外部 reset、取消选择或记录切换使旧事务失效。
- 来源的 primaryField 在旧组件边界适配，跨组件协作使用公开回调和 Store 合同，替换私有 $path/initRows/updateSelected 访问。
- 目标对象、来源候选或输出模式变化都参与更新与提交判断。

### 3.2 DynamicTreeTransferPicker

左侧分类树、右侧分类数据、底部已选标签的交互在权限、资源、标签、目录选择等场景都可能复用，因此概念有通用性；但 Ouroboros 当前实现不能直接吸纳。

接收方已有 UI AssociatedSelection，以及 Transfer/TransferPicker 的 associated 模式。先用其 leftOptions、options、ref、defer/deferApi 和结果列表建立对照 fixture。

```json
{
  "type": "transfer-picker",
  "selectMode": "associated",
  "leftMode": "tree",
  "leftOptions": [{"label": "分类 A", "value": "a"}],
  "options": [{"ref": "a", "defer": true}],
  "deferApi": {"method": "get", "url": "/items?category=${ref}"},
  "valueField": "id",
  "labelField": "name",
  "multiple": true,
  "extractValue": true,
  "searchable": true
}
```

source 继续加载选项，分类及 ref 关系按 associated 的现有结构归一化，候选项通过 deferApi 加载。自定义分类 valueField、分类树异步加载、跨分类去重、搜索和标签布局分别验证。确认不足后扩充既有入口，categorySource/itemSource、新 renderer 及新 UI 原语暂不列入首版公共 API。

必须支持 props value 更新、取消竞态、空分类、搜索、移动端布局、`joinValues`/`extractValue`/`multiple`，再考虑是否进入 Stable。

## 阶段 4：CRUD、Table、InputTable 和性能

### 4.1 Table 列设置差量

现有 ColumnToggler 已有 tempColumns、确认、取消和可选拖拽排序。Table.handleColumnToggle 已调用 store.updateColumns 和 persistSaveToggledColumns。Column 模型已有 toggled、index、width、fixed 和 columnKey。

当前持久化保存 unToggledColumns、columnOrder 和 disabledSearchableColumn，尚未包含 width/fixed。本次候选缩减为以下差量。

| 差量 | 实现与验收 |
| --- | --- |
| 固定列设置 | 在现有列设置入口编辑 fixed，校验与现有布局的兼容 |
| 宽度设置 | 复用 Table.resizable，保留原有拖拽与实际列宽语义 |
| 宽度/固定持久化 | 扩充原 persistKey 记录，旧记录可读，新增字段有默认值 |
| 恢复与重置 | 明确恢复到 schema 默认值的范围，取消只丢弃草稿，按真实调用决定是否需要新 Store action |

列设置已经接入现有 columns-toggler toolbar，mode=settings 使用新面板，mode=simple 保留原有入口。排序沿用 draggable，列宽沿用 Table.resizable，固定数量沿用来源 maxFixedLeft/maxFixedRight，操作列默认 locked。columnSettings 对象提案收回。TableStore.applyColumnSettings 按当前可见列的稳定运行时 id 原子修改和排序，保留原 Column、隐藏列及 schema，resetColumnSettings 恢复当前 schema 默认值。浏览器记录在原有格式上增加 columnSettings 数组，旧记录仍可读。

浏览器持久化沿用当前 localStorage 生命周期。storage adapter 在实际宿主需求成立后设计，并覆盖完整读写链。列身份优先用既有稳定标识，兼容当前 columnKey 和记录，验证同名、同 label、无 name、schema 增删列和权限变化。设置恢复只能作用于当前允许的列。

### 4.2 Table 导出

当前 PrismUI 已有 export-excel toolbar、API 取数、ExcelJS 和部分单元格合并。导出按四类差量分别选择及验收。

| 差量 | 现有基础与剩余工作 |
| --- | --- |
| current/all/selected 范围 | 沿用现有 API 和行 Store，补齐取数与完整性合同 |
| 分组导出菜单 | 复用 toolbar/dropdown-button，核对动作、取消和加载状态 |
| 多级表头与合并 | 对照已有 workbook 合并逻辑，补具体结构及数据 fixture |
| 数值与格式 | Number.precision 已有，分别核对显示、Excel numFmt 和原始值精度 |

以下 scope 为拟议配置，沿用原有 columns、exportColumns、rowSlice、filename、pageField 和 perPageField。

```json
{
  "type": "export-excel",
  "scope": "selected"
}
```

scope 枚举为 current/all/selected，未声明时保留原有 API/当前页行为。来源 exportSelected 可在应用边界归一化为 scope。分组菜单和 workbook 多级列头分别验收，创建人 ID 映射及宿主权限由应用提供。

| scope | 取数合同 | 完整性要求 |
| --- | --- | --- |
| current | 取点击时当前页和查询条件下的行快照，虚拟滚动包含未挂载行 | 显式 api 与本地 current 同时配置时诊断冲突 |
| all | loadDataOnce 使用筛选/排序后的本地完整集合，其余使用完整取数 API | API 返回全集或按标准分页元数据遍历，当前查询/筛选固定，不猜测 perPage=0/-1 表示全集。缺少完整性依据时失败并提示 |
| selected | 取当前选择合同中的选中对象，保留跨页选择 | 仅 ID、未加载对象或反选全集需由显式 API 补全，不能把当前页勾选行视为全体选择。selected 的 API 需使用既有选择上下文映射 |

precision 影响显示格式，numFmt 控制 Excel 展示位数，二者都不能恢复 JavaScript 已丢失的整数或十进制精度。超过 Excel 数值精度的值按原始字符串导出，测试舍入、负数、空值与科学记数法。临时 TableStore 在接收方导出实现中也已存在，其 env、创建的行和映射请求均需在 finally 释放。导出过程冻结操作快照，取消、失败及卸载不修改活动表格状态，也不生成部分成功文件。

### 4.3 Cooperative rendering 和静态文本快路径

Ouroboros 的 cooperative rendering、lazy row、静态文本 cell 都有潜在性能价值，但必须先有基线：

- 100、1,000、10,000 行；10、30、100 列。
- 普通文本、复杂 cell、quickEdit、popover、operation 列。
- 首次可交互时间、滚动帧率、内存和导出时间。

基准采用本次接收方基点及后续生命周期修复。收益成立后再确定内部调度策略。静态文本快路径要逐项验证 scoped render、pipeIn/defaultValue、注册 renderer 覆盖、条件 className、主题和原生选区，再检查 quickEdit、popover、事件、HTML 模板等回退条件，并支持显式关闭。

### 4.4 CRUD 布局与移动策略验证

先对照既有 Form 布局、CRUD list/cards、mobile 覆写、嵌套行及选择状态。只有真实页面证明差量后，才提炼 crudSchemaPolicy、filter/form smart layout 的通用部分。

建议：

- 继续使用纯函数 normalization，输入 schema clone，输出新 schema。
- smartLayout 对象及 enabled、labelStyle、columnCount、smallItemLimit 继续作为待验证提案，具体名称随真实差量确定。
- export toolbar grouping 复用现有 export-excel 入口，取数范围用 scope 表示。
- system config 通过 env/config 注入，不能从 `data.SystemConfig`、全局 store 和 window 对象多处猜测。

### 4.5 InputTable Store 升级

首版在 framework InputTable 的现有编辑实现中管理事务，最少保存操作令牌、目标行身份、数据版本和草稿。Dialog/Drawer 完成表单校验后调用原有新增/更新行逻辑，值经 onChange/onBulkChange 写回。

排序后按稳定身份重新定位，rowPath 仅用于导航。目标行被删除、外部 value 重置、关闭重开或新事务替换旧事务时，旧提交失效。异步保存失败保留草稿，重复确认只执行一次。内联、弹窗和抽屉使用相同提交语义，已有 needConfirm=false 的即时编辑保持兼容。通用 session Store API 待实际复用需求成立后再公开。

## TreeSelect/InputTree 虚拟列表

来源为 renderers/patch/TreeSelect.tsx 和 renderers/patch/InputTree.tsx。

当前 `prismui-ui Tree` 已在 value/options 变化时更新 `renderItem`，并支持 `virtualThreshold`。因此先增加回归测试：

- 虚拟列表启用后选中/取消选中是否立即更新 checkbox 和 label。
- options 异步替换后旧列表是否残留。
- TreeSelect 的 joinValues/extractValue 是否与非虚拟模式一致。
- InputTree 已有 heightAuto，与来源 autoFillHeight 的布局语义分别对照。
- UI Tree.onMove 到 InputTree 的属性和事件透传单独验证。

若仍能复现，应根据依赖变化修正公共 Tree/VirtualList 的更新逻辑。renderVersion 只在证明现有依赖无法表达变化后评估，key 变化引起的重挂载需验证滚动位置和焦点。高度和拖拽的透传缺口分别处理。

## 其他候选和应用边界

| 项目 | 已有基础或来源行为 | 处理 |
| --- | --- | --- |
| Esc 关闭前确认修改 | 已有 closeOnEsc 和 cancel 事件阻止，来源遍历 FormStore 并显示宿主提示 | 先验证现有事件能否表达嵌套表单确认，缺少公开修改状态聚合时再补协作 API |
| inline 弹窗调度标记 | 来源只为未显式配置的 inline 弹窗设置 lazyRender=true | 复用已有 lazyRender |
| TooltipWrapper、IconPicker | 点击关闭、vendor、搜索、清空等基础能力已有 | 保持现有入口 |
| InputTable 基础行操作 | 已有新增子行、复制、quickEdit、needConfirm 和排序 | overlay 实现保持这些合同 |
| Table 基础显示 | 已有 autoFillHeight、lazy/virtual list、列搜索筛选、列宽及 Excel 导出 | 只处理验证成立的差量 |

以下来源组件依赖具体业务模型、接口、权限和宿主服务，由 Ouroboros 应用通过公开 renderer、env 和 Store 合同维护。

- OrganizationPicker、OrganizationPeoplePicker、CompanyRef、DepartmentRef、EmployeeRef、UserRef。
- PersonnelProfileField、WorkflowTimeline、DevAppDashboard。
- EmbedInternal、EmbedMicroApp、ExportExcelTemplate 的业务路由与模板协议。
- StatisticsQueryDefinitionEditor、Groovy ScriptEditor intelligence bridge。
- Where/Populate 的模型元数据 loader 和业务关系编辑。
- STOMP Service/Log patch、业务 EventBus、tabs/menu actions。

## 测试与验收

按所选功能影响的层级执行验证。公共行为通过正式入口覆盖，纯函数探针用于定位边界，性能结论基于当前修复基线。

| 层级 | 对应验收 |
| --- | --- |
| 类型与命名 | SchemaFull/minimal、renderer props、editor 配置、默认值和 Proposed 状态一致，复用已有同义属性 |
| 归一化 | 新旧来源写法、显式空值、来源互斥、只读输入、schema clone |
| 运行时 | 请求成功/失败、取消、竞态、关闭重开、locale/device、相同记录中的普通数据编辑 |
| Store | 值、草稿和候选项所有权，来源错误合成，异步完成归属，旧持久化记录 |
| UI | 焦点、键盘、全屏互斥、尺寸 clamp、移动端、主题作用域 |
| 性能 | 同基点比较首屏、滚动、卸载、导出、内存和服务端请求负载 |
| 编辑器与 SDK | 已选公共属性面板、代码模式、预览、序列化和实际产物消费 |
| 兼容 | 已有 amis schema、主干公式与 Filter、来源适配别名、既有事件/回调参数 |

具体约束如下。

1. 动态内容通过根 render、Service/schemaApi、Dialog/Drawer 验收，证明原始资源只派生一次，迟到结果无法提交。
2. JSON 编辑覆盖非法语法、禁止类型、父级回显、深相等 reset、可选空值和 Monaco model 释放。
3. 外部错误覆盖来源替换和清除、内置校验期间更新、晚注册字段、数组路径和 valid/摘要一致。
4. 行与关系编辑覆盖目标删除、排序、取消、外部重置、失败后保留草稿和一次写回，候选项与关系值各自保持正确归属。
5. 列设置覆盖现有确认/取消、schema 增删列、身份冲突及权限变化后的恢复。
6. 导出范围逐一证明数据完整性，分组菜单、表头合并和数值格式分别验收，失败后释放临时 Store 和请求。
7. Filter 和验证规则补 null、0、false、空集合、重复键、非法参数、正则状态和多语言消息用例。

## 选择范围后的实施顺序

本节记录依赖和待完成事项，具体合并范围由候选选择确定。

### 已完成的基础修复

- [x] session、Scoped、延迟卸载和独立 Store 归属。
- [x] Table quickEdit 草稿保存条件。
- [x] fetcher 原始 errors 输入与错误归一化。
- [x] 编辑器原生占位 DOM 标记。
- [x] CRUD.matchFunc 参数、传递和空值合同。
- [x] 已有请求/字段校验完成归属、编辑器上下文和发布入口相关修复。
- [ ] 将所选修复提交合并主干并更新状态。

### 已证实缺口的设计与实现

- [x] 核心环境投影的配置边界、显式设备、语言组合及根/Service 统一入口。Service 在 volatile schemaRaw 保留原始资源，重投影保留编辑数据与完成事件次数，原 Store 快照合同保持兼容。
- [x] JSON 结构值编辑及 Editor 复用、类型、minimal 和编辑器插件。行为、真实 Monaco 和现有表单回归已验证。
- [x] FormStore 与 Form renderer 外部错误来源管理，保留已有 setErrors 合同。覆盖嵌套来源隔离、动态字段、数据变化与提交状态。
- [x] InputTable Dialog/Drawer 行编辑，复用列、quickEdit、API、Form 与既有事件。覆盖草稿隔离、确认取消、复制和子行、排序、重置及迟到请求。
- [x] ModalStore thenable 的完成归属、关闭重开失效与错误处理。复用 request tracker，独立 schemaLoading 保留取消操作，Dialog/Drawer 公开入口覆盖失败重试和关闭重开。

### 需要先明确契约的候选

- [ ] 动态 schemaId 与 URL 内容复用 Service/ServiceStore 的方案。
- [ ] 候选项编辑和当前选择关系编辑的提交目标、完整对象输出。
- [ ] 动态 Form actions/title 元数据与原提交目标、数据域。
- [ ] Dialog resize 与预设尺寸切换，按独立选择实现。
- [x] 列固定/宽度设置、持久化及恢复默认的实现，完整同行交互迁入现有入口。
- [ ] 导出范围、分组菜单、表头合并、数值格式的独立合同。
- [x] notEquals、notEqualsField、notIn、notMatchRegexp，覆盖假值、空值、正则状态及关联字段重新校验。
- [ ] Cron、REDUCE 和 Filter 兼容收益及输入语义。

### 需要先验证差异或收益的候选

- [ ] 静态多选的异步选项、未匹配值及展示外观。
- [ ] Transfer associated 的动态分类、字段映射、补全、搜索和标签布局。
- [ ] Tree 虚拟刷新、InputTree heightAuto/autoFillHeight 和拖拽事件分别对照。
- [ ] Operation 测量副本的动作挂载、焦点与无障碍。
- [ ] CRUD/Form 布局、移动记录与既有 list/cards 的场景比较。
- [ ] 查询排队、协作渲染和静态 cell 快路径在当前基点的 benchmark。
- [ ] 通用 API 缓存隔离与实际宿主的 storage adapter 需求。

## 尚未定稿的公共接口

| 接口或提案 | 当前约束 | 仍需确定 |
| --- | --- | --- |
| 新动态 renderer | 复用既有 Service 请求、事件和刷新能力 | renderer 形态、来源属性、完成通知 |
| env.schema | ID 默认请求与应用 schema 变换通过显式 env 注入 | 与 Service/schemaApi 和根投影的调用边界 |
| env.modal.resolveUrl | 业务路由解析归宿主 | 动态内容生命周期与错误呈现 |
| 关系编辑配置 | 共享 valueField 和序列化，明确 value 与候选项归属 | 操作入口、完整输出及必要 API |
| smartLayout、移动记录视图 | 先证明既有布局不足 | 真实差量及命名 |
| CREATEOBJECT、REDUCE、Filter 和新规则 | 保留主干公式与验证合同 | 兼容收益、输入范围与正确实现 |

每项公共属性完成定稿后，再同步 UI Schema DSL 规范中的 Proposed 表、类型和组件文档。上述未决形状继续为设计候选。


## 本轮实现的回退方式

本轮公共 schema 默认为原有行内模式，弹窗行编辑可通过 addMode/editMode 恢复 inline。列编辑器可通过 columns-toggler 的 mode=simple 使用原菜单。列持久化记录保留既有字段，新版忽略无法唯一识别的列设置，旧版继续读取其已有字段。

源码按能力分批提交，可按依赖逆序 revert 对应批次。外部错误来源、原始 schema 和编辑事务均为运行态数据，回退无需迁移业务记录。JSON 编辑器和新验证规则的 schema 使用方应随对应功能一起回退。


## UI 截图验收证据

新增组件和组件增强必须至少保留一张成功状态截图，存在加载、错误、取消或恢复状态时同时保留对应状态截图。当前截图索引位于 [新增组件与增强验收证据](../../../docs/zh-CN/extend/adoption-evidence.md)，包括列编辑器、JSON 结构值编辑器、InputTable Dialog/Drawer、外部错误、异步 Modal schema、负向验证和语言设备投影。录屏因验证环境未安装 `ffmpeg` 未生成，截图与行为测试共同作为本轮证据。

## 本轮实现与验证结果

以下能力已按独立批次提交并完成合并前验证。

| 能力 | 实现提交 | 验证重点 |
| --- | --- | --- |
| 同行列编辑器 | d7ea87446 | 显隐、拖拽、键盘排序、固定、列宽、确认取消、恢复默认、旧持久化记录及浏览器刷新恢复 |
| Modal 异步 schema | 7cf91317f | PromiseLike、关闭重开、取消、旧结果失效、失败重试及 Dialog/Drawer 正式入口 |
| 负向验证规则 | 1134d49cb | notEquals、notEqualsField、notIn、notMatchRegexp，假值、空值、正则状态及关联字段复验 |
| JSON 结构值编辑 | 093baaae8 | 非法草稿、结构值输出、reset/clear、Monaco model schema 生命周期、minimal 与 editor 注册 |
| 按来源管理外部错误 | fd21a9611 | 来源隔离、嵌套表单、动态字段、数组路径、内置校验及提交状态 |
| InputTable 弹窗行编辑 | 172b3728c、0150dfb77 | 独立草稿、API 失败重试、复制和子行、排序、外部重置及异步 change 期间并发更新 |
| 设备与语言投影 | 38bbcb040 | 已知配置位置、业务数据保真、pc 显式优先、组合覆写、根/Service、原始资源与编辑数据保留 |

正式运行时验收同时修正 custom action 函数脚本被数据映射提前调用的问题，提交为 3dc577981。

最终源码全仓 Jest 结果为 317 个套件、2239 项测试、649 个快照全部通过。类型检查、受影响 core/ui/framework/editor 构建、完整与 minimal schema 属性检查及三项 SDK 检查通过。PostCSS 的 Node 测试和 7 项包入口测试通过。

7.0.1 的 11 个 tarball 已在独立 React 18.3.1 和 React 19.3.1 消费工程中安装验证，两个工程使用相同校验和的包。消费验证包含 CJS/ESM 入口、严格类型检查、生成声明，以及本轮新增 schema、外部错误、环境投影、renderer 注册和翻译词条。浏览器验收覆盖列设置、真实 Monaco、Dialog/Drawer 行编辑及环境切换期间保留表单值。

构建保留已有的循环依赖、eval、sourceMap 配置和 PDF 外部模块提示，命令均成功结束。动态 schema 新容器、关系编辑 API、Cron/REDUCE/Filter 兼容语义与性能策略继续按候选章节评审。
