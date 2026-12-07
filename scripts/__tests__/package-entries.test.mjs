import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assertPackageEntries, getPackedPackage} from '../package-entries.mjs';

test('requires every public command in the published tarball', () => {
  for (const bin of ['scripts/patch.mjs', {patch: 'scripts/patch.mjs'}]) {
    const manifest = {name: 'fixture', bin};
    assert.throws(() => assertPackageEntries(manifest, []), /bin.*missing/);
    assertPackageEntries(manifest, [{path: 'scripts/patch.mjs'}]);
  }
});

test('requires the license text declared by a published package', () => {
  assert.throws(
    () => assertPackageEntries({name: 'fixture', license: 'MIT'}, []),
    /LICENSE/
  );
  assertPackageEntries({name: 'fixture', license: 'MIT'}, [{path: 'LICENSE'}]);
});

test('requires the framework SDK to carry its license text', () => {
  assert.throws(
    () =>
      assertPackageEntries({name: 'prismui-framework', license: 'Apache-2.0'}, [
        {path: 'LICENSE'}
      ]),
    /sdk\/LICENSE/
  );
});

test('reads npm pack file lists from npm 11 and npm 12', () => {
  const packed = {name: 'fixture', files: [{path: 'lib/index.js'}]};
  for (const result of [[packed], {fixture: packed}]) {
    assert.deepEqual(
      getPackedPackage(JSON.stringify(result), 'fixture'),
      packed
    );
  }
  assert.throws(
    () => getPackedPackage('{}', 'fixture'),
    /did not return a file list/
  );
});

test('rejects a tarball missing a declared runtime or type entry', () => {
  for (const field of ['main', 'module', 'types']) {
    assert.throws(
      () =>
        assertPackageEntries({name: 'fixture', [field]: './lib/index.js'}, []),
      new RegExp(`${field} entry .* is missing`)
    );
  }
});

test('accepts entries present in the npm pack file list', () => {
  assertPackageEntries(
    {
      name: 'fixture',
      main: './lib/index.js',
      module: 'es/index.js',
      types: 'lib/index.d.ts'
    },
    [{path: 'lib/index.js'}, {path: 'es/index.js'}, {path: 'lib/index.d.ts'}]
  );
});

test('checks concrete conditional exports such as the Table directory entry', () => {
  const manifest = {
    name: 'fixture',
    exports: {
      './lib/renderers/Table': {
        types: './lib/renderers/Table/index.d.ts',
        require: './lib/renderers/Table/index.js'
      }
    }
  };
  assert.throws(
    () => assertPackageEntries(manifest, []),
    /exports.*types entry .* is missing/
  );
  assertPackageEntries(manifest, [
    {path: 'lib/renderers/Table/index.d.ts'},
    {path: 'lib/renderers/Table/index.js'}
  ]);
});

test('rejects wildcard exports whose targets are absent from the tarball', () => {
  const manifest = {
    name: 'fixture',
    exports: {
      './scss/*': './scss/*',
      './lib/*': {
        types: './lib/*.d.ts',
        require: './lib/*.js',
        import: './esm/*.js'
      }
    }
  };
  assert.throws(
    () => assertPackageEntries(manifest, [{path: 'lib/index.js'}]),
    /exports.*scss/
  );
  assert.throws(
    () =>
      assertPackageEntries(manifest, [
        {path: 'scss/editor.scss'},
        {path: 'lib/index.d.ts'},
        {path: 'lib/index.js'}
      ]),
    /exports.*import/
  );
  assertPackageEntries(manifest, [
    {path: 'scss/editor.scss'},
    {path: 'lib/index.d.ts'},
    {path: 'lib/index.js'},
    {path: 'esm/index.js'}
  ]);
});
