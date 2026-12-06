---
title: PrismUI 7.0 迁移修复与验证
---

本次修复以 `8e1c39295756aa50bf209aab96be177143e0f8db` 为基点，覆盖 Ouroboros 迁移中确认的 PrismUI 构建、扩展、主题、编辑器和表格问题。本轮修复归入 `7.1.0`，联调阶段使用 `7.0.1` 本地候选包验证。前几轮验证使用的 `7.0.0` 制品保留在各自证据目录，最新候选的修复范围和验证方式见文末。

## 修复范围

| 问题                                  | 修复位置                                                                   | 约束与验证                                                                                                                 |
| ------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 辅助包声明的入口未进入 tarball        | `prismui-postcss`、`prismui-i18n-runtime` 的 `build.mjs` 和 `package.json` | `prepack` 实际构建；检查运行和类型入口；PostCSS 在无 Node 全局对象的 VM 中解析 CSS；两包分别重复打包并比对 integrity       |
| React 19 下继承已观察的 renderer      | framework 的 Dialog、Drawer、Service、InputTable、TableBody                | 导出未装饰基类，保留原注册组件及观察行为；CRUD、Table 复用已有基类；验证覆盖 `render`、`super.render()` 和 observable 更新 |
| Table 目录深路径被映射到不存在的文件  | framework `package.json`                                                   | 为 `lib/renderers/Table` 明确声明 CJS、ESM 和类型入口                                                                      |
| Page 与 portal 更新后的主题作用域失配 | framework Page；UI Modal、Drawer、PopUp                                    | Page 的真实根 DOM 带主题属性；portal 首次挂载及更新时同步自己的节点，按既有容器与全屏解析规则读取主题，不改写宿主节点      |
| 子编辑器上下文冻结或进入快照          | editor-core `store/editor.ts`                                              | `subEditorContext` 使用 volatile，保留活跃 host Store 与回调；关闭时清除；序列化快照不包含它                               |
| 暗色组件图标透明路径被填充            | editor-core `scss/editor.scss`                                             | 移除覆盖全部 `path` 的填色规则，继续由 SVG 容器继承主题色；Chrome 验证普通和激活状态下透明路径均为 `none`                  |
| Monarch 字符集合中的非法范围          | editor `SingleThemeCssCode.tsx`                                            | 连字符放在集合开头；读取实际语言配置并编译规则，覆盖运算符和普通字符                                                       |
| 扩展声明比实际合同更窄                | core `env.tsx`；framework CRUD、Table                                      | `blockRouting` 回调允许省略目标及异步返回；CRUD 高度默认值允许子类设为 `undefined`；合并单元格返回类型包含 `null`          |
| 宽表冗余样式与滚动读取                | core Table Store；framework Table                                          | 按消费者输出宽度变量；普通表格滚动跳过几何读取；验证独立表头同步、固定列边缘状态及内置列宽度依赖                           |

