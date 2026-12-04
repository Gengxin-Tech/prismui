const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const {test} = require('node:test');

test('the published parser preserves CSS nodes without Node globals', () => {
  const module = {exports: {}};
  vm.runInNewContext(
    readFileSync(require.resolve('../lib/index.min.js'), 'utf8'),
    {
      module,
      exports: module.exports
    }
  );
  const root = module.exports.parse(
    '.card { color: red !important; &:hover { opacity: .5 } }'
  );
  assert.equal(root.nodes[0].selector, '.card');
  assert.equal(root.nodes[0].nodes[0].prop, 'color');
  assert.equal(root.nodes[0].nodes[0].value, 'red');
  assert.equal(root.nodes[0].nodes[0].important, true);
  assert.equal(root.nodes[0].nodes[1].selector, '&:hover');
  assert.equal(module.exports.parse('').nodes.length, 0);
  assert.throws(() => module.exports.parse('.card {'), /Unclosed block/);
});
