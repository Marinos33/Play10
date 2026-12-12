const { SlashCommandBuilder } = require('discord.js');
const { PlayerFactory } = require('../../resources/playerFactory');
const { writeErrorToLogFile } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stop the bot from playing music'),
  async execute(interaction) {
    const playerInstance = PlayerFactory.getPlayer(interaction.guildId);

    try {
      //stop the music (playing or paused) and clear the queue
      if (playerInstance.getSong() || playerInstance.queue.length) {
        playerInstance.stop();
        return await interaction.reply('Music has been stopped!');
      }

      return await interaction.reply('There is no music playing!');
    } catch (e) {
      console.error(e);
      writeErrorToLogFile(e.stack);
      return await interaction.reply('Something went wrong');
    }
  },
};
