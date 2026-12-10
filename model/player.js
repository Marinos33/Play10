const {
  createAudioPlayer,
  createAudioResource,
  demuxProbe,
  AudioPlayerStatus,
} = require('@discordjs/voice');
const { createAudioProcess } = require('../resources/youtube');
const { writeErrorToLogFile } = require('../commands/utils/logger');

class Player {
  constructor(playerId) {
    this.playerId = playerId;
    this.player = createAudioPlayer();
    this.queue = [];
    this.song = null;
    this.process = null;

    this.player.on('stateChange', (oldState, newState) => {
      if (
        newState.status === AudioPlayerStatus.Idle &&
        oldState.status !== AudioPlayerStatus.Idle
      ) {
        this.song = null;
        this.killProcess();
        this.playNext();
      }
    });

    this.player.on('error', (error) => {
      console.error('AudioPlayerError:', error.message);
      writeErrorToLogFile(`AudioPlayerError: ${error.message}`);
    });
  }

  // play the first song of the queue, returns it (or undefined if the queue is empty)
  playNext() {
    const song = this.queue.shift();
    if (song) {
      this.start(song).catch((error) => {
        console.error(error);
        writeErrorToLogFile(error.stack);
        this.playNext();
      });
    }
    return song;
  }

  // play the song now or add it to the queue, returns true if it was queued
  play(song) {
    if (this.song) {
      this.queue.push(song);
      return true;
    }
    this.song = song;
    this.start(song).catch((error) => {
      this.song = null;
      console.error(error);
      writeErrorToLogFile(error.stack);
    });
    return false;
  }

  // the audio stream is only created when the song starts, so that the
  // songs waiting in the queue do not hold a download open (and expire)
  async start(song) {
    this.killProcess();
    this.song = song;
    const child = createAudioProcess(song.url);
    this.process = child;
    const { stream, type } = await demuxProbe(child.stdout);
    // the song was skipped or stopped while the stream was probed
    if (this.process !== child) return;
    this.player.play(createAudioResource(stream, { inputType: type }));
  }

  // stop the current song: the player becomes idle and plays the next one
  skip() {
    const next = this.queue[0];
    if (next) {
      this.player.stop(true);
    }
    return next;
  }

  killProcess() {
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
  }

  isPlaying() {
    return this.player.state.status === AudioPlayerStatus.Playing;
  }

  isPaused() {
    return this.player.state.status === AudioPlayerStatus.Paused;
  }

  pause() {
    return this.player.pause();
  }

  resume() {
    return this.player.unpause();
  }

  stop() {
    this.queue = [];
    this.song = null;
    this.killProcess();
    this.player.stop(true);
  }

  getSong() {
    return this.song;
  }

  getPlayer() {
    return this.player;
  }
}

module.exports = {
  Player,
};
