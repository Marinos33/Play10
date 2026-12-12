const { SlashCommandBuilder } = require('discord.js');
const { PlayerFactory } = require('../../resources/playerFactory');
const { writeErrorToLogFile } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('list')
    .setDescription('List the songs in the queue'),
  async execute(interaction) {
    const guildId = interaction.guildId;

    const playerInstance = PlayerFactory.getPlayer(guildId);

    try {
      const queue = playerInstance.queue;

      if (!queue.length) {
        return await interaction.reply('There is no music in the queue!');
      }

      const titles = queue.map((song) => song.title);

      //format the titles into a string with newlines between each title
      const titleString = titles.map((title, i) => `${i + 1}. ${title}`).join('\n');

      return await interaction.reply('Playlist: \n' + titleString);
    } catch (e) {
      console.log(e);
      writeErrorToLogFile(e.stack);
      return await interaction.reply('Something went wrong');
    }
  },
};
