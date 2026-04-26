import type { Request } from './discord.ts';
import type { Plan } from './options.ts';

interface Guild {
  id: string;
  name: string;
  owner_id: string;
}

interface Member {
  user: { id: string };
  roles: string[];
}

export async function setup(plan: Plan, request: Request) {
  const path = `/guilds/${plan.guildId}`;
  const guild = await request<Guild>('GET', path);
  if (guild.id !== plan.guildId || (plan.guildName !== undefined && guild.name !== plan.guildName)) {
    throw new Error('Server does not match the requested ID and name.');
  }

  const ownerId = plan.ownerId ?? guild.owner_id;
  const memberPath = `${path}/members/${ownerId}`;
  const member = await request<Member>('GET', memberPath);
  if (member.user.id !== ownerId) throw new Error('Unexpected member returned by Discord.');

  const role = await request<{ id: string }>('POST', `${path}/roles`, plan.role);
  await request<void>('PUT', `${memberPath}/roles/${role.id}`);
  return { guildId: guild.id, ownerId, roleId: role.id };
}
