import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync
} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {assertPackageEntries, getPackedPackage} from './package-entries.mjs';
import {verifyRegistryDeclarations} from './verify-registry-declarations.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.resolve(
  process.argv[2] || path.join(repo, 'output/migration-packages')
);
mkdirSync(output, {recursive: true});
const consumer = mkdtempSync(
  path.join(tmpdir(), 'prismui-migration-consumer-')
);
const names = [
  'formula',
  'core',
  'office-viewer',
  'ui',
  'framework',
  'i18n-runtime',
  'postcss',
  'theme-editor-helper',
  'editor-core',
  'editor'
]
  .map(name => 'prismui-' + name)
  .concat('vite-plugin-prismui');

function run(command, args, cwd = repo, capture = false) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env: {...process.env, PRISMUI_VERIFY_REPO: repo},
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit'
  });
  assert.equal(
    result.status,
    0,
    `${command} ${args.join(' ')} failed: ${
      result.error || result.stdout || result.status
    }`
  );
  return result.stdout;
}

const artifacts = [];
for (const name of names) {
  const directory = path.join(repo, 'packages', name);
  const manifest = JSON.parse(
    readFileSync(path.join(directory, 'package.json'), 'utf8')
  );
  const packed = getPackedPackage(
    run(
      'npm',
      ['pack', directory, '--pack-destination', output, '--json'],
      repo,
      true
    ),
    name
  );
  assertPackageEntries(manifest, packed.files);
  const file = path.join(output, packed.filename);
  artifacts.push({
    name,
    version: manifest.version,
    file,
    sha256: createHash('sha256').update(readFileSync(file)).digest('hex')
  });
  if (['prismui-postcss', 'prismui-i18n-runtime'].includes(name)) {
    const again = getPackedPackage(
      run(
        'npm',
        ['pack', directory, '--pack-destination', output, '--json'],
        repo,
        true
      ),
      name
    );
    assert.equal(
      again.integrity,
      packed.integrity,
      `${name} repeated pack differs`
    );
  }
}
const dependencies = Object.fromEntries(
  artifacts.map(artifact => [artifact.name, 'file:' + artifact.file])
);
for (const name of [
  'react',
  'react-dom',
  '@types/react',
  '@types/react-dom',
  '@types/node'
]) {
  dependencies[name] = JSON.parse(
    readFileSync(path.join(repo, 'node_modules', name, 'package.json'), 'utf8')
  ).version;
}
// Vite 4's FSWatcher declaration is incompatible with current Node types.
dependencies.vite = '6.4.6';
// Keep public declarations consumable with the accepted host CSS type baseline.
dependencies.csstype = '3.2.3';
if (process.env.PRISMUI_VERIFY_REACT === '18') {
  Object.assign(dependencies, {
    'react': '18.3.1',
    'react-dom': '18.3.1',
    '@types/react': '18.3.31',
    '@types/react-dom': '18.3.7'
  });
} else if (process.env.PRISMUI_VERIFY_REACT === '19.2.8') {
  Object.assign(dependencies, {'react': '19.2.8', 'react-dom': '19.2.8'});
}
writeFileSync(
  path.join(consumer, 'package.json'),
  JSON.stringify(
    {
      name: 'prismui-package-consumer',
      private: true,
      dependencies,
      scripts: {postinstall: 'prismui-patch-mst'}
    },
    null,
    2
  )
);
// Keep browser bundlers from inheriting the monorepo's source aliases.
writeFileSync(
  path.join(consumer, 'tsconfig.json'),
  JSON.stringify({compilerOptions: {}})
);
for (const file of [
  'types.tsx',
  'request-declarations.ts',
  'request-modules.cjs',
  'vite-plugin-types.cts',
  'vite-plugin-types.mts',
  'editor-imports.mts',
  'runtime.cjs',
  'imports.mjs',
  'browser.tsx'
]) {
  copyFileSync(
    path.join(repo, 'scripts/fixtures/migration-consumer', file),
    path.join(consumer, file)
  );
}
run(
  'npm',
  [
    'install',
    '--legacy-peer-deps',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund'
  ],
  consumer
);
run('npm', ['run', 'postinstall'], consumer);
// Check idempotency through the same explicit consumer installation contract.
run('npm', ['run', 'postinstall'], consumer);
for (const artifact of artifacts) {
  assert.ok(
    existsSync(
      path.join(consumer, 'node_modules', artifact.name, 'package.json')
    )
  );
}
run(process.execPath, ['runtime.cjs'], consumer);
run(process.execPath, ['imports.mjs'], consumer);
run(process.execPath, ['request-modules.cjs'], consumer);
verifyRegistryDeclarations(consumer);
for (const [module, resolution] of [
  ['commonjs', 'node'],
  ['Node16', 'Node16']
]) {
  run(
    process.execPath,
    [
      path.join(repo, 'node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--strict',
      '--esModuleInterop',
      '--jsx',
      'react',
      '--target',
      'ES2020',
      '--module',
      module,
      '--moduleResolution',
      resolution,
      'types.tsx',
      ...(module === 'Node16'
        ? [
            'editor-imports.mts',
            'vite-plugin-types.cts',
            'vite-plugin-types.mts'
          ]
        : [])
    ],
    consumer
  );
}
run(
  process.execPath,
  [
    path.join(repo, 'node_modules/typescript/bin/tsc'),
    '--declaration',
    '--emitDeclarationOnly',
    '--strict',
    '--esModuleInterop',
    '--target',
    'ES2020',
    '--module',
    'Node16',
    '--moduleResolution',
    'Node16',
    '--outDir',
    'declarations',
    'request-declarations.ts'
  ],
  consumer
);
writeFileSync(
  path.join(output, 'artifacts.json'),
  JSON.stringify(
    {
      sourceCommit: run('git', ['rev-parse', 'HEAD'], repo, true).trim(),
      sourceDirty: Boolean(
        run(
          'git',
          ['status', '--porcelain', '--untracked-files=normal'],
          repo,
          true
        ).trim()
      ),
      consumer,
      toolchain: {
        node: process.version,
        npm: run('npm', ['--version'], repo, true).trim(),
        typescript: JSON.parse(
          readFileSync(
            path.join(repo, 'node_modules/typescript/package.json'),
            'utf8'
          )
        ).version,
        ...Object.fromEntries(
          ['react', 'react-dom', 'mobx', 'mobx-react', 'mobx-state-tree'].map(
            name => [
              name,
              JSON.parse(
                readFileSync(
                  path.join(consumer, 'node_modules', name, 'package.json'),
                  'utf8'
                )
              ).version
            ]
          )
        )
      },
      artifacts
    },
    null,
    2
  )
);
console.log(`Verified tarballs and installed consumer: ${output}`);
