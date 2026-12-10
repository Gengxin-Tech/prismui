import assert from 'node:assert/strict';
import {copyFileSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = [
  'legacy.ts',
  'modern.ts',
  'mixed.ts',
  'minimal.ts',
  'conflict.ts',
  'esm.mts'
];

export function verifyRegistryDeclarations(consumer) {
  const directory = path.join(consumer, 'registry-declarations');
  mkdirSync(directory, {recursive: true});
  for (const fixture of fixtures) {
    copyFileSync(
      path.join(repo, 'scripts/fixtures/registry-declarations', fixture),
      path.join(directory, fixture)
    );
  }

  for (const [module, resolution] of [
    ['commonjs', 'node'],
    ['Node16', 'Node16']
  ]) {
    for (const fixture of fixtures) {
      if (module === 'commonjs' && fixture.endsWith('.mts')) {
        continue;
      }
      // Separate programs keep old-only and new-only augmentation independent.
      const result = spawnSync(
        process.execPath,
        [
          path.join(repo, 'node_modules/typescript/bin/tsc'),
          '--noEmit',
          '--strict',
          '--skipLibCheck',
          'false',
          '--esModuleInterop',
          '--jsx',
          'react',
          '--target',
          'ES2020',
          '--lib',
          'ES2020,DOM,ESNext.Disposable',
          '--types',
          'node,react',
          '--typeRoots',
          path.join(consumer, 'node_modules/@types'),
          '--module',
          module,
          '--moduleResolution',
          resolution,
          path.join(directory, fixture)
        ],
        {cwd: consumer, encoding: 'utf8'}
      );
      const output = result.stdout + result.stderr;
      process.stdout.write(output);
      const label = `${module} registry declarations: ${fixture}`;
      if (fixture === 'conflict.ts') {
        assert.equal(result.status, 2, label);
        assert.deepEqual(
          output.match(/error TS\d+:/g),
          ['error TS2430:', 'error TS2430:'],
          label
        );
        assert.match(output, /AMISSchemaRegistry/);
        assert.match(output, /AMISActionRegistry/);
      } else {
        assert.equal(result.status, 0, `${label}\n${result.error || output}`);
      }
      process.stdout.write(label + ' passed\n');
    }
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  assert.ok(process.argv[2], 'Provide an installed consumer directory');
  verifyRegistryDeclarations(path.resolve(process.argv[2]));
}
