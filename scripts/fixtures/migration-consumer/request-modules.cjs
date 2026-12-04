const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');
const {createRequire} = Module;

async function main() {
  const repoRequire = createRequire(
    path.join(process.env.PRISMUI_VERIFY_REPO, 'package.json')
  );
  const result = await repoRequire('esbuild').build({
    stdin: {
      contents: `
        import {trackRequest} from 'prismui-core/lib/store/request';
        import {types, destroy} from 'mobx-state-tree';
        const {createRequestTracker} = require('prismui-core/lib/store/request');
        const store = types.model({}).create();
        const tracker = createRequestTracker(store);
        const operation = trackRequest();
        const request = tracker.start('data');
        const options = tracker.options(request, operation.options);
        module.exports = {current: operation.isCurrent(), symbols: Object.getOwnPropertySymbols(options).length};
        destroy(store);
      `,
      resolveDir: process.cwd()
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    external: ['mobx-state-tree'],
    tsconfigRaw: {compilerOptions: {}},
    metafile: true,
    write: false
  });
  const inputs = Object.keys(result.metafile.inputs);
  assert.ok(inputs.some(file => file.includes('/esm/store/request.js')));
  assert.ok(inputs.some(file => file.includes('/lib/store/request.js')));
  const filename = path.join(process.cwd(), 'request-modules-bundle.cjs');
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(process.cwd());
  compiled._compile(result.outputFiles[0].text, filename);
  assert.equal(compiled.exports.current, true);
  assert.equal(compiled.exports.symbols, 0);
  console.log('Installed CJS and ESM request ownership contract passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
