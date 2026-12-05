---
title: PrismUI 新增组件与增强验收证据
description: 本轮组件吸纳和公共能力增强的浏览器截图证据
---

本页记录 2026-12-06 对本轮新增组件和组件增强进行的浏览器验收截图。截图来自当前分支构建产物，行为测试、类型检查和构建结果见维护者吸纳方案。

## 列编辑器

验证表格列显隐入口和列设置面板，面板包含拖拽排序、固定、列宽、恢复默认和确认取消入口。

![列编辑器表格](/docs/zh-CN/extend/evidence/2026-12-06-adoption/column-settings-table.png)

![列编辑器设置面板](/docs/zh-CN/extend/evidence/2026-12-06-adoption/column-settings-panel.png)

对应行为测试为 `packages/prismui-core/__tests__/store/columnSettings.test.ts` 和 `packages/prismui-framework/__tests__/renderers/Table/columnSettings.test.tsx`。

## JSON 结构值编辑器

验证结构值回显、非法 JSON 草稿、错误提示和重置后的恢复。

![JSON 编辑器初始状态](/docs/zh-CN/extend/evidence/2026-12-06-adoption/json-editor-initial.png)

![JSON 编辑器非法草稿](/docs/zh-CN/extend/evidence/2026-12-06-adoption/json-editor-invalid.png)

![JSON 编辑器重置后](/docs/zh-CN/extend/evidence/2026-12-06-adoption/json-editor-reset.png)

对应行为测试为 `packages/prismui-framework/__tests__/renderers/Form/jsonDataEditor.test.tsx` 和 `jsonDataEditorSchema.test.ts`。

## InputTable Dialog/Drawer 行编辑

验证新增行 Dialog、已有行 Drawer，以及行编辑表格的稳定身份和取消入口。

![InputTable 初始状态](/docs/zh-CN/extend/evidence/2026-12-06-adoption/input-table-initial.png)

![InputTable Dialog 新增](/docs/zh-CN/extend/evidence/2026-12-06-adoption/input-table-dialog-add.png)

![InputTable Drawer 编辑](/docs/zh-CN/extend/evidence/2026-12-06-adoption/input-table-drawer-edit.png)

对应行为测试为 `packages/prismui-framework/__tests__/renderers/Form/inputTableOverlay.test.tsx`。

## Form 外部错误来源

验证外部来源错误注入后，字段错误和未匹配字段摘要同时可见。

![外部错误注入](/docs/zh-CN/extend/evidence/2026-12-06-adoption/external-errors-injected.png)

对应行为测试为 `packages/prismui-core/__tests__/store/form-external-errors.test.ts` 和 `packages/prismui-framework/__tests__/renderers/Form/error-contract.test.tsx`。

## Modal 异步 schema

验证异步 schema 加载期间的弹窗状态和加载完成后的内容归属。

![异步 schema 加载中](/docs/zh-CN/extend/evidence/2026-12-06-adoption/modal-schema-loading.png)

![异步 schema 加载完成](/docs/zh-CN/extend/evidence/2026-12-06-adoption/modal-schema-loaded.png)

对应行为测试为 `packages/prismui-core/__tests__/store/modal-schema.test.ts` 和 `packages/prismui-framework/__tests__/renderers/ModalSchema.test.tsx`。

## 负向验证规则

验证 `notEquals` 阻止不允许的值提交并显示语义化错误消息。

![负向验证提交前](/docs/zh-CN/extend/evidence/2026-12-06-adoption/negative-validation-before.png)

![负向验证阻止提交](/docs/zh-CN/extend/evidence/2026-12-06-adoption/negative-validation-blocked.png)

对应行为测试为 `packages/prismui-core/__tests__/utils/negative-validations.test.ts` 和 `packages/prismui-framework/__tests__/renderers/Form/negativeValidation.test.tsx`。

## 语言与设备环境投影

验证语言切换、设备切换、配置投影和表单输入值保留。

![英文桌面环境](/docs/zh-CN/extend/evidence/2026-12-06-adoption/environment-english-pc.png)

![中文桌面环境](/docs/zh-CN/extend/evidence/2026-12-06-adoption/environment-chinese-pc.png)

![中文移动环境](/docs/zh-CN/extend/evidence/2026-12-06-adoption/environment-chinese-mobile.png)

对应行为测试为 `packages/prismui-core/__tests__/envOverwrite.test.ts`、`packages/prismui-core/__tests__/store/service.test.ts` 和 `packages/prismui-framework/__tests__/renderers/EnvironmentProjection.test.tsx`。

## 证据限制

本轮使用逐步截图作为验收证据。录屏命令因验证环境未安装 `ffmpeg` 未生成录屏文件。截图只记录 UI 状态，异步竞态、重复提交和旧请求失效仍由对应行为测试覆盖。
