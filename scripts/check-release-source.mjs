import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function assertMasterRelease({cwd = repo, env = process.env} = {}) {
  function git(args) {
    return spawnSync('git', args, {cwd, encoding: 'utf8'});
  }

  const head = git(['rev-parse', 'HEAD']);
  if (head.status !== 0) {
    throw new Error(`Cannot determine release commit: ${head.stderr}`);
  }
  const source = head.stdout.trim();

  if (env.GITHUB_ACTIONS !== 'true') {
    const branch = git(['symbolic-ref', '--quiet', '--short', 'HEAD']);
    if (branch.status !== 0 || branch.stdout.trim() !== 'master') {
      throw new Error(
        'Publishing is allowed only from master. Merge the release changes before publishing.'
      );
    }
    return {source, ref: 'refs/heads/master'};
  }

  const ref = env.GITHUB_REF || '';
  if (
    env.GITHUB_EVENT_NAME === 'workflow_dispatch' &&
    ref !== 'refs/heads/master'
  ) {
    throw new Error('GitHub manual publishing must select master.');
  }
  if (
    ref !== 'refs/heads/master' &&
    !/^refs\/tags\/v\d+\.\d+\.\d+$/.test(ref)
  ) {
    throw new Error(
      'Publishing requires master or a version tag at its current tip.'
    );
  }

  const fetched = git([
    'fetch',
    '--no-tags',
    'origin',
    '+refs/heads/master:refs/remotes/origin/master'
  ]);
  if (fetched.status !== 0) {
    throw new Error(
      `Cannot fetch origin/master for release verification: ${fetched.stderr}`
    );
  }
  const master = git(['rev-parse', 'refs/remotes/origin/master']);
  if (master.status !== 0 || master.stdout.trim() !== source) {
    throw new Error(
      'Release commit must equal current origin/master. Merge the release changes and tag master.'
    );
  }
  return {source, ref};
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const proof = assertMasterRelease();
    console.log(
      `Master release source verified: ${proof.source} (${proof.ref})`
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
