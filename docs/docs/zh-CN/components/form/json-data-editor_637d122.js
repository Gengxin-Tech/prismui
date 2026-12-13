amis.define('docs/zh-CN/components/form/json-data-editor.md', function(require, exports, module, define) {

  module.exports = {
    "title": "JSON 值编辑器",
    "description": null,
    "type": 0,
    "group": "表单",
    "html": "<div class=\"markdown-body\"><p>用于编辑 JSON 数据，表单字段的值为解析后的对象、数组或其他 JSON 值。</p>\n<h2><a class=\"anchor\" name=\"%E5%9F%BA%E6%9C%AC%E7%94%A8%E6%B3%95\" href=\"#%E5%9F%BA%E6%9C%AC%E7%94%A8%E6%B3%95\" aria-hidden=\"true\"><svg aria-hidden=\"true\" class=\"octicon octicon-link\" height=\"16\" version=\"1.1\" viewBox=\"0 0 16 16\" width=\"16\"><path d=\"M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z\"></path></svg></a>基本用法</h2><p>配置 <code>name</code> 绑定表单字段，初始值直接放在表单的 <code>data</code> 中。</p>\n</div><div class=\"prismui-preview\" style=\"min-height: undefinedpx\"><script type=\"text/schema\"  scope=\"body\">{\n  \"type\": \"form\",\n  \"debug\": true,\n  \"data\": {\n    \"config\": {\n      \"enabled\": true\n    }\n  },\n  \"body\": [\n    {\n      \"type\": \"json-data-editor\",\n      \"name\": \"config\",\n      \"label\": \"配置\"\n    }\n  ],\n  \"actions\": [\n    {\"type\": \"submit\", \"label\": \"提交\"},\n    {\"type\": \"reset\", \"label\": \"重置\"}\n  ]\n}\n</script></div><div class=\"markdown-body\">\n<p>在编辑器中输入 <code>{&quot;enabled&quot;: false}</code> 后，提交数据中的 <code>config</code> 为对象 <code>{&quot;enabled&quot;: false}</code>。</p>\n<h2><a class=\"anchor\" name=\"%E5%85%81%E8%AE%B8%E7%9A%84%E6%95%B0%E6%8D%AE%E7%B1%BB%E5%9E%8B\" href=\"#%E5%85%81%E8%AE%B8%E7%9A%84%E6%95%B0%E6%8D%AE%E7%B1%BB%E5%9E%8B\" aria-hidden=\"true\"><svg aria-hidden=\"true\" class=\"octicon octicon-link\" height=\"16\" version=\"1.1\" viewBox=\"0 0 16 16\" width=\"16\"><path d=\"M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z\"></path></svg></a>允许的数据类型</h2><p>默认允许对象。通过 <code>allowValueTypes</code> 可指定允许的 JSON 类型，包括 <code>object</code>、<code>array</code>、<code>string</code>、<code>number</code>、<code>boolean</code> 和 <code>null</code>。</p>\n</div><div class=\"prismui-preview\" style=\"min-height: undefinedpx\"><script type=\"text/schema\"  scope=\"body\">{\n  \"type\": \"form\",\n  \"debug\": true,\n  \"data\": {\n    \"rules\": [{\"name\": \"required\", \"enabled\": true}]\n  },\n  \"body\": [\n    {\n      \"type\": \"json-data-editor\",\n      \"name\": \"rules\",\n      \"label\": \"规则\",\n      \"allowValueTypes\": [\"object\", \"array\"]\n    }\n  ]\n}\n</script></div><div class=\"markdown-body\">\n<p>数组和 <code>null</code> 分别由 <code>array</code> 和 <code>null</code> 控制。编辑字符串值时，文本需要符合 JSON 字符串语法，例如 <code>&quot;hello&quot;</code>。</p>\n<h2><a class=\"anchor\" name=\"%E6%A0%A1%E9%AA%8C%E4%B8%8E%E9%87%8D%E7%BD%AE\" href=\"#%E6%A0%A1%E9%AA%8C%E4%B8%8E%E9%87%8D%E7%BD%AE\" aria-hidden=\"true\"><svg aria-hidden=\"true\" class=\"octicon octicon-link\" height=\"16\" version=\"1.1\" viewBox=\"0 0 16 16\" width=\"16\"><path d=\"M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z\"></path></svg></a>校验与重置</h2><p>JSON 语法错误或数据类型不符合 <code>allowValueTypes</code> 时，组件显示错误并保留草稿，表单提交会被阻止。修正后更新表单字段的值。</p>\n<p>清空文本时字段值为 <code>undefined</code>，可用 <code>required: true</code> 校验必填。数字 <code>0</code> 和布尔值 <code>false</code> 会按各自类型处理。</p>\n<p>表单重置、清空或切换初始化数据时会重新生成编辑文本。父级回传内容相同的值时，保留当前草稿和格式。</p>\n<h2><a class=\"anchor\" name=\"json-schema-%E6%8F%90%E7%A4%BA\" href=\"#json-schema-%E6%8F%90%E7%A4%BA\" aria-hidden=\"true\"><svg aria-hidden=\"true\" class=\"octicon octicon-link\" height=\"16\" version=\"1.1\" viewBox=\"0 0 16 16\" width=\"16\"><path d=\"M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z\"></path></svg></a>JSON Schema 提示</h2><p>通过 <code>jsonSchema</code> 配置编辑器中的补全提示和诊断。</p>\n</div><div class=\"prismui-preview\" style=\"min-height: undefinedpx\"><script type=\"text/schema\"  scope=\"body\">{\n  \"type\": \"form\",\n  \"data\": {\n    \"config\": {\"enabled\": true, \"retries\": 3}\n  },\n  \"body\": [\n    {\n      \"type\": \"json-data-editor\",\n      \"name\": \"config\",\n      \"label\": \"配置\",\n      \"jsonSchema\": {\n        \"type\": \"object\",\n        \"properties\": {\n          \"enabled\": {\"type\": \"boolean\", \"description\": \"是否启用\"},\n          \"retries\": {\"type\": \"integer\", \"minimum\": 0}\n        },\n        \"required\": [\"enabled\"]\n      }\n    }\n  ]\n}\n</script></div><div class=\"markdown-body\">\n<p><code>jsonSchema</code> 的诊断用于编辑器内提示。表单提交校验包括 JSON 语法、允许的数据类型，以及 <code>required</code>、<code>validations</code> 等表单项规则。</p>\n<h2><a class=\"anchor\" name=\"%E5%B1%9E%E6%80%A7%E8%A1%A8\" href=\"#%E5%B1%9E%E6%80%A7%E8%A1%A8\" aria-hidden=\"true\"><svg aria-hidden=\"true\" class=\"octicon octicon-link\" height=\"16\" version=\"1.1\" viewBox=\"0 0 16 16\" width=\"16\"><path d=\"M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z\"></path></svg></a>属性表</h2><p>支持<a href=\"./formitem\">表单项通用属性</a>和 <a href=\"./editor\">Editor 编辑器</a>的编辑选项。</p>\n<table>\n<thead>\n<tr>\n<th>属性</th>\n<th>类型</th>\n<th>默认值</th>\n<th>说明</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>type</td>\n<td><code>string</code></td>\n<td><code>json-data-editor</code></td>\n<td>指定为 JSON 值编辑器</td>\n</tr>\n<tr>\n<td>name</td>\n<td><code>string</code></td>\n<td></td>\n<td>表单字段名</td>\n</tr>\n<tr>\n<td>allowValueTypes</td>\n<td><code>string[] | string</code></td>\n<td><code>[&quot;object&quot;]</code></td>\n<td>允许的数据类型，也支持逗号分隔字符串</td>\n</tr>\n<tr>\n<td>jsonSchema</td>\n<td><code>object</code></td>\n<td></td>\n<td>JSON Schema 补全提示和诊断配置</td>\n</tr>\n<tr>\n<td>options</td>\n<td><code>object</code></td>\n<td></td>\n<td>Monaco 编辑选项，详见 Editor</td>\n</tr>\n<tr>\n<td>allowFullscreen</td>\n<td><code>boolean</code></td>\n<td><code>true</code></td>\n<td>是否允许全屏编辑</td>\n</tr>\n<tr>\n<td>readOnly</td>\n<td><code>boolean</code></td>\n<td><code>false</code></td>\n<td>是否只读</td>\n</tr>\n<tr>\n<td>static</td>\n<td><code>boolean</code></td>\n<td><code>false</code></td>\n<td>是否使用 JSON 静态展示</td>\n</tr>\n<tr>\n<td>resetValue</td>\n<td>JSON 值</td>\n<td><code>undefined</code></td>\n<td>表单清空时使用的值</td>\n</tr>\n</tbody></table>\n<h2><a class=\"anchor\" name=\"%E4%BA%8B%E4%BB%B6%E8%A1%A8\" href=\"#%E4%BA%8B%E4%BB%B6%E8%A1%A8\" aria-hidden=\"true\"><svg aria-hidden=\"true\" class=\"octicon octicon-link\" height=\"16\" version=\"1.1\" viewBox=\"0 0 16 16\" width=\"16\"><path d=\"M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z\"></path></svg></a>事件表</h2><p>通过 <code>onEvent</code> 监听事件，用法详见<a href=\"../../../docs/concepts/event-action\">事件动作</a>。</p>\n<table>\n<thead>\n<tr>\n<th>事件名称</th>\n<th>事件参数</th>\n<th>说明</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>change</td>\n<td><code>value</code> 解析后的 JSON 值</td>\n<td>有效内容发生变化时触发，可阻止本次值更新</td>\n</tr>\n<tr>\n<td>focus</td>\n<td><code>value</code> 当前字段值</td>\n<td>编辑器获得焦点时触发</td>\n</tr>\n<tr>\n<td>blur</td>\n<td><code>value</code> 当前字段值</td>\n<td>编辑器失去焦点时触发</td>\n</tr>\n</tbody></table>\n<h2><a class=\"anchor\" name=\"%E5%8A%A8%E4%BD%9C%E8%A1%A8\" href=\"#%E5%8A%A8%E4%BD%9C%E8%A1%A8\" aria-hidden=\"true\"><svg aria-hidden=\"true\" class=\"octicon octicon-link\" height=\"16\" version=\"1.1\" viewBox=\"0 0 16 16\" width=\"16\"><path d=\"M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z\"></path></svg></a>动作表</h2><table>\n<thead>\n<tr>\n<th>动作名称</th>\n<th>动作配置</th>\n<th>说明</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>setValue</td>\n<td><code>value</code> JSON 值</td>\n<td>更新字段值并显示对应的 JSON 文本</td>\n</tr>\n<tr>\n<td>clear</td>\n<td>-</td>\n<td>清空字段值和编辑草稿</td>\n</tr>\n<tr>\n<td>reset</td>\n<td>-</td>\n<td>恢复表单初始化时的值</td>\n</tr>\n<tr>\n<td>focus</td>\n<td>-</td>\n<td>使编辑器获得焦点</td>\n</tr>\n</tbody></table>\n</div>",
    "toc": {
      "label": "目录",
      "type": "toc",
      "children": [
        {
          "label": "基本用法",
          "fragment": "%E5%9F%BA%E6%9C%AC%E7%94%A8%E6%B3%95",
          "fullPath": "#%E5%9F%BA%E6%9C%AC%E7%94%A8%E6%B3%95",
          "level": 2
        },
        {
          "label": "允许的数据类型",
          "fragment": "%E5%85%81%E8%AE%B8%E7%9A%84%E6%95%B0%E6%8D%AE%E7%B1%BB%E5%9E%8B",
          "fullPath": "#%E5%85%81%E8%AE%B8%E7%9A%84%E6%95%B0%E6%8D%AE%E7%B1%BB%E5%9E%8B",
          "level": 2
        },
        {
          "label": "校验与重置",
          "fragment": "%E6%A0%A1%E9%AA%8C%E4%B8%8E%E9%87%8D%E7%BD%AE",
          "fullPath": "#%E6%A0%A1%E9%AA%8C%E4%B8%8E%E9%87%8D%E7%BD%AE",
          "level": 2
        },
        {
          "label": "JSON Schema 提示",
          "fragment": "json-schema-%E6%8F%90%E7%A4%BA",
          "fullPath": "#json-schema-%E6%8F%90%E7%A4%BA",
          "level": 2
        },
        {
          "label": "属性表",
          "fragment": "%E5%B1%9E%E6%80%A7%E8%A1%A8",
          "fullPath": "#%E5%B1%9E%E6%80%A7%E8%A1%A8",
          "level": 2
        },
        {
          "label": "事件表",
          "fragment": "%E4%BA%8B%E4%BB%B6%E8%A1%A8",
          "fullPath": "#%E4%BA%8B%E4%BB%B6%E8%A1%A8",
          "level": 2
        },
        {
          "label": "动作表",
          "fragment": "%E5%8A%A8%E4%BD%9C%E8%A1%A8",
          "fullPath": "#%E5%8A%A8%E4%BD%9C%E8%A1%A8",
          "level": 2
        }
      ],
      "level": 0
    }
  };

});
