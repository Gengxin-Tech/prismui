---
title: 移动端展现
---

## 移动端原生 UI

PrismUI 会默认在移动端下使用仿原生 UI 的展现，比如日期选择会从底部弹出。

由于这个仿原生 UI 是新开发的组件，有些 PC 版本的高级配置功能还不支持，比如 select 下的搜索过滤等，如果需要这些功能，可以先通过 props 里的 `useMobileUI` 属性关闭。

方法 1：全局关闭

```js
prismui.embed(
  '#root',
  {
    // PrismUI schema
  },
  {
    // 这里是初始 props
  },
  {
    theme: 'antd',
    useMobileUI: false
  }
);
```

方法 2：针对某个组件进行关闭

```json
{
  "type": "select",
  "useMobileUI": false
}
```

## 移动端定制配置

有时候我们需要在移动端下展示不同效果，可以通过 `mobile` 属性来在移动端下覆盖部分属性。

```schema: scope="body"
{
  "type": "form",
  "body": [{
    "name": "email",
    "type": "input-email",
    "label": "邮箱：",
    "mobile": {
      "name": "phone",
      "type": "input-text",
      "label": "电话：",
      "validations": {
        "isPhoneNumber": true
      }
    }
  }]
}
```

请点击上方切换到移动端预览效果。

`mobile` 可以放在表单、表单项等 UI 配置节点上，覆盖当前节点的属性。例如，放在 `form` 上可以替换整个 `body`。

```schema: scope="body"
{
  "type": "form",
  "body": [{
    "name": "email",
    "type": "input-email",
    "label": "邮箱："
  }],
  "mobile": {
    "body": [{
      "name": "phone",
      "type": "input-text",
      "label": "电话：",
      "validations": {
        "isPhoneNumber": true
      }
    }]
  }
}
```

默认按页面宽度判断设备，桌面浏览器的窄视口也会采用 `mobile` 配置。宿主可通过 `env.isMobile()` 指定设备，返回 `true` 采用 `mobile`，返回 `false` 采用 `pc`。`pc` 对象可用于配置桌面端专用属性。

```javascript
renderPrismUI(schema, {}, {
  isMobile: () => false
});
```

切换设备后重新渲染根节点即可更新配置。设备覆写应用于 UI 配置位置，`data.mobile`、`value.mobile` 等业务字段保持各自的值。设备和语言配置的组合方式见[设备与语言配置组合](./i18n#设备与语言配置组合)。
