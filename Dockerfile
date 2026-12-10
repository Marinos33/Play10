# Use an official Node.js runtime as a base image.
FROM node:22-bookworm-slim

# ffmpeg is used to read the audio, python is needed by yt-dlp.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg python3 ca-certificates curl \
  && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
  && chmod a+rx /usr/local/bin/yt-dlp \
  && apt-get purge -y curl && apt-get autoremove -y \
  && rm -rf /var/lib/apt/lists/*

# Set the working directory.
WORKDIR /usr/src/app

# Install bot dependencies.
COPY package*.json ./
RUN npm ci --omit=dev

# Copy the bot code to the container.
COPY . .

# Update yt-dlp at every start: YouTube changes often and old versions stop working.
CMD ["sh", "-c", "yt-dlp -U || true; node index.js"]
