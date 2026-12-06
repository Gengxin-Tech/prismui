---
title: JSON 值编辑器
description:
type: 0
group: 表单
---

用于编辑 JSON 数据，表单字段的值为解析后的对象、数组或其他 JSON 值。

## 基本用法

配置 `name` 绑定表单字段，初始值直接放在表单的 `data` 中。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "data": {
    "config": {
      "enabled": true
    }
  },
  "body": [
    {
      "type": "json-data-editor",
      "name": "config",
      "label": "配置"
    }
  ],
  "actions": [
    {"type": "submit", "label": "提交"},
    {"type": "reset", "label": "重置"}
  ]
}
```

在编辑器中输入 `{"enabled": false}` 后，提交数据中的 `config` 为对象 `{"enabled": false}`。

## 允许的数据类型

默认允许对象。通过 `allowValueTypes` 可指定允许的 JSON 类型，包括 `object`、`array`、`string`、`number`、`boolean` 和 `null`。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "data": {
    "rules": [{"name": "required", "enabled": true}]
  },
  "body": [
    {
      "type": "json-data-editor",
      "name": "rules",
      "label": "规则",
      "allowValueTypes": ["object", "array"]
    }
  ]
}
```

数组和 `null` 分别由 `array` 和 `null` 控制。编辑字符串值时，文本需要符合 JSON 字符串语法，例如 `"hello"`。

## 校验与重置

JSON 语法错误或数据类型不符合 `allowValueTypes` 时，组件显示错误并保留草稿，表单提交会被阻止。修正后更新表单字段的值。

清空文本时字段值为 `undefined`，可用 `required: true` 校验必填。数字 `0` 和布尔值 `false` 会按各自类型处理。

表单重置、清空或切换初始化数据时会重新生成编辑文本。父级回传内容相同的值时，保留当前草稿和格式。

## JSON Schema 提示

通过 `jsonSchema` 配置编辑器中的补全提示和诊断。

```schema: scope="body"
{
  "type": "form",
  "data": {
    "config": {"enabled": true, "retries": 3}
  },
  "body": [
    {
      "type": "json-data-editor",
      "name": "config",
      "label": "配置",
      "jsonSchema": {
        "type": "object",
        "properties": {
          "enabled": {"type": "boolean", "description": "是否启用"},
          "retries": {"type": "integer", "minimum": 0}
        },
        "required": ["enabled"]
      }
    }
  ]
}
```

`jsonSchema` 的诊断用于编辑器内提示。表单提交校验包括 JSON 语法、允许的数据类型，以及 `required`、`validations` 等表单项规则。

## 属性表

支持[表单项通用属性](./formitem)和 [Editor 编辑器](./editor)的编辑选项。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `json-data-editor` | 指定为 JSON 值编辑器 |
| name | `string` | | 表单字段名 |
| allowValueTypes | `string[] \| string` | `["object"]` | 允许的数据类型，也支持逗号分隔字符串 |
| jsonSchema | `object` | | JSON Schema 补全提示和诊断配置 |
| options | `object` | | Monaco 编辑选项，详见 Editor |
| allowFullscreen | `boolean` | `true` | 是否允许全屏编辑 |
| readOnly | `boolean` | `false` | 是否只读 |
| static | `boolean` | `false` | 是否使用 JSON 静态展示 |
| resetValue | JSON 值 | `undefined` | 表单清空时使用的值 |

## 事件表

通过 `onEvent` 监听事件，用法详见[事件动作](../../../docs/concepts/event-action)。

| 事件名称 | 事件参数 | 说明 |
| --- | --- | --- |
| change | `value` 解析后的 JSON 值 | 有效内容发生变化时触发，可阻止本次值更新 |
| focus | `value` 当前字段值 | 编辑器获得焦点时触发 |
| blur | `value` 当前字段值 | 编辑器失去焦点时触发 |

## 动作表

| 动作名称 | 动作配置 | 说明 |
| --- | --- | --- |
| setValue | `value` JSON 值 | 更新字段值并显示对应的 JSON 文本 |
| clear | - | 清空字段值和编辑草稿 |
| reset | - | 恢复表单初始化时的值 |
| focus | - | 使编辑器获得焦点 |
