// server side code, may change depending on the host
/*const express = require('express');
const app = express();
const port = 3000;

app.get('/', (req, res) => res.send('Hello World!'));

app.listen(port, () =>
  console.log(`Play10 Bot listening at http://localhost:${port}`),
);*/

// ================= START BOT CODE ===================
const fs = require('node:fs');
const path = require('node:path');
const {
  Client,
  GatewayIntentBits,
  Events,
  Collection,
  MessageFlags,
} = require('discord.js');
const { execFileSync } = require('node:child_process');
const { PlayerFactory } = require('./resources/playerFactory');
const { getVoiceConnection } = require('@discordjs/voice');
const {
  writeToLogFile,
  writeErrorToLogFile,
} = require('./commands/utils/logger');

require('dotenv').config({ quiet: true }); //get the env variables

const clientOptions = {
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
  ],
};

const client = new Client(clientOptions);

client.commands = new Collection(); //create list of commands

const foldersPath = path.join(__dirname, 'commands');
const commandFolders = fs.readdirSync(foldersPath);

//setup commands
for (const folder of commandFolders) {
  const commandsPath = path.join(foldersPath, folder);
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith('.js'));
  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    // Set a new item in the Collection with the key as the command name and the value as the exported module
    if ('data' in command && 'execute' in command) {
      client.commands.set(command.data.name, command);
    } else {
      console.log(
        `[WARNING] The command at ${filePath} has been skipped because it is missing a required "data" or "execute" property.`,
      );
    }
  }
}

//check that yt-dlp is installed, the bot cannot play anything without it
try {
  const version = execFileSync(process.env.YTDLP_PATH || 'yt-dlp', ['--version'])
    .toString()
    .trim();
  console.log(`Using yt-dlp ${version}`);
} catch {
  const msg =
    'yt-dlp was not found. Install it (https://github.com/yt-dlp/yt-dlp#installation) or set YTDLP_PATH.';
  console.error(msg);
  writeErrorToLogFile(msg);
  process.exit(1);
}

if (!fs.existsSync(path.join(__dirname, 'cookies.txt'))) {
  console.warn(
    'No cookies.txt file found. It is optional, but YouTube may block some videos without it.',
  );
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}!`);
});

function leaveGuild(guildId) {
  const playerInstance = PlayerFactory.getPlayer(guildId);
  playerInstance.stop();
  PlayerFactory.removePlayer(guildId);

  const connectionVoice = getVoiceConnection(guildId);
  if (connectionVoice) {
    connectionVoice.destroy();
  }
}

//on bot leaving, kick or banned stop the music
client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
  const guildId = oldState.guild.id;

  //if the bot got kicked, banned or left
  if (newState.id === client.user.id && newState.channelId === null) {
    leaveGuild(guildId);
    return;
  }

  //if the bot is alone in its channel, leave
  const botChannel = oldState.guild.members.me?.voice.channel;
  if (
    botChannel &&
    oldState.channelId === botChannel.id &&
    botChannel.members.filter((member) => !member.user.bot).size === 0
  ) {
    leaveGuild(guildId);
  }
});

//on command written in chat
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = interaction.client.commands.get(interaction.commandName);

  if (!command) {
    console.error(`No command matching ${interaction.commandName} was found.`);
    return;
  }

  //log event
  //get the option query if exist
  let optionQuery = '';
  if (interaction.options) {
    optionQuery = interaction.options.data
      .map((option) => {
        return `${option.name}: ${option.value}`;
      })
      .join(', ');
  }

  const logString = `[${interaction.user.tag} executed ${interaction.commandName} ${optionQuery} in ${interaction.guild?.name}]`;
  writeToLogFile(logString);

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(error);
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: 'There was an error while executing this command!',
        flags: MessageFlags.Ephemeral,
      });
    } else {
      await interaction.reply({
        content: 'There was an error while executing this command!',
        flags: MessageFlags.Ephemeral,
      });
    }
  }
});

//on bot crash, exit so that docker restarts it
client.on(Events.Error, async (error) => {
  console.error(error);

  //write error to log
  const errorMsg = `[ERROR] ${error.message}`;
  writeErrorToLogFile(errorMsg);

  await client.destroy();

  process.exit(1);
});

client.login(process.env.BOT_TOKEN);
