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
  await setup(plan(), request, assert.fail);
  assert.deepEqual(calls, [
    `GET /guilds/${guildId}`,
    `GET /guilds/${guildId}/members/${ownerId}`,
    `POST /guilds/${guildId}/roles`,
    `PUT /guilds/${guildId}/members/${ownerId}/roles/${roleId}`,
  ]);
});

test('a name mismatch ends setup before any writes', async () => {
  const { calls, request } = mock(guild);
  await assert.rejects(setup(plan('-n', 'Other'), request, assert.fail), /does not match/);
  assert.equal(calls.length, 1);
});

const absent = () => Response.json({ code: 10007 }, { status: 404 });

test('issues a single-use invite and waits for the specified user before creating a role', async () => {
  const channel = '444444444444444444';
  const { calls, request } = mock(guild, absent(), [{ id: channel, type: 0 }],
    { code: 'example' }, member, { id: roleId }, null);
  const invites: string[] = [];
  await setup(plan('--channel-id', channel), request, url => invites.push(url));
  assert.deepEqual(invites, ['https://discord.gg/example']);
  assert.equal(calls[3], 'POST /channels/' + channel + '/invites');
  assert.equal(calls[4], calls[1]);
});

test('rejects voice channels and never sends an invite outside this server', async () => {
  const { calls, request } = mock(guild, absent(), [{ type: 2, id: '444444444444444444' }]);
  await assert.rejects(setup(plan(), request, assert.fail), /text channel/);
  assert.ok(calls.every(call => call.startsWith('GET')));
});
