# QR Shorter

URL shortener + QR code generator with redirect/QR statistics and light/dark mode.

## Features

- Shorten long links into unique codes.
- Redirect by visiting `/{code}`, or `/a/{code}` for links made with the API.
- Public API for making links (`POST` or `GET /api/links`), described in `/llms.txt`.
- Generate QR code for each short URL (`/api/qr/{code}`).
- Track redirect counts and QR scan counts.
- Show stats in the UI and API (`/api/stats/{code}`).
- Count visits per operating system and browser. The user agent is reduced to two names (`lib/devices.ts`, `lib/browsers.ts`) and never stored.
- Polish and English interface.
- Settings: light, dark or system theme, contrast, font, text size, language, and the screen shown before a redirect.

## Storage

- **Local development**: SQLite file (default: `data/qr-shorter.db`).
- **Vercel / persistent deployment**: Upstash Redis via env vars:
  - `UPSTASH_REDIS_REST_URL`
  - `UPSTASH_REDIS_REST_TOKEN`

If Redis variables are present, Redis is used automatically.  
If not, SQLite is used.

Every Redis command is a trip over the network, so `vercel.json` runs the functions in Frankfurt (`fra1`), close to the database. Change the region if the database moves.

## Base URL on Vercel

Generated short URLs and QR destinations use this priority:

1. `NEXT_PUBLIC_BASE_URL` (recommended for custom domains)
2. `VERCEL_PROJECT_PRODUCTION_URL`
3. `VERCEL_URL`
4. Request host headers / localhost fallback

Setting `NEXT_PUBLIC_BASE_URL` helps avoid links pointing to temporary preview deployment URLs.

## SEO setup

- Set `NEXT_PUBLIC_BASE_URL` to the canonical production domain so metadata, JSON-LD, robots.txt, and sitemap URLs resolve correctly.
- The app emits site-wide Schema.org `WebSite` and `Organization` JSON-LD, Open Graph, Twitter Card metadata, and a canonical title template.
- The following paths are blocked from indexing through metadata and `X-Robots-Tag` headers: `/api/*`, `/stats/*`, and `/redirect/*`.
- Run `npm run build` after deploying to confirm the generated metadata routes (`/robots.txt` and `/sitemap.xml`) compile cleanly.

## AI / LLM discovery

- The site exposes a lightweight [`/llms.txt`](app/llms.txt/route.ts) endpoint with core page references and instructions for the link API.

## Interface

- Colors are CSS variables in `app/globals.css`, one palette per theme and contrast mode. Run `npm run check:contrast` after changing them.
- Texts live in `locales/pl.json` and `locales/en.json`; both files need the same keys.
- The language is read on the server from the `site-language` cookie, then from the browser's `Accept-Language`.
- Other settings are stored in the browser's `localStorage` (`lib/preferences.ts`) and applied before the first paint.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build and lint

```bash
npm run lint
npm run build
```
