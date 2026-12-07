import assert from 'node:assert/strict';
import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {patchMstDeclarations} from '../../packages/prismui-core/scripts/patch-mst.mjs';

const original = readFileSync(
  new URL('../fixtures/mst-declarations/type.d.ts', import.meta.url),
  'utf8'
);
const cli = fileURLToPath(
  new URL('../../packages/prismui-core/scripts/patch-mst.mjs', import.meta.url)
);

function createProject(t) {
  const directory = realpathSync(
    mkdtempSync(path.join(tmpdir(), 'prismui-mst-patch-'))
  );
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  writeFileSync(path.join(directory, 'package.json'), '{}');
  return directory;
}

function installMst(directory, version = '9.0.4') {
  const packageDirectory = path.join(directory, 'node_modules/mobx-state-tree');
  mkdirSync(path.join(packageDirectory, 'dist/core/type'), {recursive: true});
  writeFileSync(
    path.join(packageDirectory, 'package.json'),
    JSON.stringify({name: 'mobx-state-tree', version, main: 'index.js'})
  );
  writeFileSync(
    path.join(packageDirectory, 'index.js'),
    'module.exports = {};\n'
  );
  const declaration = path.join(packageDirectory, 'dist/core/type/type.d.ts');
  writeFileSync(declaration, original);
  return {packageDirectory, declaration};
}

function installFramework(directory) {
  const packageDirectory = path.join(
    directory,
    'node_modules/prismui-framework'
  );
  mkdirSync(packageDirectory, {recursive: true});
  writeFileSync(
    path.join(packageDirectory, 'package.json'),
    JSON.stringify({name: 'prismui-framework', main: 'index.js'})
  );
  writeFileSync(
    path.join(packageDirectory, 'index.js'),
    'module.exports = {};\n'
  );
  return packageDirectory;
}

test('patches leaked declarations and supports repeated installation', t => {
  const directory = createProject(t);
  const {packageDirectory, declaration} = installMst(directory);
  const runtime = readFileSync(path.join(packageDirectory, 'index.js'));
  assert.deepEqual(patchMstDeclarations(directory), [
    {file: declaration, status: 'applied'}
  ]);
  assert.doesNotMatch(readFileSync(declaration, 'utf8'), /ObjectNode|AnyNode/);
  assert.deepEqual(patchMstDeclarations(directory), [
    {file: declaration, status: 'already-applied'}
  ]);
  assert.deepEqual(
    readFileSync(path.join(packageDirectory, 'index.js')),
    runtime
  );
  assert.deepEqual(readdirSync(path.dirname(declaration)), ['type.d.ts']);
});

test('rejects unsupported versions before changing files', t => {
  const directory = createProject(t);
  const {declaration} = installMst(directory, '9.0.5');
  assert.throws(() => patchMstDeclarations(directory), /requires 9\.0\.4/);
  assert.equal(readFileSync(declaration, 'utf8'), original);
});

test('preflights all installed copies before applying any patch', t => {
  const directory = createProject(t);
  const root = installMst(directory);
  const nested = installMst(installFramework(directory));
  writeFileSync(nested.declaration, original + '\n');
  assert.throws(() => patchMstDeclarations(directory), /checksum mismatch/);
  assert.equal(readFileSync(root.declaration, 'utf8'), original);
  assert.equal(readFileSync(nested.declaration, 'utf8'), original + '\n');
});

test('finds nested dependencies and deduplicates shared instances', t => {
  const directory = createProject(t);
  const root = installMst(directory);
  installFramework(directory);
  const nested = installMst(
    path.join(directory, 'node_modules/prismui-framework')
  );
  assert.deepEqual(patchMstDeclarations(directory), [
    {file: root.declaration, status: 'applied'},
    {file: nested.declaration, status: 'applied'}
  ]);
  assert.equal(patchMstDeclarations(directory).length, 2);
});

test('deduplicates hoisted dependencies shared by PrismUI packages', t => {
  const directory = createProject(t);
  installMst(directory);
  installFramework(directory);
  assert.equal(patchMstDeclarations(directory).length, 1);
});

test('supports workspace installation before runtime entries are built', t => {
  const directory = createProject(t);
  installMst(directory);
  const framework = installFramework(directory);
  rmSync(path.join(framework, 'index.js'));
  assert.equal(patchMstDeclarations(directory).length, 1);
});

test('keeps hard-linked package cache bytes intact', t => {
  const directory = createProject(t);
  const {declaration} = installMst(directory);
  const cached = path.join(directory, 'cached-type.d.ts');
  linkSync(declaration, cached);
  patchMstDeclarations(directory);
  assert.equal(readFileSync(cached, 'utf8'), original);
  assert.notEqual(readFileSync(declaration, 'utf8'), original);
});

test('reports a missing dependency through the public command', t => {
  const directory = createProject(t);
  const result = spawnSync(process.execPath, [cli], {
    cwd: directory,
    encoding: 'utf8'
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /No installed mobx-state-tree/);
});
