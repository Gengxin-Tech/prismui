# PrismUI

[English](./README-en.md) | [在线文档](https://prismui.io/docs/zh-CN/docs/index) | [快速开始](https://prismui.io/docs/zh-CN/docs/start/getting-started) | [Agent Skills](https://github.com/Gengxin-Tech/prismui-skills)

PrismUI 是基于 [baidu/amis](https://github.com/baidu/amis) 的独立维护 fork，面向企业应用的 UI Schema 驱动前端框架。项目继续围绕 UI Schema、React 渲染器、组件体系、JS SDK 和可视化编辑能力演进。

PrismUI 不是 baidu/amis 的官方发布渠道。原项目版权和许可声明会继续保留；PrismUI 后续修改由 PrismUI contributors 独立维护。

## 当前状态

- **包名切换**：npm 包已切换到无 scope 的 `prismui-framework` / `prismui-*` 包名；旧 `amis*` 包名不再作为 PrismUI 的发布目标。
- **兼容策略**：UI Schema、渲染器 API、主题样式和 SDK 接入方式优先保持稳定；SDK loader 全局仍可能保留历史 `amisRequire`/`window.amis` 标识。
- **文档口径**：新文档使用 PrismUI 名称；历史说明、上游归属或运行时兼容 API 中仍可能出现 `amis`。
- **维护方式**：采用轻量社区协作模式，贡献默认按对应文件或子包的现有开源许可证授权。

## 能力概览

- 使用 UI Schema 描述页面结构、数据、动作和交互逻辑。
- 提供表单、表格、CRUD、弹窗、流程动作等企业应用常用组件。
- 支持 JS SDK 渐进接入，也支持在 React 工程中直接使用渲染器。
- 提供可视化编辑器能力，让配置、预览和代码协作围绕同一份 UI Schema 展开。
- 保留自定义 renderer、主题和运行时 env 扩展能力，便于接入现有业务系统。

## 快速开始

### npm 包名

安装 PrismUI 包：

```bash
npm install prismui-framework prismui-ui prismui-core
```

PrismUI 7.2 使用 MobX 7 / MST 9。MST 9.0.4 的严格类型检查需要临时声明补丁，npm 项目可在根 `postinstall` 中配置 `prismui-patch-mst`。pnpm 可使用原生 `patchedDependencies`，完整配置见[迁移指南](./docs/zh-CN/start/migration-from-amis.md#prismui-72-的状态库依赖)。

React 工程中使用新的 PrismUI 入口：

```tsx
import 'prismui-framework/lib/themes/cxd.css';
import 'prismui-framework/lib/helper.css';
import 'prismui-framework/sdk/iconfont.css';
import {render as renderUI} from 'prismui-framework';
import {ToastComponent, AlertComponent} from 'prismui-ui';

const schema = {
  type: 'page',
  title: '客户管理',
  body: {
    type: 'crud',
    api: '/api/customers',
    columns: [
      {name: 'company', label: '客户'},
      {name: 'owner', label: '负责人'},
      {name: 'status', label: '阶段'}
    ]
  }
};

const env = {
  fetcher,
  notify,
  jumpTo,
  getModalContainer: () => document.body,
  theme: 'cxd'
};

export function App() {
  return <>
    <ToastComponent theme="cxd" position="top-right" />
    <AlertComponent theme="cxd" />
    {renderUI(schema, {data: {}}, env)}
  </>;
}
```

### JS SDK 接入

```html
<link rel="stylesheet" href="/sdk/sdk.css" />
<link rel="stylesheet" href="/sdk/helper.css" />
<link rel="stylesheet" href="/sdk/iconfont.css" />
<div id="root"></div>
<script src="/sdk/sdk.js"></script>
<script>
  const runtime = prismuiRequire('prismui/embed');
  runtime.embed('#root', schema, {data: {}}, env);
</script>
```

## 仓库结构

```text
packages/prismui-framework             UI Schema 渲染器、SDK 和主包（发布为 prismui-framework）
packages/prismui-core                  数据域、事件、渲染器注册和运行时核心（发布为 prismui-core）
packages/prismui-ui                    基础 UI 组件与主题样式（发布为 prismui-ui）
packages/prismui-formula               表达式和公式能力（发布为 prismui-formula）
packages/prismui-office-viewer         Office 文档预览能力（发布为 prismui-office-viewer）
packages/prismui-editor                可视化编辑器（发布为 prismui-editor）
packages/prismui-editor-core           编辑器核心模型和插件能力（发布为 prismui-editor-core）
packages/prismui-theme-editor-helper   主题编辑辅助能力（发布为 prismui-theme-editor-helper）
packages/prismui-i18n-runtime          PrismUI 多语言运行时
packages/prismui-postcss               PrismUI 编辑器样式处理运行时
packages/vite-plugin-prismui           PrismUI JSON schema 转 React 组件的 Vite 插件（发布为 vite-plugin-prismui）
examples                               文档站和本地示例
scripts/sdk-build                      SDK 构建、契约检查和迁移工具
```

## 本地开发

本仓库使用 npm workspaces。建议使用当前 LTS Node.js 与 npm 7+；如果历史依赖出现 peer dependency 冲突，继续使用 `--legacy-peer-deps`。

```bash
npm i --legacy-peer-deps
npm start
```

启动后访问：

```text
http://127.0.0.1:8888/examples/pages/simple
http://127.0.0.1:8888/packages/prismui-editor/
```

常用检查命令：

```bash
npm run typecheck
npm run stylelint
npm run build
npm test --workspaces
npm run check-sdk-contract
```

单包或单测示例：

```bash
npm test --workspace prismui-framework -- -t <spec-name>
./node_modules/.bin/jest packages/prismui-framework/__tests__/renderers/Form/buttonToolBar.test.tsx
npm run update-snapshot --workspace prismui-framework -- -t <spec-name>
```

## 贡献

欢迎提交 issue、讨论、文档修正、bug fix、组件能力和测试用例。请先阅读 [CONTRIBUTING.md](./CONTRIBUTING.md)。

本项目采用宽松的 inbound = outbound 贡献规则：提交贡献即表示你同意该贡献按其所修改文件或子包适用的同一开源许可证授权。

## 安全问题

请不要在公开 issue 中披露可利用的安全细节。报告方式见 [SECURITY.md](./SECURITY.md)。

## 来源与许可

PrismUI 源自 [baidu/amis](https://github.com/baidu/amis)。原项目版权、许可和 attribution 声明会按适用许可证保留。

仓库主体遵循 Apache-2.0，部分自维护子包另有 MIT 或 ISC 声明：

| 许可证 | 当前子包 |
| --- | --- |
| Apache-2.0 | `prismui-framework`, `prismui-core`, `prismui-ui`, `prismui-office-viewer` |
| MIT | `prismui-formula`, `vite-plugin-prismui` |
| ISC | `prismui-editor`, `prismui-editor-core`, `prismui-theme-editor-helper`, `prismui-i18n-runtime`, `prismui-postcss`, `amis-mock` |

请在再分发源码、npm 包、SDK、镜像或其它产物时保留对应的版权和许可声明。修改源自 Apache-2.0 授权的文件时，也请保留必要的修改说明。