继承基类的路径与注册方式见[自定义 React 组件](./custom-react.md#继承内置-rendererreact-19)。业务适配层中的数字格式、缺省模板、条件类名和原生选区问题，以及 React DOM 开发态诊断补丁，不包含在本次 PrismUI 修复中。

## 同类问题修复

沿编辑器状态、注册入口、动态配置、发布入口和错误分发继续检查后，补齐以下六类修复。

| 问题                                             | 修复位置                                                              | 修复后的行为                                                                                                                                                                             |
| ------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 编辑器临时上下文持有活跃节点和回调               | editor-core `store/editor.ts`                                         | `scaffoldForm`、`popOverForm`、`modalForm` 与 `subEditorContext` 均使用浅观察的 volatile 状态，替换上下文时通知观察者，关闭和销毁时释放引用，快照只记录可持久化状态                      |
| 注册 renderer 改写原始类，失败的覆盖污染现有注册 | core `factory.tsx`、`renderers/Item.tsx`、`utils/observeComponent.ts` | 每次为带 Store 的类创建独立观察子类，保留原始继承关系、方法、getter 和 observable 更新。同一原始类可多次注册，覆盖操作在包装成功后提交                                                   |
| 动态配置改变 Hook 顺序或沿用旧回调               | framework Table Cell、ColGroup、QuickEdit，UI Form、JSON Schema Item  | Hook 固定调用，列 schema 更新时重算追踪表达式和样式。Form 的提交与变更订阅读取当前已提交的回调，待执行的自动提交可沿用新回调，关闭自动提交或卸载时取消排队任务                           |
| 声明和资源虽已发布，`exports` 却无法解析         | core、framework、UI、Office、editor-core 的 manifest 和 Rollup 配置   | 补齐 `types` 条件、带扩展名的 JS 路径、目录 `index` 入口及 CSS/SCSS 路径。editor-core 保留模块目录，公开的目录 barrel 作为显式构建入口                                                   |
| 平面、嵌套和未匹配字段的错误合同不同             | core `types.ts`、Form renderer、FormStore、FormItemStore              | 统一公开 `FormErrorMessage`、`FormErrorValue`、`FormErrors`，通过 ID、name 或嵌套路径分发时保留消息和 `rule`，未匹配字段逐条进入表单摘要。清错、重置和清空均移除摘要错误并恢复相应有效性 |
| 错误分发删除调用方对象的键，冻结对象会中途抛错   | core FormStore `setFormItemErrors`                                    | 只读取错误对象和只读消息数组，允许冻结对象复用，表单摘要由本次未匹配的消息重新生成                                                                                                       |

表单错误支持单条字符串、单条 `{msg, rule?}` 或二者组成的只读数组。例如，以下对象可以多次传给 `form.setErrors(errors, 'external')`。

```ts
const errors = Object.freeze({
  'name': '名称已存在',
  'profiles[0].email': Object.freeze([
    {msg: '邮箱必填', rule: 'required'},
    {msg: '邮箱重复', rule: 'unique'}
  ]),
  'removedField': {msg: '该字段已被移除'}
});
```

字段错误继续使用原有替换和 tag 语义。未匹配消息的摘要在每次 `setErrors` 后替换，传入空对象会清除摘要。`clearErrors()`、Store 的 `reset()` 和 `clear()` 同时清除字段错误与摘要。

观察包装通过 `Reflect.construct` 调用原始构造函数，并为包装函数建立独立的静态与实例继承链。发布包的 ES5 输出因此可以接收消费方保留原生语法的 React 类。安装消费测试直接使用原生 `class` 注册父类、子类和重复类型，覆盖构造、`super.render()`、getter 及 observable 更新。

目录入口覆盖 core 的 `store`、`utils`、`actions`，framework 的 `Table`、`Table2`，UI 的 `components`、`hooks`、`utils` 及其组件目录，editor-core 的 `dnd`、`layout`、`locale`、`icons`。这些入口使用既有 `包名/lib/目录` 形式，分别解析到 CJS、ESM 和声明文件。UI 的主题 CSS 与 helper CSS、UI 和 editor-core 的 SCSS，以及 Office 的 `dist` 资源使用各自已发布的实际文件。

## 提交后五项修复

在 `a3961d3b0` 之后继续检查批量卸载、异步提交、动态样式和目录入口，完成以下修复。

| 问题                                   | 提交与位置                                                   | 修复后的行为                                                                                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UniqueGroup 每次移除都重新协调全部成员 | `43a461154`，core `store/combo.ts`                           | 保序局部删除全部匹配 ID。缺失 ID 不产生变更，最后一项移除时删除分组，重复解绑安全返回。覆盖剩余成员、新增判断及既有唯一性校验                                                   |
| 重复或未注册 Store 的清理记录残留      | `d6b8b2322`，core `store/manager.ts`                         | 待清理 ID 使用 Set 去重，清除缺失或已销毁的注册项。通过 MST 的 `getIdentifier` 读取已销毁节点的 ID，重复处置安全返回。父节点等待子节点释放，Dialog、Drawer 按原生命周期即时处置 |
| Form 提前完成提交或在异常后永久等待    | `c69d2df03`，UI Form、validation resolver、Combo、InputTable | 命令式方法等待完整的 `handleSubmit`。提交回调异常拒绝调用方 Promise，字段校验器的同步异常或异步拒绝转换为字段错误。子表单验证也等待 `handleSubmit` 返回的 Promise               |
| 表头兼容宽度无法撤销，并覆盖其他样式   | `ed4448b63`，framework `Table/ColGroup.tsx`                  | 每次同步当前的 width、min-width，缺省宽度对应清除。逐属性写入保留固定列偏移、颜色和对齐，覆盖百分比、测量宽度及 auto/fixed 切换                                                 |
| editor-core 短目录别名映射到缺失文件   | `1b9a8d45c`，editor-core manifest 与独立消费 fixture         | `dnd`、`layout`、`locale`、`icons` 及各自的 `lib/` 写法解析到同一目录入口，覆盖 CJS、ESM 条件和类型。`typesVersions` 支持传统 Node 声明解析                                     |

`submit()` 在异步 `onSubmit` 实际完成后返回表单值，普通字段校验失败返回 `false`，表单自定义校验失败返回原有消息。`validate()` 成功返回空字符串，失败返回自定义消息或翻译后的通用校验提示，调用过程不执行 `onSubmit`。提交回调抛错时，调用方通过 `try/catch` 接收原异常，React Hook Form 的提交状态也会结束。

`prismui-ui` 根入口及 `lib/components/Form` 均公开 `FormHandle` 和 `FormRef` 类型。消费方可使用 `React.createRef<FormHandle>()` 获得 `submit(): Promise<any>` 与 `validate(): Promise<string>`，组件同时接受 ConfirmBox 现有只声明 `submit` 的 ref。

UniqueGroup 的 256 次卸载在修复前产生 32,896 次删除和 32,640 次添加，修复后为 256 次删除、0 次添加。这个计数验证了存活引用不再反复提交，数组查找与有序移位仍有各自开销。

表头测试通过 Jest 模拟 Safari 兼容分支，验证真实 DOM 样式。InputTable 的固定操作列表头快照补回此前被覆盖的 `right: 0px`。Safari 真机布局和拖拽验收仍待执行。

## 表格不变量与性能证据

`TableStore.buildStyles(style)` 默认仍输出全部列宽，兼容已有调用者。Table renderer 在 `affixHeader && !autoFillHeight` 时需要独立表头的全部宽度，其余模式只输出固定列和 `__checkme`、`__dragme`、`__expandme` 的宽度。这些变量仍被 `getStickyStyles` 的偏移计算使用。已有普通列的 `<col>` 宽度设置保持原路径。

自定义 Table 如果额外消费普通列的宽度变量，应显式调用 `store.buildStyles(style)` 保留全部变量。

| 场景                                 | 原路径                          | 修复路径                                    |
| ------------------------------------ | ------------------------------- | ------------------------------------------- |
| 10 / 100 / 1000 个普通列，无独立表头 | 10 / 100 / 1000 个列宽 CSS 变量 | 0 / 0 / 0 个列宽 CSS 变量，保留表头高度变量 |
| 有固定列或内置粘性列                 | 输出全部列宽                    | 保留所有粘性偏移所依赖的列宽                |
| 独立吸顶表头                         | 输出全部列宽                    | 输出全部列宽，并同步水平滚动                |
| 无固定列、无独立表头的滚动           | 读取 `scrollLeft`               | 在读取滚动与尺寸属性前返回                  |

这里验证的是样式输出数量与几何读取次数，不将其换算为特定机器上的 FPS 或总耗时收益。固定列仍读取尺寸，以维护左右边缘的阴影状态。

### 宽表卸载子 Store 的数组协调开销

Ouroboros 第四轮的 `numeric-121.cpuprofile` 采样时长为 20.53 秒，其中 `disposeModel` 包含 10.61 秒，`removeChildId` 包含 10.01 秒，后者内部的 MST `reconcileArrayChildren` 包含 6.73 秒。这些时间存在调用包含关系。触发场景为只读虚拟表体先测量全部 121×30 个 `static-number` 单元格，再卸载离屏行。

`prismui-core/src/store/node.ts` 原先对每次子节点释放执行 `childrenIds.filter` 和 `childrenIds.replace`，反复删除和重新添加存活的兄弟 ID。修复后使用 MST 支持的局部 `splice`，并继续查找同名 ID，以保留移除全部重复项的行为。最后仍执行原有的延迟处置检查，覆盖未找到 ID 时已标记处置且为空的父节点。

以下微基准使用 Node 24.22.3、MST 7.4.0，正序逐个移除 ID，计时排除节点初始化。观测器在两个版本中均统计实际的数组变更数量。

| 子 ID 数量 | 原实现耗时 | 修复后耗时 | 原实现删除 / 添加次数   | 修复后删除 / 添加次数 |
| ---------- | ---------- | ---------- | ----------------------- | --------------------- |
| 3,630      | 16.36 秒   | 4.12 秒    | 6,590,265 / 6,586,635   | 3,630 / 0             |
| 7,200      | 68.99 秒   | 16.00 秒   | 25,923,600 / 25,916,400 | 7,200 / 0             |

该基准测量 StoreNode 的批量 ID 删除，平台整页耗时还包含渲染、测量和实际模型销毁。有序数组仍需查找和更新后缀索引，正序清空的整体成本仍会随兄弟节点数量增长。3,630 项修复后 CPU profile 中，`removeChildId` 调用链的 `reconcileArrayChildren` 采样降至 0 毫秒，保留数组索引维护等成本。

13 项新增回归覆盖首、中、尾删除后的顺序，局部 patch，重复 ID 和重复删除，空列表与未找到 ID，父先卸载和子先卸载，祖先关系清理，父节点只销毁一次，以及 Dialog、Drawer 的即时销毁规则。批量回归同时覆盖直接删除和经 Store manager 释放已注册子节点，使用删除与添加次数确定工作量，测试不依赖机器耗时阈值。独立安装消费用例也检查 256 项删除只发生 256 次移除、0 次添加。

原始基准结果、修复后结果、CPU profile、基准脚本和独立源码补丁位于 `output/store-node-disposal/`。在仓库根目录执行以下命令可重跑当前编译产物的基准。

```bash
node output/store-node-disposal/benchmark.cjs 3630 forward
node output/store-node-disposal/benchmark.cjs 7200 forward
```

本轮重新构建 core 的 CJS、ESM 与 framework 的 SDK，10 个 tarball 的清单、SHA-256 和独立消费目录记录在 `output/store-node-disposal/packages/artifacts.json`。独立安装中的 CommonJS 行为检查及传统 Node、Node16 两种严格声明检查通过。平台端的整页回归由迁移工作区接入这组制品后执行。

## 五项修复后的复验

本轮环境为 Node 24.22.3、npm 12.2.2、React / React DOM 19.3.1、MobX 6.16.1、mobx-react 9.2.2、MST 7.4.0、TypeScript 5.9.3。仓库根目录完整 Jest 以 `--ci --maxWorkers=2` 执行，293 个测试套件、1954 项测试、649 个快照全部通过，无跳过用例，最终复验未启用快照更新。11 个包的正式构建、发布入口检查的 5 项测试、独立 PostCSS 测试、类型检查、格式检查，以及 SDK 结构、入口加载、主题 CSS 检查通过。正式构建仍有循环依赖、Sass 弃用、编辑器 i18n 语料缺失及 pdfjs SDK 外部依赖等警告。

在仓库根目录安装依赖后执行以下命令。

```bash
npm run release:prismui:build
npm run release:prismui:pack -- --skip-registry
npm run typecheck
node node_modules/jest/bin/jest.js --ci --maxWorkers=2
node --test scripts/__tests__/package-entries.test.mjs
npm test --workspace prismui-postcss
npm run check-sdk-contract
npm run check-sdk-rollup-entry
npm run check-sdk-theme-css
node scripts/verify-migration-packages.mjs output/five-review-fixes/packages
```

最后一个命令真正打包 10 个运行与编辑器包，逐一核对入口，然后在仓库外的系统临时目录安装这些 tarball，隔离仓库的源码别名与依赖解析回退。运行检查加载安装后的包，通过 JSDOM 提供 UI 导入所需的 DOM 环境，验证目录、带扩展名的 JS、样式入口、局部卸载、重复清理、基类继承和 observable 更新。CommonJS 用例同步导入 Root 所需的 renderer，再执行 schema 渲染。目录别名通过实际 CJS 加载和 `import.meta.resolve` 后的 ESM 目标存在性检查。声明检查启用 TypeScript strict，覆盖传统 Node 解析、Node16 的 CJS 消费方以及使用 `.mts` 的 ESM 消费方，沿用本仓库的 `skipLibCheck`，检查消费方及其直接使用的公开声明。默认安装使用 npm 离线缓存，缺少依赖缓存时需要先补齐对应依赖。

本轮产物在 `output/five-review-fixes/packages/`，`artifacts.json` 记录源码提交 `1b9a8d45c`、`sourceDirty: false`、工具链版本、独立消费目录和每个 tarball 的 SHA-256。`prismui-postcss` 与 `prismui-i18n-runtime` 的两次打包 integrity 一致。发布脚本的 pack 和 publish 检查同时支持 npm 11 的数组输出与 npm 12 按包名组织的对象输出，具体入口缺失或通配目标未匹配到任何文件时停止。构建、测试及检查日志和可审阅源码补丁在 `output/five-review-fixes/`。

安装后的 `browser.tsx` 使用 Chromium 158 的发布模式完成 16 项检查，覆盖原生 renderer 类继承、动态 Table 配置、Form 嵌套字段、结构化错误和冻结输入、清错有效性、排队自动提交、命令式提交、异步完成与拒绝、字段校验拒绝、受控值与最新回调、JSON Schema 类型切换、编辑器活跃节点引用以及目录别名。浏览器 bundle 的 1163 个 PrismUI 模块全部来自独立安装目录。`browser-results.json` 记录结果，`browser-bundle-inputs.json` 记录模块来源，页面异常与控制台消息记录均为空。该用例检查组件行为，CSS/SCSS 资源另由打包入口检查验证。

### 开发态仍可复现的 React DOM 诊断异常

React DOM 19.3.1 的开发态性能诊断会重新读取旧 props 中的 getter。切换 Table 列 schema 时，`logComponentRender` 调用 `addObjectDiffToProperties` 比较前后 props，并读取已销毁的 MST Column 的 `label`。此时组件已经使用新节点完成 DOM 更新，随后发生的历史属性读取仍会抛出异常。

最小用例只依赖 React 和一个会在资源释放后抛错的普通 getter，也能复现。MST 替换节点的用例在 `client` 和 `profiling` 两个开发入口均复现。关闭 User Timing 诊断的对照用例正常更新，直接读取已销毁节点继续抛错，确认异常由诊断遍历触发。单纯卸载已删除节点的对照用例通过。

React DOM 在模块加载时检查 `console.timeStamp` 和 `performance.measure`，两者存在即启用该诊断，无需打开 DevTools。默认 JSDOM 环境缺少对应能力，原 Jest 运行未覆盖这条路径。最小复现给 JSDOM 提供 Node 的 User Timing 环境后可稳定触发。

该异常还可能覆盖应用本身的错误。用例中的 layout effect 先释放资源再抛出应用异常，React 的 `logComponentEffect` 随后通过 `addObjectToProperties` 读取失效 getter，最终暴露了诊断异常。检查因此同时覆盖属性差异和属性枚举两个函数。

| 验证场景                                     | 原始 React DOM 19.3.1 | 隔离诊断保护      |
| -------------------------------------------- | --------------------- | ----------------- |
| 更新后诊断读取旧 getter 或 MST 节点          | 抛出诊断异常          | 正常显示新值      |
| `profiling` 入口读取旧 MST 节点              | 抛出诊断异常          | 正常显示新值      |
| layout effect 抛错，同时 props 含失效 getter | 诊断异常覆盖应用异常  | 保留原应用异常    |
| 组件渲染主动读取失效 MST 节点                | 抛错                  | 继续抛错          |
| 业务代码直接读取失效 MST 节点                | 抛错                  | 继续抛错          |
| 完整开发态浏览器用例                         | Table 更新阶段失败    | 11 项行为检查通过 |

隔离补丁仅在 `addObjectToProperties` 和 `addObjectDiffToProperties` 内捕获诊断读取异常，添加 `Props inspection unavailable` 属性并继续提交。回退文案使用常量，避免再次访问异常对象的 getter。14 项最小复现与保护对照通过，实际渲染、effect 和失效节点访问的错误仍按原路径传播。

Table 的节点管理会增加触发频率。`Column.id` 当前是普通字符串，MST 的 identifier 为 `null`。`updateColumns` 虽复用 id 字符串，随后 `self.columns.replace` 仍创建新 Column 并销毁旧实例。该行为已通过更新前后相同 id、不同实例且旧实例失效的检查确认。列节点身份复用可以作为 Store 生命周期改进继续处理，通用的诊断读取保护需要覆盖 React DOM 的两个开发入口。

Ouroboros 已有补丁覆盖了相同的两个入口，其版本为 React DOM 19.2.8。对当前 19.3.1 执行 `git apply --check` 失败，因此已生成适配 19.3.1 的补丁并通过应用检查。补丁目前为隔离验证产物，正式依赖仍有此缺陷。

复现脚本、14 项对照结果、浏览器结果与 `react-dom-19.3.1.patch` 保存在 `output/react-props-diagnostics/`。在仓库根目录运行以下命令可复核未保护行为和隔离保护行为，保护通过内存加载完成。

```bash
node output/react-props-diagnostics/run.cjs
```

定向行为测试入口：

```bash
node node_modules/jest/bin/jest.js --runInBand \
  packages/prismui-core/__tests__/store/table.test.ts \
  packages/prismui-core/__tests__/store/node.test.ts \
  packages/prismui-core/__tests__/store/combo.test.ts \
  packages/prismui-core/__tests__/store/manager.test.ts \
  packages/prismui-framework/__tests__/renderers/RendererInheritance.test.tsx \
  packages/prismui-framework/__tests__/renderers/PageThemeScope.test.tsx \
  packages/prismui-framework/__tests__/renderers/Table/scrollGeometry.test.tsx \
  packages/prismui-ui/__tests__/PortalThemeUpdates.test.tsx \
  packages/prismui-editor-core/__tests__/store-lifecycle.test.ts \
  packages/prismui-editor/__tests__/SingleThemeCssLanguage.test.ts \
  packages/prismui-core/__tests__/renderer-registration.test.tsx \
  packages/prismui-framework/__tests__/renderers/Form/error-contract.test.tsx \
  packages/prismui-framework/__tests__/renderers/Table/dynamicColumns.test.tsx \
  packages/prismui-framework/__tests__/renderers/Table/ColGroup.test.tsx \
  packages/prismui-ui/__tests__/FormUpdates.test.tsx \
  packages/prismui-ui/__tests__/JSONSchemaUpdates.test.tsx \
  packages/prismui-framework/__tests__/renderers/Table.test.tsx
```

完整 Jest 复验中发现的既有失败按以下根因修正，未修改公式或 Office Viewer 的运行逻辑：

| 根因                                                              | 修正与回归验证                                                                               |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 公式 namespace 用例对相同输入同时要求减法结果和带连字符键的值     | 保留减法断言，键名读取使用 lexer 已支持的连字符转义；同步、异步两套用例均验证                |
| Office 测试把 Node Buffer 的整个底层分配当作文档                  | 复制文件的有效字节后传入 ArrayBuffer，避免额外字节引发 ZIP 解压错误；修正两个测试辅助函数    |
| Office 快照调用未等待渲染结束                                     | 所有相关异步用例等待 `snapShotTest`，使渲染异常和快照断言都归属当前测试                      |
| 全局组件快照规范化器裁掉 Office 文本空格                          | 对不含组件前缀的快照保留原文，并补充 DOM 文本空格回归测试；Office 原有 33 个快照保持不变     |
| InputTable 校验用例在表格就绪前提交，并误认为修正输入后会自动提交 | 等待输入框就绪，断言无效提交被阻止、展示校验错误，随后显式提交并核对完整行数据               |
| Tooltip 用例打开 Dialog 后残留空的 body 属性                      | 在用例清理时移除残留属性，保留原有 Tooltip 快照                                              |
| SearchBox 用例用空 fetcher 和固定延时判断请求结束                 | 提供有效异步响应，等待原有请求次数及 Spinner 退出后再截图；保留请求参数和快照断言            |
| 延时辅助函数额外设置短超时，且混用真实与 Jest 假定时器            | 使用原始定时器并保留 Testing Library 的异步刷新语义；移除多余超时，新增假定时器回归测试      |
| 链式选择器调试 JSON 视图的 React ID 随渲染顺序变化                | 快照辅助函数将内部 ID 按出现顺序稳定化，保留不同 ID 的区分；原有请求、选项和级数断言保持不变 |

其余快照差异逐项核对：主题属性对应真实主题作用域，Table 样式对应按需列宽输出，Nav ID 对应依赖在测试环境使用的固定 ID，五个 Select 快照补全已由选项与提交断言覆盖的下拉内容。同时清理七个已无快照调用的旧条目，保留对应测试的行为断言。最终复验不启用快照更新。

结构映射已检查，修改沿用现有 renderer、Store 和组件目录。自动架构边界检查因仓库未提供该工具识别的层次声明而无法执行，依赖方向按现有包关系人工核对。

## Ouroboros 消费方式

由迁移工作区维护者复制本次验证过的 tarball 到项目 vendor 目录，将对应 `prismui-*` 依赖改为这些文件引用并更新锁文件。消费整组对应版本，确保框架、UI、core、编辑器和辅助包引用同一套本地制品。公开发布新版本后，可统一切换到该版本。

自定义 renderer 改为继承上述未装饰基类，保留原有的 Store、隔离作用域和注册选项。新的包已包含这里列出的源码修复，消费方应移除 `source-fixes.patch` 对应的重复补丁步骤；消费方自有适配与独立的 React DOM 补丁由原迁移任务继续判断。迁移后仍需重跑 Web、VS Code 和 JCEF104 的业务验收。

回退时恢复消费方原有依赖引用、锁文件和补丁流程。本次没有持久化数据迁移，也未向 npm registry 发布包。

## 发布前审查的十六项修复

本轮继续修复 `68b86a692` 发布前审查中确认的 16 项问题，候选版本统一为 `7.0.1`，同时更新各 workspace 之间的精确版本依赖。

| 编号 | 问题 | 修复后的合同 |
| --- | --- | --- |
| S1 | Vite 插件 CJS 文件在 `type: module` 下按 ESM 执行 | CJS 使用 `.cjs` 和默认函数导出，ESM 保留独立入口，分别提供 `.d.cts`、`.d.ts`。过滤器使用已有 `@rollup/pluginutils` 依赖，普通无 query 的 JSON 导入安全返回 |
| S2 | PR 与发布检查使用不同构建顺序 | 复用 `release:prismui:build`，Office 先于 UI，构建 i18n、PostCSS 等全部 11 包。两条工作流执行测试、真实安装消费和 SDK 检查。PR 验证移除依赖本地 gh-pages worktree 的部署调用 |
| S3 | 公开声明依赖仓库 shim、开发依赖和编译时 React 版本 | 自有声明使用 `React.JSX`，补齐声明直接依赖的类型包与 SVG 声明。主题和 i18n 包装器使用具名泛型类型，保留必需属性、默认属性、静态成员及 ref 方法，由消费方展开 React 类型。返回 children 的类方法显式使用 `React.ReactNode` |
| S4 | tarball 与 SDK 缺少许可正文 | 各包按既有 manifest 的 license 提供正文，SDK 构建复制 framework 的 LICENSE，包检查同时核对根目录与 SDK 的许可文件 |
| F1 | Combo、InputTable 把 RHF 行标识写入业务 id | 从父表单当前数据读取业务行，内部行标识独立传递，回写保留原始 id 和未渲染属性 |
| F2 | 修改行后立即提交仍收到旧值 | 子表单 watch 同步回写父表单，使本次提交快照包含当前编辑值 |
| F3 | 嵌套路径及 RHF 规则漏验 | 按完整路径读取字段和数据，错误按 RHF 的嵌套结构返回。支持函数与命名校验器、false、消息、跨字段值、数组项数限制，外层规则成功后继续验证子表单 |
| F4 | Combo 删除首行再新增会覆盖存活行的登记 | 以独立稳定行标识登记子表单，下标变化和卸载同步更新登记 |
| F5 | 动态规则及翻译函数沿用旧闭包 | Combo、InputTable 的验证回调随当前规则和翻译函数更新 |
| F6 | 原生和自动提交拒绝无错误出口，空值异常使状态悬挂 | 事件提交失败写入 `formState.errors.root.submit`，校验异常统一转换为消息。命令式 submit 继续向调用方拒绝原提交异常 |
| F7 | Service 丢弃新请求，旧响应覆盖新结果 | data 与 schema 通道维护请求归属，新调用使旧响应失效，fetcher 的取消能力作为附加清理能力 |
| F8 | Store 销毁后的响应继续回写和调用回调 | Service、Form、CRUD 在异步恢复、回调完成、catch 和 finally 检查请求归属与节点存活，销毁时清理取消句柄 |
| F9 | 命名组合规则清除了已有全局摘要 | 组合规则追加字段错误时保留先前摘要，公开 setErrors 继续按本次未匹配消息替换摘要 |
| F10 | 外部销毁的子节点使父节点永久等待 | 注册时安装 disposer，在生命周期仍可读取关系时解绑父子节点并清理注册，保留扩展的 onChildStoreDispose 调用 |
| F11 | observer 包装破坏 PureComponent 相等更新语义 | 包装时保留 MobX 的 PureComponent 检测路径，相等 setState 避免额外渲染，observable 更新仍触发渲染 |
| F12 | PopUp 的稳定 container 函数返回新宿主后位置失配 | 向 Portal 传递本次解析得到的实际容器，DOM 位置和主题同步到当前宿主 |

公开类型兼容处理中将 MST 固定为 `7.0.2`。已检查的 `7.1` 至 `7.4` 及 `9.0.4` 发布声明引用了被移除的内部 `ObjectNode`、`AnyNode` 类型。候选保留同一主版本，使用真实安装的 `7.0.2` 执行行为测试与卸载基准。MobX 所需的集合类型引用和旧依赖使用的 `JSX.Element` 兼容声明随 core 一同发布。

`themeable`、`localeable` 的具名返回类型保留真实包装实例的 `ref`、`childRef`、`getWrappedInstance()`。`withRemoteConfig` 继续保留 Store 和 `getWrappedInstance()` 等 ref 合同。独立类型 fixture 检查包装后的默认属性、必需属性、静态成员和实例方法，覆盖 React 18 与 React 19。

### 候选验证方式

```bash
npm run release:prismui:build
npm run release:prismui:pack -- --skip-registry
npm run typecheck
node node_modules/jest/bin/jest.js --ci --maxWorkers=2
node --test scripts/__tests__/package-entries.test.mjs
npm test --workspace prismui-postcss
npm run check-sdk-contract
npm run check-sdk-rollup-entry
npm run check-sdk-theme-css
node scripts/verify-migration-packages.mjs output/release-readiness-fixes/packages
PRISMUI_VERIFY_REACT=18 node scripts/verify-migration-packages.mjs output/release-readiness-fixes/react18-packages
npm run release:prismui:verify
```

消费脚本真实打包 11 个包，在仓库外安装，并记录源码提交、工作区状态、工具链和每包 SHA-256。声明检查关闭 `skipLibCheck`。运行与编辑器包覆盖传统 Node 和 Node16 解析，Vite 插件的 CJS、ESM 类型覆盖 Node16 解析，并实际加载两种运行入口。Vite 消费 fixture 固定到 `6.4.6`，该版本的声明使用现代模块解析。仓库文档开发工具仍使用现有 Vite 4，其 FSWatcher 声明与当前 Node 类型存在上游兼容问题。

本轮本地依赖安装使用 `--ignore-scripts`，导致可选 canvas 包保留了缺少原生二进制的目录。测试前将该目录移至临时备份处，测试沿用仓库已有的 `jest-canvas-mock`。正式构建仍保留前述循环依赖、Sass、i18n 语料、pdfjs 警告，以及 package Rollup 编译中的既有 TypeScript 诊断。根级源码类型检查和独立消费声明检查通过。GitHub Ubuntu 工作流、Safari 真机，以及 Ouroboros Web、VS Code、JCEF104 的整页验收仍待各自环境执行。React DOM 开发态诊断异常继续按上节记录单独跟踪。

### 候选验证结果

`output/release-readiness-fixes/packages/artifacts.json` 与 `react18-packages/artifacts.json` 均绑定干净的源码提交 `14130e107`。两组各 11 个 tarball 的 SHA-256 完全一致，分别安装到独立临时目录。后续文档提交只补充本节验证记录。

| 检查 | 结果 |
| --- | --- |
| 全量 Jest | 295 个套件、2003 项测试、649 个快照全部通过，跳过 0 项 |
| 构建、类型与包合同 | 11 包正式构建、根级类型检查、7 项发布入口测试、1 项 PostCSS 测试、实际打包和版本可用性预检通过 |
| React 19.3.1 消费 | CJS 运行、Vite 原生 ESM 加载、目录 ESM 解析与严格声明检查通过 |
| React 18.3.1 消费 | 同一组制品的 CJS 运行、ESM 入口及严格声明检查通过 |
| Chromium 发布模式 | 两个 React 版本各 24 项行为检查通过，每个 bundle 的 1164 个 PrismUI 输入模块均来自独立安装目录 |
| SDK | 44 项文件合同、18 chunks 的入口加载、4 套主题 CSS 通过，安装后实际加载 Page、懒加载 Form/Table、toast、chart 和现有 stub 覆盖的 PDF loader |

新增浏览器检查覆盖两种嵌套路径的必填校验、Combo/InputTable 即时提交与业务 id、原生提交拒绝、PopUp 稳定容器函数更新，以及 Service 请求倒序和销毁后响应。React 18 的发布模式使用 `flushSync` 更新，开发模式继续使用可用的 `React.act`。

MST 固定版本后的同机卸载复测如下，两个版本都使用已经修复的局部删除实现。

| 子 ID 数量 | MST 7.0.2 | 先前制品的 MST 7.4.0 | 两者删除 / 添加次数 |
| --- | --- | --- | --- |
| 3,630 | 3.30 秒 | 3.37 秒 | 3,630 / 0 |
| 7,200 | 13.22 秒 | 16.06 秒 | 7,200 / 0 |

耗时受机器负载影响，稳定性断言使用实际数组移除与添加次数。完整日志、浏览器结果、模块来源、基准 JSON 和本轮源码补丁保存在 `output/release-readiness-fixes/`。

## 发布候选的表单与异步生命周期修复

本轮修复 `b86f3da3b` 后续审查确认的 9 项问题，并覆盖同类的树节点、provider 和初始化衔接问题。版本继续使用 `7.0.1`。修复沿用现有组件和 Store API，独立消费检查增加 RootRenderer、日期派生插件、Markdown 的公开深路径。

| 范围 | 修复后的行为 |
| --- | --- |
| UI Form 的异步校验 | 一次提交先捕获数据与字段规则，父数组规则、子行和嵌套子数组使用同一份快照。校验等待期间的编辑进入后续提交。日期递归复制，File 等浏览器对象保留引用 |
| Combo、InputTable 的数据同步 | 父级 setValue、reset 和行替换同步到子表单。子行按实际变更路径写回父级当前行，保留未渲染的嵌套属性，数组整体替换，保留 null 等显式值。批量子表单 reset 保留未注册的业务元数据 |
| 数组错误展示 | 按完整字段路径读取错误，同时展示 RHF submit 的 message 与 trigger 的 root.message。已移除或已编辑行的旧快照校验结果停止回写行内错误 |
| autoSubmit | 原生提交同步阻止默认导航，点击或 Enter 立即提交并取消尚未执行的自动提交计时器。watch 自动提交继续使用 debounce，命令式提交保留 Promise 错误合同 |
| 请求发起与回调 | 取消函数、beforeSend、onSuccess、onFailed 等外部回调之后复核请求归属，过期操作停止继续发起请求、通知或修改新操作的 loading |
| 远程选项与字段校验 | WithRemoteConfig、FormItem 的整组选项、validateApi、autoFill 各自跟踪请求归属。最新调用接纳结果，值或验证配置变化后旧校验失效。逻辑 dispose 即取消活动请求，物理销毁负责幂等清理 |
| 树节点懒加载 | 兄弟节点可以并发，同节点新调用替代旧调用。根选项替换使旧节点请求失效，完成时重新定位当前节点。左侧关联选项与路径展开复用同一加载逻辑，保留只有 label 的既有选项用法 |
| renderer 完成链 | Service、Form 及选项 renderer 将请求归属延续到完成事件、provider、初始化钩子、反馈、跳转、reload 和轮询。最新有效响应继续完成初始化，空 schema 数据保留正常完成事件 |
| provider 与 WebSocket | 按事件登记 provider 调用，旧 setData 失效。异步返回的过期清理函数立即执行一次，替换或卸载先使调用失效再清理。WebSocket 保留关闭句柄，旧连接回调失效。Service reload 的 data/schema provider 事件与对应 API 一致 |
| 公开声明 | RootRenderer 显式返回消费方 React.ReactNode，日期插件 scaffold 使用 Schema 合同。Markdown 在声明构建出口明确 ESM 类型解析模式，源文件继续兼容现有 SWC 与 Prettier |

请求跟踪的内部状态通过 options 传递到 renderer，在调用环境 fetcher 前移除内部标识。HTTP 请求发出后继续遵循现有服务端接口合同。新增的失效检查覆盖尚未发出的旧操作及客户端后续处理。

修复提交按表单数据、请求 Store、renderer/provider、初始化兼容和公开声明组织。回退可依次 revert 本节对应提交，恢复此前的候选制品与消费方锁文件。本轮沿用现有数据结构。

本轮回归、构建与独立消费证据保存在 `output/release-candidate-audit/`。

### 本轮验证结果

两组 `artifacts.json` 绑定干净提交 `888575b61`。`packages/` 与 `react18-packages/` 各含 11 个 `7.0.1` tarball，对应包 SHA-256 完全一致。后续文档提交记录验证结果。

| 检查 | 结果 |
| --- | --- |
| 全量 Jest | 298 个套件、2047 项测试、649 个快照通过，跳过 0 项 |
| 构建与发布合同 | 11 包正式构建通过，最后的 Store 修复完成 core/framework 重建。根级类型检查、7 项包入口测试、1 项 PostCSS 测试、打包检查与版本可用性预检通过 |
| React 19.3.1 与 React 18.3.1 | 独立安装同一组 tarball，CJS 运行、ESM 入口、传统 Node/Node16 严格声明检查均通过，关闭 skipLibCheck |
| Chromium 发布模式 | 每版 React 通过 24 项合同检查，每个 bundle 的 1164 个 PrismUI 模块来自对应独立安装目录。真实按钮点击与 Enter 各提交一次，autoSubmit 表单 URL 保持不变 |
| SDK | 44 项文件合同、18 chunks 的入口加载、4 套主题 CSS 通过。安装后的 SDK 验证 Page、懒加载 Form/Table、toast、chart，以及使用已有 PDF stub 的 loader |

声明消费使用 TypeScript `5.9.3`。构建继续出现既有循环依赖、Sass 弃用、编辑器 i18n 语料、pdfjs 外部依赖及 Rollup 编译诊断。根级源码检查和独立制品声明检查通过。React DOM `19.3.1` 开发态 User Timing 的失效属性读取问题继续按前节记录跟踪，浏览器消费验证使用发布模式。

GitHub Ubuntu CI、Safari 真机以及 Ouroboros Web、VS Code、JCEF104 的业务验收仍需在对应环境执行。消费方可从 `output/release-candidate-audit/packages/` 取得本轮整组制品与校验和，并按前述方式更新依赖和锁文件。

## 合并收敛审查与决策

本轮从 `8c94a494f` 开始，先重新运行 12 项原始反例，再逐项核对公开入口、异步时序与既有合同。修后继续检查相邻入口与生命周期。下面的严重程度对应已确认的触发条件，处理范围沿用现有 Store、renderer、RHF 适配和发布入口。

| 编号 | 成立的前提与合同 | 性质、严重程度及功能影响 | 处理与架构影响 |
| --- | --- | --- | --- |
| R1 | schema Form 支持异步字段校验、独立 validate、setValues 与动态规则 | P1，校验与提交决策遗漏。等待期间改值或校验被替代后，core Form 仍可能保存未通过本次校验的数据 | FormStore 接纳字段返回结果，并在异步恢复与提交入口核对数据版本、字段身份及有效性。数据或字段校验失效时返回 false，业务保存由原入口执行 |
| R2 | Nav 的兄弟节点可并发懒加载，loaded 动作可以异步完成 | P1，状态覆盖。两个节点完成后用各自捕获的旧树写回，可能丢失另一节点的 children 并残留 loading | WithRemoteConfig 支持在当前配置上执行更新函数，Nav 按稳定节点 ID 合并结果，保留既有整树回调入口 |
| R3 | 展开已加载的兄弟节点是正常 Nav 交互 | P1，失效范围过大。局部 toggle 被视为根替换，会撤销另一节点请求并留下加载状态 | updateConfig 通过显式 preserveRequests 选项保留有效请求，Nav 的局部交互使用该选项。通用 HOC 根据调用选项处理请求归属 |
| R4 | Nav 的 loaded 动作等待期间，远程来源或配置可以替换 | P1，迟到副作用。旧完成链可能把用户导航到过期地址 | 等待 afterLoad 返回的 thenable，传入可选操作上下文，Nav 在 await 后复核归属。完成副作用由 renderer 接纳，Store 继续拥有请求归属 |
| R5 | 同一 WebSocket 持续收消息，provider 可以异步完成并回写父表单 | P1，消息归属遗漏。旧消息的 provider 完成后可能回滚父数据，使父子数据分裂 | Service 分别跟踪连接与消息版本，将当前消息判断延续到 provider、完成事件和父级回写 |
| R6 | UI Form 的命令式、原生或自动提交可以等待异步校验，期间组件可卸载 | P1，生命周期遗漏。卸载后仍可能新启动保存或导航 | resolver 与公开方法适配在进入业务回调前核对挂载状态和操作归属。清理使待校验操作失效，已进入回调的 Promise 保留等待合同 |
| R7 | FormHandle、FormProvider 与 UseFormReturn 允许公开方法交错调用 | P2，错误状态归属遗漏。较早的提交校验可能覆盖较新的有效结果 | 在 RHF 安装错误之前结束过期操作，并统一绑定 handleSubmit 与 trigger。兼容层清理取消后的 RHF 状态，同时保留新操作的 loading、回调结果和业务异常 |
| R8 | Combo、InputTable 支持父级路径更新、reset 与整行替换 | P2，同步粒度过粗。外部修改一个字段会重建未变的嵌套输入，丢失焦点、选区和内部状态 | useSubForm 按实际变更字段同步当前值与默认值，保留未变化数组的编辑身份和登记 |
| R9 | 行方法公开 unregister，子表单使用 shouldUnregister | P2，删除语义遗漏。显式注销后，父级提交仍可能携带已删除值 | 按实际注册过的字段清除父路径，保留从未注册的业务元数据，继续遵守 keepValue 等 RHF 选项 |
| R10 | Service 的 api、schemaApi、sendOn 和 ws 可以动态撤销 | P2，配置与资源生命周期遗漏。已撤销配置的迟到结果仍可能回写、发事件或继续轮询 | Store 提供分通道 cancelFetch，renderer 撤销对应 provider、计时器和连接，并在外部清理回调之前使旧操作失效 |
| S1 | 已发布包同时提供 CJS 与 ESM，两种入口可以出现在同一消费图中 | P2，跨入口协议身份不同。两份局部 Symbol 使合法请求完成链失去归属 | 使用带命名空间的 Symbol.for 共享内部协议，进入环境 fetcher 前移除内部标识。真实 bundle 同时加载安装后的 lib 与 esm 验证 |
| S2 | 下游组件库可以导出推断变量并生成声明文件 | P2，公共类型无法命名。推断结果泄漏私有 Symbol 或未导出的句柄，触发 TS4023 | 为 trackRequest 结果提供 TrackedRequest，并公开 StoreRequest 类型。消费 fixture 实际执行严格 declaration emission |

### 修后补查

| 范围 | 前提、性质与影响 | 最终处理 |
| --- | --- | --- |
| 已完成字段的规则变化 | P1。一个字段已经校验成功，后续字段或 onValidate hook 等待时，该字段的 rules、validateApi、required 或 unique 仍可变化。已有布尔结果不能继续证明当前规则有效 | FormItem.config 在规则规范化后比较最终配置，实际变化才使校验失效。FormStore 在最终接纳时要求现有字段仍已校验，覆盖字段完成之后的配置变化 |
| 其他公开校验入口 | P2。根表单 trigger 与提交交错，或行 itemRender/tdRender 直接使用 handleSubmit，都会绕过仅覆盖根提交的保护 | Form 和 useSubForm 复用同一方法适配。正式回归覆盖根表单、Combo 与 InputTable 的逆序完成、回调返回值和加载状态 |
| 被省略字段的默认值 | P2。外部整行替换省略旧字段后，resetField 仍可能恢复旧值。这是外部同步合同尚未完整处理，基点同例存在更新循环 | 清除对应默认值路径，再按字段执行 resetField。保留嵌套输入身份，并继续验证后续嵌套数组长度变化 |
| 当前 Nav 选中状态 | P2。loaded 动作等待期间，用户选择或外部 location 更新已经使当前树 active，旧捕获树仍可能触发默认跳转 | 操作上下文提供可选 getConfig，Nav 完成时读取当前树。节点请求继续按既有归属完成 |
| afterLoad 回调类型 | P2，公共源码兼容回归。原 void 回调允许返回 push 长度或 Promise 对象，收窄为 void 或 Promise<void> 会拒绝这些既有调用 | 返回类型接纳 unknown，运行时识别并等待 thenable。React 18/19 的严格消费声明检查均覆盖两种回调写法 |
| 独立命名字段校验 | P2，本轮适配引入的回归。统一序号会使 trigger('a') 取消独立的 trigger('b')，导致错误遗漏 | 整表校验与后续校验互相替代，命名校验仅在目标路径相同或祖先、子孙路径重叠时互相替代。使用既有 lodash 路径解析统一 dot/bracket 表示，保留 readonly 字段列表和独立并发 |
| StrictMode 清理 | 归属模型调整后，清理必须持续使旧操作失效，恢复 mounted 不能重新接纳旧校验 | 清理时使全部活动操作失效。真实 StrictMode 挂载、清理与重新挂载用例确认旧提交返回 false，业务回调未执行 |

core 的 Store Form 在数据版本或校验合同变化后停止旧提交。UI Form 保留本次提交的数据与规则快照，显式校验入口按上述范围决定完成归属。两者均继续等待已经进入的业务回调，原异常按公开 Promise 合同传播。

### 前提排除与测试就绪条件

直接在 provider 清理中手动调用 componentWillUnmount 的探针曾显示替换连接泄漏。真实 React 挂载、更新和卸载对照中，两个连接均关闭一次，该人工生命周期顺序没有形成确认缺陷。另一个 Service 反例要求 props.data 与 Store.data 不一致，正式 schema 的 WithStore 入口保持两者一致，条件 api/schemaApi 撤销均取消一次且没有迟到完成事件，因此未据此增加 renderer 状态。

等值 setValues 本来就会重置字段校验周期。正式 Wizard 初始化还会通过父 Store 和 WithStore 建立新的子表单数据域，即使字段表面值相同，父作用域也已变化。旧校验在此期间停止符合数据版本合同。

全量检查发现 Wizard 的验证用例只等待页脚按钮出现便点击，子 Form 的初始化与初始值传播仍可能在进行。动作追踪确认数据域替换落在两个字段校验之间，5 次对照中复现 2 次。用例改为等待公开 inited 事件，保留原有必填、格式和快照断言。修正后 5 次完整 Wizard 套件均通过，另有初始化后编辑并立即点击下一步的对照通过。生产版本保护继续按原合同执行。

### 最终本地验收

两组 tarball 均对应干净提交 `4338ddec4256e2eb0466f3bc1011c5d501c9695c`。`output/release-convergence-review/packages/artifacts.json` 与 `react18-packages/artifacts.json` 各记录 11 个 `7.0.1` 包，两组对应包的 SHA-256 完全一致。后续提交只补充本节记录。

| 检查 | 结果 |
| --- | --- |
| 全量 Jest | 300 个套件、2083 项测试、649 个快照通过，跳过 0 项 |
| 构建与源码类型 | 11 包正式构建完成，最后的 UI 修复后重建 UI、framework 与 SDK。构建后根级类型检查通过 |
| 发布包合同 | 7 项发布入口测试、1 项 PostCSS 测试、pack 检查与 registry 版本可用性预检通过 |
| React 19.3.1 与 React 18.3.1 | 独立目录真实安装整组制品，CJS、ESM、传统 Node/Node16 严格声明检查及下游声明生成通过，关闭 skipLibCheck |
| 请求协议与类型 | 同一 bundle 中安装后的 CJS 与 ESM 请求归属互通，环境 fetcher 没有收到内部 Symbol，公开推断变量能够产出声明 |
| 原始反例重放 | 新制品上 12 项全部通过，结果在 `output/release-convergence-replay/findings.json` |
| 补充制品行为 | 每版 React 各 5 项通过，覆盖独立命名 trigger、公开回调返回值、两种子表单的默认值清理、已完成字段规则失效 |
| Chromium 发布模式 | 两版 React 各 24 项合同检查通过，所有 PrismUI 模块均来自各自独立安装目录。真实按钮点击与 Enter 各提交一次，表单 URL 保持一致 |
| SDK | 44 项文件合同、18 chunks 入口和 4 套主题 CSS 通过。安装后的 SDK 实际加载 Page、懒加载 Form/Table、toast、chart，以及使用既有 PDF stub 的 loader |

源码补丁、逐项前提评估、修前失败、修后复核、调用栈、构建和消费日志保存在 `output/release-convergence-review/`，原始反例的制品重放保存在 `output/release-convergence-replay/`。复核沿规范与需求两轴执行，最终源码范围没有待处理的确认合并阻塞。

回退按请求公共合同、表单提交、远程生命周期、公开方法适配和测试就绪条件的主题提交进行，同时恢复对应候选制品与消费方锁文件。现有数据格式无需迁移。

GitHub Ubuntu CI、Safari 真机和 Ouroboros Web、VS Code、JCEF104 业务宿主仍需在各自环境验收。既有构建警告及 React DOM `19.3.1` 开发态 User Timing 问题继续按前节记录，浏览器消费检查使用发布模式。
