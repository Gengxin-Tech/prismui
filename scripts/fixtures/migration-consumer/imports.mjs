import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import plugin from 'vite-plugin-prismui';

assert.equal(typeof plugin, 'function');
assert.equal(plugin().name, 'vite-plugin-prismui');

for (const name of ['dnd', 'layout', 'locale', 'icons']) {
  const short = import.meta.resolve(`prismui-editor-core/${name}`);
  const long = import.meta.resolve(`prismui-editor-core/lib/${name}`);
  assert.equal(short, long);
  assert.ok(short.endsWith(`/esm/${name}/index.js`), short);
  assert.ok(existsSync(fileURLToPath(short)), short);
}
console.log(
  'Installed editor aliases resolve to existing ESM directory entries.'
);
