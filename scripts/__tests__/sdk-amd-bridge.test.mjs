import assert from 'node:assert/strict';
import {test} from 'node:test';
import {JSDOM} from 'jsdom';
import sdkEntry from '../sdk-build/rollup-sdk-entry-build.js';

function createRuntime(context) {
  const dom = new JSDOM('', {
    url: 'https://sdk.example.test/',
    runScripts: 'outside-only'
  });
  context.after(() => dom.window.close());
  const source = sdkEntry.createSdkEntryWithEmbeddedResourceMap([
    {type: 'chunk', fileName: 'sdk.js', imports: [], code: ''},
    {type: 'asset', fileName: 'resource-map.js', source: ''}
  ]);
  dom.window.eval(source);
  return dom.window;
}

test('AMD deferred exports reach concurrent consumers after initialization', context => {
  const window = createRuntime(context);
  let complete;
  let loads = 0;
  const received = [];
  window.amis.define('deferred-editor', ['exports'], exports => {
    exports.__mod__async__load = callback => {
      loads++;
      complete = callback;
    };
  });

  window.prismuiRequire.async('deferred-editor', api => received.push(api));
  window.prismuiRequire.async('deferred-editor', api => received.push(api));

  assert.equal(loads, 1);
  assert.deepEqual(received, []);
  const api = {editor: {create() {}}};
  complete(api);
  assert.deepEqual(received, [api, api]);
  window.prismuiRequire.async('deferred-editor', result =>
    received.push(result)
  );
  assert.deepEqual(received, [api, api, api]);
  assert.equal(loads, 1);
});

test('AMD exports and relative dependencies retain their ordinary contract', context => {
  const window = createRuntime(context);
  window.amis.define('fixture/dependency', ['exports'], exports => {
    exports.value = 42;
  });
  window.amis.define(
    'fixture/control',
    ['exports', './dependency', 'require', 'module'],
    (exports, dependency, require, module) => {
      assert.equal(require('./dependency'), dependency);
      assert.equal(module.exports, exports);
      exports.value = dependency.value;
    }
  );

  assert.equal(window.prismuiRequire('fixture/control').value, 42);
});

test('consumers queued before an AMD deferred module is defined wait for its API', context => {
  const window = createRuntime(context);
  let complete;
  let loads = 0;
  const received = [];
  window.prismuiRequire.async('deferred-editor', api => received.push(api));
  window.prismuiRequire.async('deferred-editor', api => received.push(api));
  window.amis.define('deferred-editor', ['exports'], exports => {
    exports.__mod__async__load = callback => {
      loads++;
      complete = callback;
    };
  });

  assert.equal(loads, 1);
  assert.deepEqual(received, []);
  const api = {editor: {create() {}}};
  complete(api);
  assert.deepEqual(received, [api, api]);
});
