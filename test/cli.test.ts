import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { version } from '../src/version.ts';

function run(...args: string[]) {
  return spawnSync(process.execPath, ['src/cli.ts', ...args], {
    encoding: 'utf8',
    env: { DISCORD_BOT_TOKEN: 'never-print-this' },
  });
}

test('prints a single JSON preview without credentials', () => {
  const { status, stdout, stderr } = run('--dry-run', '--json', '-g', '123456789012345678');
  assert.equal(status, 0);
  assert.equal(stderr, '');
  assert.doesNotMatch(stdout, /never-print-this/);
  const plan = JSON.parse(stdout);
  assert.equal(plan.dryRun, true);
  assert.equal(plan.role.permissions, '8');
});

test('shows the package version and usage', () => {
  assert.equal(run('-V').stdout.trim(), version);
  assert.match(run('--help').stdout, /--guild-id/);
});

test('exits nonzero with errors on stderr', () => {
  const { status, stdout, stderr } = run('--json', '--guild-id', 'invalid');
  assert.equal(status, 1);
  assert.equal(stdout, '');
  assert.match(stderr, /--guild-id/);
});
