---
title: JSON 值编辑器
description:
type: 0
group: 表单
---

`json-data-editor` 编辑 JSON 并向表单输出结构值。默认允许对象，`allowValueTypes` 可选择数组、字符串、数字、布尔值和 null。

```schema: scope="body"
{
  "type": "form",
  "data": {"config": {"enabled": true}},
  "body": [
    {
      "type": "json-data-editor",
      "name": "config",
      "label": "配置",
      "allowValueTypes": ["object", "array"]
    }
  ]
}
```

非法语法和禁止的类型会保留当前草稿，并阻止表单提交。修正后输出解析后的值。清空文本输出 undefined，必填由 `required` 校验。表单重置、清空以及所属记录的初始化数据变化会重建草稿。父级回显同一值时保留编辑格式。

`jsonSchema` 提供当前 Monaco model 的提示和诊断。该配置更新、model 切换和组件卸载时会更新或释放对应记录。表单提交校验包括 JSON 语法、允许类型和通用表单验证规则。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | string | json-data-editor | 组件类型 |
| name | string | | 表单字段名 |
| allowValueTypes | string[] | `["object"]` | 可选 object、array、string、number、boolean、null，兼容逗号分隔字符串 |
| jsonSchema | object | | Monaco JSON Schema 提示和诊断 |
| options | object | | Monaco 编辑选项，沿用 Editor |
| allowFullscreen | boolean | true | 允许全屏编辑 |
| readOnly | boolean | false | 只读编辑 |
| static | boolean | false | 使用 JSON 静态展示 |
| resetValue | JSON 值 | undefined | 清空表单时使用的值 |

事件沿用 `change`、`focus` 和 `blur`。`change` 的 value 为解析后的 JSON 值。组件动作支持 `clear`、`reset`、`focus` 和 `setValue`。
