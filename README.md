# LearnCache

[![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Node.js 24+](https://img.shields.io/badge/node-24%2B-3c873a.svg)](https://nodejs.org/)

LearnCache is a local-first web app for turning YouTube videos, podcast episodes, and direct audio links into a private searchable learning archive.

Paste or share a link, let the app pull captions or transcribe audio, then get structured notes with a TL;DR, key ideas, timestamped outline, notable claims, tags, follow-up questions, transcript search, source cards, cached thumbnails, and portable exports.

It is built for two modes:

- **Private local use:** SQLite in `./data`, no auth, no hosted account required.
- **Optional self-hosting:** Docker on a single-instance host, persistent `/data`, one app password, one extension token, HTTPS, and browser/mobile capture.

## Why LearnCache?

Tools like Glasp are useful, but the free tier can be tight if you want private highlights, richer summaries, Notion/export flows, or audio transcription. LearnCache keeps the durable archive under your control. You can start with YouTube captions only, add a cheap/free text model, or bring your own paid transcription provider when you need podcasts and no-caption videos.

## Features

- Capture YouTube, podcast page, or direct audio URLs.
- Deduplicate and normalize source links.
- Capture YouTube captions from the open browser tab with the desktop Chrome extension when available.
- Fetch YouTube metadata/captions with `yt-dlp` as a local or hosted fallback.
- Use Supadata as an optional hosted YouTube transcript fallback before audio transcription.
- Fall back to OpenAI or local Whisper transcription for audio when configured.
- Generate structured learning notes through OpenAI, OpenRouter, or Gemini.
- Store everything in SQLite: items, transcripts, summaries, thumbnails, jobs, logs, and FTS search index.
- Browse 25 items per page without losing your place in the reader. Library search and filters cover the whole archive, including older pages.
- Click a matching transcript excerpt to jump to the passage, or use the magnifying glass beside **Copy transcript** to find text within one recording. Enter and Shift+Enter move between matches. Copy always includes the entire saved transcript.
- Show a source card above every note with thumbnail, title, creator, duration, source links, status, and model/provider metadata.
- Export Markdown, JSON, or ZIP with `notes.md`, `item.json`, and `assets/thumbnail.*`.
- Run with no auth locally, or protect hosted installs with a built-in password login and extension API token.
- Capture from the web UI, `/capture`, PWA share target, or the optional desktop Chrome extension.
- Avoid YouTube cookie-file setup for normal desktop capture when the open video exposes captions to the browser.
- Check hosted readiness at `/setup` and copy a starter Chrome extension config from the app.

## Recommended Capture Order

For YouTube, use the least brittle path first:

1. **Desktop Chrome extension:** best for YouTube videos you already have open. It tries to capture browser-visible captions and sends the transcript directly to LearnCache for summarization.
2. **Hosted paste/share capture with Supadata:** best fallback for `https://learncache.example.com/capture` or mobile/PWA sharing. Set `YOUTUBE_TRANSCRIPT_PROVIDER=auto` and `SUPADATA_API_KEY`.
3. **Local/server `yt-dlp`:** useful for local installs and as a fallback, but hosted VPS traffic can be challenged by YouTube.
4. **Audio transcription:** last resort for podcasts, direct audio, or no-caption media when OpenAI or local Whisper is configured.

## What It Does Not Do Yet

- No Notion sync in v1. Exports are Markdown, JSON, and ZIP.
- No browser extension on Chrome mobile. Mobile uses the PWA/share/paste flow.
- No multi-user SaaS tenancy. Hosted SQLite is intended for one app instance with a persistent volume.
- No DRM, paywall, private feed, or authenticated media bypassing.

## Quick Start

Windows PowerShell:

```powershell
npm install
npm run tools:install-ytdlp
Copy-Item .env.example .env
npm run dev
```

macOS:

```bash
brew install node yt-dlp ffmpeg
npm install
cp .env.example .env
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

For a no-spend first run, set this in `.env` and paste a YouTube video that already has captions:

```dotenv
AI_TRANSCRIBE_PROVIDER=captions-only
```

For full OpenAI summaries and audio transcription:

```dotenv
AI_TEXT_PROVIDER=openai
AI_TRANSCRIBE_PROVIDER=openai
OPENAI_API_KEY=sk-...
```

Mac users do not need a different app path. They just install the media tools with Homebrew instead of the Windows helper script. If `node`, `yt-dlp`, or `ffmpeg` is not found after install, open a fresh terminal so your shell picks up Homebrew's PATH.

## Free-ish AI Options

You can run useful workflows without jumping straight to paid transcription:

- **No transcription spend:** set `AI_TRANSCRIBE_PROVIDER=captions-only` and use captioned YouTube videos.
- **Hosted YouTube fallback:** set `YOUTUBE_TRANSCRIPT_PROVIDER=auto` and add `SUPADATA_API_KEY`; Supadata currently advertises a 100-credit/month free tier.
- **Free/cheap summaries:** try OpenRouter's [`openrouter/free`](https://openrouter.ai/docs/guides/routing/routers/free-router) router or [`:free` model variants](https://openrouter.ai/docs/guides/routing/model-variants/free).
- **Gemini summaries:** create a [Gemini API key](https://ai.google.dev/gemini-api/docs/api-key) and check Google's [Gemini API pricing/free-tier page](https://ai.google.dev/gemini-api/docs/pricing).
- **Free local transcription:** use `AI_TRANSCRIBE_PROVIDER=local-whisper` if you are happy to install and run Whisper locally.

Free model availability, quotas, and rate limits change, so treat these as best-effort paths rather than guarantees. The details live in [AI providers and cheap/free options](docs/ai-providers.md).

## Configuration Paths

### Local And Private

```dotenv
APP_PUBLIC_URL=http://127.0.0.1:3000
DATA_DIR=./data
API_HOST=127.0.0.1
API_PORT=4311
AUTH_ENABLED=false
AUTH_PROVIDER=none
```

This is the default GitHub user experience: single-user, private, and backed by files you can back up.

### Cheap Or Free-ish AI

```dotenv
AI_TEXT_PROVIDER=openrouter
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_TEXT_MODEL=openrouter/free
AI_TRANSCRIBE_PROVIDER=captions-only
YOUTUBE_TRANSCRIPT_PROVIDER=auto
SUPADATA_API_KEY=
```

You can also use Gemini for summaries, or local Whisper for transcription. Free tiers and free routers are best-effort and can change, so [AI providers and cheap/free options](docs/ai-providers.md) calls out the tradeoffs and key links.

### Hosted With Docker

```dotenv
APP_PUBLIC_URL=https://learncache.example.com
DATA_DIR=/data
API_HOST=0.0.0.0
API_PORT=80
AUTH_ENABLED=true
AUTH_PROVIDER=password
APP_PASSWORD=use-a-long-random-password
APP_SESSION_SECRET=generate-a-long-random-secret
EXTENSION_API_TOKEN=generate-a-different-long-random-token
YOUTUBE_TRANSCRIPT_PROVIDER=auto
SUPADATA_API_KEY=
```

SQLite works here as long as the app runs as a single instance and `/data` is persistent. See [docs/deploy-docker.md](docs/deploy-docker.md) for the provider-neutral deployment path.

## Screenshots

This repo intentionally does not link to a public demo instance. LearnCache is for private archives, so public previews should be sanitized screenshots instead of live personal domains.

![LearnCache item detail](docs/screenshots/learncache-app.png)

![LearnCache Chrome extension on YouTube](docs/screenshots/learncache-extension-youtube.png)

Screenshots live under [docs/screenshots](docs/screenshots) and should use local/sample data only.

## Easier Hosted Extension Setup

After your hosted app is deployed and you have signed in, open:

```text
https://learncache.example.com/setup
```

The setup page checks auth, CORS, AI provider keys, Supadata, media tools, and `/data` persistence. It also gives you a starter `extension/local/config.json`.

You can create and build the local extension config with:

```powershell
npm run setup:extension
```

The wizard writes only to ignored local files and then builds `extension/build/chrome-mv3-prod` for Chrome's "Load unpacked" flow.

## Requirements

- Node.js 24+
- `yt-dlp` for YouTube metadata and captions
- `ffmpeg` for podcast/audio transcription and YouTube audio fallback
- One text-summary provider key for generated notes: OpenAI, OpenRouter, or Gemini
- A long app password/session secret for hosted auth

## Scripts

- `npm run dev` starts Vite with the local API and worker embedded.
- `npm run dev:api` starts the standalone API server on `API_PORT`.
- `npm run build` type-checks and builds frontend plus production server JS.
- `npm start` runs the compiled production server.
- `npm test` runs unit tests.
- `npm run tools:install-ytdlp` installs `yt-dlp.exe` locally on Windows.
- `npm run setup:extension` creates ignored extension config and builds the unpacked Chrome extension.

## Documentation

- [Local quickstart](docs/local-quickstart.md)
- [AI providers and cheap/free options](docs/ai-providers.md)
- [Hosted Docker deployment](docs/deploy-docker.md)
- [CapRover deployment example](docs/deploy-caprover.md)
- [Password auth](docs/auth-password.md)
- [Desktop Chrome extension](docs/chrome-extension.md)
- [Mobile capture and PWA sharing](docs/mobile-capture.md)
- [Security and privacy](docs/security-and-privacy.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Public release checklist](docs/public-release-checklist.md)

## Repo Layout

```text
src/client/       React app
src/server/       Fastify API, worker, media processing, exports
src/shared/       Shared TypeScript types
drizzle/          SQLite migrations
docs/             GitHub documentation
extension/        Optional desktop Chrome extension
public/           PWA manifest, icon, service worker
scripts/          Local helper scripts
```

## Responsible Use

Only process media you have rights or permission to process. LearnCache does not bypass DRM, paywalls, private feeds, platform authentication, or content restrictions.

## License

MIT. See [LICENSE](LICENSE).
