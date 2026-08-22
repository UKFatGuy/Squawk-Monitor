# SquawkMonitor

SquawkMonitor is a dark-mode aviation dashboard for tracking aircraft squawk codes, spotting emergency traffic, and jumping straight to public live trackers.

## Features

- Polls live aircraft state data from the OpenSky Network REST API when available
- Falls back to a robust mock traffic generator so the app works immediately with no API setup
- Highlights emergency and notable squawks:
  - `7700` — General Emergency
  - `7600` — Lost Communications
  - `7500` — Unlawful Interference
  - Priority and routine background traffic
- Provides direct outbound links to ADSBexchange and Flightradar24 for each aircraft
- Uses a responsive dark "flight deck" interface with a radar-style visual panel

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

3. Open `http://localhost:3000`.

## Environment variables

Create a `.env.local` file if you want authenticated OpenSky requests:

```bash
OPENSKY_USERNAME=your_username
OPENSKY_PASSWORD=your_password
```

Optional:

```bash
OPENSKY_API_URL=https://opensky-network.org/api/states/all
```

If no credentials are provided, the app uses anonymous OpenSky access when possible and automatically falls back to mock traffic when live requests fail, are rate-limited, or return no usable position data.

## Available scripts

- `npm run dev` — start the local dev server
- `npm run build` — create a production build
- `npm run start` — run the production server
- `npm run lint` — run ESLint

## Deployment

This project is deployment-ready for Vercel or any Node-compatible host that supports Next.js.

- **Vercel:** import the repository and set `OPENSKY_USERNAME` / `OPENSKY_PASSWORD` if needed
- **Static hosting:** not recommended for the live feed route because `/api/flights` is server-rendered

## Notes

- OpenSky anonymous access has rate limits, so the dashboard is intentionally resilient and usable without guaranteed live access.
- Outbound tracker links use the aircraft ICAO 24-bit hex code exposed by OpenSky or the mock feed.
