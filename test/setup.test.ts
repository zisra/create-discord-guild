import assert from 'node:assert/strict';
import test from 'node:test';
import { discord } from '../src/discord.ts';
import { parseOptions } from '../src/options.ts';
import { setup } from '../src/setup.ts';

const guildId = '111111111111111111';
const ownerId = '222222222222222222';
const roleId = '333333333333333333';
const guild = { id: guildId, owner_id: ownerId, name: 'Example', roles: [], features: [] };
const member = { user: { id: ownerId }, roles: [] };

function plan(...args: string[]) {
  const result = parseOptions(['-g', guildId, ...args], 'token');
  assert.equal(result.action, 'setup');
  return result.plan;
}

function mock(...responses: unknown[]) {
  const calls: string[] = [];
  const bodies: unknown[] = [];
  const request = discord('token', async (url, init) => {
    calls.push(`${init?.method} ${String(url).split('/v10')[1]}`);
    if (typeof init?.body === 'string') bodies.push(JSON.parse(init.body));
    assert.ok(responses.length, 'Unexpected API call');
    const next = responses.shift();
    if (next instanceof Response) return next;
    if (next === null) return new Response(null, { status: 204 });
    return Response.json(next);
  });
  return { calls, request, bodies };
}

test('sets up the server owner using the newly created role ID', async () => {
  const { calls, request } = mock(guild, member, admin, null);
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
  const { calls, request, bodies } = mock(
    guild,
    absent(),
    [{ id: channel, type: 0 }],
    { code: 'example' },
    member,
    admin,
    null,
  );
  const invites: string[] = [];
  await setup(plan('--channel-id', channel), request, (url) => invites.push(url));
  assert.deepEqual(invites, ['https://discord.gg/example']);
  assert.equal(calls[3], 'POST /channels/' + channel + '/invites');
  assert.equal(calls[4], calls[1]);
  assert.deepEqual(bodies[0], { max_age: 300, max_uses: 1, unique: true });
  assert.deepEqual(bodies[1], {
    name: 'Admin',
    permissions: '8',
    colors: { primary_color: 0x99aab5 },
    mentionable: false,
    hoist: false,
  });
});

test('rejects voice channels and never sends an invite outside this server', async () => {
  const { calls, request } = mock(guild, absent(), [{ type: 2, id: '444444444444444444' }]);
  await assert.rejects(setup(plan(), request, assert.fail), /text channel/);
  assert.ok(calls.every((call) => call.startsWith('GET')));
});

const admin = { id: roleId, name: 'Admin', permissions: '8', managed: false };

test('reusing an assigned administrator role performs no writes', async () => {
  const { calls, request } = mock({ ...guild, roles: [admin] }, { ...member, roles: [roleId] });
  const result = await setup(plan('--admin-role-id', roleId), request, assert.fail);
  assert.equal(result.assigned, false);
  assert.equal(calls.length, 2);
});

test('rejects name collisions and unsuitable roles before creating invites', async () => {
  for (const role of [admin, { ...admin, managed: true }, { ...admin, permissions: '0' }]) {
    const { calls, request } = mock({ ...guild, roles: [role] });
    const args = role === admin ? [] : ['--admin-role-id', roleId];
    await assert.rejects(setup(plan(...args), request, assert.fail), /[Rr]ole/);
    assert.equal(calls.length, 1);
  }
});

test('reports the created role ID if assignment fails', async () => {
  const { request } = mock(guild, member, admin, new Response(null, { status: 403 }));
  await assert.rejects(
    setup(plan(), request, assert.fail),
    new RegExp('--admin-role-id ' + roleId),
  );
});

test('checks role icon support before writing', async () => {
  const { request, calls } = mock(guild);
  await assert.rejects(setup(plan('-e', '🌻'), request, assert.fail), /role icons/);
  assert.equal(calls.length, 1);
  assert.throws(() => plan('-e', 'not an emoji'), /Unicode emoji/);
});

test('never assigns a role returned without administrator permission', async () => {
  const { request, calls } = mock(guild, member, { ...admin, permissions: '0' });
  await assert.rejects(setup(plan(), request, assert.fail), /permissions/);
  assert.ok(calls.every((call) => !call.startsWith('PUT')));
});

test('never assigns a role to a different user than requested', async () => {
  const { request, calls } = mock(guild, member);
  await assert.rejects(
    setup(plan('-i', '555555555555555555'), request, assert.fail),
    /Unexpected member/,
  );
  assert.ok(calls.every((call) => call.startsWith('GET')));
});

test('only a missing member triggers an invite', async () => {
  const { request, calls } = mock(guild, Response.json({ code: 50013 }, { status: 403 }));
  await assert.rejects(setup(plan(), request, assert.fail), /403/);
  assert.equal(calls.length, 2);
});

test('a join timeout leaves roles untouched', async () => {
  const { request, calls } = mock(
    guild,
    absent(),
    [{ id: '444444444444444444', type: 0 }],
    { code: 'example' },
    absent(),
  );
  await assert.rejects(
    setup(plan('--timeout', '1'), request, () => {}),
    /did not join/,
  );
  assert.ok(calls.every((call) => !call.includes('/roles')));
});

test('an explicit recipient gets the selected role without changing it', async () => {
  const recipient = '555555555555555555';
  const { request, calls } = mock(
    { ...guild, roles: [admin] },
    { user: { id: recipient }, roles: [] },
    null,
  );
  const result = await setup(
    plan('-i', recipient, '--admin-role-id', roleId),
    request,
    assert.fail,
  );
  assert.deepEqual(result, { guildId, roleId, ownerId: recipient, assigned: true });
  assert.equal(calls.length, 3);
  assert.equal(calls[2], 'PUT /guilds/' + guildId + '/members/' + recipient + '/roles/' + roleId);
});
