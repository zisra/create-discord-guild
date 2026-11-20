import assert from 'node:assert/strict';
import test from 'node:test';
import { parseOptions } from '../src/options.ts';

const guild = ['-g', '123456789012345678'];

test('parses role settings and keeps the token outside the plan', () => {
  const result = parseOptions([...guild, '-h', 'false', '-m', 'true', '-c', '#fF0000'], 'secret');
  assert.equal(result.action, 'setup');
  assert.equal(result.token, 'secret');
  assert.ok('name' in result.plan.role);
  assert.equal(result.plan.role.hoist, false);
  assert.equal(result.plan.role.mentionable, true);
  assert.equal(result.plan.role.colors.primary_color, 0xff0000);
  assert.ok(!JSON.stringify(result.plan).includes('secret'));
});

test('rejects invalid inputs before setup', () => {
  for (const args of [
    ['-g', '0'],
    ['-i', '18446744073709551616'],
    ['-c', 'abcxyz'],
    ['-h', 'no'],
    ['-r', '   '],
    ['--unknown'],
  ]) {
    assert.throws(() => parseOptions([...guild, ...args], 'secret'));
  }
  assert.throws(() => parseOptions(guild), /DISCORD_BOT_TOKEN/);
});

test('preview never needs or returns a token', () => {
  const args = [...guild, '--dry-run'];
  const preview = parseOptions(args);
  assert.equal(preview.action, 'preview');
  assert.deepEqual(parseOptions(args, 'secret'), preview);
  assert.throws(() => parseOptions([...args, '--timeout', '0']), /timeout/);
});
