# 新增组件与增强验收证据

本目录保存 2026-12-06 对本轮新增组件和组件增强进行的浏览器截图。截图来自当前分支构建产物，行为测试、类型检查和构建结果见上级吸纳方案。

| 能力 | 截图 |
| --- | --- |
| 列编辑器 | [表格](./2026-12-06-adoption/column-settings-table.png)、[设置面板](./2026-12-06-adoption/column-settings-panel.png) |
| JSON 结构值编辑器 | [初始](./2026-12-06-adoption/json-editor-initial.png)、[非法草稿](./2026-12-06-adoption/json-editor-invalid.png)、[重置后](./2026-12-06-adoption/json-editor-reset.png) |
| InputTable Dialog/Drawer | [初始](./2026-12-06-adoption/input-table-initial.png)、[Dialog 新增](./2026-12-06-adoption/input-table-dialog-add.png)、[Drawer 编辑](./2026-12-06-adoption/input-table-drawer-edit.png) |
| Form 外部错误来源 | [注入前](./2026-12-06-adoption/external-errors-before.png)、[注入后](./2026-12-06-adoption/external-errors-injected.png)、[提交阻止](./2026-12-06-adoption/external-errors-submit-blocked.png) |
| Modal 异步 schema | [加载中](./2026-12-06-adoption/modal-schema-loading.png)、[加载完成](./2026-12-06-adoption/modal-schema-loaded.png) |
| 负向验证规则 | [提交前](./2026-12-06-adoption/negative-validation-before.png)、[阻止提交](./2026-12-06-adoption/negative-validation-blocked.png) |
| 语言与设备投影 | [英文桌面](./2026-12-06-adoption/environment-english-pc.png)、[中文桌面](./2026-12-06-adoption/environment-chinese-pc.png)、[中文移动](./2026-12-06-adoption/environment-chinese-mobile.png) |

录屏命令因验证环境未安装 `ffmpeg` 未生成录屏。截图只记录 UI 状态，异步竞态、重复提交和旧请求失效由对应行为测试覆盖。
