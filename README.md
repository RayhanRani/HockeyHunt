# HockeyHunt MVP

HockeyHunt is a mobile-first location-based scavenger app MVP for San Jose youth hockey engagement.

## Features implemented

- San Jose map with predefined puck zones (Leaflet + OpenStreetMap)
- 20m geofenced puck collection with rarity outcomes:
  - Common (Black)
  - Rare (Teal)
  - Legendary (Gold)
- Digital binder with 6 Sharks player unlocks
- Puck spending requirements for each player
- Starting lineup completion reward with generated voucher code
- Voucher QR rendering for redemption scanning flow
- Admin zone management (add/remove custom puck zones in-app)
- PWA shell with install prompt + offline asset caching
- Persistent local progress via browser `localStorage`

## Run locally

Because this app uses ES modules, run with any static server:

```bash
python3 -m http.server 5173
```

Then open:

<http://localhost:5173>

## MVP notes

- The app follows your simplified PRD scope and keeps map-first UX.
- Voucher output now includes a scannable QR payload and text code.
- "Driving detected" lockout and daylight-only gameplay are intentionally left as future upgrades.
