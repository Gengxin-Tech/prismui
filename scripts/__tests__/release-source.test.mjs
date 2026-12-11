import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {assertMasterRelease} from '../check-release-source.mjs';

function git(cwd, ...args) {
  const result = spawnSync('git', args, {cwd, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function repository(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'prismui-release-source-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  git(directory, 'init', '-b', 'master');
  commit(directory, 'initial master');
  const remote = path.join(directory, 'remote.git');
  git(directory, 'init', '--bare', '-b', 'master', remote);
  git(directory, 'remote', 'add', 'origin', remote);
  git(directory, 'push', 'origin', 'master');
  return directory;
}

function commit(cwd, message) {
  git(
    cwd,
    '-c',
    'user.name=Release test',
    '-c',
    'user.email=release-test@example.invalid',
    'commit',
    '--allow-empty',
    '-m',
    message
  );
}

const tagEnvironment = {
  GITHUB_ACTIONS: 'true',
  GITHUB_EVENT_NAME: 'push',
  GITHUB_REF: 'refs/tags/v1.0.0'
};

test('allows local publication only from master, including --allow-local callers', t => {
  const cwd = repository(t);
  assert.equal(
    assertMasterRelease({cwd, env: {}}).source,
    git(cwd, 'rev-parse', 'HEAD')
  );
  git(cwd, 'switch', '-c', 'codex/candidate');
  assert.throws(() => assertMasterRelease({cwd, env: {}}), /only from master/);
});

test('accepts a detached version tag at the current remote master tip', t => {
  const cwd = repository(t);
  git(cwd, 'tag', 'v1.0.0');
  git(cwd, 'switch', '--detach', 'v1.0.0');
  const proof = assertMasterRelease({cwd, env: tagEnvironment});
  assert.equal(proof.source, git(cwd, 'rev-parse', 'origin/master'));
});

test('rejects a version tag on an unmerged branch', t => {
  const cwd = repository(t);
  git(cwd, 'switch', '-c', 'codex/candidate');
  commit(cwd, 'unmerged candidate');
  git(cwd, 'tag', 'v1.0.0');
  git(cwd, 'switch', '--detach', 'v1.0.0');
  assert.throws(
    () => assertMasterRelease({cwd, env: tagEnvironment}),
    /current origin\/master/
  );
});

test('rejects an old tag after remote master advances', t => {
  const cwd = repository(t);
  git(cwd, 'tag', 'v1.0.0');
  commit(cwd, 'next master');
  git(cwd, 'push', 'origin', 'master');
  git(cwd, 'switch', '--detach', 'v1.0.0');
  assert.throws(
    () => assertMasterRelease({cwd, env: tagEnvironment}),
    /current origin\/master/
  );
});

test('requires manual publishing to select the master ref', t => {
  const cwd = repository(t);
  for (const ref of ['refs/heads/codex/candidate', 'refs/tags/v1.0.0']) {
    assert.throws(
      () =>
        assertMasterRelease({
          cwd,
          env: {
            ...tagEnvironment,
            GITHUB_EVENT_NAME: 'workflow_dispatch',
            GITHUB_REF: ref
          }
        }),
      /manual publishing.*master/
    );
  }
  assert.equal(
    assertMasterRelease({
      cwd,
      env: {
        ...tagEnvironment,
        GITHUB_EVENT_NAME: 'workflow_dispatch',
        GITHUB_REF: 'refs/heads/master'
      }
    }).source,
    git(cwd, 'rev-parse', 'HEAD')
  );
});

test('rejects unexpected GitHub refs and unavailable master refs', t => {
  const cwd = repository(t);
  assert.throws(
    () =>
      assertMasterRelease({
        cwd,
        env: {...tagEnvironment, GITHUB_REF: 'refs/pull/1/merge'}
      }),
    /master or a version tag/
  );
  git(cwd, 'remote', 'set-url', 'origin', path.join(cwd, 'missing.git'));
  assert.throws(
    () => assertMasterRelease({cwd, env: tagEnvironment}),
    /Cannot fetch origin\/master/
  );
});

test('public publish command rejects a non-master ref before package checks', () => {
  const script = fileURLToPath(
    new URL('../prismui-release.mjs', import.meta.url)
  );
  const result = spawnSync(
    process.execPath,
    [script, 'publish', '--allow-local', '--skip-registry'],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        GITHUB_ACTIONS: 'true',
        GITHUB_EVENT_NAME: 'workflow_dispatch',
        GITHUB_REF: 'refs/heads/codex/candidate'
      }
    }
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /manual publishing must select master/);
  assert.doesNotMatch(
    result.stdout,
    /npm pack|npm publish|Publish plan verified/
  );
});
