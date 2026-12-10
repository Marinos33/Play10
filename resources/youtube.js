const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

// yt-dlp is used instead of a JS YouTube library: it is kept up to date with
// YouTube's changes, and updating it is a single command (`yt-dlp -U`).
const YTDLP_PATH = process.env.YTDLP_PATH || 'yt-dlp';
const COOKIES_PATH = path.join(__dirname, '..', 'cookies.txt');

const YOUTUBE_URL_REGEX =
  /^(https?:\/\/)?((www|m|music)\.)?(youtube\.com|youtu\.be)\/.+/i;

function isYoutubeUrl(url) {
  return YOUTUBE_URL_REGEX.test(url);
}

function baseArgs() {
  // yt-dlp needs a JavaScript runtime to solve YouTube's challenges;
  // Node is always there since the bot runs on it.
  const args = [
    '--no-playlist',
    '--no-warnings',
    '--js-runtimes',
    `node:${process.execPath}`,
  ];
  // optional: cookies of a YouTube account, in the Netscape format
  if (fs.existsSync(COOKIES_PATH)) {
    args.push('--cookies', COOKIES_PATH);
  }
  return args;
}

// get the title and the channel of a video
function getInfo(url) {
  return new Promise((resolve, reject) => {
    execFile(
      YTDLP_PATH,
      [
        ...baseArgs(),
        '--skip-download',
        '--print',
        '%(title)s',
        '--print',
        '%(uploader)s',
        url,
      ],
      { timeout: 60_000 },
      (error, stdout, stderr) => {
        if (error) {
          return reject(new Error(stderr.trim() || error.message));
        }
        const [title, author] = stdout.trim().split('\n');
        resolve({ title, author });
      },
    );
  });
}

// start downloading the audio of a video, returns the yt-dlp process
// (its stdout is the audio stream)
function createAudioProcess(url) {
  const child = spawn(
    YTDLP_PATH,
    [
      ...baseArgs(),
      '--quiet',
      // opus in webm can be sent to Discord without re-encoding
      '-f',
      'bestaudio[acodec=opus]/bestaudio/best',
      '-o',
      '-',
      url,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );

  let stderr = '';
  child.stderr.on('data', (data) => (stderr += data));
  child.on('close', (code) => {
    if (code && !child.killed) {
      console.error(`yt-dlp exited with code ${code}: ${stderr.trim()}`);
    }
  });
  // the stream is closed when the song is skipped, that is not an error
  child.stdout.on('error', () => {});

  return child;
}

module.exports = { isYoutubeUrl, getInfo, createAudioProcess };
