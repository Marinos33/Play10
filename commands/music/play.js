const { SlashCommandBuilder } = require('discord.js');
const { PlayerFactory } = require('../../resources/playerFactory');
const { isYoutubeUrl, getInfo } = require('../../resources/youtube');
const { writeErrorToLogFile } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play the song given!')
    .addStringOption((option) =>
      option
        .setName('url')
        .setDescription('The URL of the song to play')
        .setRequired(true),
    ),
  async execute(interaction) {
    const botVoiceChannel = interaction.guild.members.me?.voice.channel;
    const userVoiceChannel = interaction.member.voice.channel;

    //check if the bot is in the same voice channel as the user
    if (!botVoiceChannel || botVoiceChannel.id !== userVoiceChannel?.id) {
      return await interaction.reply(
        'The bot is not in your voice channel. Please use the /join command to make the bot join the channel.',
      );
    }

    //get url from given parameter
    const url = interaction.options.getString('url').trim();

    if (!isYoutubeUrl(url)) {
      return await interaction.reply(
        'Invalid YouTube URL provided. Please provide a valid YouTube URL.',
      );
    }

    //fetching the video info can take a few seconds, more than the 3 seconds Discord waits for a reply
    await interaction.deferReply();

    try {
      const info = await getInfo(url);
      const title = `${info.title} from ${info.author}`;

      const playerInstance = PlayerFactory.getPlayer(interaction.guildId);
      const queued = playerInstance.play({ url, title });

      if (queued) {
        return await interaction.editReply(
          'Added the song to the queue: \n' + title,
        );
      }
      return await interaction.editReply('Now Playing the song : \n' + title);
    } catch (e) {
      console.error(e);
      writeErrorToLogFile(e.stack);
      return await interaction.editReply('Something went wrong');
    }
  },
};
