import { setTimeout as sleep } from 'node:timers/promises';
import { DiscordError, type Request } from './discord.ts';
import { snowflake, type Plan } from './options.ts';

interface Role {
  id: string;
  name: string;
  managed: boolean;
  permissions: string;
}

interface Guild {
  roles: Role[];
  features: string[];
  id: string;
  name: string;
  owner_id: string;
}

interface Member {
  user: { id: string };
  roles: string[];
}

interface Channel {
  id: string;
  type: number;
}

async function lookup(request: Request, path: string, signal?: AbortSignal) {
  try {
    return await request<Member>('GET', path, undefined, signal);
  } catch (error) {
    // Only Discord's Unknown Member means we should issue an invite.
    if (error instanceof DiscordError && error.code === 10007) return undefined;
    throw error;
  }
}

async function invite(plan: Plan, request: Request) {
  const channels = await request<Channel[]>('GET', `/guilds/${plan.guildId}/channels`);
  const channel = channels.find(
    (c) => c.type === 0 && (!plan.channelId || c.id === plan.channelId),
  );
  if (!channel) throw new Error('No matching text channel in this server. Check --channel-id.');

  const result = await request<{ code: string }>('POST', `/channels/${channel.id}/invites`, {
    max_age: plan.timeout,
    max_uses: 1,
    unique: true,
  });
  return `https://discord.gg/${result.code}`;
}

async function waitForMember(request: Request, path: string, seconds: number) {
  const signal = AbortSignal.timeout(seconds * 1000);
  try {
    while (true) {
      const member = await lookup(request, path, signal);
      if (member) return member;
      await sleep(3000, undefined, { signal });
    }
  } catch (error) {
    if (signal.aborted) throw new Error(`Member did not join within ${seconds} seconds.`);
    throw error;
  }
}

function administratorId(guild: Guild, role?: Role) {
  if (!role || role.managed || role.id === guild.id || !(BigInt(role.permissions) & 8n)) {
    throw new Error('Expected an unmanaged administrator role. Check bot permissions and role ID.');
  }
  return snowflake(role.id, 'admin-role-id');
}

function checkRole(guild: Guild, role: Plan['role']) {
  if (role.id) {
    return administratorId(
      guild,
      guild.roles.find((r) => r.id === role.id),
    );
  }
  if (role.unicode_emoji && !guild.features.includes('ROLE_ICONS')) {
    throw new Error('This server does not support role icons. Omit --admin-role-emoji.');
  }
  if (guild.roles.some((r) => r.name === role.name)) {
    throw new Error(
      'Role name already exists. Set --admin-role-id to reuse it or choose another name.',
    );
  }
}

export async function setup(plan: Plan, request: Request, showInvite: (url: string) => void) {
  const path = `/guilds/${plan.guildId}`;
  const guild = await request<Guild>('GET', path);
  if (
    guild.id !== plan.guildId ||
    (plan.guildName !== undefined && guild.name !== plan.guildName)
  ) {
    throw new Error('Server does not match the requested ID and name.');
  }

  const existingId = checkRole(guild, plan.role);
  const ownerId = plan.ownerId ?? snowflake(guild.owner_id, 'owner-id');
  const memberPath = `${path}/members/${ownerId}`;
  let member = await lookup(request, memberPath);
  if (!member) {
    showInvite(await invite(plan, request));
    member = await waitForMember(request, memberPath, plan.timeout);
  }
  if (member.user.id !== ownerId) throw new Error('Unexpected member returned by Discord.');

  const roleId =
    existingId ?? administratorId(guild, await request<Role>('POST', `${path}/roles`, plan.role));
  const assigned = !member.roles.includes(roleId);
  if (assigned) {
    try {
      await request<void>('PUT', `${memberPath}/roles/${roleId}`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Assignment failed.';
      throw new Error(`${reason} Retry with --admin-role-id ${roleId} and no styling flags.`);
    }
  }
  return { guildId: guild.id, ownerId, roleId, assigned };
}
