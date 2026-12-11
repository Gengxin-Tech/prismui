# 贡献指南

感谢你参与 PrismUI。这个项目采用轻量社区协作方式，目标是在保留 baidu/amis 兼容性的同时，让 UI Schema、渲染器、SDK 和编辑器继续稳定演进。

## 贡献许可

本项目采用 inbound = outbound：提交贡献即表示你同意该贡献按其所修改文件或子包适用的同一开源许可证授权。

这意味着：

- 修改 Apache-2.0 授权代码时，你的贡献按 Apache-2.0 授权。
- 修改 MIT 或 ISC 子包时，你的贡献按该子包当前许可证授权。
- 不需要额外签署 CLA。
- 当前不强制 DCO sign-off；如果你愿意保留 `Signed-off-by` 也可以。
- 请保留原有版权、许可和 attribution 声明。修改源自 Apache-2.0 的文件时，请保留必要的修改说明。

## 开始之前

适合直接提交 PR 的改动：

- 文档修正、示例补充、类型修正和小型 bug fix。
- 覆盖现有行为的测试用例。
- 与现有架构一致的小型组件能力增强。

建议先开 issue 讨论的改动：

- 包名迁移、构建系统、SDK 输出契约、主题体系或编辑器插件机制。
- 可能改变 UI Schema 兼容性的行为。
- 大范围重构、删除旧 API、调整发布流程或许可证说明。

## 本地开发

```bash
npm i --legacy-peer-deps
npm start
```

根项目的 `postinstall` 会执行 MST 9.0.4 声明补丁。使用 `--ignore-scripts` 安装时，在检查和构建前运行 `npm run postinstall`。命令验证精确版本和文件 SHA，仅修正类型声明，支持重复执行。补丁和命令随 `prismui-core` 发布，消费者安装配置见迁移指南。

常用入口：

```text
http://127.0.0.1:8888/examples/pages/simple
http://127.0.0.1:8888/packages/prismui-editor/
```

## 提交前检查

按改动范围选择检查命令，不要求所有 PR 都跑完整构建，但影响公共 API、SDK、主题或编辑器的改动应补足对应验证。

```bash
npm run typecheck
npm run stylelint
npm test --workspaces
npm run build
```

SDK 相关改动还应运行：

```bash
npm run check-sdk-contract
npm run check-sdk-rollup-entry
npm run check-sdk-theme-css
```

单测示例：

```bash
npm test --workspace prismui-framework -- -t <spec-name>
./node_modules/.bin/jest packages/prismui-framework/__tests__/renderers/Form/buttonToolBar.test.tsx
npm run update-snapshot --workspace prismui-framework -- -t <spec-name>
```

## PR 要求

- 保持改动聚焦，一个 PR 解决一个问题或一组紧密相关的问题。
- 说明用户可见影响、兼容性影响和验证方式。
- 修改行为时补充测试；无法补测试时说明原因和人工验证步骤。
- 不要顺手重排无关文件、批量格式化无关代码或删除历史许可声明。
- 包名或发布路径如有迁移，文档应以 release notes 已确认的信息为准；不要预设 `amis-*` 会批量改成 `prismui-*`。

## 异常与失败用例

内部异常使用 `Error` 或现有子类，例如 `ServerError`、`ValidateError`、`FormulaError`。Promise 拒绝也遵循这一约定，错误应包含可用于诊断的消息。包装错误时保留调用方需要的状态码、取消标记、响应信息和原始原因。

校验函数返回字符串消息、返回 `false` 等行为按各接口的既有契约处理。外部 fetcher、SDK 和自定义校验器可能提供历史错误格式，需要在对应边界验证兼容性。

- 常规失败用例使用 `Error` 或对应的错误子类，取消用例在错误对象上保留取消标记。
- 历史字符串等外部输入使用明确命名的兼容用例。需要关闭语法规则时，仅针对该行，并注明兼容的输入契约。
- 异步失败用例应等待返回的 Promise，验证拒绝原因、状态恢复和必要的错误元数据。
- 依赖升级先以当前支持版本上的正式行为用例为基线。针对第三方库构造的边界复现保存在 `tmp/`，另行评估其对真实调用路径的影响。

提交前运行异常语法检查。该命令检查源码及测试中的字面量异常和 Promise 拒绝，不替代类型检查与行为测试。

检查范围为 `packages` 中自有源码和单测。内嵌的 `saxes.ts` 解析器保留上游 lint 上下文。

```bash
npm run check:errors
```

## Commit 和分支

分支名建议使用：

```text
feat/<short-name>
fix/<short-name>
docs/<short-name>
chore/<short-name>
```

提交信息尽量写清楚动机，例如：

```text
fix: keep toast className when rendering close icon
docs: describe PrismUI package migration plan
```

## 正式发布

正式发布只能从 `master` 进行。先将已验收的变更合入并推送 `master`，再在该提交上创建新的版本标签。标签触发的 workflow 必须确认发布提交等于远程 `master` 当前提交。手动发布也必须选择 `master`。本地 `--allow-local` 不豁免分支检查。

已经发布的版本和标签保持原位。合并已发布变更不会重新打标签或重新发布相同 npm 版本。候选构建和打包可以在开发分支进行，正式发布沿现有 `npm-publish.yml` 执行。

## 兼容性原则

- 优先保持 UI Schema 的向后兼容。
- 不引入绕过主渲染器、数据域、事件系统或 SDK loader 的平行机制。
- 修改默认行为时，尽量提供迁移说明或兼容路径。
- 公共 API、样式类名、SDK 文件名和资源路径都视为兼容性表面。

## 安全问题

不要在公开 issue 或 PR 中披露可利用细节。请按 [SECURITY.md](./SECURITY.md) 报告。
