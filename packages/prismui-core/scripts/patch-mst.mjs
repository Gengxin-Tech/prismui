#!/usr/bin/env node

import {createHash, randomUUID} from 'node:crypto';
import {
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const mstVersion = '9.0.4';
const declarationFile = 'dist/core/type/type.d.ts';
const originalHash =
  '76855dbc19e0df72b63b9d1ceb15b70c1596d38c4d3824e24cdf086e460bb927';
const patchedHash =
  '83e74a3978efc4208ff7e399218f10f8d637e27ba8eaede7a8ec30ff54948b9f';
const patchFile = new URL('../patches/mobx-state-tree.patch', import.meta.url);
const packageNames = [
  'prismui-core',
  'prismui-ui',
  'prismui-framework',
  'prismui-editor-core',
  'prismui-editor'
];

function sha256(contents) {
  return createHash('sha256').update(contents).digest('hex');
}

function resolveOptional(require, name) {
  try {
    return require.resolve(name);
  } catch (error) {
    // Workspace entry files can be absent during the first install, before build.
    if (error.code === 'MODULE_NOT_FOUND') {
      return undefined;
    }
    throw error;
  }
}

function findMstPackages(projectDirectory) {
  const require = createRequire(path.resolve(projectDirectory, 'package.json'));
  const contexts = [require];
  for (const name of packageNames) {
    const entry = resolveOptional(require, name);
    if (entry) {
      contexts.push(createRequire(entry));
    }
  }
  const manifests = contexts
    .map(context => resolveOptional(context, 'mobx-state-tree/package.json'))
    .filter(Boolean)
    .map(manifest => realpathSync(manifest));
  if (!manifests.length) {
    throw new Error(
      `No installed mobx-state-tree found in ${projectDirectory}`
    );
  }
  return [...new Set(manifests)];
}

function prepareDeclaration(manifestFile) {
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  if (manifest.version !== mstVersion) {
    throw new Error(
      `MST declaration patch requires ${mstVersion}, found ${manifest.version} in ${manifestFile}`
    );
  }
  const file = realpathSync(
    path.join(path.dirname(manifestFile), declarationFile)
  );
  const original = readFileSync(file, 'utf8');
  const hash = sha256(original);
  if (hash === patchedHash) {
    return {file, status: 'already-applied'};
  }
  if (hash !== originalHash) {
    throw new Error(`MST declaration checksum mismatch in ${file}`);
  }

  let patched = original;
  const hunks = readFileSync(patchFile, 'utf8')
    .split(/^@@.*@@.*\n/m)
    .slice(1);
  for (const hunk of hunks) {
    const lines = hunk.split('\n');
    const before =
      lines
        .filter(line => line.startsWith(' ') || line.startsWith('-'))
        .map(line => line.slice(1))
        .join('\n') + '\n';
    const after =
      lines
        .filter(line => line.startsWith(' ') || line.startsWith('+'))
        .map(line => line.slice(1))
        .join('\n') + '\n';
    patched = patched.replace(before, after);
  }
  if (sha256(patched) !== patchedHash) {
    throw new Error(
      `MST declaration patch output checksum mismatch in ${file}`
    );
  }
  return {file, status: 'applied', patched};
}

export function patchMstDeclarations(projectDirectory = process.cwd()) {
  // Validate every installed copy before changing any declaration.
  const declarations =
    findMstPackages(projectDirectory).map(prepareDeclaration);
  for (const declaration of declarations) {
    if (declaration.status === 'already-applied') {
      continue;
    }
    const temporary = `${declaration.file}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporary, declaration.patched, {
        flag: 'wx',
        mode: statSync(declaration.file).mode & 0o777
      });
      // Replace the inode so pnpm's hard-linked cache retains its original bytes.
      renameSync(temporary, declaration.file);
    } finally {
      rmSync(temporary, {force: true});
    }
  }
  return declarations.map(({file, status}) => ({file, status}));
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const results = patchMstDeclarations();
    console.log(
      `MST ${mstVersion} declarations verified in ${results.length} installed copies`
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
