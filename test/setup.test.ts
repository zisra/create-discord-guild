import assert from 'node:assert/strict';
import test from 'node:test';
import { discord } from '../src/discord.ts';
import { parseOptions } from '../src/options.ts';
import { setup } from '../src/setup.ts';

const guildId = '111111111111111111';
const ownerId = '222222222222222222';
const roleId = '333333333333333333';
const guild = { id: guildId, owner_id: ownerId, name: 'Example' };
const member = { user: { id: ownerId }, roles: [] };

function plan(...args: string[]) {
  const result = parseOptions(['-g', guildId, ...args], 'token');
  assert.equal(result.action, 'setup');
  return result.plan;
}

function mock(...responses: unknown[]) {
  const calls: string[] = [];
  const request = discord('token', async (url, init) => {
    calls.push(`${init?.method} ${String(url).split('/v10')[1]}`);
    assert.ok(responses.length, 'Unexpected API call');
    const next = responses.shift();
    if (next instanceof Response) return next;
    if (next === null) return new Response(null, { status: 204 });
    return Response.json(next);
  });
  return { calls, request };
}

test('sets up the server owner using the newly created role ID', async () => {
  const { calls, request } = mock(guild, member, { id: roleId }, null);
  await setup(plan(), request);
  assert.deepEqual(calls, [
    `GET /guilds/${guildId}`,
    `GET /guilds/${guildId}/members/${ownerId}`,
    `POST /guilds/${guildId}/roles`,
    `PUT /guilds/${guildId}/members/${ownerId}/roles/${roleId}`,
  ]);
});

test('a name mismatch ends setup before any writes', async () => {
  const { calls, request } = mock(guild);
  await assert.rejects(setup(plan('-n', 'Other'), request), /does not match/);
  assert.equal(calls.length, 1);
});
