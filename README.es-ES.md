

# create-discord-guild
> **Aplicación CLI para crear un servidor de Discord utilizando una cuenta de bot y otorgarte rol de administrador**
> 
[![npm version](https://badge.fury.io/js/create-discord-guild.svg)](https://npmjs.com/package/create-discord-guild) ![GitHub file size in bytes](https://img.shields.io/github/size/zisra/create-discord-guild/lib/index.js) ![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/zisra/create-discord-guild/publish.yml) 

## Cómo funciona
La API de Discord permite a un bot [crear un servidor](https://discord.com/developers/docs/resources/guild#create-guild) si está en menos de 10 servidores. Para ejecutar la aplicación CLI, ejecuta `npx create-discord-guild --bot-token <token>`. Se creará un nuevo servidor y podrás unirte mediante la invitación publicada en la consola. El bot esperará a que te unas y,  posteriormente, te otorgará un rol de administrador que puedes personalizar con las opciones. 

##  Consideraciones
- El bot debe estar en menos de 10 servidores. 
- El bot debe tener habilitado el [server members intent](https://discord.com/developers/docs/topics/gateway#privileged-intents) porque este evento se utiliza para detectar cuándo el usuario se une. Esto se puede habilitar marcando "los intentos privilegiados en la página de Bots bajo la sección "Privileged Gateway Intents"" y deshabilitar justo después de su uso.  
- Si tu versión de Node.js es inferior a 18, no podrás usar la API experimental [fetch api](https://nodejs.org/de/blog/announcements/v18-release-announce#fetch-experimental). En este caso, instala el paquete `node-fetch` globalmente en su lugar: `npm install node-fetch -g`

##  Opciones
```
Usage: create-discord-guild [options]

Options:
  -V, --version                        output the version number
  -t, --bot-token <token>              Set the Discord bot token. If not specified, use bot owner
  -i, --owner-id <id>                  Set the owner ID
  -n, --guild-name <name>              Set the guild name
  -c, --admin-role-color <color>       Set the admin role color
  -r, --admin-role-name <name>         Set the admin role name
  -h, --admin-role-hoist <bool>        Whether to hoist the admin role or not
  -m, --admin-role-mentionable <bool>
  -e, --admin-role-emoji <emoji>        Admin role emoji (unicode)
  --help                               display help for command
  ```
