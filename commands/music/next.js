const { SlashCommandBuilder } = require('discord.js');
const { PlayerFactory } = require('../../resources/playerFactory');
const { writeErrorToLogFile } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('next')
    .setDescription('Play the next music in the queue'),
  async execute(interaction) {
    const playerInstance = PlayerFactory.getPlayer(interaction.guildId);

    try {
      const music = playerInstance.skip();

      if (!music) {
        return await interaction.reply('There is no music in the queue!');
      }

      return await interaction.reply('Now Playing the next song : \n' + music.title);
    } catch (e) {
      console.error(e);
      writeErrorToLogFile(e.stack);
      return await interaction.reply('Something went wrong');
    }
  },
};
