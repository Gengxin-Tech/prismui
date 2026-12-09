---
title: 快速开始
description:
---

PrismUI 有两种使用方法：

- [JS SDK](#SDK)，可以用在任意页面中
- [React](#react)，可以用在 React 项目中

SDK 版本适合对前端或 React 不了解的开发者，它不依赖 npm 及 webpack，可以像 Vue/jQuery 那样外链代码就能使用。

## SDK

下载方式：

1. github 的 [releases](https://github.com/Gengxin-Tech/prismui/releases)，文件是 sdk.tar.gz。
1. 使用 `npm i prismui-framework` 来下载，在 `node_modules\prismui-framework\sdk` 目录里就能找到。

新建一个 hello.html 文件，内容如下：

```html
<!DOCTYPE html>
<html lang="zh">
  <head>
    <meta charset="UTF-8" />
    <title>PrismUI demo</title>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1, maximum-scale=1"
    />
    <meta http-equiv="X-UA-Compatible" content="IE=Edge" />
    <link rel="stylesheet" href="sdk.css" />
    <link rel="stylesheet" href="helper.css" />
    <link rel="stylesheet" href="iconfont.css" />
    <!-- 这是默认主题所需的，如果是其他主题则不需要 -->
    <!-- 从 1.1.0 开始 sdk.css 将不支持 IE11；如果要支持 IE11，只能使用静态 CSS 降级文件，并把前面的 sdk.css 删掉 -->
    <!-- <link rel="stylesheet" href="sdk-ie11.css" /> -->
    <!-- 不过当前项目几乎没测试过 IE 11 下的效果，所以可能有细节功能用不了，如果发现请报 issue -->
    <style>
      html,
      body,
      .app-wrapper {
        position: relative;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
      }
    </style>
  </head>
  <body>
    <div id="root" class="app-wrapper"></div>
    <script src="sdk.js"></script>
    <script type="text/javascript">
      (function () {
        let prismui = prismuiRequire('prismui/embed');
        // 通过替换下面这个配置来生成不同页面
        let prismuiJSON = {
          type: 'page',
          title: '表单页面',
          body: {
            type: 'form',
            mode: 'horizontal',
            api: '/saveForm',
            body: [
              {
                label: 'Name',
                type: 'input-text',
                name: 'name'
              },
              {
                label: 'Email',
                type: 'input-email',
                name: 'email'
              }
            ]
          }
        };
        let prismuiScoped = prismui.embed('#root', prismuiJSON);
      })();
    </script>
  </body>
</html>
```

### 切换主题

jssdk 版本默认使用 `sdk.css`（cxd 主题）。如果要使用其它主题，需要先加载对应主题 CSS，再在 js 渲染第四个参数里传入 `theme`。`theme` 决定 `[data-prismui-theme]` 的主题作用域，组件 DOM 主类名仍是稳定的 `.prismui-*`。

```js
prismui.embed(
  '#root',
  {
    // PrismUI schema
  },
  {
    // 这里是初始 props
  },
  // 注意是第四个参数
  {
    theme: 'antd'
  }
);
```

> `cxd.css`、`antd.css`、`dark.css` 是主题包文件名，不代表新样式应该写成 `.prismui-*`、`.antd-*` 或 `.dark-*` 选择器。业务覆写请优先使用 `--prismui-*` token、`.prismui-*` 稳定组件类名和 `[data-prismui-theme]` 作用域。

### 初始值

可以通过 props 里的 data 属性来赋予 PrismUI 顶层数据域的值，类似下面的例子。

> 3.1.0 开始可以传入 context 数据，无论哪层都可以使用到这个里面的数据。适合用来传递一些平台数据。

```js
let prismui = prismuiRequire('prismui/embed');
let prismuiJSON = {
  type: 'page',
  body: {
    type: 'tpl',
    tpl: '${myData}'
  }
};
let prismuiScoped = prismui.embed('#root', prismuiJSON, {
  data: {
    myData: 'PrismUI'
  },
  context: {
    prismuiUser: {
      id: 1,
      name: 'test user'
    }
  }
});
```

### 控制 PrismUI 的行为

`prismui.embed` 函数还支持以下配置项来控制 PrismUI 的行为，比如在 fetcher 的时候加入自己的处理逻辑，这些函数参数的说明在后面 React 中也有介绍。

```js
let prismuiScoped = prismui.embed(
  '#root',
  prismuiJSON,
  {
    // 这里是初始 props，一般不用传。
    // locale: 'en-US' // props 中可以设置语言，默认是中文
  },
  {
    // 下面是一些可选的外部控制函数
    // 在 sdk 中可以不传，用来实现 ajax 请求，但在 npm 中这是必须提供的
    // fetcher: (url, method, data, config) => {},
    // 全局 api 请求适配器
    // 另外在 PrismUI 配置项中的 api 也可以配置适配器，针对某个特定接口单独处理。
    //
    // requestAdaptor(api) {
    //   // 支持异步，可以通过 api.mockResponse 来设置返回结果，跳过真正的请求发送
    //   // 此功能自定义 fetcher 的话会失效
    //   // api.context 中包含发送请求前的上下文信息
    //   return api;
    // }
    //
    // 全局 api 适配器。
    // 另外在 PrismUI 配置项中的 api 也可以配置适配器，针对某个特定接口单独处理。
    // responseAdaptor(api, payload, query, request, response) {
    //   return payload;
    // }
    //
    // 用来接管页面跳转，比如用 location.href 或 window.open，或者自己实现 PrismUI 配置更新
    // jumpTo: to => { location.href = to; },
    //
    // 用来实现地址栏更新
    // updateLocation: (to, replace) => {},
    //
    // 用来判断是否目标地址当前地址。
    // isCurrentUrl: url => {},
    //
    // 用来配置弹窗等组件的挂载位置
    // getModalContainer: () => document.getElementsByTagName('body')[0],
    //
    // 用来实现复制到剪切板
    // copy: content => {},
    //
    // 用来实现通知
    // notify: (type, msg) => {},
    //
    // 用来实现提示
    // alert: content => {},
    //
    // 用来实现确认框。
    // confirm: content => {},
    //
    // 主题，默认是 default。使用其它主题时需要同时引用对应主题 CSS。
    // 组件 DOM 主类名保持 .prismui-*，主题身份通过 data-prismui-theme 表达。
    // theme: 'antd'
    //
    // 用来实现用户行为跟踪，详细请查看左侧高级中的说明
    // tracker: (eventTracker) => {},
    //
    // Toast提示弹出位置，默认为'top-center'
    // toastPosition: 'top-right' | 'top-center' | 'top-left' | 'bottom-center' | 'bottom-left' | 'bottom-right' | 'center'
  }
);
```

同时返回的 `prismuiScoped` 对象可以获取到 PrismUI 渲染的内部信息，它有如下方法：

`getComponentByName(name)` 用于获取渲染出来的组件，比如下面的示例

```json
{
  "type": "page",
  "name": "page1",
  "title": "表单页面",
  "body": {
    "type": "form",
    "name": "form1",
    "body": [
      {
        "label": "Name",
        "type": "input-text",
        "name": "name1"
      }
    ]
  }
}
```

可以通过 `prismuiScoped.getComponentByName('page1.form1').getValues()` 来获取到所有表单的值，需要注意 page 和 form 都需要有 name 属性。

还可以通过 `prismuiScoped.getComponentByName('page1.form1').setValues({'name1': 'othername'})` 来修改表单中的值。

### 调用 PrismUI 动作

可以通过 `prismuiScoped.doAction(actions, ctx)` 来调用 PrismUI 中的通用动作和目标组件的动作。了解事件动作机制可以查看[事件动作](../../docs/concepts/event-action)。参数说明如下：

- `actions`：动作列表，支持执行单个或多个动作
- `ctx`：上下文，它可以为动作配置补充上下文数据，例如下面`toast`动作中`msg`配置中的`${myName}`就来自于补充上下文`ctx`

下面的例子中依次执行了`toast提示`、`ajax请求`、`dialog弹窗`、`给目标组件赋值`动作。

```js
prismuiScoped.doAction(
  [
    {
      actionType: 'toast',
      args: {
        msg: '${prismuiUser.name}, ${myName}'
      }
    },
    {
      actionType: 'ajax',
      api: {
        url: 'https://3xsw4ap8wah59.cfc-execute.bj.baidubce.com/api/amis-mock/mock2/form/saveForm',
        method: 'post'
      }
    },
    {
      actionType: 'dialog',
      dialog: {
        type: 'dialog',
        title: '弹窗',
        body: [
          {
            type: 'tpl',
            tpl: '<p>对，你打开了弹窗</p>',
            inline: false
          }
        ]
      }
    },
    {
      actionType: 'setValue',
      componentId: 'name',
      args: {
        value: '${myName}'
      }
    }
  ],
  {
    myName: 'PrismUI'
  }
);
```

### 更新属性

可以通过 prismuiScoped 对象的 updateProps 方法来更新下发到 PrismUI 的属性。

```ts
prismuiScoped.updateProps(
  {
    // 新的属性对象
  } /*, () => {} 更新回调 */
);
```

### 更新配置

可以通过 prismuiScoped 对象的 udpateSchema 方法来更新更新内容配置。

```js
let prismuiJSON = {
  type: 'page',
  body: [
    'inital string',

    {
      type: 'button',
      label: 'Change',
      onClick: handleChange
    }
  ]
};
let prismuiScoped = prismui.embed('#root', prismuiJSON);

function handleChange() {
  const schema = {
    ...prismuiJSON,
    body: ['changed']
  };
  prismuiScoped.updateSchema(schema);
}
```

### 多页模式

默认 PrismUI 渲染是单页模式，如果想实现多页应用，请使用 [app 渲染器](../../components/app)。

### Hash 路由

默认 JSSDK 不是 hash 路由，如果你想改成 hash 路由模式，请查看此处代码实现。只需要修改 `env.isCurrentUrl`、`env.jumpTo` 和 `env.updateLocation` 这几个方法，并在路由切换的时候，通过 prismuiScoped 对象的 `updateProps` 方法，更新 `location` 属性即可。

参考：https://github.com/Gengxin-Tech/prismui/blob/master/examples/app/index.jsx

### 销毁

如果是单页应用，在离开当前页面的时候通常需要销毁实例，可以通过 unmount 方法来完成。

```ts
prismuiScoped.unmount();
```

## vue

可以基于 SDK 版本封装成 component 供 Vue 使用；历史上游 Vue 示例仍可作为封装思路参考：https://github.com/aisuda/vue2-amis-demo

## react

React 初始项目可以按本文示例自行搭建；历史上游 starter 仍可作为 webpack 结构参考：<https://github.com/aisuda/amis-react-starter>。

如果在已有项目中，React 版本需要是 `>=18.0.0`，mobx 需要 `^4.5.0`。

当前版本支持 React 18 及以上版本。

### 安装

```
npm i prismui-framework prismui-ui prismui-core
```

PrismUI 7.2 使用 MobX 7 / MST 9。MST 9.0.4 的严格类型检查需要应用临时声明补丁。npm 项目在根 `postinstall` 中配置 `prismui-patch-mst`，pnpm 可使用原生 `patchedDependencies`。配置和已有安装脚本的合并方式见[迁移指南](./migration-from-amis#prismui-72-的状态库依赖)。

### webpack 配置参考

如果要使用代码编辑器，需要 `monaco-editor-webpack-plugin` 插件。PrismUI 7.2.3 使用 `monaco-editor@0.33.0`，Webpack 项目请使用 7.x 插件，例如 `monaco-editor-webpack-plugin@7.1.1`。项目直接安装 Monaco 或为它配置解析别名时，也应统一到 `0.33.0`。

```bash
npm i -D monaco-editor-webpack-plugin@7.1.1
```

```javascript
const path = require('path');
const MonacoWebpackPlugin = require('monaco-editor-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const {CleanWebpackPlugin} = require('clean-webpack-plugin');
const ForkTsCheckerWebpackPlugin = require('fork-ts-checker-webpack-plugin');

module.exports = {
  mode: 'development',
  entry: {
    index: './src/index.tsx'
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: [
          {
            loader: 'ts-loader',
            options: {
              transpileOnly: true
            }
          }
        ],
        exclude: /node_modules/
      },
      {
        test: /\.woff2?(\?v=[0-9]\.[0-9]\.[0-9])?$/,
        use: 'url-loader?limit=10000'
      },
      {
        test: /\.(ttf|eot|svg)(\?[\s\S]+)?$/,
        use: 'file-loader'
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader']
      },
      {
        test: /\.ttf$/,
        use: ['file-loader']
      }
    ]
  },
  plugins: [
    new CleanWebpackPlugin({cleanStaleWebpackAssets: false}),
    new HtmlWebpackPlugin({
      template: 'src/index.html'
    }),
    new MonacoWebpackPlugin(),
    new ForkTsCheckerWebpackPlugin()
  ],
  resolve: {
    extensions: ['.tsx', '.ts', '.js', '.html']
  },
  output: {
    filename: '[name].bundle.js',
    publicPath: '/'
  }
};
```

### 主题样式

目前主要支持两个主题：`cxd（云舍）` 和 `antd（仿 Antd）`

1. 引入样式文件：

html 中引入：

```html
<link href="./node_modules/prismui-framework/lib/themes/cxd.css" />
<link href="./node_modules/prismui-framework/lib/helper.css" />
<link href="./node_modules/prismui-framework/sdk/iconfont.css" />
<!-- 或 <link href="./node_modules/prismui-framework/lib/themes/antd.css" /> -->
```

js 中引入：

```js
import 'prismui-framework/lib/themes/cxd.css';
import 'prismui-framework/lib/helper.css';
import 'prismui-framework/sdk/iconfont.css';
// 或 import 'prismui-framework/lib/themes/antd.css';
```

> 上面只是示例，请根据自己的项目结构调整引用路径。
> 如果要支持 IE11，只能引入对应的静态 CSS 降级文件，例如 `prismui-framework/lib/themes/cxd-ie11.css`；IE11 不支持基于 CSS 变量的动态 token 主题切换。

2. 渲染器使用配置主题

```js
renderPrismUI(
  {
    type: 'page',
    title: '简单页面',
    body: '内容'
  },
  {
    // props
  },
  {
    // env...
    theme: 'cxd' // 选择主题；DOM 主类名仍是 .prismui-*
  }
);
```

### 使用指南

可以在 React Component 这么使用（TypeScript）。

1. 安装部分示例需要的插件库

```
npm i axios copy-to-clipboard
```

> 为了方便示例，上面选用了我们常用几个插件库，你完全可以选择自己喜欢的插件并重新实现

2. 代码实现（React Typescript）

```tsx
import * as React from 'react';
import axios from 'axios';
import copy from 'copy-to-clipboard';

import {render as renderPrismUI} from 'prismui-framework';
import {ToastComponent, AlertComponent, alert, confirm, toast} from 'prismui-ui';

class MyComponent extends React.Component<any, any> {
  render() {
    let prismuiScoped;
    let theme = 'cxd';
    let locale = 'zh-CN';

    // 请勿使用 React.StrictMode，目前还不支持
    return (
      <div>
        <p>通过 PrismUI 渲染页面</p>
        <ToastComponent
          theme={theme}
          key="toast"
          position={'top-right'}
          locale={locale}
        />
        <AlertComponent theme={theme} key="alert" locale={locale} />
        {renderPrismUI(
          {
            // 这里是 PrismUI 的 JSON 配置。
            type: 'page',
            title: '简单页面',
            body: '内容'
          },
          {
            // props...
            // locale: 'en-US' // 请参考「多语言」的文档
            // scopeRef: (ref: any) => (prismuiScoped = ref)  // 功能和前面 SDK 的 prismuiScoped 一样
          },
          {
            // 下面三个接口必须实现
            fetcher: ({
              url, // 接口地址
              method, // 请求方法 get、post、put、delete
              data, // 请求数据
              responseType,
              config, // 其他配置
              headers // 请求头
            }: any) => {
              config = config || {};
              config.withCredentials = true;
              responseType && (config.responseType = responseType);

              if (config.cancelExecutor) {
                config.cancelToken = new (axios as any).CancelToken(
                  config.cancelExecutor
                );
              }

              config.headers = headers || {};

              if (method !== 'post' && method !== 'put' && method !== 'patch') {
                if (data) {
                  config.params = data;
                }

                return (axios as any)[method](url, config);
              } else if (data && data instanceof FormData) {
                config.headers = config.headers || {};
                config.headers['Content-Type'] = 'multipart/form-data';
              } else if (
                data &&
                typeof data !== 'string' &&
                !(data instanceof Blob) &&
                !(data instanceof ArrayBuffer)
              ) {
                data = JSON.stringify(data);
                config.headers = config.headers || {};
                config.headers['Content-Type'] = 'application/json';
              }

              return (axios as any)[method](url, data, config);
            },
            isCancel: (value: any) => (axios as any).isCancel(value),
            copy: content => {
              copy(content);
              toast.success('内容已复制到粘贴板');
            },
            theme

            // 后面这些接口可以不用实现

            // 默认是地址跳转
            // jumpTo: (
            //   location: string /*目标地址*/,
            //   action: any /* action对象*/
            // ) => {
            //   // 用来实现页面跳转, actionType:link、url 都会进来。
            // },

            // updateLocation: (
            //   location: string /*目标地址*/,
            //   replace: boolean /*是replace，还是push？*/
            // ) => {
            //   // 地址替换，跟 jumpTo 类似
            // },

            // getModalContainer: () => {
            //   // 弹窗挂载的 DOM 节点
            // },

            // isCurrentUrl: (
            //   url: string /*url地址*/,
            // ) => {
            //   // 用来判断是否目标地址当前地址
            // },

            // notify: (
            //   type: 'error' | 'success' /**/,
            //   msg: string /*提示内容*/
            // ) => {
            //   toast[type]
            //     ? toast[type](msg, type === 'error' ? '系统错误' : '系统消息')
            //     : console.warn('[Notify]', type, msg);
            // },
            // alert,
            // confirm,
            // tracker: (eventTracke) => {}
          }
        )}
      </div>
    );
  }
}
```

render 有三个参数，后面会详细说明这三个参数内的属性

```js
(schema, props, env) => JSX.Element;
```

### schema

即页面配置，请前往 [配置与组件](../concepts/schema) 了解

### props

一般都用不上，如果你想传递一些数据给渲染器内部使用，可以传递 data 数据进去。如：

```jsx
() =>
  renderPrismUI(schema, {
    data: {
      username: 'PrismUI'
    }
  });
```

这样，内部所有组件都能拿到 `username` 这个变量的值。当然，这里的 key 并不一定必须是 data , 你也可以是其它 key，但必须配合 schema 中的 `detectField` 属性一起使用。 如：

```jsx
() =>
  renderPrismUI(
    {
      //其它配置
      detectField: 'somekey'
    },
    {
      somekey: {
        username: 'PrismUI'
      }
    }
  );
```

### env

环境变量，可以理解为这个渲染器工具的配置项，需要 PrismUI 使用者实现部分接口。它有下面若干参数：

#### fetcher（必须实现）

接口请求器，实现该函数才可以实现 ajax 发送，函数签名如下：

```ts
(config: {
  url; // 接口地址
  method; // 请求方法 get、post、put、delete
  data; // 请求数据
  responseType;
  config; // 其他配置
  headers; // 请求头
}) => Promise<fetcherResult>;
```

> 你可以使用任何你喜欢的 ajax 请求库来实现这个接口

#### notify

```ts
(type: string, msg: string) => void
```

用来实现消息提示。

#### alert

```ts
(msg: string) => void
```

用来实现警告提示。

#### confirm

```ts
(msg: string) => boolean | Promise<boolean>;
```

用来实现确认框。返回 boolean 值

#### jumpTo

```ts
(to: string, action?: Action, ctx?: object) => void
```

用来实现页面跳转，因为不清楚所在环境中是否使用了 spa 模式，所以用户自己实现吧。

#### updateLocation

```ts
(location: any, replace?: boolean) => void
```

地址替换，跟 jumpTo 类似。

#### blockRouting

设置阻止路由跳转的钩子函数，用来实现 form 未保存提前离开时出现确认框。

```ts
(fn: (nextLocation:any) => void | string) => () => void;
```

#### theme: string

目前支持的主题包括：`cxd`、`ang`、`antd` 和 `dark`；`default` 作为 cxd 的兼容别名。

#### isCurrentUrl

```ts
(link: string) => boolean;
```

判断目标地址是否为当前页面。

#### copy

```ts
(contents: string, options?: {silent: boolean, format?: string})
```

用来实现内容复制，其中 `format` 可以为 text/html，或 text/plain

#### tracker

用户行为跟踪，请参考[这里](../extend/tracker)

#### session

默认为 'global'，决定 store 是否为全局共用的，如果想单占一个 store，请设置不同的值。

#### getModalContainer

```ts
() => HTMLElement;
```

用来决定弹框容器。

#### loadRenderer

```ts
(schema: any, path: string) => Promise<Function>;
```

可以通过它懒加载自定义组件，比如： https://github.com/Gengxin-Tech/prismui/blob/master/packages/prismui-core/__tests__/factory.test.tsx#L64-L91。

#### affixOffsetTop: number

固顶间距，当你的有其他固顶元素时，需要设置一定的偏移量，否则会重叠。

> 3.5.0 及以上版本请直接通过外层设置 `--affix-offset-top` css 变量。

#### affixOffsetBottom: number

固底间距，当你的有其他固底元素时，需要设置一定的偏移量，否则会重叠。

> 3.5.0 及以上版本请直接通过外层设置 `--affix-offset-bottom` css 变量。

#### richTextToken: string

内置 rich-text 为 frolaEditor，想要使用，请自行购买，或者用免费的 Tinymce，不设置 token 默认就是 Tinymce。

#### hideValidateFailedDetail: boolean

Form 表单验证失败时在 notify 消息提示中是否隐藏详细信息，默认展示，设置为 true 时隐藏

#### replaceText

> 1.5.0 及以上版本

可以用来实现变量替换及多语言功能，比如下面的例子

```javascript
let prismuiScoped = prismui.embed(
  '#root',
  {
    type: 'page',
    body: {
      type: 'service',
      api: 'service/api'
    }
  },
  {},
  {
    replaceText: {
      service: 'http://localhost'
    }
  }
);
```

它会替换 `api` 里的 `service` 字符串

#### replaceTextIgnoreKeys

> 1.5.0 及以上版本

和前面的 `replaceText` 配合使用，某些字段会禁用文本替换，默认有以下：

```
type, name, mode, target, reload
```

如果发现有字段被意外替换了，可以通过设置这个属性来避免

通过字符串数组或者函数来过滤字段，比如：

```javascript
let prismuiScoped = prismui.embed(
  '#root',
  {
    type: 'page',
    body: {
      type: 'service',
      api: 'service/api'
    }
  },
  {},
  {
    replaceText: {
      service: 'http://localhost'
    },
    // replaceTextIgnoreKeys: ['api']，
    replaceTextIgnoreKeys: key => key === 'api'
  }
);
```

#### toastPosition

Toast 提示弹出位置，默认为`'top-center'`。
支持的属性值有：

```
'top-right' | 'top-center' | 'top-left' | 'bottom-center' | 'bottom-left' | 'bottom-right' | 'center'
```

#### loadChartExtends

可以用来加载 echarts 插件，首次加载 echarts 完毕后调用，支持异步返回一个 promise 即可。

#### loadTinymcePlugin

可以用来加载 tinymce 插件，每次渲染 tinymce 的时候执行，可以用来加载 tinymce 插件。
