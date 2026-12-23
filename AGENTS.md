<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Pinch Beat

Webcam rhythm game played with one hand: pinch thumb to a finger to hit a lane. Next.js, client-side only. See `README.md`.

## Run

| Command | Does |
|---|---|
| `make install` | install dependencies (also copies MediaPipe wasm to `public/wasm`) |
| `make dev` | dev server at http://localhost:3000 |
| `make test` | engine, beatmap, pinch and progress tests |
| `make start` | production build and serve |

- `*.mp3` is git-ignored but still sits in `public/`: do not deploy copyrighted songs.
